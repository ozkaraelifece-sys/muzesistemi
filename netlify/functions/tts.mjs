export default async (req) => {
  const url = new URL(req.url);
  const text = (url.searchParams.get('q') || '').trim();
  if (!text) {
    return new Response('Missing q parameter', { status: 400 });
  }

  const ttsUrl =
    'https://translate.google.com/translate_tts?ie=UTF-8&q=' +
    encodeURIComponent(text) +
    '&tl=tr&client=tw-ob';

  const res = await fetch(ttsUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      Referer: 'https://translate.google.com/',
    },
  });

  if (!res.ok) {
    return new Response('TTS fetch failed', { status: 502 });
  }

  const audio = await res.arrayBuffer();
  return new Response(audio, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'public, max-age=86400',
    },
  });
};
