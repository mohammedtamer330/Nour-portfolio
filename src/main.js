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
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
      <span class="shot"><img src="/media/poster/${v.n}.webp" alt="" loading="lazy" width="${v.w}" height="${v.h}"><i>${time(v.dur)}</i></span>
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
const floats = [...document.querySelectorAll('.float')];
floats.forEach((f) => { f.onclick = () => open(byN(f.dataset.n)); });

/* the four reels beside him take turns changing to the next project */
const queues = [[6, 0, 12, 18], [9, 2, 15, 21], [11, 4, 16, 22], [13, 8, 19, 24]];
const onScreen = new Set();
function showFloat(f, n) {
  const v = f.querySelector('video');
  f.dataset.n = n;
  f.setAttribute('aria-label', `Watch ${byN(n).title}`);
  v.poster = `/media/poster/${n}.webp`;
  v.src = `/media/loop/${n}.mp4`;
  if (onScreen.has(v) && !reduced) v.play().catch(() => {});
}
floats.forEach((f, i) => f.setAttribute('aria-label', `Watch ${byN(queues[i][0]).title}`));
const reelsBtn = $('#reels-toggle');
let reelsPaused = false, turn = 0;
const order = [0, 3, 2, 1], step = [0, 0, 0, 0];
reelsBtn.hidden = reduced;
reelsBtn.onclick = () => {
  reelsPaused = !reelsPaused;
  reelsBtn.textContent = reelsPaused ? 'Play reels' : 'Pause reels';
  floats.forEach((f) => { const v = f.querySelector('video'); if (reelsPaused) v.pause(); else v.play().catch(() => {}); });
};
if (!reduced) {
  setInterval(() => {
    const i = order[turn % 4], f = floats[i];
    turn += 1;
    if (reelsPaused || document.hidden || $('#player').open || !onScreen.has(f.querySelector('video')) || f.matches(':hover, :focus-visible')) return;
    step[i] = (step[i] + 1) % queues[i].length;
    showFloat(f, queues[i][step[i]]);
    gsap.fromTo(f.querySelector('video'), { clipPath: 'inset(100% 0 0 0)', scale: 1.25 }, { clipPath: 'inset(0% 0 0 0)', scale: 1, duration: 0.7, ease: 'expo.out' });
  }, 1600);
}

/* small loops only run while they are on screen */
const loops = [proof, ...document.querySelectorAll('.float video')];
const loopIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) onScreen.add(e.target); else onScreen.delete(e.target);
  if (e.isIntersecting && !reduced && !(reelsPaused && e.target !== proof)) e.target.play().catch(() => {});
  else e.target.pause();
}));
loops.forEach((v) => loopIO.observe(v));

/* motion: the hero builds in layers, then answers the pointer and the scroll */
if (!reduced) {
  document.fonts.ready.then(() => {
    const back = SplitText.create('#name .back', { type: 'chars', aria: 'none' });
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from(back.chars, { yPercent: 90, opacity: 0, duration: 1.1, stagger: 0.05 })
      .from('.me', { yPercent: 18, opacity: 0, duration: 1.2 }, 0.15)
      .from('#name .front', { clipPath: 'inset(0 100% 0 0)', x: -80, duration: 1 }, 0.55)
      .from('.float', { scale: 0.5, opacity: 0, duration: 0.9, stagger: 0.15 }, 0.6)
      .from('.say > *', { y: 30, opacity: 0, duration: 0.8, stagger: 0.08 }, 0.6);

    const c = SplitText.create('#contact-h', { type: 'words,lines', mask: 'lines' });
    gsap.from(c.words, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: '#contact', start: 'top 70%' } });
  });

  // depth: the name behind travels further than the person in front of it
  const out = () => ({ trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true });
  gsap.to('#name .back', { y: () => innerHeight * 0.32, ease: 'none', scrollTrigger: out() });
  gsap.to('.f1', { y: -220, rotate: -14, ease: 'none', scrollTrigger: out() });
  gsap.to('.f2', { y: -340, rotate: 16, ease: 'none', scrollTrigger: out() });
  if (canHover) {
    const move = (sel, k) => {
      const x = gsap.quickTo(sel, 'xPercent', { duration: 0.8, ease: 'power3' });
      return (v) => x(v * k);
    };
    const layers = [move('#name .back', -2.4), move('.me', 2), move('#name .front', 5)];
    addEventListener('pointermove', (e) => {
      if (scrollY < innerHeight) layers.forEach((f) => f(e.clientX / innerWidth - 0.5));
    }, { passive: true });
  }
  gsap.from('#big li', { x: -60, opacity: 0, stagger: 0.1, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: '#big', start: 'top 75%' } });
  gsap.from('.lead-block li', { opacity: 0.15, stagger: 0.35, ease: 'none', scrollTrigger: { trigger: '.lead-block ol', start: 'top 90%', end: 'top 45%', scrub: true } });
  gsap.fromTo('.reel-frame', { clipPath: 'inset(12% 22% 12% 22% round 6px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 6px)', ease: 'none',
    scrollTrigger: { trigger: '.reel-frame', start: 'top 92%', end: 'top 18%', scrub: true },
  });
}
