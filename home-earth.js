/* Home only. Project NASA Blue Marble onto a tilted sphere without requiring
   WebGL or the architecture SDK. The interactive heritage globe is independent.
   NASA Earth Observatory, Blue Marble Next Generation, January 2004, Reto Stöckli.
   Source: https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/january/world.200401.3x5400x2700.jpg */
(() => {
  const map = new Image();
  map.decoding = 'async';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let cleanup;

  // For an orthographic camera each point on the visible hemisphere always
  // samples the same latitude. Only the longitude changes as the planet turns.
  function project(canvas, texture) {
    const ctx = canvas.getContext('2d');
    const size = canvas.width, w = texture.width, h = texture.height;
    const atlas = document.createElement('canvas');
    atlas.width = w;
    atlas.height = h;
    const source = atlas.getContext('2d', {willReadFrequently:true});
    source.drawImage(texture, 0, 0);
    const pixels = source.getImageData(0, 0, w, h).data;
    const frame = ctx.createImageData(size, size);
    const out = frame.data, n = size * size;
    const index = new Uint32Array(n);
    const light = new Float32Array(n);
    const haze = new Uint8Array(n);
    const pole = 18 * Math.PI / 180, sin = Math.sin(pole), cos = Math.cos(pole);
    for (let row = 0; row < size; row++) {
      const y = 1 - (2 * row + 1) / size;
      for (let col = 0; col < size; col++) {
        const x = (2 * col + 1) / size - 1;
        const r2 = x*x + y*y;
        if (r2 > 1) continue;
        const z = Math.sqrt(1 - r2);
        const lon = Math.atan2(x, z*cos - y*sin);
        const lat = Math.asin(Math.max(-1, Math.min(1, y*cos + z*sin)));
        const u = Math.floor(w * (0.5 + lon / (2*Math.PI))) % w;
        const v = Math.min(h-1, Math.floor(h * (0.5 - lat / Math.PI)));
        const i = row * size + col;
        index[i] = v * w + u;
        const sun = Math.max(0, .52*x + .56*y + .65*z);
        light[i] = .23 + 1.08 * Math.pow(sun, .75);
        haze[i] = 14 * sun + 23 * r2 + (126 + 96 * sun) * Math.pow(1-z, 3.6);
        out[i*4+3] = Math.min(255, (1-r2)*size*75);
      }
    }
    // Power-of-two texture width permits cheap wrapping at the date line.
    const mask = w-1;
    return angle => {
      const shift = Math.round(w * (angle/360));
      for (let i = 0; i < n; i++) {
        const l = light[i];
        if (!l) continue;
        const coord = index[i], a = haze[i];
        const pos = ((coord & ~mask) + ((coord + shift) & mask)) * 4;
        const b = pixels[pos+2], g = pixels[pos+1], r = pixels[pos];
        const ocean = Math.max(0, b-r);
        out[4*i]   = r*l*.88 + a*.32 + 2;
        out[4*i+1] = (g + .4*ocean)*l + a*.87 + 9;
        out[4*i+2] = (b + .65*ocean)*l + a*1.38 + 19;
      }
      ctx.putImageData(frame, 0, 0);
    };
  }

  function stop() {
    if (cleanup) cleanup();
    cleanup = null;
  }

  function mount(host) {
    stop();
    if (!host) return;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.width = canvas.height = innerWidth < 700 ? 384 : 560;
    let timer, draw, visible=true, angle=95, previous;
    function update() {
      clearTimeout(timer);
      if (!draw || !visible || document.hidden || motion.matches) {
        previous = null;
        return;
      }
      if (!host.isConnected) { stop(); return; }
      const now = performance.now();
      if (previous) angle = (angle + Math.min(now-previous, 200)*.003) % 360;
      previous = now;
      draw(angle);
      timer = setTimeout(update, 55);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(host);
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', update);
    cleanup = () => {
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      motion.removeEventListener('change', update);
      draw = null;
    };
    const instance = cleanup;
    if (!map.src || (map.complete && !map.naturalWidth)) map.src = './assets/earth-blue-marble.webp';
    map.decode().then(() => {
      if (cleanup !== instance || !host.isConnected) return;
      draw = project(canvas, map);
      draw(angle);
      // Replace only the planet's surface, and only after a successful frame.
      const surface = host.querySelector('.wf-sphere');
      surface.replaceChildren(canvas);
      host.classList.add('has-earth');
      update();
    }).catch(err => {
      if (instance !== cleanup) return;
      stop();
      console.warn('Home globe retained its fallback',err);
    });
  }
  window.NEHomeEarth = { mount, stop };
})();
