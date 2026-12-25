import '@fontsource-variable/bricolage-grotesque/wdth.css';
import '@fontsource-variable/alexandria';
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { videos } from './data.js';
import { media } from './media.js';
import { fromDrive, mergeListing } from './drive.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s) => document.querySelector(s);
const osReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let optedIn = false;
try { optedIn = localStorage.getItem('motion') === 'on'; } catch {}
const reduced = osReduced && !optedIn;
document.documentElement.classList.toggle('still', reduced);
const canHover = matchMedia('(hover: hover)').matches;
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* smooth scroll */
let lenis;
if (!reduced) {
  lenis = new Lenis({ anchors: true, lerp: 0.11 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
let lastY = scrollY;
const top_ = $('.top');
const onScroll = () => {
  const y = scrollY;
  top_.classList.toggle('scrolled', y > 40);
  if (Math.abs(y - lastY) < 6) return;
  top_.classList.toggle('away', y > lastY && y > innerHeight * 0.5);
  lastY = y;
};
addEventListener('scroll', onScroll, { passive: true });
top_.addEventListener('focusin', () => top_.classList.remove('away'));
onScroll();

/* ---------- opening edit ---------- */
const FPS = 25;
const byN = (n) => videos.find((v) => v.n === n);
// same order and lengths (in frames) as public/media/hero/cut.mp4
const cuts = [[null, 70], [6, 55], [0, 60], [9, 45], [2, 65], [1, 55], [13, 40], [16, 60]].map(([n, frames]) => {
  const v = n === null ? null : byN(n);
  return { v, frames, label: v ? v.client : 'Nourelden', title: v ? `${v.title}, ${v.client}` : 'Nourelden Naser' };
});
let sum = 0;
cuts.forEach((c) => { c.from = sum / FPS; sum += c.frames; c.to = sum / FPS; });
const total = sum / FPS;

$('#v2').innerHTML = cuts.map((c) => `<li style="flex-grow:${c.frames}">${c.label}</li>`).join('');
$('#v1').innerHTML = cuts.map((c, i) => `<li style="flex-grow:${c.frames};background-image:url('${media(`/media/hero/t${i}.jpg`)}')"></li>`).join('');
$('#ruler').innerHTML = [0, 3, 6, 9, 12, 15].map((s) => `<span style="left:${(s / total) * 100}%">${time(s)}</span>`).join('');

const cut = $('#cut'), scrub = $('#scrub'), playhead = $('#playhead'), tc = $('#tc');
const playBtn = $('#cut-play'), cutTitle = $('#cut-title'), cutOpen = $('#cut-open');
const two = (n) => String(n).padStart(2, '0');
let wanted = !reduced, heroOn = true, scrubbing = false, active = -1, shownAt = -1;
function paint(t) {
  if (t === shownAt) return;
  shownAt = t;
  const f = Math.round(t * FPS);
  tc.textContent = `00:00:${two(Math.floor(f / FPS))}:${two(f % FPS)}`;
  playhead.style.left = `${(t / total) * 100}%`;
  if (!scrubbing) scrub.value = t;
  let i = cuts.findIndex((c) => t < c.to - 0.001);
  if (i < 0) i = cuts.length - 1;
  if (i === active) return;
  active = i;
  [...$('#v1').children, ...$('#v2').children].forEach((li, k) => li.classList.toggle('on', k % cuts.length === i));
  cutTitle.textContent = cuts[i].title;
  cutOpen.hidden = !cuts[i].v;
  scrub.setAttribute('aria-valuetext', `${t.toFixed(1)} seconds, ${cuts[i].title}`);
}
const playCut = () => cut.play().catch(() => {});
cut.addEventListener('play', () => { playBtn.textContent = 'Pause'; });
cut.addEventListener('pause', () => { playBtn.textContent = 'Play'; });
playBtn.onclick = () => { wanted = cut.paused; wanted ? playCut() : cut.pause(); };
function seek(t) { cut.currentTime = Math.min(t, total - 0.04); paint(Number(t)); }
scrub.addEventListener('pointerdown', () => { scrubbing = true; cut.pause(); });
const release = () => { if (!scrubbing) return; scrubbing = false; if (wanted) playCut(); };
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
scrub.addEventListener('input', () => seek(Number(scrub.value)));
cutOpen.onclick = () => { const c = cuts[active]; if (c?.v) open(c.v); };
gsap.ticker.add(() => { if (heroOn && !scrubbing && !cut.paused) paint(cut.currentTime); });
new IntersectionObserver(([e]) => {
  heroOn = e.isIntersecting;
  if (heroOn && wanted && !dlg.open) playCut(); else cut.pause();
}, { threshold: 0.2 }).observe($('.hero'));
paint(0);

/* ---------- grid ---------- */
const cats = [['all', 'Everything'], ['courses', 'Courses'], ['brands', 'Brands'], ['motion', 'Motion graphics']];
const grid = $('#grid'), more = $('#more'), clientPick = $('#client'), tally = $('#tally');
let all = [...videos], list = all, showAll = false, filter = 'all';
const FIRST = 8;
const key = (v) => String(v.n ?? v.drive);
const find = (k) => all.find((v) => key(v) === k);
const posterOf = (v) => (v.n == null ? `/api/thumb?id=${v.drive}` : media(`/media/poster/${v.n}.webp`));

/* moving previews: hover on desktop, centred item on touch */
function preview(btn, on) {
  const item = find(btn.dataset.k), shot = btn.querySelector('.shot');
  if (!item || item.n == null) return;
  let v = shot.querySelector('video');
  if (on) {
    if (!v) {
      v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, src: media(`/media/loop/${item.n}.mp4`) });
      v.setAttribute('aria-hidden', 'true');
      v.addEventListener('playing', () => v.classList.add('on'));
      shot.insertBefore(v, shot.querySelector('i'));
    }
    v.play().catch(() => {});
  } else if (v) { v.pause(); v.remove(); }
}
const centred = !canHover && !reduced && new IntersectionObserver((es) => es.forEach((e) => preview(e.target, e.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' });

function card(v) {
  const li = document.createElement('li');
  li.className = 'item';
  li.dataset.k = key(v);
  if (v.w > v.h) li.dataset.wide = '';
  li.innerHTML = `<button type="button"><span class="shot"><img alt="" loading="lazy" width="${v.w}" height="${v.h}">${v.fresh ? '<em>New</em>' : ''}${v.dur ? `<i>${time(v.dur)}</i>` : ''}</span><strong></strong><small></small></button>`;
  // file names come from Drive, so they go in as text, never as markup
  li.querySelector('strong').textContent = v.title;
  li.querySelector('small').textContent = v.note;
  const b = li.firstChild, shot = b.firstChild, img = shot.querySelector('img');
  b.dataset.k = key(v);
  shot.style.setProperty('--bg', `url("${posterOf(v)}")`);
  img.addEventListener('load', () => {
    shot.classList.add('ok');
    if (v.fresh && img.naturalWidth > img.naturalHeight) { v.w = 1920; v.h = 1080; li.dataset.wide = ''; }
  }, { once: true });
  img.addEventListener('error', () => shot.classList.add('ok', 'none'), { once: true });
  img.src = posterOf(v);
  if (canHover) {
    b.addEventListener('pointerenter', () => preview(b, true));
    b.addEventListener('pointerleave', () => preview(b, false));
    b.addEventListener('focus', () => preview(b, true));
    b.addEventListener('blur', () => preview(b, false));
  } else if (centred) centred.observe(b);
  return li;
}
grid.append(...all.map(card));
grid.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) open(find(b.dataset.k), list);
});

function layout() {
  list = all.filter((v) => (filter === 'all' || v.cat === filter) && (!clientPick.value || v.client === clientPick.value));
  const shown = new Set((showAll ? list : list.slice(0, FIRST)).map(key));
  [...grid.children].forEach((li) => { li.hidden = !shown.has(li.dataset.k); });
  more.hidden = list.length <= FIRST;
  more.textContent = showAll ? 'Show fewer' : `Show all ${list.length} projects`;
  const seconds = list.reduce((t, v) => t + (v.dur || 0), 0);
  const length = seconds >= 90 ? `${Math.round(seconds / 60)} minutes` : `${Math.round(seconds)} seconds`;
  tally.textContent = !list.length ? 'Nothing matches. Choose All clients or Everything.'
    : `${list.length} ${list.length === 1 ? 'project' : 'projects'}${seconds ? `, ${length} of finished video` : ''}`;
  ScrollTrigger.refresh();
}
function controls() {
  $('#filters').replaceChildren(...cats.map(([k, label]) => {
    const n = k === 'all' ? all.length : all.filter((v) => v.cat === k).length;
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    b.dataset.cat = k;
    b.setAttribute('aria-pressed', k === filter);
    b.append(Object.assign(document.createElement('sup'), { textContent: n }));
    return b;
  }));
  const count = {};
  all.forEach((v) => { if (v.client) count[v.client] = (count[v.client] || 0) + 1; });
  const picked = clientPick.value;
  clientPick.replaceChildren(new Option('All clients', ''), ...Object.keys(count).sort((a, b) => count[b] - count[a]).map((c) => new Option(`${c} (${count[c]})`, c)));
  clientPick.value = count[picked] ? picked : '';
}
function refilter() {
  showAll = false;
  layout();
  if (!reduced) gsap.fromTo([...grid.children].filter((li) => !li.hidden), { opacity: 0, y: 0, scale: 1 }, { opacity: 1, duration: 0.35, stagger: 0.04 });
}
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  filter = b.dataset.cat;
  [...$('#filters').children].forEach((c) => c.setAttribute('aria-pressed', c === b));
  refilter();
});
clientPick.addEventListener('change', refilter);
more.onclick = () => {
  showAll = !showAll;
  layout();
  if (!showAll) $('.index').scrollIntoView();
};
controls();
layout();

