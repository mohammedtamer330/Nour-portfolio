// Turns the Drive folder listing into projects. Name files "Client - Title.mp4"
// for a clean card; sub-folders called Courses, Brands or Motion set the category.
const tidy = (s) => s
  .replace(/\.[a-z0-9]{2,4}$/i, '')
  .replace(/\b(final|after edit)\b\s*\d*/gi, ' ')
  .replace(/_/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export function fromDrive(f) {
  const clean = tidy(f.name) || 'New video';
  const [first, ...rest] = clean.split(/\s+-\s+/);
  const client = rest.length ? first : undefined;
  const title = rest.length ? rest.join(' - ') : clean;
  const folder = (f.folder || '').toLowerCase();
  const cat = /course|كورس/.test(folder) ? 'courses' : /brand|براند/.test(folder) ? 'brands' : /motion|موشن/.test(folder) ? 'motion' : 'new';
  return { drive: f.id, n: null, title, client, note: client || 'Just added', cat, w: 1080, h: 1920, dur: null, fresh: true };
}

export function mergeListing(known, files) {
  if (!Array.isArray(files) || !files.length) return { fresh: [], gone: [] };
  const have = new Set(known.map((v) => v.drive));
  const listed = new Set(files.map((f) => f.id));
  const named = known.flatMap((v) => v.files ?? []);
  const fresh = files.filter((f) => !have.has(f.id) && !named.some((w) => f.name.toLowerCase().includes(w)));
  const still = known.filter((v) => listed.has(v.drive)).length;
  // only trust removals when the listing clearly matches this folder
  const gone = still >= known.length / 2 ? known.filter((v) => !v.keep && !listed.has(v.drive)) : [];
  return { fresh, gone };
}
