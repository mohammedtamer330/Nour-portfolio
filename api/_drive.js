// Reads the public Drive folder. With GOOGLE_API_KEY set it uses the official
// Drive API; without it, it reads the folder's public embed page.
const FOLDER = process.env.DRIVE_FOLDER_ID || '1U6NNwLA0Il7KpbyMspR_w7pobp3Z8a3a';
const VIDEO_NAME = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;

const decode = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

async function viaApi(folder, key) {
  const q = encodeURIComponent(`'${folder}' in parents and trashed=false`);
  const r = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType)&orderBy=createdTime desc&pageSize=1000&key=${key}`);
  if (!r.ok) throw new Error(`Drive API ${r.status}`);
  return (await r.json()).files.map((f) => ({
    id: f.id, name: f.name,
    isFolder: f.mimeType === 'application/vnd.google-apps.folder',
    isVideo: f.mimeType.startsWith('video/'),
  }));
}

export function parseEmbed(html) {
  return html.split('<div class="flip-entry" id="entry-').slice(1).map((chunk) => {
    const id = chunk.slice(0, chunk.indexOf('"'));
    const name = decode(chunk.match(/class="flip-entry-title">([^<]*)</)?.[1] ?? '');
    const href = chunk.match(/<a href="([^"]+)"/)?.[1] ?? '';
    const isFolder = href.includes('/folders/');
    return { id, name, isFolder, isVideo: !isFolder && (/\/type\/video\//.test(chunk) || VIDEO_NAME.test(name)) };
  });
}

async function viaEmbed(folder) {
  const r = await fetch(`https://drive.google.com/embeddedfolderview?id=${folder}`);
  if (!r.ok) throw new Error(`Drive ${r.status}`);
  return parseEmbed(await r.text());
}

let cache = { at: 0, files: null };
export async function listVideos() {
  if (cache.files && Date.now() - cache.at < 5 * 60_000) return cache.files;
  const key = process.env.GOOGLE_API_KEY;
  const read = (folder) => (key ? viaApi(folder, key) : viaEmbed(folder));
  const top = await read(FOLDER);
  const files = top.filter((f) => f.isVideo).map((f) => ({ id: f.id, name: f.name, folder: '' }));
  const subs = await Promise.all(top.filter((f) => f.isFolder).slice(0, 8).map(async (d) =>
    (await read(d.id)).filter((f) => f.isVideo).map((f) => ({ id: f.id, name: f.name, folder: d.name }))));
  cache = { at: Date.now(), files: [...files, ...subs.flat()] };
  return cache.files;
}
