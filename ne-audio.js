(() => {
  const panel = document.querySelector('#neSound');
  const music = new Audio();
  const files = name => './audio/' + name + '.m4a';
  let ctx, bg, fx, effect, track = 1, entered = false, duck = false;
  const heard = new Set();
  const levels = {music: 32, effects: 70};
  function mix() {
    if (!bg) return;
    bg.gain.setTargetAtTime(levels.music / 100 * (duck ? .22 : 1), ctx.currentTime, duck ? .05 : .28);
    fx.gain.setTargetAtTime(levels.effects / 100, ctx.currentTime, .02);
  }
  for (const input of panel.querySelectorAll('input')) {
    const key = input.name;
    try {
      const value = localStorage.getItem('ne.audio.' + key);
      if (value !== null) input.value = value;
    } catch {}
    function update() {
      levels[key] = Number(input.value);
      input.nextElementSibling.textContent = input.value + '%';
      mix();
    }
    update();
    input.oninput = () => {
      update();
      try { localStorage.setItem('ne.audio.' + key, input.value); } catch {}
    };
  }
  document.addEventListener('pointerdown', e => {
    if (!panel.contains(e.target)) panel.open = false;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') panel.open = false;
  });
  const clips = new Map();
  function clip(name) {
    if (!clips.has(name)) clips.set(name, fetch(files(name))
      .then(r => r.arrayBuffer()).then(bytes => ctx.decodeAudioData(bytes))
      .catch(() => { clips.delete(name); return null; }));
    return clips.get(name);
  }
  function unlock() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      bg = ctx.createGain();
      fx = ctx.createGain();
      bg.gain.value = fx.gain.value = 0;
      ctx.createMediaElementSource(music).connect(bg);
      bg.connect(ctx.destination);
      fx.connect(ctx.destination);
      mix();
      ['restore','win','loss'].forEach(clip);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (entered && music.paused) music.play().catch(() => {});
  }
  let sequence = 0;
  function stop() {
    sequence++;
    if (effect) {
      effect.onended = null;
      effect.stop();
      effect = null;
    }
    duck = false;
    mix();
  }
  async function cue(name) {
    unlock();
    stop();
    const id = sequence;
    const buffer = await clip(name);
    if (!buffer || id !== sequence) return;
    effect = ctx.createBufferSource();
    effect.buffer = buffer;
    effect.connect(fx);
    effect.onended = () => {
      if (id === sequence) { effect = null; duck = false; mix(); }
    };
    duck = entered;
    mix();
    effect.start();
  }
  music.src = files('bgm1');
  music.preload = 'metadata';
  music.onended = () => {
    track = track % 4 + 1;
    music.src = files('bgm' + track);
    music.play().catch(() => {});
  };
  function gesture(e) {
    if (!ctx && !entered && !e.target.closest?.('button')) cue('intro0').catch(console.warn);
    else unlock();
  }
  for (const event of ['pointerdown','keydown','click']) document.addEventListener(event, gesture, true);
  window.neAudio = {
    intro(i) { if (i && !entered) cue('intro' + i).catch(console.warn); },
    enter() {
      if (entered) return;
      entered = true;
      stop();
      try { unlock(); } catch (e) { console.warn(e); }
    },
    restore() { cue('restore').catch(console.warn); },
    result(id, won, tie) {
      if (tie || heard.has(id)) return;
      heard.add(id);
      cue(won ? 'win' : 'loss').catch(console.warn);
    }
  };
})();
