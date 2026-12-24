import '@fontsource-variable/bricolage-grotesque/wdth.css';
import '@fontsource-variable/alexandria';
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { videos } from './data.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s) => document.querySelector(s);
const osReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let optedIn = false;
try { optedIn = localStorage.getItem('motion') === 'on'; } catch {}
const reduced = osReduced && !optedIn;
document.documentElement.classList.toggle('still', reduced);
const canHover = matchMedia('(hover: hover)').matches;
const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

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

/* grid */
const cats = [['all', 'Everything'], ['courses', 'Courses'], ['brands', 'Brands'], ['motion', 'Motion graphics']];
const grid = $('#grid');
grid.innerHTML = videos.map((v, i) => {
  const vertical = v.h > v.w;
  return `<li class="item" data-cat="${v.cat}" ${vertical ? '' : 'data-wide'} style="--ar:${vertical ? 0.5625 : 1.7778}">
    <button type="button" data-i="${i}">
      <span class="shot" style="--bg:url(/media/poster/${v.n}.webp)"><img src="/media/poster/${v.n}.webp" alt="" loading="lazy" width="${v.w}" height="${v.h}"><i>${time(v.dur)}</i></span>
      <strong>${v.title}</strong><small>${v.note}</small>
    </button></li>`;
}).join('');

let list = videos;
let showAll = false, filter = 'all';
const FIRST = 8;
const more = $('#more');
function layout() {
  list = videos.filter((v) => filter === 'all' || v.cat === filter);
  const shown = showAll ? list : list.slice(0, FIRST);
  [...grid.children].forEach((li, i) => { li.hidden = !shown.includes(videos[i]); });
  more.hidden = list.length <= FIRST;
  more.textContent = showAll ? 'Show fewer' : `Show all ${list.length} projects`;
  ScrollTrigger.refresh();
}
more.onclick = () => {
  showAll = !showAll;
  layout();
  if (!showAll) $('.index').scrollIntoView();
};
$('#filters').innerHTML = cats.map(([k, label]) => {
  const n = k === 'all' ? videos.length : videos.filter((v) => v.cat === k).length;
  return `<button type="button" data-cat="${k}" aria-pressed="${k === 'all'}">${label}<sup>${n}</sup></button>`;
}).join('');
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  filter = b.dataset.cat;
  showAll = false;
  [...$('#filters').children].forEach((c) => c.setAttribute('aria-pressed', c === b));
  layout();
  if (!reduced) gsap.fromTo([...grid.children].filter((li) => !li.hidden), { opacity: 0 }, { opacity: 1, duration: 0.35, stagger: 0.04 });
});
layout();

/* each frame holds a shimmering placeholder until its still arrives */
grid.querySelectorAll('.shot img').forEach((img) => {
  const ok = () => img.parentElement.classList.add('ok');
  if (img.complete && img.naturalWidth) ok(); else img.addEventListener('load', ok, { once: true });
});

/* moving previews: hover on desktop, centred item on touch */
function preview(btn, on) {
  const shot = btn.querySelector('.shot');
  let v = shot.querySelector('video');
  if (on) {
    if (!v) {
      v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, src: `/media/loop/${videos[btn.dataset.i].n}.mp4` });
      v.setAttribute('aria-hidden', 'true');
      v.addEventListener('playing', () => v.classList.add('on'));
      shot.insertBefore(v, shot.querySelector('i'));
    }
    v.play().catch(() => {});
  } else if (v) { v.pause(); v.remove(); }
}
grid.querySelectorAll('button').forEach((b) => {
  if (canHover) {
    b.addEventListener('pointerenter', () => preview(b, true));
    b.addEventListener('pointerleave', () => preview(b, false));
    b.addEventListener('focus', () => preview(b, true));
    b.addEventListener('blur', () => preview(b, false));
  }
});
if (!canHover && !reduced) {
  const io = new IntersectionObserver((es) => es.forEach((e) => preview(e.target, e.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' });
  grid.querySelectorAll('button').forEach((b) => io.observe(b));
}

/* player */
const dlg = $('#player'), video = $('#p-video'), status = $('#p-status');
let current = 0, set = videos, ring;
function show(i) {
  current = (i + set.length) % set.length;
  const v = set[current];
  dlg.classList.toggle('wide', v.w > v.h);
  $('#p-title').textContent = v.title;
  $('#p-note').textContent = `${v.note}. ${time(v.dur)}`;
  $('#p-drive').href = `https://drive.google.com/file/d/${v.drive}/view`;
  status.textContent = 'Loading video';
  video.poster = `/media/poster/${v.n}.webp`;
  video.src = `/media/full/${v.n}.mp4`;
  video.play().catch(() => {});
}
video.addEventListener('loadeddata', () => { status.textContent = ''; });
video.addEventListener('waiting', () => { status.textContent = 'Loading video'; });
video.addEventListener('playing', () => { status.textContent = ''; });
video.addEventListener('error', () => {
  if (video.getAttribute('src')) status.textContent = 'This video did not load. Use the original link to watch it on Drive.';
});
function open(item, from = videos) {
  set = from;
  dlg.showModal();
  lenis?.stop();
  ring?.hold(true);
  $('#reelVideo').pause();
  show(set.indexOf(item));
}
dlg.addEventListener('close', () => {
  video.pause();
  video.removeAttribute('src');
  video.load();
  lenis?.start();
  ring?.hold(false);
});
$('#p-close').onclick = () => dlg.close();
$('#p-prev').onclick = () => show(current - 1);
$('#p-next').onclick = () => show(current + 1);
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
grid.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) open(videos[b.dataset.i], list);
});

