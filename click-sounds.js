// Short, level-matched samples. Volume is baked in for mobile browsers.
(() => {
  const sound = new Audio();
  sound.preload = 'auto';
  sound.src = './assets/audio/reference/ui-clicks.mp3?v=2';

  let last = -Infinity;
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button, [role="button"], a[href], summary, input[type="submit"], input[type="button"], [data-page]');
    if (!button || button.closest(':disabled, [aria-disabled="true"], [inert]') || !event.isTrusted) return;
    const now = performance.now();
    if (now - last < 100) return;
    last = now;
    sound.pause();
    sound.currentTime = 0;
    sound.play().catch(() => {});
  }, true);
})();