/* ---------- player ---------- */
const dlg = $('#player'), video = $('#p-video'), frame = $('#p-frame'), status = $('#p-status');
let current = 0, set = all, ring;
// sandboxed previews refuse history changes; the player works without them
const setHash = (url) => { try { history.replaceState(null, '', url); } catch {} };
const names = { courses: 'Courses', brands: 'Brands', motion: 'Motion graphics' };
function show(i) {
  current = (i + set.length) % set.length;
  const v = set[current], onDrive = v.n == null;
  dlg.classList.toggle('wide', v.w > v.h);
  $('#p-title').textContent = v.title;
  $('#p-note').textContent = [v.note, names[v.cat], v.dur ? time(v.dur) : null, `${current + 1} of ${set.length}`].filter(Boolean).join(', ');
  $('#p-drive').href = `https://drive.google.com/file/d/${v.drive}/view`;
  $('#p-copy').textContent = 'Copy link to this video';
  video.hidden = onDrive;
  frame.hidden = !onDrive;
  if (onDrive) {
    video.pause();
    video.removeAttribute('src');
    status.textContent = '';
    frame.src = `https://drive.google.com/file/d/${v.drive}/preview`;
  } else {
    frame.removeAttribute('src');
    status.textContent = 'Loading video';
    video.poster = posterOf(v);
    video.src = media(`/media/full/${v.n}.mp4`);
    video.play().catch(() => {});
  }
  setHash(`#v=${key(v)}`);
}
video.addEventListener('loadeddata', () => { status.textContent = ''; });
video.addEventListener('waiting', () => { status.textContent = 'Loading video'; });
video.addEventListener('playing', () => { status.textContent = ''; });
video.addEventListener('error', () => {
  if (video.getAttribute('src')) status.textContent = 'This video did not load. Use the original link to watch it on Drive.';
});
function open(item, from = all) {
  set = from.includes(item) ? from : all;
  if (!dlg.open) dlg.showModal();
  dlg.focus();
  lenis?.stop();
  ring?.hold(true);
  cut.pause();
  $('#reelVideo').pause();
  show(set.indexOf(item));
}
dlg.addEventListener('close', () => {
  video.pause();
  video.removeAttribute('src');
  video.load();
  frame.removeAttribute('src');
  setHash(location.pathname + location.search);
  lenis?.start();
  ring?.hold(false);
  if (heroOn && wanted) playCut();
});
$('#p-close').onclick = () => dlg.close();
$('#p-prev').onclick = () => show(current - 1);
$('#p-next').onclick = () => show(current + 1);
$('#p-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); $('#p-copy').textContent = 'Link copied'; }
  catch { $('#p-copy').textContent = 'Copy the address from your browser bar'; }
};
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), onControl = e.target.closest('button, a');
  if ((k === 'arrowleft' || k === 'arrowright') && e.target !== video) {
    e.preventDefault();
    show(current + (k === 'arrowright' ? 1 : -1));
  } else if (!video.hidden && (k === 'k' || (k === ' ' && !onControl && e.target !== video))) {
    e.preventDefault();
    video.paused ? video.play().catch(() => {}) : video.pause();
  } else if (!video.hidden && (k === 'j' || k === 'l')) {
    video.currentTime += k === 'l' ? 5 : -5;
  }
});
const openFromHash = () => {
  const m = location.hash.match(/^#v=([\w-]+)$/);
  const item = m && find(m[1]);
  if (item) open(item);
};

/* ---------- ring ---------- */
const chip = $('#chip'), facing = $('#facing');
function onHover(item, e) {
  chip.classList.toggle('on', !!item);
  if (!item) return;
  chip.querySelector('b').textContent = item.title;
  const x = Math.min(e.clientX + 18, innerWidth - chip.offsetWidth - 20);
  gsap.to(chip, { x, y: e.clientY + 18, duration: 0.25, ease: 'power3.out', overwrite: true });
}
let front;
function onFront(item) {
  if (item === front) return;
  front = item;
  facing.querySelector('b').textContent = item.title;
  facing.querySelector('span').textContent = item.note;
}
if (!canHover) $('#hint').textContent = 'Swipe to spin. Tap a reel to watch it.';
$('#spinPrev').onclick = () => ring?.nudge(1);
$('#spinNext').onclick = () => ring?.nudge(-1);
const ringItems = videos.filter((v) => v.h > v.w);
const host = $('#ring'), toggle = $('#motionToggle');
import('./ring.js').then(({ createRing }) => {
  ring = createRing(host, ringItems, { reduced, onOpen: (v) => open(v), onHover, onFront });
  if (reduced) { toggle.textContent = 'Play the ring'; toggle.setAttribute('aria-pressed', 'true'); }
}).catch(() => {
  host.classList.add('ready');
  host.innerHTML = `<div class="fallback">${ringItems.slice(0, 5).map((v) => `<img src="${posterOf(v)}" alt="">`).join('')}</div>`;
  toggle.hidden = true;
  $('#hint').hidden = true;
});
let ringPaused = reduced;
toggle.onclick = () => {
  ringPaused = !ringPaused;
  ring?.setPaused(ringPaused);
  toggle.textContent = ringPaused ? 'Play the ring' : 'Pause the ring';
  toggle.setAttribute('aria-pressed', ringPaused);
};

/* ---------- showreel ---------- */
const reel = $('#reelVideo'), reelBtn = $('#reelToggle');
let reelStopped = reduced;
reel.addEventListener('play', () => { reelBtn.textContent = 'Pause'; });
reel.addEventListener('pause', () => { reelBtn.textContent = 'Play'; });
reelBtn.textContent = 'Play';
reelBtn.onclick = () => {
  reelStopped = !reel.paused;
  reel.paused ? reel.play() : reel.pause();
};
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !reelStopped) reel.play().catch(() => {});
  else reel.pause();
}, { threshold: 0.35 }).observe(reel);