/* title of the reel under the cursor follows the pointer */
const chip = $('#chip');
function onHover(item, e) {
  chip.classList.toggle('on', !!item);
  if (!item) return;
  chip.querySelector('b').textContent = item.title;
  const x = Math.min(e.clientX + 18, innerWidth - chip.offsetWidth - 20);
  gsap.to(chip, { x, y: e.clientY + 18, duration: 0.25, ease: 'power3.out', overwrite: true });
}
$('#spinPrev').onclick = () => ring?.nudge(1);
$('#spinNext').onclick = () => ring?.nudge(-1);

/* 3D ring, loaded after first paint */
const ringItems = videos.filter((v) => v.h > v.w);
const host = $('#ring'), toggle = $('#motionToggle');
import('./ring.js').then(({ createRing }) => {
  ring = createRing(host, ringItems, { reduced, onOpen: (v) => open(v), onHover });
  if (reduced) { toggle.textContent = 'Play the ring'; toggle.setAttribute('aria-pressed', 'true'); }
}).catch(() => {
  host.classList.add('ready');
  host.innerHTML = `<div class="fallback">${ringItems.slice(0, 5).map((v) => `<img src="/media/poster/${v.n}.webp" alt="">`).join('')}</div>`;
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

/* showreel */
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

/* skills: each one is proved by a real project */
const proof = $('#proof'), rows = [...document.querySelectorAll('#big button')];
const byN = (n) => videos.find((v) => v.n === Number(n));
let picked = byN(2);
function pickSkill(btn) {
  if (btn.classList.contains('on')) return;
  rows.forEach((r) => r.classList.toggle('on', r === btn));
  picked = byN(btn.dataset.n);
  $('#proof-t').textContent = picked.title;
  proof.poster = `/media/poster/${picked.n}.webp`;
  proof.src = `/media/loop/${picked.n}.mp4`;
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
/* tools and strengths circle him: they loop below his face, larger when nearer */
const stage = $('#stage'), orbit = [...stage.querySelectorAll('.orbit li')], orbitBtn = $('#orbit-toggle');
let box = { w: 0, h: 0, r: 0 }, angle = 0.6, orbitPaused = reduced, heroSeen = true;
const reveal = { k: reduced ? 1 : 0 };
function place() {
  orbit.forEach((li, i) => {
    const a = angle + (i / orbit.length) * Math.PI * 2;
    const c = Math.cos(a), d = Math.sin(a);
    gsap.set(li, {
      x: box.w / 2 + box.r * c * reveal.k, y: box.h * (0.66 + 0.11 * d - 0.04 * c),
      xPercent: -50, yPercent: -50, scale: (0.72 + 0.14 * (d + 1)) * reveal.k,
      rotate: li.classList.contains('logo') ? Math.sin(a * 2) * 10 : c * -4,
      zIndex: d > 0 ? 3 : 2,
    });
  });
}
function measure() {
  const widest = Math.max(...orbit.map((li) => li.offsetWidth));
  box = { w: stage.clientWidth, h: stage.clientHeight, r: Math.max(60, stage.clientWidth / 2 - widest / 2 - 6) };
  place();
}
new ResizeObserver(measure).observe(stage);
new IntersectionObserver(([e]) => { heroSeen = e.isIntersecting; }).observe(stage);
orbitBtn.hidden = reduced;
orbitBtn.onclick = () => {
  orbitPaused = !orbitPaused;
  orbitBtn.textContent = orbitPaused ? 'Play motion' : 'Pause motion';
};
if (!reduced) {
  gsap.ticker.add((t, dt) => {
    if (!heroSeen) return;
    if (!orbitPaused) angle += dt * 0.00042;
    place();
  });
}

/* small loops only run while they are on screen */
const loops = [proof];
const loopIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting && !reduced) e.target.play().catch(() => {});
  else e.target.pause();
}));
loops.forEach((v) => loopIO.observe(v));

/* motion: the hero builds in layers, then answers the pointer and the scroll */
if (!reduced) {
  document.fonts.ready.then(() => {
    const name = SplitText.create('#name > span', { type: 'chars', mask: 'chars', aria: 'none' });
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from(name.chars, { yPercent: 105, duration: 1, stagger: 0.04 })
      .from('.me', { yPercent: 14, opacity: 0, duration: 1.1 }, 0.1)
      .to(reveal, { k: 1, duration: 1.4, ease: 'back.out(1.4)' }, 0.5)
      .from('.say > *', { y: 24, opacity: 0, duration: 0.7, stagger: 0.08 }, 0.45);

    const c = SplitText.create('#contact-h', { type: 'words,lines', mask: 'lines' });
    gsap.from(c.words, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: '#contact', start: 'top 70%' } });
  });

  if (canHover) {
    const lean = gsap.quickTo('.me', 'x', { duration: 0.9, ease: 'power3' });
    addEventListener('pointermove', (e) => { if (scrollY < innerHeight) lean((e.clientX / innerWidth - 0.5) * 22); }, { passive: true });
  }
  gsap.to('#name', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  // headings rise word by word, cards and lists arrive in turn
  document.fonts.ready.then(() => {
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
  arrive('.path ol > li', { x: -60 });
  gsap.from('#big li', { x: -60, opacity: 0, stagger: 0.1, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: '#big', start: 'top 75%' } });
}

/* visitors whose system turns motion off can still choose to see it */
if (reduced) {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'motion-on', textContent: 'Turn on animations' });
  b.onclick = () => { try { localStorage.setItem('motion', 'on'); } catch {} location.reload(); };
  document.body.append(b);
}
