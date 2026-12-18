const menu = document.querySelector('.menu');
const nav = document.querySelector('.nav');
menu.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  if (open) nav.querySelector('.nav-links a').focus();
});
nav.addEventListener('click', event => {
  if (event.target.closest('a')) menu.setAttribute('aria-expanded', 'false');
});
nav.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});

const lightbox = document.querySelector('#lightbox');
const image = document.querySelector('#lightbox-image');
const caption = document.querySelector('#lightbox-caption');
let opener;
document.addEventListener('click', (event) => {
  const link = event.target.closest('[data-lightbox]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || typeof lightbox.showModal !== 'function') return;
  event.preventDefault();
  opener = link.closest('[aria-hidden="true"]') ? document.querySelector('.motion-toggle') : link;
  const thumbnail = link.querySelector('img');
  image.src = link.href;
  image.alt = thumbnail.alt;
  caption.textContent = `${thumbnail.alt} — fot. Krystian Pakieła`;
  lightbox.showModal();
});
document.querySelector('.lightbox-close').addEventListener('click', () => lightbox.close());
lightbox.addEventListener('click', (event) => { if (event.target === lightbox) lightbox.close(); });
lightbox.addEventListener('close', () => { image.removeAttribute('src'); opener?.focus({ preventScroll: true }); });

// Keep the photo preview discoverable while offering explicit motion controls.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const teaser = document.querySelector('.gallery-teaser');
const preview = document.querySelector('.preview-window');
const previewGroup = document.querySelector('.preview-group');
const motionToggle = document.querySelector('.motion-toggle');
const gallery = document.querySelector('.full-gallery');
let photosPaused = reducedMotion.matches;
// iPadOS/Safari can flash while compositing a continuously moving, duplicated
// image strip. Touch devices get a stable, native scrollable contact sheet.
const touchDevice = window.matchMedia('(hover: none), (pointer: coarse)').matches || navigator.maxTouchPoints > 1;
if (touchDevice) {
  document.documentElement.classList.add('touch-gallery');
  // Keep every tile visible to Safari without its unstable CSS columns.
  document.querySelectorAll('.archive-grid a').forEach(link => {
    link.style.contentVisibility = 'visible';
    link.style.containIntrinsicSize = 'auto';
  });
}
if (!touchDevice && !reducedMotion.matches) {
  const duplicate = previewGroup.cloneNode(true);
  duplicate.setAttribute('aria-hidden', 'true');
  duplicate.querySelectorAll('a').forEach(link => link.tabIndex = -1);
  previewGroup.parentNode.append(duplicate);
}
function updatePhotoMotion() {
  const motionUnavailable = reducedMotion.matches || touchDevice;
  teaser.classList.toggle('is-paused', photosPaused || motionUnavailable);
  motionToggle.setAttribute('aria-pressed', String(photosPaused || motionUnavailable));
  motionToggle.textContent = motionUnavailable ? 'Przesuń zdjęcia palcem lub gładzikiem' : photosPaused ? 'Wznów ruch zdjęć' : 'Wstrzymaj ruch zdjęć';
  motionToggle.disabled = motionUnavailable;
}
motionToggle.addEventListener('click', () => { photosPaused = !photosPaused; updatePhotoMotion(); });
new IntersectionObserver(([entry]) => {
  preview.dataset.moving = String(entry.isIntersecting && !document.hidden);
}, { threshold: 0.1 }).observe(preview);
gallery.addEventListener('toggle', () => {
  gallery.querySelector('.gallery-action').textContent = gallery.open ? 'Zwiń galerię' : 'Rozwiń całą galerię';
});
updatePhotoMotion();

// Autoplay only visible videos. Native controls retain pause, sound and fullscreen.
const reelDialog = document.querySelector('#showreel');
const reelPlayer = reelDialog.querySelector('video');
const pauseFilms = document.querySelector('.pause-films');
let reelsPaused = reducedMotion.matches;
const videos = [...document.querySelectorAll('.portfolio-video')];
const visibleVideos = new Set();
const manuallyPaused = new WeakSet();
const explicitPlay = new WeakSet();
function synchronizeVideos() {
  for (const video of videos) {
    const paused = video.closest('#reels') ? reelsPaused : reducedMotion.matches;
    const shouldPlay = visibleVideos.has(video) && !document.hidden && !lightbox.open && !reelDialog.open
      && !manuallyPaused.has(video) && (!paused || explicitPlay.has(video));
    if (shouldPlay) video.play().catch(() => {});
    else video.pause();
  }
}
for (const video of videos) {
  video.muted = true;
  video.addEventListener('pause', () => {
    if (visibleVideos.has(video) && !document.hidden && !lightbox.open && !reelDialog.open && !video.ended) {
      manuallyPaused.add(video);
      explicitPlay.delete(video);
    }
    updateReelControl();
  });
  video.addEventListener('play', () => {
    manuallyPaused.delete(video);
    if (reducedMotion.matches || reelsPaused) explicitPlay.add(video);
    updateReelControl();
  });
  video.addEventListener('volumechange', () => {
    if (!video.muted) for (const other of videos) if (other !== video) other.muted = true;
  });
}
const videoObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting && entry.intersectionRatio >= 0.12) visibleVideos.add(entry.target);
    else visibleVideos.delete(entry.target);
  }
  synchronizeVideos();
}, { threshold: [0, 0.12] });
videos.forEach(video => videoObserver.observe(video));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) preview.dataset.moving = 'false';
  else preview.dataset.moving = 'true';
  synchronizeVideos();
});
new MutationObserver(synchronizeVideos).observe(lightbox, { attributes: true, attributeFilter: ['open'] });
reducedMotion.addEventListener('change', () => {
  reelsPaused = reducedMotion.matches;
  photosPaused = reducedMotion.matches;
  if (reducedMotion.matches) videos.forEach(video => explicitPlay.delete(video));
  updatePhotoMotion();
  updateReelControl();
  synchronizeVideos();
});

const reels = [...document.querySelectorAll('#reels video')];
function updateReelControl() {
  const running = reels.some(v => !v.paused) || (!reelsPaused && reels.some(v => !manuallyPaused.has(v)));
  pauseFilms.textContent = running ? 'Wstrzymaj rolki' : 'Odtwórz rolki';
  pauseFilms.classList.toggle('paused', !running);
}
pauseFilms.addEventListener('click', () => {
  reelsPaused = !pauseFilms.classList.contains('paused');
  for (const v of reels) {
    explicitPlay.delete(v);
    manuallyPaused.delete(v);
  }
  synchronizeVideos();
  updateReelControl();
});
updateReelControl();

document.querySelector('.play-reel').addEventListener('click', () => {
  reelDialog.showModal();
  synchronizeVideos();
  reelPlayer.currentTime = 0;
  reelPlayer.play().catch(() => {});
});
reelDialog.querySelector('button').addEventListener('click', () => reelDialog.close());
reelDialog.addEventListener('click', event => {
  if (event.target === reelDialog) reelDialog.close();
});
reelDialog.addEventListener('close', () => {
  reelPlayer.pause();
  synchronizeVideos();
});

function openLinkedOffer() {
  const offer = document.getElementById(location.hash.slice(1));
  if (offer?.matches('details.offer-block')) offer.open = true;
}
window.addEventListener('hashchange', openLinkedOffer);
openLinkedOffer();
