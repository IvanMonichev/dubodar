(() => {
  'use strict';

  const layer = document.querySelector('#snowfall');
  const toggle = document.querySelector('.snow-toggle');
  if (!layer || !toggle) return;

  const storageKey = 'dubodar:snow:v1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const smallScreen = window.matchMedia('(max-width: 639px)');
  const month = new Date().getMonth();
  let enabled = month === 11 || month === 0;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (typeof saved === 'boolean') enabled = saved;
  } catch {
    // The toggle also works for this page when browser storage is unavailable.
  }

  function createSnowflakes() {
    const flakes = document.createDocumentFragment();
    const count = smallScreen.matches ? 18 : 36;

    for (let index = 0; index < count; index++) {
      const flake = document.createElement('span');
      const crystal = index % 5 === 0;
      const duration = 14 + Math.random() * 16;
      flake.className = crystal ? 'snowflake snowflake--crystal' : 'snowflake';
      flake.style.setProperty('--snow-left', `${Math.random() * 100}%`);
      flake.style.setProperty('--snow-size', `${crystal ? 10 + Math.random() * 6 : 3 + Math.random() * 4}px`);
      flake.style.setProperty('--snow-opacity', (.35 + Math.random() * .4).toFixed(2));
      flake.style.setProperty('--snow-duration', `${duration.toFixed(2)}s`);
      flake.style.setProperty('--snow-delay', `${(-Math.random() * duration).toFixed(2)}s`);
      flake.style.setProperty('--snow-drift', `${(-45 + Math.random() * 90).toFixed(1)}px`);
      flake.style.setProperty('--snow-rotation', `${(-180 + Math.random() * 360).toFixed(1)}deg`);

      if (crystal) {
        flake.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-snowflake"/></svg>';
      }

      flakes.append(flake);
    }

    layer.replaceChildren(flakes);
  }

  function render() {
    const active = enabled && !reducedMotion.matches;
    const label = reducedMotion.matches
      ? 'Снег отключён настройкой «Уменьшение движения»'
      : active ? 'Выключить снег' : 'Включить снег';

    toggle.hidden = false;
    toggle.disabled = reducedMotion.matches;
    toggle.setAttribute('aria-pressed', String(active));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    layer.hidden = !active;
    layer.classList.toggle('is-paused', document.hidden);

    if (active) {
      if (!layer.childElementCount) createSnowflakes();
    } else {
      layer.replaceChildren();
    }
  }

  toggle.addEventListener('click', () => {
    if (reducedMotion.matches) return;
    enabled = !enabled;
    try { localStorage.setItem(storageKey, JSON.stringify(enabled)); } catch { /* Session-only choice. */ }
    render();
  });

  reducedMotion.addEventListener('change', render);
  smallScreen.addEventListener('change', () => {
    layer.replaceChildren();
    render();
  });
  document.addEventListener('visibilitychange', () => {
    layer.classList.toggle('is-paused', document.hidden);
  });

  render();
})();
