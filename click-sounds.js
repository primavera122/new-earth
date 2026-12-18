// Short, level-matched samples. Volume is baked in for mobile browsers.
(() => {
  const sounds = new Map();
  for (const name of ['ui-clicks', 'transfer', 'reveal']) {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = './assets/audio/reference/' + name + '.mp3?v=2';
    sounds.set(name, audio);
  }

  function cue(button) {
    const action = button.getAttribute('onclick') || '';
    if (button.matches('#finishIdentityButton, [data-page="encyclopedia"]') ||
        /^(skipVocabularyPrompt|finishOnboarding)\(|^render\(['"]encyclopedia['"]/.test(action)) return 'transfer';
    if (button.matches('.archive-explore-btn, .ne-restoration-entry') ||
        /^(createBase|upgradeBase|repairBase|createBuilding|upgradeBuilding)\(/.test(action)) return 'reveal';
    return 'ui-clicks';
  }

  let previous, last = -Infinity;
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button, [role="button"], a[href], summary, input[type="submit"], input[type="button"], [data-page]');
    if (!button || button.closest(':disabled, [aria-disabled="true"], [inert]') || !event.isTrusted) return;
    const now = performance.now();
    if (now - last < 100) return;
    last = now;
    const sound = sounds.get(cue(button));
    previous?.pause();
    previous = sound;
    sound.currentTime = 0;
    sound.play().catch(() => {});
  }, true);
})();
