import '@fontsource-variable/bricolage-grotesque/wdth.css';
import '@fontsource-variable/alexandria';
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import Lenis from 'lenis';
import { videos } from './data.js';
import { media } from './media.js';
import { fromDrive, mergeListing } from './drive.js';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);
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
  lenis = new Lenis({ anchors: true, lerp: 0.085 });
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

const byN = (n) => videos.find((v) => v.n === n);
// the headline project is wide, so upright places use its vertical crop
const tall = (v) => `${v.n}${v.star ? '-tall' : ''}`;

/* ---------- grid ---------- */
const cats = [['all', 'Everything'], ['courses', 'Courses'], ['brands', 'Brands'], ['motion', 'Motion graphics']];
const grid = $('#grid'), more = $('#more'), clientPick = $('#client'), tally = $('#tally');
let all = [...videos], list = all, showAll = false, filter = 'all';
const FIRST = 9;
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
      Object.assign(v, { muted: true, loop: true, playsInline: true, src: media(item.star ? '/media/star.mp4' : `/media/loop/${item.n}.mp4`) });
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
  if (v.star) {
    li.classList.add('star');
    const text = document.createElement('span');
    text.className = 'star-text';
    const more = Object.assign(document.createElement('span'), { className: 'star-note', textContent: 'A whole course launch told as a video game, from the first level to the final boss. Designed and animated in After Effects.' });
    const go = Object.assign(document.createElement('span'), { className: 'btn', textContent: 'Watch with sound' });
    text.append(li.querySelector('strong'), more, go);
    li.querySelector('small').remove();
    li.firstChild.append(text);
  }
  const b = li.firstChild, shot = b.firstChild, img = shot.querySelector('img');
  b.dataset.k = key(v);
  shot.style.setProperty('--bg', `url("${posterOf(v)}")`);
  img.addEventListener('load', () => {
    shot.classList.add('ok');
    if (v.fresh && img.naturalWidth > img.naturalHeight) { v.w = 1920; v.h = 1080; li.dataset.wide = ''; }
  }, { once: true });
  img.addEventListener('error', () => shot.classList.add('ok', 'none'), { once: true });
  img.src = posterOf(v);
  if (v.star) {
    if (!reduced) new IntersectionObserver(([e]) => preview(b, e.isIntersecting), { threshold: 0.3 }).observe(b);
  } else if (canHover) {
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
  if (reduced) return layout();
  // cards that stay glide to their new place, the others leave and arrive
  const items = [...grid.children];
  gsap.set(items, { clearProps: 'transform,opacity' });
  const state = Flip.getState(items);
  layout();
  Flip.from(state, {
    duration: 0.7, ease: 'expo.inOut', scale: true, stagger: 0.02,
    onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.6, delay: 0.15, stagger: 0.03, ease: 'expo.out' }),
    onComplete: () => ScrollTrigger.refresh(),
  });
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
    frame.allow = 'autoplay; fullscreen';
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
  if (video.getAttribute('src')) status.textContent = window.__media
    ? 'This preview cannot stream full videos. Open the file in your browser to watch them.'
    : 'This video did not load. Use the original link to watch it on Drive.';
});
function open(item, from = all) {
  set = from.includes(item) ? from : all;
  if (!dlg.open) dlg.showModal();
  dlg.focus();
  lenis?.stop();
  ring?.hold(true);
  stopReel();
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

/* ---------- the opening: programs and editing pieces orbit him ---------- */
$('#count').textContent = videos.length;
const planet = $('#planet'), sats = [...planet.querySelectorAll('.sat')], orbitBtn = $('#orbitToggle');
const portrait = $('#portrait'), paths = planet.querySelectorAll('.path-back path, .path-front path');
const orb = { size: reduced ? 1 : 0, turn: 0, boost: 0, tiltX: 0, tiltY: 0, goX: 0, goY: 0 };
let D = 0, orbiting = !reduced, orbitSeen = true;
function placeSats() {
  const tilt = -0.17 + orb.tiltX * 0.12, rx = D * 0.66 * orb.size, ry = D * (0.2 + orb.tiltY * 0.08) * orb.size;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  // the drawn line follows the same ellipse, half of it behind him and half in front
  const flat = 20 + orb.tiltY * 8;
  paths.forEach((p, i) => {
    p.setAttribute('d', `M-66 0A66 ${flat} 0 0 ${i ? 0 : 1} 66 0`);
    p.setAttribute('transform', `rotate(${(tilt * 180 / Math.PI).toFixed(2)}) scale(${orb.size.toFixed(3)})`);
  });
  sats.forEach((el, i) => {
    const a = orb.turn + (i / sats.length) * Math.PI * 2, near = Math.sin(a);
    const x = Math.cos(a) * rx, y = near * ry;
    // they swap from behind him to in front of him only out at the sides, where nothing overlaps
    el.style.zIndex = near > 0 ? 3 : 0;
    el.style.opacity = 0.55 + 0.45 * Math.min(1, Math.max(0, near * 2.5 + 0.8));
    el.style.transform = `translate(-50%,-50%) translate(${(x * c - y * s).toFixed(1)}px,${(x * s + y * c).toFixed(1)}px) rotate(${(-Math.cos(a) * 7).toFixed(2)}deg) scale(${((0.86 + near * 0.16) * orb.size).toFixed(3)})`;
  });
}
new ResizeObserver(() => { D = planet.offsetWidth; placeSats(); }).observe(planet);
new IntersectionObserver(([e]) => { orbitSeen = e.isIntersecting; }).observe(planet);
if (!reduced) {
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    orb.goX = e.clientX / innerWidth - 0.5;
    orb.goY = e.clientY / innerHeight - 0.5;
  }, { passive: true });
  let y0 = scrollY;
  gsap.ticker.add((t, ms) => {
    const dy = scrollY - y0, dt = Math.min(ms, 50) / 1000;
    y0 = scrollY;
    if (!orbitSeen) return;
    orb.tiltX += (orb.goX - orb.tiltX) * 0.05;
    orb.tiltY += (orb.goY - orb.tiltY) * 0.05;
    if (orbiting) { orb.boost += (dy * 0.012 - orb.boost) * 0.1; orb.turn += dt * 0.32 + orb.boost * 0.06; }
    placeSats();
    portrait.style.translate = `${(-orb.tiltX * 2.4).toFixed(2)}% ${(-orb.tiltY * 1.6).toFixed(2)}%`;
  });
  orbitBtn.onclick = () => {
    orbiting = !orbiting;
    orbitBtn.textContent = orbiting ? 'Pause' : 'Play';
    orbitBtn.setAttribute('aria-label', orbiting ? 'Pause the orbit' : 'Play the orbit');
  };
} else orbitBtn.hidden = true;

