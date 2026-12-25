import { listVideos } from './_drive.js';

export default async function handler(req, res) {
  try {
    const files = await listVideos();
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ files }));
  } catch {
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'no-store');
    res.end('{"files":[]}');
  }
}
