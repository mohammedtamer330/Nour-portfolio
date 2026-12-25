import { listVideos } from './_drive.js';

// Serves the Drive thumbnail of a video in the folder, and nothing else.
export default async function handler(req, res) {
  const id = new URL(req.url, 'http://x').searchParams.get('id') ?? '';
  const fail = (code) => { res.statusCode = code; res.setHeader('Cache-Control', 'no-store'); res.end(); };
  try {
    if (!/^[\w-]{10,80}$/.test(id) || !(await listVideos()).some((f) => f.id === id)) return fail(404);
    const r = await fetch(`https://drive.google.com/thumbnail?id=${id}&sz=w720`);
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || !type.startsWith('image/')) return fail(404);
    res.statusCode = 200;
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, max-age=3600');
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch {
    fail(502);
  }
}