/* ---------- the work opens with a ring of reels, and a timeline that spins it ---------- */
const ringItems = videos.filter((v) => v.star || v.h > v.w);
const N = ringItems.length;
const chip = $('#chip'), scrub = $('#scrub'), playhead = $('#playhead'), watch = $('#watch');
const thumbs = $('#thumbs'), host = $('#ring'), toggle = $('#motionToggle');
thumbs.innerHTML = ringItems.map((v) => `<li style="background-image:url('${media(`/media/poster/${tall(v)}.webp`)}')"></li>`).join('');
scrub.max = N;
const openCard = (v) => open(v);
function onHover(item, e) {
  chip.classList.toggle('on', !!item);
  if (!item) return;
  chip.querySelector('b').textContent = item.title;
  const x = Math.min(e.clientX + 18, innerWidth - chip.offsetWidth - 20);
  gsap.to(chip, { x, y: e.clientY + 18, duration: 0.25, ease: 'power3.out', overwrite: true });
}
let front = ringItems[0], scrubbing = false, lastPos = -1;
function onFront(item) {
  front = item;
  $('#facing-t').textContent = item.title;
  $('#facing-n').textContent = item.note;
  [...thumbs.children].forEach((li, i) => li.classList.toggle('on', ringItems[i] === item));
  scrub.setAttribute('aria-valuetext', `${item.title}, ${item.note}`);
}
function onTurn(pos) {
  if (Math.abs(pos - lastPos) < 0.002) return;
  lastPos = pos;
  const at = (pos + 0.5) % N;
  playhead.style.left = `${(at / N) * 100}%`;
  if (!scrubbing) scrub.value = at;
}
onFront(front);
onTurn(0);
if (!canHover) chip.hidden = true;
$('#spinPrev').onclick = () => ring?.nudge(1);
$('#spinNext').onclick = () => ring?.nudge(-1);
watch.onclick = () => openCard(front);
scrub.addEventListener('input', () => ring?.seek(Number(scrub.value) - 0.5));
scrub.addEventListener('pointerdown', () => { scrubbing = true; ring?.grab(true); });
const release = () => { if (!scrubbing) return; scrubbing = false; ring?.grab(false); };
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
let ringPaused = reduced;
toggle.textContent = ringPaused ? 'Play' : 'Pause';
toggle.onclick = () => {
  ringPaused = !ringPaused;
  ring?.setPaused(ringPaused);
  toggle.textContent = ringPaused ? 'Play' : 'Pause';
};
// no WebGL: the same cards in a looping row you can swipe, spun by the same timeline
function flatRing() {
  host.classList.add('ready', 'flat');
  host.removeAttribute('aria-hidden');
  host.innerHTML = ringItems.map((v, i) => `<button type="button" data-i="${i}" aria-label="${v.title}"><img src="${media(`/media/poster/${tall(v)}.webp`)}" alt="" draggable="false"></button>`).join('');
  const cards = [...host.children];
  let at = 0, downX = null, swiped = false;
  const wrap = (i) => ((i % N) + N) % N;
  const go = (pos) => {
    at = wrap(Math.round(pos));
    cards.forEach((c, i) => c.style.setProperty('--o', wrap(i - at + Math.floor(N / 2)) - Math.floor(N / 2)));
    onFront(ringItems[at]);
    onTurn(at);
  };
  host.addEventListener('pointerdown', (e) => { downX = e.clientX; swiped = false; });
  host.addEventListener('pointerup', (e) => {
    if (downX == null) return;
    const dx = e.clientX - downX;
    downX = null;
    if (Math.abs(dx) > 30) { swiped = true; go(at - Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx) / 160))); }
  });
  host.addEventListener('pointercancel', () => { downX = null; });
  host.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && !swiped) openCard(ringItems[b.dataset.i]);
  });
  host.addEventListener('focusin', (e) => {
    const b = e.target.closest('button');
    if (b?.matches(':focus-visible')) go(Number(b.dataset.i));
  });
  ring = { nudge: (d) => go(at - d), seek: go, grab() {}, hold() {}, setPaused() {} };
  toggle.hidden = true;
  lastPos = -1;
  go(0);
}
const gl = !!document.createElement('canvas').getContext('webgl2');
// the reels fly in and close the ring as you scroll; without motion or 3D it is simply there
const pinned = gl && !reduced;
document.documentElement.classList.toggle('pinned', pinned);
const lap = $('#lap'), stage = $('#stage'), orbit = $('#orbit');
const lapRun = () => lap.offsetHeight - stage.offsetHeight;
const progress = () => Math.min(1, Math.max(0, (scrollY + innerHeight * 0.25 - (lap.getBoundingClientRect().top + scrollY)) / (lapRun() * 0.72 + innerHeight * 0.25)));
function boxes() {
  const w = host.clientWidth, h = host.clientHeight;
  const topY = pinned ? 56 : 0, room = (pinned ? h - orbit.offsetHeight - 80 : h) - topY;
  return { x: w / 2, y: topY + room * 0.48, h: Math.min(room * 0.88, w * 0.62 * 16 / 9) };
}
if (gl) {
  import('./ring.js').then(({ createRing }) => {
    ring = createRing(host, ringItems, { reduced, pinned, progress, boxes, onOpen: openCard, onHover, onFront, onTurn });
  }).catch(() => { document.documentElement.classList.remove('pinned'); flatRing(); ScrollTrigger.refresh(); });
} else flatRing();
if (pinned) {
  gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: lap, start: 'top 25%', end: () => `+=${lapRun() * 0.72 + innerHeight * 0.25}`, scrub: 0.5, invalidateOnRefresh: true } })
    .fromTo('.work-head', { scale: 1 }, { scale: 0.6, autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, 0.28)
    .fromTo(orbit, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.25 }, 0.75);
}

