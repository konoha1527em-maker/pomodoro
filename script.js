// ===== ミッドナイト ポモドーロ =====
(() => {
  const $ = id => document.getElementById(id);

  // localStorage（使えない環境でも動くように try/catch）
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  // ---- 設定と状態 ----
  const cfg = Object.assign(
    { focus: 25, short: 5, long: 15, every: 4, auto: false, sound: true },
    store.get('pomo-cfg', {})
  );
  const labels = { focus: '集中しよう', short: 'ひと息つこう', long: 'しっかり休もう' };
  const today = new Date().toLocaleDateString('sv'); // YYYY-MM-DD（ローカル日付）
  const done = store.get('pomo-done', {});           // 日付ごとの集中回数

  let mode = 'focus';
  let count = 0;                 // 今のセットで終えた集中回数
  let total = cfg.focus * 60;    // 今のモードの合計秒数
  let left = total;              // 残り秒数
  let endAt = 0;                 // 終了予定時刻（ms）
  let tick = null;               // setInterval の ID

  const bar = $('bar');
  const C = 2 * Math.PI * 88;    // 円周
  bar.style.strokeDasharray = C;

  // ---- 表示 ----
  const fmt = s =>
    String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

  function render() {
    $('time').textContent = fmt(left);
    bar.style.strokeDashoffset = C * (1 - left / total);
    $('label').textContent = labels[mode];
    document.body.classList.toggle('brk', mode !== 'focus');
    document.querySelectorAll('[data-m]').forEach(b =>
      b.setAttribute('aria-pressed', b.dataset.m === mode));
    $('main').textContent = tick ? '一時停止' : (left < total ? '再開' : 'スタート');
    $('dots').innerHTML = Array.from({ length: cfg.every },
      (_, i) => `<i class="${i < count ? 'on' : ''}"></i>`).join('');
    const n = done[today] || 0;
    $('stats').textContent = `今日の集中：${n} 回（${n * cfg.focus} 分）`;
    document.title = (tick ? fmt(left) + ' ・ ' : '') + 'ポモドーロ';
  }

  // ---- タイマー（終了時刻から逆算するので、タブを裏にしてもずれない）----
  function start() {
    if (tick) return;
    endAt = Date.now() + left * 1000;
    tick = setInterval(step, 250);
    render();
  }
  function pause() {
    clearInterval(tick);
    tick = null;
    render();
  }
  function step() {
    left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
    if (left === 0) finish(); else render();
  }
  function setMode(m) {
    pause();
    mode = m;
    total = left = cfg[m] * 60;
    render();
  }
  function finish() {
    pause();
    if (cfg.sound) chime();
    if (mode === 'focus') {
      count++;
      done[today] = (done[today] || 0) + 1;
      store.set('pomo-done', done);
      if (count >= cfg.every) { count = 0; setMode('long'); }
      else setMode('short');
    } else {
      setMode('focus');
    }
    if (cfg.auto) start();
  }

  // ---- 終了音（Web Audio で生成）----
  let ac;
  function initAudio() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  }
  function chime() {
    initAudio();
    if (!ac) return;
    [660, 880, 1320].forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      const t = ac.currentTime + i * 0.18;
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.65);
    });
  }

  // ---- 操作 ----
  $('main').onclick = () => {
    if (cfg.sound) initAudio(); // ブラウザの自動再生制限対策：クリック時に音声を準備
    tick ? pause() : start();
  };
  $('reset').onclick = () => setMode(mode);
  $('skip').onclick = () => { left = 0; finish(); };
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));

  // キーボード：スペース＝スタート/一時停止、R＝リセット
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); $('main').click(); }
    if (e.key === 'r' || e.key === 'R') $('reset').click();
  });

  // ---- 設定フォーム ----
  ['focus', 'short', 'long', 'every'].forEach(k => {
    const el = $('s-' + k);
    el.value = cfg[k];
    el.onchange = () => {
      const v = Math.min(+el.max, Math.max(+el.min, parseInt(el.value, 10) || cfg[k]));
      el.value = cfg[k] = v;
      store.set('pomo-cfg', cfg);
      if (!tick && left === total) setMode(mode); else render();
    };
  });
  ['auto', 'sound'].forEach(k => {
    const el = $('s-' + k);
    el.checked = cfg[k];
    el.onchange = () => { cfg[k] = el.checked; store.set('pomo-cfg', cfg); };
  });

  // ---- 星空 ----
  $('stars').innerHTML = Array.from({ length: 60 }, () =>
    `<b style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;` +
    `animation-delay:${(Math.random() * 3).toFixed(2)}s"></b>`).join('');

  setMode('focus');
})();
