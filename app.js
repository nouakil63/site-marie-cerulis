(() => {
  'use strict';
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton = document.querySelector('#motion-toggle');
  let userPaused = false;
  try { userPaused = localStorage.getItem('marie-motion-paused') === 'true'; } catch {}
  let motionPaused = userPaused || reducedMotion.matches;
  const motionLabel = document.querySelector('#motion-label');
  const applyMotion = () => {
    motionPaused = userPaused || reducedMotion.matches;
    root.classList.toggle('motion-paused', motionPaused);
    motionButton.setAttribute('aria-pressed', String(motionPaused));
    motionLabel.textContent = reducedMotion.matches ? 'Animations réduites selon vos préférences' : motionPaused ? 'Reprendre les animations' : 'Mettre les animations en pause';
    motionButton.disabled = reducedMotion.matches;
  };
  applyMotion();
  motionButton.addEventListener('click', () => {
    userPaused = !userPaused;
    try { localStorage.setItem('marie-motion-paused', String(userPaused)); } catch {}
    applyMotion();
    updateScroll();
  });
  reducedMotion.addEventListener('change', () => { applyMotion(); updateScroll(); });

  const menuButton = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#mobile-menu');
  const closeMenu = () => {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Ouvrir le menu');
    menu.hidden = true;
  };
  menuButton.addEventListener('click', () => {
    const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
    menuButton.setAttribute('aria-expanded', String(!isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Ouvrir le menu' : 'Fermer le menu');
    menu.hidden = isOpen;
  });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) { closeMenu(); menuButton.focus(); }
  });
  document.addEventListener('click', event => { if (!menu.hidden && !event.target.closest('.site-header')) closeMenu(); });
  window.matchMedia('(min-width: 961px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const activateTab = tab => {
    tabs.forEach(item => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
    });
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) { event.preventDefault(); activateTab(tabs[next]); tabs[next].focus(); }
    });
  });

  const breathingSection = document.querySelector('.breathing');
  const breathButton = document.querySelector('#breathing-toggle');
  const breathWord = document.querySelector('#breathing-word');
  const breathStatus = document.querySelector('#breathing-status');
  let breathTimeout;
  let isBreathing = false;
  let completedBreaths = 0;
  const stopBreathing = (finished = false) => {
    clearTimeout(breathTimeout);
    isBreathing = false;
    breathingSection.classList.remove('is-inhaling');
    breathButton.setAttribute('aria-pressed', 'false');
    breathButton.textContent = finished ? 'Encore un instant' : 'Je prends une pause';
    breathWord.textContent = finished ? 'Merci à vous.' : 'Soufflez.';
    breathStatus.textContent = finished ? 'Votre pause est terminée. Reprenez votre rythme naturel.' : 'La pause est arrêtée.';
  };
  const inhale = () => {
    breathingSection.classList.add('is-inhaling');
    breathWord.textContent = 'Inspirez…';
    breathStatus.textContent = 'Inspirez doucement.';
    breathTimeout = setTimeout(() => {
      breathingSection.classList.remove('is-inhaling');
      breathWord.textContent = 'Expirez…';
      breathStatus.textContent = 'Expirez doucement.';
      breathTimeout = setTimeout(() => {
        completedBreaths += 1;
        if (completedBreaths >= 3) stopBreathing(true); else inhale();
      }, 5000);
    }, 4000);
  };
  breathButton.addEventListener('click', () => {
    if (isBreathing) return stopBreathing();
    isBreathing = true;
    completedBreaths = 0;
    breathButton.setAttribute('aria-pressed', 'true');
    breathButton.textContent = 'Terminer la pause';
    inhale();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && isBreathing) stopBreathing(); });
  new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting && isBreathing) stopBreathing();
  }, { threshold: 0 }).observe(breathingSection);

  const dialog = document.querySelector('#contact-dialog');
  let dialogTrigger;
  document.querySelectorAll('[data-contact]').forEach(button => {
    button.addEventListener('click', () => {
      dialogTrigger = button;
      document.querySelector('#contact-interest').textContent = button.dataset.contact;
      dialog.showModal();
      document.body.classList.add('dialog-open');
    });
  });
  dialog.querySelectorAll('.dialog-close, .dialog-return').forEach(button => button.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => { document.body.classList.remove('dialog-open'); dialogTrigger?.focus(); });

  document.querySelectorAll('.faq details').forEach(detail => {
    detail.addEventListener('toggle', () => {
      if (detail.open) document.querySelectorAll('.faq details').forEach(other => { if (other !== detail) other.open = false; });
    });
  });

  const ribbon = document.querySelector('.values-track');
  const daisy = document.querySelector('.hero-daisy');
  const forest = document.querySelector('.forest-frame img');
  let framePending = false;
  function updateScroll() {
    framePending = false;
    if (motionPaused) {
      ribbon.style.transform = '';
      daisy.style.transform = '';
      forest.style.transform = '';
      return;
    }
    const scroll = window.scrollY;
    ribbon.style.transform = `translate3d(${-Math.min(scroll * .16, 420)}px, 0, 0)`;
    daisy.style.transform = `rotate(${12 + Math.min(scroll * .08, 95)}deg)`;
    const forestRect = forest.parentElement.getBoundingClientRect();
    if (forestRect.bottom > 0 && forestRect.top < window.innerHeight) {
      const progress = (window.innerHeight - forestRect.top) / (window.innerHeight + forestRect.height);
      forest.style.transform = `translate3d(0, ${(progress - .5) * 40}px, 0)`;
    }
  }
  window.addEventListener('scroll', () => { if (!framePending) { framePending = true; requestAnimationFrame(updateScroll); } }, { passive: true });
  updateScroll();
  document.querySelector('#year').textContent = new Date().getFullYear();
})();