/* ---------- showreel: the motion piece first, then the montage ---------- */
const reel = $('#reelVideo'), reelBtn = $('#reelToggle'), reelSound = $('#reelSound'), reelBig = $('#reelBig'), reelFrame = $('#reelFrame');
const lead = videos[0];
const segs = [
  // phones get a lighter copy of the same video
  { label: lead.title, src: innerWidth <= 820 ? '/media/motion-phone.mp4' : `/media/full/${lead.n}.mp4`, item: lead },
  { label: 'Montage of the work', src: '/media/showreel.mp4' },
];
const segBtns = segs.map((g, i) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: g.label });
  b.append(document.createElement('i'));
  b.onclick = () => { reelStopped = false; playSeg(i); };
  return b;
});
$('#segs').append(...segBtns);
reel.poster = posterOf(lead);
let reelStopped = reduced, seg = -1, reelLive = false;
function mark(i) {
  segBtns.forEach((b, k) => { b.setAttribute('aria-pressed', k === i); b.lastChild.style.scale = `${k < i ? 1 : 0} 1`; });
  reelSound.hidden = !segs[i].item;
}
function loadSeg(i) {
  if (i === seg) return;
  seg = i;
  mark(i);
  reel.src = media(segs[i].src);
}
function playSeg(i) {
  loadSeg(i);
  reelLive = true;
  reelFrame.classList.add('live');
  reelBtn.textContent = 'Pause';
  reel.play().catch((e) => { if (e.name !== 'AbortError') stopReel(); });
}
function stopReel() {
  reelLive = false;
  reelFrame.classList.remove('live');
  reel.pause();
  reelBtn.textContent = 'Play';
}
mark(0);
stopReel();
reel.addEventListener('ended', () => playSeg((seg + 1) % segs.length));
// if the first video cannot load, go straight to the montage
reel.addEventListener('error', () => { if (seg === 0 && reelLive) playSeg(1); });
gsap.ticker.add(() => {
  if (reelLive && reel.duration) segBtns[seg].lastChild.style.scale = `${reel.currentTime / reel.duration} 1`;
});
const toggleReel = () => {
  reelStopped = reelLive;
  reelLive ? stopReel() : playSeg(Math.max(seg, 0));
};
reelBtn.onclick = reelBig.onclick = reel.onclick = toggleReel;
reelSound.onclick = $('#heroStar').onclick = () => open(lead);
reel.addEventListener('waiting', () => reelFrame.classList.add('wait'));
['playing', 'pause'].forEach((n) => reel.addEventListener(n, () => reelFrame.classList.remove('wait')));
// watch the wrapper, not the frame: the frame is clipped while it opens, and browsers count that as hidden
const reelPin = $('.reel-pin');
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !reelStopped && !dlg.open) playSeg(Math.max(seg, 0));
  else stopReel();
}, { threshold: 0.3 }).observe(reelPin);
// start loading a screen early so it is ready on arrival
const early = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return;
  early.disconnect();
  reel.preload = 'auto';
  if (seg < 0) loadSeg(0);
}, { rootMargin: '120% 0px' });
early.observe(reelPin);
// asking for the showreel means play it: go to the open frame and start, whatever the motion setting
$('#toReel').addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  const run = $('.reel-run'), box = run.getBoundingClientRect();
  const long = run.offsetHeight > innerHeight * 1.5;
  const y = scrollY + (long ? box.bottom - innerHeight : $('#showreel').getBoundingClientRect().top);
  reelStopped = false;
  playSeg(0);
  if (lenis) lenis.scrollTo(y, { duration: 1.6 }); else scrollTo(0, y);
});
dlg.addEventListener('close', () => {
  const b = $('#reelFrame').getBoundingClientRect();
  if (!reelStopped && b.top < innerHeight * 0.65 && b.bottom > innerHeight * 0.35) playSeg(Math.max(seg, 0));
});