/* ---------- skills: each one is shown by a real project ---------- */
const proof = $('#proof'), rows = [...document.querySelectorAll('#big button')];
let picked = byN(2);
function pickSkill(btn) {
  if (btn.classList.contains('on')) return;
  rows.forEach((r) => r.classList.toggle('on', r === btn));
  picked = byN(Number(btn.dataset.n));
  $('#proof-t').textContent = picked.title;
  proof.poster = posterOf(picked);
  proof.src = media(`/media/loop/${picked.n}.mp4`);
  if (!reduced) {
    proof.play().catch(() => {});
    gsap.fromTo(proof, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 0.6, ease: 'expo.out' });
  }
}
rows.forEach((r) => {
  r.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pickSkill(r); });
  r.addEventListener('focus', () => pickSkill(r));
  r.addEventListener('click', () => pickSkill(r));
});
$('#proof-open').onclick = () => open(picked);
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !reduced) proof.play().catch(() => {});
  else proof.pause();
}).observe(proof);

/* ---------- page timeline ---------- */
const rail = $('#rail'), head = $('#rail-head'), bar = $('#progress');
const parts = [...rail.querySelectorAll('a')].map((a) => ({ a, el: $(a.getAttribute('href')) }));
function sizeRail() { parts.forEach((p) => { p.a.style.flexGrow = p.el.offsetHeight; }); trackScroll(); }
function trackScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.scale = `${max ? scrollY / max : 0} 1`;
  const show = scrollY > innerHeight * 0.6;
  rail.classList.toggle('on', show);
  if (!show) return;
  // the reading line slides from the top of the window to the bottom as the page ends
  const line = scrollY + innerHeight * (0.4 + 0.6 * Math.max(0, 1 - (max - scrollY) / innerHeight));
  let on = parts[0];
  parts.forEach((p) => { if (line >= p.el.offsetTop) on = p; });
  const frac = Math.min(1, Math.max(0, (line - on.el.offsetTop) / on.el.offsetHeight));
  head.style.left = `${on.a.offsetLeft + frac * on.a.offsetWidth}px`;
  parts.forEach((p) => (p === on ? p.a.setAttribute('aria-current', 'true') : p.a.removeAttribute('aria-current')));
}
addEventListener('scroll', trackScroll, { passive: true });
new ResizeObserver(sizeRail).observe(document.body);

