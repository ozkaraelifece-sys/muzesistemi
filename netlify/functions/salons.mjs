import { getStore } from '@netlify/blobs';
import { INITIAL_SALONS } from '../../src/data/initialSalons.js';

const STORE_NAME = 'aksaray-muze';
const SALONS_BLOB = 'salons-v1';
const AUTH_BLOB = 'auth-v1';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function verifyToken(store, req) {
  const header = req.headers.get('authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) return false;
  const auth = await store.get(AUTH_BLOB, { type: 'json' });
  if (!auth || !Array.isArray(auth.tokens)) return false;
  return auth.tokens.includes(token);
}

export default async (req) => {
  const store = getStore(STORE_NAME);

  if (req.method === 'GET') {
    let salons = await store.get(SALONS_BLOB, { type: 'json' });
    if (!Array.isArray(salons) || salons.length === 0) {
      salons = INITIAL_SALONS;
      await store.setJSON(SALONS_BLOB, salons);
    }
    return json({ salons });
  }

  if (req.method === 'POST') {
    const authorized = await verifyToken(store, req);
    if (!authorized) {
      return json({ error: 'Yetkisiz işlem. Lütfen tekrar giriş yapın.' }, 401);
    }

    const body = await req.json();
    let salons = await store.get(SALONS_BLOB, { type: 'json' });
    if (!Array.isArray(salons)) salons = [...INITIAL_SALONS];

    if (body.action === 'upsert' && body.salon) {
      const idx = salons.findIndex((s) => s.id === body.salon.id);
      if (idx >= 0) {
        salons[idx] = body.salon;
      } else {
        salons.push(body.salon);
      }
      salons.sort((a, b) => (a.order || 999) - (b.order || 999));
      await store.setJSON(SALONS_BLOB, salons);
      return json({ salons });
    }

    if (body.action === 'delete' && body.id) {
      salons = salons.filter((s) => s.id !== body.id);
      await store.setJSON(SALONS_BLOB, salons);
      return json({ salons });
    }

    return json({ error: 'Geçersiz işlem.' }, 400);
  }

  return json({ error: 'Method not allowed' }, 405);
};