/* ---------- skills: each one is shown by a real project ---------- */
const proof = $('#proof'), rows = [...document.querySelectorAll('#big button')];
let picked = byN(2);
function pickSkill(btn) {
  if (btn.classList.contains('on')) return;
  rows.forEach((r) => r.classList.toggle('on', r === btn));
  picked = byN(Number(btn.dataset.n));
  $('#proof-t').textContent = picked.title;
  proof.poster = media(`/media/poster/${tall(picked)}.webp`);
  proof.src = media(`/media/loop/${tall(picked)}.mp4`);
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

/* the maker's contacts open from the credit line */
const maker = $('#maker'), makerLinks = $('#maker-links');
maker.onclick = () => {
  const show = makerLinks.hidden;
  makerLinks.hidden = !show;
  maker.setAttribute('aria-expanded', show);
  if (!show) return;
  // the page just grew: go to its new end, clear of the timeline bar
  lenis?.resize();
  const end = document.documentElement.scrollHeight;
  if (lenis) lenis.scrollTo(end, { duration: 0.6 }); else scrollTo(0, end);
  if (!reduced) gsap.fromTo(makerLinks.children, { scale: 0, rotation: -30 }, { scale: 1, rotation: 0, duration: 0.6, ease: 'back.out(1.8)', stagger: 0.08, clearProps: 'transform' });
};

/* ---------- motion ---------- */
if (!reduced) {
  document.fonts.ready.then(() => {
    // the disc opens, he rises into it, the pieces swing out to their orbit, then the name lands
    const name = SplitText.create('#name > span', { type: 'chars', mask: 'chars', aria: 'none' });
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from('.disc', { scale: 0, duration: 1.3 }, 0)
      .from(portrait, { yPercent: 60, duration: 1.5 }, 0.15)
      .to(orb, { size: 1, duration: 1.8 }, 0.55)
      .from(orb, { turn: -3.4, duration: 2.2, ease: 'power3.out' }, 0.55)
      .from(name.chars, { yPercent: 105, duration: 1.1, stagger: 0.045 }, 0.5)
      .from('.say > *, .facts li', { y: 24, opacity: 0, duration: 0.8, stagger: 0.09 }, 1);
    // leaving: he sinks slower than the page while the name slides apart
    const leave = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.5 };
    gsap.to('.planet', { yPercent: 16, ease: 'none', scrollTrigger: leave });
    gsap.to('#name > span:first-child', { xPercent: -22, ease: 'none', scrollTrigger: leave });
    gsap.to('#name > span:last-child', { xPercent: 38, ease: 'none', scrollTrigger: leave });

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
  arrive('.apps li', { y: 80 });
  arrive('.jobs > li', { x: -60 });
  // the timeline of jobs fills as you read down it
  gsap.fromTo('.jobs', { '--done': 0 }, { '--done': 1, ease: 'none', scrollTrigger: { trigger: '.jobs', start: 'top 65%', end: 'bottom 65%', scrub: 0.6 } });
  gsap.fromTo('#sheet', { rotation: 9, yPercent: 26 }, { rotation: -3, yPercent: 0, ease: 'none', scrollTrigger: { trigger: '#cv', start: 'top bottom', end: 'center center', scrub: 0.8 } });
  // the showreel opens from a window to the whole screen
  gsap.matchMedia().add('(min-width:821px) and (min-aspect-ratio:1/1)', () => {
    gsap.timeline({ scrollTrigger: { trigger: '.reel-run', start: 'top 60%', end: 'bottom bottom', scrub: 0.6 } })
      .fromTo('#reelFrame', { clipPath: 'inset(12% 24% 12% 24% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'power1.inOut', duration: 0.75 })
      .fromTo('#reelVideo', { scale: 1.18 }, { scale: 1, ease: 'power1.inOut', duration: 0.75 }, 0)
      .from('.reel-bar', { autoAlpha: 0, duration: 0.12 }, 0.55)
      .to({}, { duration: 0.25 });
  });
  gsap.from('#big li', { x: -60, opacity: 0, stagger: 0.1, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: '#big', start: 'top 75%' } });
} else {
  /* visitors whose system turns motion off can still choose to see it */
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn motion-on', textContent: 'Turn on animations' });
  b.onclick = () => { try { localStorage.setItem('motion', 'on'); } catch {} location.reload(); };
  $('.say .actions').append(b);
}
/* ---------- Google Drive: new uploads appear here on their own ---------- */
async function sync() {
  // the single-file preview has no server behind it
  if (location.protocol === 'file:' || window.__media) return;
  try {
    const r = await fetch('/api/works');
    if (!r.ok) return;
    const { files } = await r.json();
    const { fresh, gone } = mergeListing(videos, files);
    if (!fresh.length && !gone.length) return;
    const kept = all.filter((v) => !gone.includes(v));
    // the headline project stays on top, new uploads come right after it
    all = [...kept.filter((v) => v.star), ...fresh.map(fromDrive), ...kept.filter((v) => !v.star)];
    set = all;
    gone.forEach((v) => grid.querySelector(`li[data-k="${key(v)}"]`)?.remove());
    const added = all.filter((v) => v.fresh).map(card), star = grid.querySelector('.star');
    if (star) star.after(...added); else grid.prepend(...added);
    controls();
    layout();
  } catch { /* the built-in list stays */ }
}
sync().finally(openFromHash);
