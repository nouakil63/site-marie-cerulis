(() => {
  'use strict';
  const root = document.documentElement;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton = document.querySelector('#v2-motion-toggle');
  let userPaused = false;
  try { userPaused = localStorage.getItem('marie-motion-paused') === 'true'; } catch {}
  let paused;
  const setMotion = () => {
    paused = media.matches || userPaused;
    root.classList.toggle('motion-paused', paused);
    motionButton.setAttribute('aria-pressed', String(paused));
    motionButton.disabled = media.matches;
    motionButton.textContent = media.matches ? 'Animations réduites selon vos préférences' : paused ? 'Reprendre les animations' : 'Mettre les animations en pause';
  };
  setMotion();
  motionButton.addEventListener('click', () => {
    userPaused = !userPaused;
    try { localStorage.setItem('marie-motion-paused', String(userPaused)); } catch {}
    setMotion(); updateParallax();
  });
  media.addEventListener('change', () => { setMotion(); updateParallax(); });

  const menuButton = document.querySelector('.v2-menu-button');
  const menu = document.querySelector('#v2-mobile-menu');
  const closeMenu = () => { menu.hidden = true; menuButton.setAttribute('aria-expanded', 'false'); menuButton.setAttribute('aria-label', 'Ouvrir le menu'); };
  menuButton.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { closeMenu(); menuButton.focus(); } });
  document.addEventListener('click', event => { if (!menu.hidden && !event.target.closest('.v2-header')) closeMenu(); });
  matchMedia('(min-width: 901px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

  document.querySelectorAll('.v2-service-list details').forEach(detail => detail.addEventListener('toggle', () => {
    if (detail.open) document.querySelectorAll('.v2-service-list details').forEach(other => { if (other !== detail) other.open = false; });
  }));
  const dialog = document.querySelector('dialog');
  let opener;
  document.querySelectorAll('[data-contact]').forEach(button => button.addEventListener('click', () => {
    opener = button;
    document.querySelector('#v2-contact-interest').textContent = button.dataset.contact;
    dialog.showModal(); document.body.classList.add('dialog-open');
  }));
  dialog.querySelectorAll('.v2-dialog-close,.v2-dialog-return').forEach(button => button.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => { document.body.classList.remove('dialog-open'); opener?.focus(); });
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });

  const pause = document.querySelector('.v2-pause');
  const breathButton = document.querySelector('#v2-breath-toggle');
  const breathWord = document.querySelector('#v2-breath-word');
  const breathStatus = document.querySelector('#v2-breath-status');
  let timer, breathing = false, cycles = 0;
  const stop = (finished = false) => {
    clearTimeout(timer); breathing = false; pause.classList.remove('is-inhaling');
    breathButton.setAttribute('aria-pressed', 'false');
    breathButton.textContent = finished ? 'Encore un instant' : 'Prendre une respiration';
    breathWord.textContent = finished ? 'Merci à vous.' : 'À vous.';
    breathStatus.textContent = finished ? 'La pause est terminée. Reprenez votre rythme naturel.' : 'La pause est arrêtée.';
  };
  const inhale = () => {
    pause.classList.add('is-inhaling'); breathWord.textContent = 'Inspirez…'; breathStatus.textContent = 'Inspirez doucement.';
    timer = setTimeout(() => {
      pause.classList.remove('is-inhaling'); breathWord.textContent = 'Expirez…'; breathStatus.textContent = 'Expirez doucement.';
      timer = setTimeout(() => { cycles += 1; if (cycles === 3) stop(true); else inhale(); }, 5000);
    }, 4000);
  };
  breathButton.addEventListener('click', () => {
    if (breathing) return stop();
    breathing = true; cycles = 0; breathButton.setAttribute('aria-pressed', 'true'); breathButton.textContent = 'Terminer la pause'; inhale();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && breathing) stop(); });
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting && breathing) stop(); }).observe(pause);

  const landscape = document.querySelector('.v2-landscape');
  const image = landscape.querySelector('img');
  let pending = false;
  function updateParallax() {
    pending = false;
    if (paused) { image.style.transform = ''; return; }
    const rect = landscape.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < innerHeight) {
      const progress = (innerHeight - rect.top) / (innerHeight + rect.height);
      image.style.transform = `translate3d(0, ${(progress - .5) * 85}px, 0)`;
    }
  }
  window.addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(updateParallax); } }, { passive: true });
  updateParallax();
  document.querySelector('#v2-year').textContent = new Date().getFullYear();
})();
