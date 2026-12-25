(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const values = Array.from(document.querySelectorAll('.value'));
  const labels = Array.from(document.querySelectorAll('.label'));
  const forms = [
    ['день','дня','дней'], ['час','часа','часов'],
    ['минута','минуты','минут'], ['секунда','секунды','секунд']
  ];
  function form(n) {
    if (n % 100 >= 11 && n % 100 <= 14) return 2;
    const digit = n % 10;
    return digit === 1 ? 0 : digit >= 2 && digit <= 4 ? 1 : 2;
  }
  let timer, finished = null;
  function refresh() {
    clearTimeout(timer);
    // Construct in local time on every update, including after sleep or a time zone change.
    const target = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
    const ms = target - Date.now();
    const total = Math.max(0, Math.ceil(ms / 1000));
    const parts = [Math.floor(total / 86400), Math.floor(total / 3600) % 24, Math.floor(total / 60) % 60, total % 60];
    document.body.classList.toggle('wide', parts[0] > 99);
    parts.forEach((value,i) => {
      const text = String(value).padStart(2, '0');
      if (values[i].textContent !== text) values[i].textContent = text;
      const label = forms[i][form(value)];
      if (labels[i].textContent !== label) labels[i].textContent = label;
    });
    if (finished !== (total === 0)) {
      finished = total === 0;
      get('intro').textContent = finished ? 'С Новым' : 'До начала нового';
      get('word').textContent = finished ? '2027 годом!' : 'pizdeca';
      get('word').parentNode.classList.toggle('greeting', finished);
      get('quip').textContent = finished ? 'Ну, за стабильность!' : 'А я просил просто фейерверк…';
      if (finished && !reduce.matches) fireworks(true);
    }
    if (!document.hidden) timer = setTimeout(refresh, finished ? 30000 : ms % 1000 + 8);
  }

  const root = document.documentElement;
  const screenButton = get('expand');
  const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
  function syncScreen() {
    const active = Boolean(fullscreen());
    const title = active ? 'Выйти из полноэкранного режима' : 'На весь экран';
    screenButton.setAttribute('aria-label', title);
    screenButton.title = title + ' (F)';
    screenButton.classList.toggle('full', active);
  }
  let noteTimeout;
  function showNote(text) {
    clearTimeout(noteTimeout);
    get('note').textContent = text;
    noteTimeout = setTimeout(() => { get('note').textContent = ''; }, 4500);
  }

  const music = get('soundtrack');
  const musicButton = get('music');
  music.volume = 0.55;
  function syncMusic() {
    const active = !music.paused && !music.ended && !music.error;
    musicButton.setAttribute('aria-pressed',String(active));
    musicButton.title = active ? 'Поставить музыку на паузу' : 'Включить музыку';
    if (active) document.body.classList.remove('awaiting-music');
  }
  async function startMusic(automatic = false) {
    try {
      if (music.error) music.load();
      await music.play();
    } catch (error) {
      if (error.name === 'NotAllowedError' && automatic) {
        document.body.classList.add('awaiting-music');
      } else if (error.name !== 'AbortError') {
        showNote('Музыка не запустилась. Нажмите на динамик ещё раз.');
      }
    }
    syncMusic();
  }
  for (const event of ['play','pause','ended','error']) music.addEventListener(event, syncMusic);
  musicButton.addEventListener('click', () => {
    document.body.classList.remove('awaiting-music');
    if (music.paused || music.ended || music.error) startMusic();
    else music.pause();
  });
  // Retry a blocked autoplay within the first gesture, before fullscreen consumes it.
  function unlockMusic(event) {
    if (!document.body.classList.contains('awaiting-music') || musicButton.contains(event.target)) return;
    document.body.classList.remove('awaiting-music');
    startMusic();
  }
  document.addEventListener('click', unlockMusic, true);
  document.addEventListener('keydown', event => {
    if (event.code === 'KeyF' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) unlockMusic(event);
  }, true);
  startMusic(true);

  async function toggleScreen() {
    try {
      if (fullscreen()) {
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      }
    } catch {
      const desktop = matchMedia('(pointer:fine)').matches;
      showNote(desktop ? 'Откройте таймер в браузере и нажмите F11' : 'Откройте таймер на весь экран через меню браузера');
    }
    syncScreen();
  }
  screenButton.addEventListener('click', toggleScreen);
  document.addEventListener('fullscreenchange',syncScreen);
  document.addEventListener('webkitfullscreenchange',syncScreen);
  document.addEventListener('keydown', e => {
    if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      toggleScreen();
    }
  });

  // Render the snow and the short-lived bursts behind the counter.
  const canvas = get('sky');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const snowButton = get('snow');
  let snow = !reduce.matches;
  let width, height, size, last = 0, frame;
  let flakes = [], sparks = [], plans = [];
  const random = (lo, hi) => lo + Math.random() * (hi-lo);
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2, 2560 / Math.max(width,height));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    size = Math.min(1.7,Math.max(.66, Math.sqrt(width * height / 1200000)));
    flakes = Array.from({length:Math.min(295,Math.ceil(width*height/7700)+32)}, () => {
      const depth = Math.pow(Math.random(),2);
      return {x:Math.random()*width, y:Math.random()*height, r:(.55 + depth*1.65)*size,
        speed:(13 + depth*38)*size, peak:random(.21,.76), drift:random(.5,1.3), phase:random(0,6.28)};
    });
    drawSoon();
  }
  function drawSoon() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function syncSnow() {
    snowButton.setAttribute('aria-pressed',String(snow));
    snowButton.title = snow ? 'Выключить снег' : 'Включить снег';
    drawSoon();
  }
  snowButton.addEventListener('click',() => {
    snow = !snow;
    syncSnow();
  });
  reduce.addEventListener('change', () => {
    snow = !reduce.matches;
    plans = [];
    sparks = [];
    syncSnow();
  });
  function burst(x,y,tint) {
    const n = Math.round(92*size);
    const radius = Math.min(width * .21, height * .18);
    for (let i=0; i<n; i++) {
      const angle = random(0,Math.PI*2);
      const speed = radius * Math.sqrt(Math.random()) * 1.94;
      sparks.push({
        x:x*width, y:y*height, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
        color:i%4 ? tint : '#ffebad', life:random(.82,1.85), elapsed:0, r:random(.65,1.95)*size
      });
    }
  }
  function fireworks(midnight=false) {
    const t = performance.now();
    const colors = ['#ff9142','#ff6654','#ffcb6e','#86dcff'];
    plans = Array.from({length:midnight ? 12 : 4},(_,i) => ({
      when:t+i*(midnight ? 430 : 325), x:i%2 ? random(.71,.91) : random(.09,.29),
      y:i%3 ? random(.22,.51) : random(.105,.18), color:colors[i%4]
    }));
    last = 0;
    drawSoon();
  }
  get('wish').addEventListener('click',() => fireworks());
  function paint(now) {
    frame = 0;
    if (document.hidden) return;
    if (now - last < 30 && last) return drawSoon();
    const dt = last ? Math.min((now-last)/1000,.065) : .016;
    last = now;
    ctx.clearRect(0,0,width,height);
    if (snow) {
      ctx.fillStyle = '#f9faff';
      for (const f of flakes) {
        f.y += dt*f.speed;
        f.x += dt*(7 + Math.sin(now*.00083*f.drift+f.phase)*14)*size;
        if (f.y>height+4) { f.y=-4; f.x=Math.random()*width; }
        if (f.x>width+4) f.x=-4;
        if (f.x< -4) f.x=width+4;
        ctx.globalAlpha = f.peak*(.78+.22*Math.sin(now*.0018+f.phase));
        ctx.beginPath();
        ctx.arc(f.x,f.y,f.r,0,Math.PI*2);
        ctx.fill();
      }
    }
    while (plans.length && plans[0].when <= now) {
      const {x,y,color} = plans.shift();
      burst(x,y,color);
    }
    if (sparks.length) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const friction = Math.exp(-1.75*dt);
      for (const p of sparks) {
        p.elapsed+=dt;
        p.vx*=friction;
        p.vy=p.vy*friction + 77*size*dt;
        p.x+=p.vx*dt;
        p.y+=p.vy*dt;
        ctx.globalAlpha=Math.max(0,1-Math.pow(p.elapsed/p.life,1.5));
        ctx.strokeStyle=p.color;
        ctx.lineWidth=p.r*1.32;
        ctx.beginPath();
        ctx.moveTo(p.x,p.y);
        ctx.lineTo(p.x-p.vx*.052,p.y-p.vy*.052);
        ctx.stroke();
      }
      sparks=sparks.filter(p => p.elapsed < p.life);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    if (snow || sparks.length || plans.length) drawSoon();
  }
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      frame = last = 0;
      sparks = []; plans = [];
    } else {
      refresh();
      drawSoon();
    }
  });
  window.addEventListener('pageshow',refresh);
  resize();
  syncSnow();
  syncScreen();
  refresh();
})();
