/* Sidepad iPad client. Written as ES5 + fetch so it runs on iOS 9-12 Safari. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var cfg = null, page = 0, st = null, skew = 0, failures = 0, pollTimer = null;
  var THEMES = ['dots', 'paper', 'midnight'];

  var ICONS = {
    play: 'M6 4l14 8-14 8z',
    pause: 'M8 5v14M16 5v14',
    prev: 'M19 20L9 12l10-8zM5 19V5',
    next: 'M5 4l10 8-10 8zM19 5v14',
    volup: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
    voldown: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7',
    mute: 'M11 5L6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6',
    mic: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8',
    micoff: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8M2 2l20 20',
    camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
    globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
    terminal: 'M4 17l6-6-6-6M12 19h8',
    folder: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z',
    code: 'M16 18l6-6-6-6M8 6l-6 6 6 6',
    music: 'M9 18V5l12-2v13M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    tv: 'M2 7h20v13H2zM17 2l-5 5-5-5',
    mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
    calendar: 'M3 4h18v18H3zM16 2v4M8 2v4M3 10h18',
    video: 'M23 7l-7 5 7 5zM1 5h15v14H1z',
    chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
    branch: 'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
    send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
    expand: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
    float: 'M3 3h12v12H3zM9 15v6h12V9h-6',
    close: 'M18 6L6 18M6 6l12 12',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'
  };

  function svg(name) {
    return '<svg viewBox="0 0 24 24"><path d="' + ICONS[name] + '"/></svg>';
  }
  // Swap a button's icon only when it changes.
  function setIcon(el, name) {
    var ic = el.querySelector('.ic');
    if (ic && ic.getAttribute('data-icon') !== name) { ic.setAttribute('data-icon', name); ic.innerHTML = svg(name); }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; }
  }

  // ---- network ------------------------------------------------------------------------

  // The pairing token lives in localStorage (and in memory if storage is off,
  // as in Private Browsing); iOS 12 drops the cookie.
  var token = store('sidepad-token') || '';

  function api(path, body) {
    var opts = { credentials: 'same-origin', cache: 'no-store', headers: {} };
    if (token) opts.headers['X-Sidepad-Token'] = token;
    if (body) {
      opts.method = 'POST';
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch(path, opts).then(function (r) {
      return r.json().then(function (j) { j._status = r.status; return j; }, function () { return { _status: r.status }; });
    });
  }

  // ---- touch --------------------------------------------------------------------------

  // Fire on finger-up, with a pressed look, and ignore drags; mouse works too.
  function tappable(el, fn) {
    var sx = 0, sy = 0, moved = false, touched = false;
    el.addEventListener('touchstart', function (e) {
      touched = true; moved = false;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
      el.classList.add('down');
      unlockAudio();
    });
    el.addEventListener('touchmove', function (e) {
      var t = e.touches[0];
      if (Math.abs(t.clientX - sx) > 12 || Math.abs(t.clientY - sy) > 12) { moved = true; el.classList.remove('down'); }
    });
    el.addEventListener('touchend', function (e) {
      el.classList.remove('down');
      e.preventDefault();
      if (!moved) fn(e);
    });
    el.addEventListener('touchcancel', function () { el.classList.remove('down'); });
    el.addEventListener('click', function (e) { if (!touched) fn(e); });
  }

  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  // ---- pairing ------------------------------------------------------------------------

  var code = '';

  function showPair() {
    stopPolling();
    $('pad').classList.add('hidden');
    $('pair').classList.remove('hidden');
    var kp = $('keypad');
    if (kp.childNodes.length) return;
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
    keys.forEach(function (k) {
      var b = document.createElement('div');
      b.className = 'key' + (k === '' ? ' blank' : '');
      b.innerHTML = k === 'del' ? '&#9003;' : k;
      if (k !== '') tappable(b, function () { typeDigit(k); });
      kp.appendChild(b);
    });
    $('digits').getElementsByTagName('span')[3].className = 'gap';
    drawDigits();
  }

  function typeDigit(k) {
    $('pair-msg').textContent = '';
    if (k === 'del') code = code.slice(0, -1);
    else if (code.length < 6) code += k;
    drawDigits();
    if (code.length === 6) {
      api('/api/pair', { code: code, name: 'iPad' }).then(function (r) {
        if (r.ok) {
          code = '';
          if (r.token) { token = r.token; store('sidepad-token', token); }
          start();
          return;
        }
        $('pair-msg').textContent = r.error || 'Pairing failed.';
        code = ''; drawDigits();
      }, function () {
        $('pair-msg').textContent = "Can't reach the laptop.";
        code = ''; drawDigits();
      });
    }
  }

  function drawDigits() {
    var spans = $('digits').getElementsByTagName('span');
    for (var i = 0; i < spans.length; i++) spans[i].textContent = code.charAt(i);
  }

  // ---- layout -------------------------------------------------------------------------

  function cols() { return window.innerWidth > window.innerHeight ? 6 : 4; }

  function build() {
    var p = cfg.pages[page] || cfg.pages[0];
    var grid = $('grid');
    var c = cols();
    var cells = 0;
    grid.innerHTML = '';
    p.items.forEach(function (it, i) {
      var w = Math.min(it.w || 1, c), h = it.h || 1;
      cells += w * h;
      var el = document.createElement('div');
      el.style.gridColumn = 'span ' + w;
      el.style.gridRow = 'span ' + h;
      el.setAttribute('data-id', it.id);
      if (it.kind === 'button') {
        el.className = 'tile btn-tile' + (it.color === 'red' ? ' red' : '');
        var ic = ICONS[it.icon] ? '<div class="ic" data-icon="' + it.icon + '">' + svg(it.icon) + '</div>' : '<div class="glyph">' + esc(it.icon || '') + '</div>';
        el.innerHTML = ic + '<div class="label">' + esc(it.label || '') + '</div>';
        tappable(el, function () { press(it, el); });
      } else {
        widget(el, it, w, h);
      }
      grid.appendChild(el);
    });
    var rows = Math.max(4, Math.ceil(cells / c));
    var height = window.innerHeight - 64 - 28 - (rows - 1) * 12;
    grid.style.gridTemplateColumns = 'repeat(' + c + ', 1fr)';
    grid.style.gridAutoRows = Math.floor(height / rows) + 'px';
    grid.style.gridAutoFlow = 'row dense';
    drawTabs();
    paint();
  }

  function drawTabs() {
    var tabs = $('tabs');
    tabs.innerHTML = '';
    cfg.pages.forEach(function (p, i) {
      var t = document.createElement('div');
      t.className = 'tab' + (i === page ? ' sel' : '');
      t.textContent = p.name;
      tappable(t, function () { page = i; store('sidepad-page', String(i)); build(); });
      tabs.appendChild(t);
    });
    var sp = document.createElement('div'); sp.className = 'spacer'; tabs.appendChild(sp);
    var s = document.createElement('div'); s.className = 'status'; s.id = 'status'; tabs.appendChild(s);
    var g = document.createElement('div'); g.className = 'gear'; g.innerHTML = svg('gear');
    tappable(g, openSettings);
    tabs.appendChild(g);
  }

  // ---- buttons ------------------------------------------------------------------------

  function press(it, el) {
    if (it.builtin === 'media.playpause' && st && st.media) {
      st.media.playing = !st.media.playing; paint(); // show it right away
    }
    api('/api/press', { page: page, id: it.id }).then(function (r) {
      if (r._status === 401) return showPair();
      flash(el, r.ok ? 'ok' : 'err');
      setTimeout(poll, 250);
    }, function () { flash(el, 'err'); });
  }

  function flash(el, cls) {
    el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, 350);
  }

  // ---- widgets ------------------------------------------------------------------------

  function widget(el, it, w, h) {
    el.className = 'tile w-' + ({ clock: 'clock', nowplaying: 'media', system: 'system', weather: 'weather', timer: 'timer' }[it.widget] || 'x');
    if (it.widget === 'clock') {
      if (h < 2) el.className += ' small';
      el.innerHTML = '<div class="time"></div><div class="date"></div>';
    } else if (it.widget === 'nowplaying') {
      if (w <= 2 && h >= 2) el.className += ' tall';
      el.innerHTML = '<div class="art"></div><div class="meta"><div class="title"></div><div class="artist"></div><div class="player"></div></div>';
      tappable(el, function () { press({ id: '', builtin: 'media.playpause' }, el); });
    } else if (it.widget === 'system') {
      el.innerHTML = meter('cpu', 'CPU') + meter('mem', 'Memory') + meter('bat', 'Battery');
    } else if (it.widget === 'weather') {
      el.innerHTML = '<div class="temp"></div><div class="sky"></div>';
    } else if (it.widget === 'timer') {
      timerWidget(el);
    }
  }

  function meter(k, name) {
    return '<div class="meter" data-k="' + k + '"><div class="val">–</div><div class="bar"><i></i></div><div class="name">' + name + '</div></div>';
  }

  // Updates every widget and button state from the last /api/state.
  function paint() {
    var grid = $('grid');
    if (!grid || !cfg) return;
    var now = new Date(Date.now() + skew);
    each('.w-clock', function (el) {
      var h = now.getHours(), m = now.getMinutes();
      var ap = h < 12 ? 'AM' : 'PM';
      h = h % 12 || 12;
      el.querySelector('.time').innerHTML = h + ':' + (m < 10 ? '0' : '') + m + '<span class="ampm">' + ap + '</span>';
      el.querySelector('.date').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    });
    if (!st) return;
    var md = st.media;
    each('.w-media', function (el) {
      el.querySelector('.title').textContent = md ? (md.title || 'Unknown') : 'Nothing playing';
      el.querySelector('.artist').textContent = md ? md.artist : 'Start music on the laptop';
      el.querySelector('.player').textContent = md ? md.player + (md.playing ? '' : ' · paused') : '';
      var art = el.querySelector('.art');
      var url = md && md.art ? md.art : '';
      if (url.charAt(0) === '/' && token) url += '&t=' + encodeURIComponent(token);
      if (art.getAttribute('data-url') !== url) {
        art.setAttribute('data-url', url);
        art.style.backgroundImage = url ? 'url("' + url + '")' : '';
      }
    });
    each('.w-system', function (el) {
      setMeter(el, 'cpu', st.cpu);
      setMeter(el, 'mem', st.mem);
      setMeter(el, 'bat', st.battery ? st.battery.level : null, st.battery && st.battery.charging ? '⚡' : '');
    });
    each('.w-weather', function (el) {
      var w = st.weather;
      el.querySelector('.temp').textContent = w ? w.temp + '°' : '–';
      el.querySelector('.sky').textContent = w ? w.sky + ' · ' + w.hi + '/' + w.lo : (cfg.weather ? 'Loading…' : 'No location set');
    });
    var p = cfg.pages[page];
    p.items.forEach(function (it) {
      if (it.kind !== 'button') return;
      var el = grid.querySelector('[data-id="' + it.id + '"]');
      if (!el) return;
      var b = it.builtin;
      if (b === 'media.playpause') {
        var playing = md && md.playing;
        setIcon(el, playing ? 'pause' : 'play');
      } else if (b === 'volume.mute') {
        el.classList.toggle('on', !!st.volume.muted);
        el.querySelector('.label').textContent = st.volume.muted ? 'Muted' : it.label;
      } else if (b === 'volume.up' || b === 'volume.down') {
        if (st.volume.level != null) el.querySelector('.label').textContent = (b === 'volume.up' ? 'Louder' : 'Quieter') + ' · ' + st.volume.level + '%';
      } else if (b === 'mic.mute') {
        var off = !!st.mic.muted;
        el.classList.toggle('alert', off);
        setIcon(el, off ? 'micoff' : 'mic');
        el.querySelector('.label').textContent = off ? 'Mic muted' : 'Mic live';
      }
    });
  }

  function setMeter(el, k, v, extra) {
    var m = el.querySelector('[data-k="' + k + '"]');
    if (!m) return;
    m.querySelector('.val').textContent = v == null ? '–' : (extra || '') + v + '%';
    m.querySelector('.bar i').style.width = (v || 0) + '%';
  }

  function each(sel, fn) {
    var list = $('grid').querySelectorAll(sel);
    for (var i = 0; i < list.length; i++) fn(list[i]);
  }

  // ---- focus timer --------------------------------------------------------------------

  var timer = JSON.parse(store('sidepad-timer') || 'null') || { mins: 25, end: 0, left: 25 * 60000, phase: 'Focus' };

  function saveTimer() { store('sidepad-timer', JSON.stringify(timer)); }

  function timerWidget(el) {
    var presets = [[5, 'Break'], [15, 'Focus'], [25, 'Focus'], [50, 'Deep work']];
    var chips = presets.map(function (p) {
      return '<div class="chip" data-m="' + p[0] + '" data-p="' + p[1] + '">' + p[0] + ' min</div>';
    }).join('');
    el.innerHTML = '<div class="phase"></div><div class="left"></div><div class="chips">' + chips + '</div>' +
      '<div class="ctl"><button class="btn primary" data-a="go"></button><button class="btn" data-a="reset">Reset</button></div>';
    var cs = el.querySelectorAll('.chip');
    for (var i = 0; i < cs.length; i++) (function (c) {
      tappable(c, function () {
        timer = { mins: +c.getAttribute('data-m'), end: 0, left: c.getAttribute('data-m') * 60000, phase: c.getAttribute('data-p') };
        saveTimer(); drawTimer();
      });
    })(cs[i]);
    tappable(el.querySelector('[data-a="go"]'), function () {
      if (timer.end) { timer.left = Math.max(0, timer.end - Date.now()); timer.end = 0; }
      else { if (timer.left <= 0) timer.left = timer.mins * 60000; timer.end = Date.now() + timer.left; }
      timer.rang = false;
      saveTimer(); drawTimer();
    });
    tappable(el.querySelector('[data-a="reset"]'), function () {
      timer.end = 0; timer.left = timer.mins * 60000; timer.rang = false; saveTimer(); drawTimer();
    });
    drawTimer();
  }

  function drawTimer() {
    var el = $('grid').querySelector('.w-timer');
    var left = timer.end ? timer.end - Date.now() : timer.left;
    if (timer.end && left <= 0) {
      timer.end = 0; timer.left = 0;
      if (!timer.rang) { timer.rang = true; ring(); }
      saveTimer();
      left = 0;
    }
    if (!el) return;
    var s = Math.ceil(Math.max(0, left) / 1000);
    el.querySelector('.left').textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
    el.querySelector('.phase').textContent = s === 0 && timer.rang ? 'Done' : timer.phase;
    el.querySelector('[data-a="go"]').textContent = timer.end ? 'Pause' : (left > 0 && left < timer.mins * 60000 ? 'Resume' : 'Start');
    el.classList.toggle('done', s === 0 && !!timer.rang);
    var cs = el.querySelectorAll('.chip');
    for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('sel', +cs[i].getAttribute('data-m') === timer.mins);
  }

  // iOS only plays sound after a touch has unlocked the audio context.
  var audio = null;
  function unlockAudio() {
    if (audio) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio = new AC();
    var b = audio.createBuffer(1, 1, 22050), s = audio.createBufferSource();
    s.buffer = b; s.connect(audio.destination); s.start(0);
  }
  function ring() {
    if (!audio) return;
    [0, 0.35, 0.7].forEach(function (t) {
      var o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
      var at = audio.currentTime + t;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      o.start(at); o.stop(at + 0.32);
    });
  }

  // ---- settings -----------------------------------------------------------------------

  function setTheme(t) {
    document.body.className = 'theme-' + t;
    store('sidepad-theme', t);
  }

  function openSettings() {
    var box = $('themes');
    box.innerHTML = '';
    var cur = store('sidepad-theme') || cfg.theme;
    THEMES.forEach(function (t) {
      var c = document.createElement('div');
      c.className = 'chip' + (t === cur ? ' sel' : '');
      c.textContent = t.charAt(0).toUpperCase() + t.slice(1);
      tappable(c, function () { setTheme(t); openSettings(); });
      box.appendChild(c);
    });
    $('settings').classList.remove('hidden');
  }
  tappable($('close-settings'), function () { $('settings').classList.add('hidden'); });
  tappable($('reload'), function () { location.reload(); });

  // ---- polling ------------------------------------------------------------------------

  function poll() {
    api('/api/state').then(function (r) {
      if (r._status === 401) return showPair();
      failures = 0;
      $('offline').classList.add('hidden');
      st = r;
      skew = r.now - Date.now();
      paint();
    }, function () {
      if (++failures >= 2) $('offline').classList.remove('hidden');
    });
  }

  function startPolling() {
    stopPolling();
    poll();
    pollTimer = setInterval(poll, 2000);
  }
  function stopPolling() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }

  setInterval(function () { if (cfg) { paint(); drawTimer(); } }, 1000);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopPolling(); else if (cfg) startPolling();
  });

  window.addEventListener('resize', function () {
    if (cfg) setTimeout(build, 300); // iOS reports the new size a moment after rotating
  });

  function start() {
    $('pair').classList.add('hidden');
    api('/api/config').then(function (r) {
      if (r._status === 401) return showPair();
      cfg = r;
      document.title = cfg.title;
      setTheme(store('sidepad-theme') || cfg.theme || 'dots');
      page = Math.min(+(store('sidepad-page') || 0), cfg.pages.length - 1);
      $('pad').classList.remove('hidden');
      build();
      startPolling();
    }, function () {
      $('offline').classList.remove('hidden');
      setTimeout(start, 3000);
    });
  }

  setTheme(store('sidepad-theme') || 'dots');
  api('/api/status').then(function (r) {
    if (r.paired) start(); else showPair();
  }, function () {
    $('offline').classList.remove('hidden');
    setTimeout(function () { location.reload(); }, 3000);
  });
})();