/* ---------- contact ---------- */
const brief = $('#brief'), briefStatus = $('#brief-status');
brief.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(brief);
  const text = [
    'Hi Nourelden, I have a video job for you.',
    `What I need: ${d.get('kind')}`,
    `How many videos: ${d.get('count')}`,
    d.get('when') && `Deadline: ${d.get('when')}`,
    d.get('notes') && `About the footage: ${d.get('notes')}`,
  ].filter(Boolean).join('\n');
  if (e.submitter?.value === 'mail') {
    location.href = `mailto:noureldennnne@gmail.com?subject=${encodeURIComponent('Video job')}&body=${encodeURIComponent(text)}`;
    briefStatus.textContent = 'Your email app should open with the message. Press send there.';
  } else {
    window.open(`https://wa.me/201205149889?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    briefStatus.textContent = 'WhatsApp should open with your message. Press send there.';
  }
});
$('#copy-mail').onclick = async (e) => {
  try { await navigator.clipboard.writeText('noureldennnne@gmail.com'); e.target.textContent = 'Email copied'; }
  catch { e.target.textContent = 'Copy failed, select the address above'; }
};

/* ---------- motion ---------- */
if (!reduced) {
  document.fonts.ready.then(() => {
    // the opening assembles the way an edit does: clips drop into the tracks, then the name lands
    const name = SplitText.create('#name > span', { type: 'chars', mask: 'chars', aria: 'none' });
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from('.monitor', { clipPath: 'inset(50% 0 50% 0)', duration: 0.9 })
      .from(name.chars, { yPercent: 105, duration: 0.9, stagger: 0.035 }, 0.1)
      .from('.v1 li', { y: -36, opacity: 0, duration: 0.5, stagger: 0.07, clearProps: 'transform,opacity' }, 0.35)
      .from('.v2 li', { y: 22, opacity: 0, duration: 0.5, stagger: 0.07, clearProps: 'transform,opacity' }, 0.5)
      .from('.playhead', { scaleY: 0, transformOrigin: 'top', duration: 0.5 }, 0.9)
      .from('.intro h2, .intro p, .intro .actions', { y: 20, opacity: 0, duration: 0.6, stagger: 0.08 }, 0.4);

    const c = SplitText.create('#contact-h', { type: 'words,lines', mask: 'lines' });
    gsap.from(c.words, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: '#contact', start: 'top 70%' } });

    document.querySelectorAll('main section:not(.hero):not(.contact) h2').forEach((h) => {
      const t = SplitText.create(h, { type: 'words', mask: 'words' });
      gsap.from(t.words, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: h, start: 'top 88%' } });
    });
    ScrollTrigger.refresh();
  });
  const arrive = (sel, vars) => {
    gsap.set(sel, { opacity: 0, ...vars });
    ScrollTrigger.batch(sel, { start: 'top 92%', once: true, onEnter: (els) => gsap.to(els, { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.8, ease: 'expo.out', stagger: 0.1, overwrite: true }) });
  };
  arrive('.item', { y: 90, scale: 0.9 });
  arrive('.all > div', { y: 50 });
  arrive('.jobs > li', { x: -60 });
  gsap.from('#big li', { x: -60, opacity: 0, stagger: 0.1, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: '#big', start: 'top 75%' } });
} else {
  /* visitors whose system turns motion off can still choose to see it */
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn motion-on', textContent: 'Turn on animations' });
  b.onclick = () => { try { localStorage.setItem('motion', 'on'); } catch {} location.reload(); };
  $('.intro .actions').append(b);
}
if (!reduced && !location.hash) playCut();

/* ---------- Google Drive: new uploads appear here on their own ---------- */
async function sync() {
  if (location.protocol === 'file:') return;
  try {
    const r = await fetch('/api/works');
    if (!r.ok) return;
    const { files } = await r.json();
    const { fresh, gone } = mergeListing(videos, files);
    if (!fresh.length && !gone.length) return;
    all = [...fresh.map(fromDrive), ...all.filter((v) => !gone.includes(v))];
    set = all;
    gone.forEach((v) => grid.querySelector(`li[data-k="${key(v)}"]`)?.remove());
    grid.prepend(...all.filter((v) => v.fresh).map(card));
    controls();
    layout();
  } catch { /* the built-in list stays */ }
}
sync().finally(openFromHash);
