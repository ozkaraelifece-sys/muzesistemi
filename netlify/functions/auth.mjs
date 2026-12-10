import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';

const STORE_NAME = 'aksaray-muze';
const AUTH_BLOB = 'auth-v1';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function hashPassword(pw) {
  return crypto.createHash('sha256').update(`aksaray-muze:${pw}`).digest('hex');
}

async function getOrInitAuth(store) {
  let auth = await store.get(AUTH_BLOB, { type: 'json' });
  if (!auth) {
    auth = {
      username: 'admin',
      passwordHash: hashPassword('123'),
      mustChangePassword: true,
      tokens: [],
    };
    await store.setJSON(AUTH_BLOB, auth);
  }
  return auth;
}

export default async (req) => {
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const store = getStore(STORE_NAME);
  const body = await req.json();
  const auth = await getOrInitAuth(store);

  if (body.action === 'login') {
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (username !== auth.username || hashPassword(password) !== auth.passwordHash) {
      return json({ error: 'Kullanıcı adı veya şifre hatalı.' }, 401);
    }

    const token = crypto.randomBytes(24).toString('hex');
    const tokens = [...(auth.tokens || []).slice(-10), token];
    await store.setJSON(AUTH_BLOB, { ...auth, tokens });

    return json({
      username: auth.username,
      mustChangePassword: Boolean(auth.mustChangePassword),
      token,
    });
  }

  if (body.action === 'change-password') {
    const header = req.headers.get('authorization') || '';
    const token = header.replace(/^Bearer\s+/i, '').trim();
    if (!token || !(auth.tokens || []).includes(token)) {
      return json({ error: 'Oturum süresi dolmuş. Tekrar giriş yapın.' }, 401);
    }

    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (hashPassword(currentPassword) !== auth.passwordHash) {
      return json({ error: 'Mevcut şifre hatalı.' }, 400);
    }
    if (newPassword.length < 4) {
      return json({ error: 'Yeni şifre en az 4 karakter olmalıdır.' }, 400);
    }

    const nextToken = crypto.randomBytes(24).toString('hex');
    const updatedAuth = {
      ...auth,
      passwordHash: hashPassword(newPassword),
      mustChangePassword: false,
      tokens: [nextToken],
    };
    await store.setJSON(AUTH_BLOB, updatedAuth);

    return json({
      username: updatedAuth.username,
      mustChangePassword: false,
      token: nextToken,
    });
  }

  return json({ error: 'Geçersiz işlem.' }, 400);
};
