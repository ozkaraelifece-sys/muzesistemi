import { getStore } from '@netlify/blobs';

const STORE_NAME = 'aksaray-muze-audio';
const AUTH_STORE = 'aksaray-muze';
const AUTH_BLOB = 'auth-v1';

async function verifyToken(req) {
  const header = req.headers.get('authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) return false;
  const authStore = getStore(AUTH_STORE);
  const auth = await authStore.get(AUTH_BLOB, { type: 'json' });
  return Boolean(auth && Array.isArray(auth.tokens) && auth.tokens.includes(token));
}

export default async (req) => {
  const store = getStore(STORE_NAME);
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const key = url.searchParams.get('key');
    if (!key) return new Response('Missing key', { status: 400 });
    const blob = await store.getWithMetadata(key, { type: 'arrayBuffer' });
    if (!blob || !blob.data) {
      return new Response('Audio not found', { status: 404 });
    }
    return new Response(blob.data, {
      status: 200,
      headers: {
        'Content-Type': blob.metadata?.contentType || 'audio/mpeg',
        'Cache-Control': 'public, max-age=31536000',
      },
    });
  }

  if (req.method === 'POST') {
    const ok = await verifyToken(req);
    if (!ok) {
      return new Response(JSON.stringify({ error: 'Yetkisiz işlem.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const formData = await req.formData();
    const file = formData.get('audio');
    const salonId = String(formData.get('salonId') || 'salon').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!file || typeof file.arrayBuffer !== 'function') {
      return new Response(JSON.stringify({ error: 'Ses dosyası bulunamadı.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const key = `${salonId}-${Date.now()}`;
    const buf = await file.arrayBuffer();
    await store.set(key, buf, {
      metadata: { contentType: file.type || 'audio/mpeg', fileName: file.name || 'audio.mp3' },
    });

    return new Response(
      JSON.stringify({
        url: `/api/audio?key=${encodeURIComponent(key)}`,
        fileName: file.name || 'audio.mp3',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response('Method not allowed', { status: 405 });
};
