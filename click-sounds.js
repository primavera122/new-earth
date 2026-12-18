// Both clips are attenuated in the files so mobile playback stays quiet.
(() => {
  function sample(name) {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = './assets/audio/reference/' + name + '.mp3';
    return audio;
  }
  const key = sample('felt-key');
  const pulse = sample('soft-pulse');
  const primary = new Set(['today', 'explore', 'build', 'social', 'mine']);
  let active, last = -Infinity;
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button, [role="button"], a[href], summary, input[type="submit"], input[type="button"], [data-page], [onclick]');
    if (!button || button.closest(':disabled, [aria-disabled="true"], [inert]') || !event.isTrusted) return;
    const now = performance.now();
    if (now - last < 100) return;
    last = now;
    const mainTab = primary.has(button.dataset.neGroup) && button.matches('.ne-mobile-primary button');
    active?.pause();
    const feature = button.matches('.hero-actions button[onclick="render(\'encyclopedia\')"], .hero-actions button[onclick="render(\'workshop\')"], .archive-site-row, .ne-community-tabs button[data-tab], #neChallengeAI, .ne-overview-links button[data-info="world"]');
    active = mainTab || feature || button.dataset.cue === 'heritage-register' ? pulse : key;
    active.currentTime = 0;
    active.play().catch(() => {});
  }, true);
})();
