(function () {
  var KM = RI.KM;
  var VOLS = RI.VOLS;
  var INDEX = RI.INDEX;   /* chapter number -> title (small, loads first) */
  var PACKS = {};
  var CACHE = {};       /* chapters already fetched */
  var LIB = 'library/';
  var root = document.documentElement;
  var items = document.querySelectorAll('[data-t]');
  Array.prototype.forEach.call(items, function (el) { el.setAttribute('data-en', el.textContent); });

  function remember(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function recall(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }

  var themeBtn = document.getElementById('themeBtn');
  var lang = 'en';
  function setLang(next) {
    lang = next === 'km' ? 'km' : 'en';
    var km = lang === 'km';
    root.setAttribute('lang', lang);
    Array.prototype.forEach.call(items, function (el) {
      var key = el.getAttribute('data-t');
      el.textContent = km && KM[key] ? KM[key] : el.getAttribute('data-en');
    });
    remember('ri-lang', lang);
  }

  /* popup menus: only one is open at a time */
  var menus = [];
  function closeMenus(except) {
    menus.forEach(function (m) {
      if (m !== except && !m.menu.hidden) { m.menu.hidden = true; m.btn.setAttribute('aria-expanded', 'false'); }
    });
  }
  function bindMenu(btn, menu) {
    var m = { btn: btn, menu: menu };
    menus.push(m);
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = menu.hidden;
      closeMenus(m);
      menu.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });
  }
  document.addEventListener('click', function (e) {
    menus.forEach(function (m) { if (!m.menu.hidden && !m.menu.contains(e.target)) { closeMenus(null); } });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMenus(null); } });

  /* edition: picks the reading language and switches the page language with it */
  var edBtn = document.getElementById('edBtn');
  var edMenu = document.getElementById('edMenu');
  var edNow = document.getElementById('edNow');
  var edOpts = edMenu.querySelectorAll('[data-ed]');
  function setEdition(ed) {
    ed = ed === 'km' ? 'km' : 'en';
    Array.prototype.forEach.call(edOpts, function (o) { o.setAttribute('aria-checked', String(o.getAttribute('data-ed') === ed)); });
    setLang(ed);
    curEd = ed;
    updateNoKm();
    edNow.textContent = ed === 'km' ? 'ខ្មែរ (ការបកប្រែ)' : 'English (Translation)';
    edNow.setAttribute('lang', ed);
    remember('ri-edition', ed);
  }
  bindMenu(edBtn, edMenu);
  Array.prototype.forEach.call(edOpts, function (o) {
    o.addEventListener('click', function () { setEdition(o.getAttribute('data-ed')); closeMenus(null); });
  });

  /* theme: auto cycles the four seasons; the others lock the header scene and restyle the whole site */
  var thMenu = document.getElementById('thMenu');
  var thOpts = thMenu.querySelectorAll('[data-th]');
  var IDX = { spring: 0, summer: 1, autumn: 2, winter: 3, morning: 4, night: 5 };
  var theme = 'auto';
  function setTheme(next) {
    if (next !== 'auto' && !(next in IDX)) { next = 'auto'; }
    theme = next;
    if (next === 'night') { root.setAttribute('data-mode', 'black'); } else { root.removeAttribute('data-mode'); }
    if (next === 'auto' || next === 'night') { root.removeAttribute('data-season'); } else { root.setAttribute('data-season', next); }
    Array.prototype.forEach.call(thOpts, function (o) { o.setAttribute('aria-checked', String(o.getAttribute('data-th') === next)); });
    themeBtn.setAttribute('aria-label', 'Theme: ' + next);
    remember('ri-theme', next);
    refreshScenes();
  }
  bindMenu(themeBtn, thMenu);
  Array.prototype.forEach.call(thOpts, function (o) {
    o.addEventListener('click', function () { setTheme(o.getAttribute('data-th')); closeMenus(null); });
  });

  /* pixel scenes: the header, plus a small one inside each bordered button */
  var PAL = [
    { top: [223,241,234], bot: [247,233,238], mtn: [176,204,192], orb: [255,247,224], oy: 0.36, mist: [255,255,255], gnd: [168,216,160], crown: [244,182,200], trunk: [138,106,74], part: [240,143,176], wall: [240,232,222], roof: [176,84,100] },
    { top: [214,236,247], bot: [238,248,232], mtn: [160,198,182], orb: [255,240,168], oy: 0.36, mist: [255,255,255], gnd: [108,192,112], crown: [79,174,90],  trunk: [122,90,58],  part: [242,212,74],  wall: [238,236,226], roof: [60,110,96] },
    { top: [245,223,196], bot: [251,239,220], mtn: [206,174,140], orb: [255,226,160], oy: 0.36, mist: [255,250,240], gnd: [217,164,91],  crown: [224,138,60], trunk: [122,90,58],  part: [200,80,42],   wall: [240,226,206], roof: [150,70,40] },
    { top: [221,230,243], bot: [241,245,251], mtn: [176,192,214], orb: [255,255,255], oy: 0.36, mist: [255,255,255], gnd: [244,248,252], crown: [219,230,242], trunk: [122,106,90], part: [132,160,200], wall: [246,246,250], roof: [110,130,160] },
    { top: [196,222,244], bot: [255,226,190], mtn: [190,190,208], orb: [255,214,120], oy: 0.66, mist: [255,240,220], gnd: [160,206,140], crown: [120,180,110], trunk: [122,90,58],  part: [255,236,170], wall: [244,232,214], roof: [170,84,70] },
    { top: [6,10,22],    bot: [20,30,52],    mtn: [30,44,72],    orb: [230,236,250], oy: 0.34, mist: [120,150,200], gnd: [28,50,44],    crown: [28,70,64],   trunk: [60,50,40],   part: [150,240,210], wall: [58,68,96],    roof: [110,56,72] }
  ];
  var S = 2, tick = 0, cur = 0, prev = 0, fade = 1;
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) {
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }
  function rgb(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function shade(c, n) { return mix(c, [Math.round(c[0] * 0.45), Math.round(c[1] * 0.45), Math.round(c[2] * 0.5)], n); }
  function wrapX(v, m) { return v - Math.floor(v / m) * m; }
  function ridge(x, f1, f2, f3, base, amp) {
    return base - amp * (0.5 + 0.28 * Math.sin(x * f1) + 0.14 * Math.sin(x * f2 + 1.3) + 0.08 * Math.sin(x * f3 + 2.1));
  }
  function targetIdx() { return theme === 'auto' ? (Math.floor(tick / 60) & 3) : IDX[theme]; }
  function advance() {
    var tg = targetIdx();
    if (tg !== cur) { prev = cur; cur = tg; fade = 0; } else if (fade < 1) { fade = Math.min(1, fade + 0.2); }
  }

  function makeScene(cv, kind, fixed) {
    var mini = kind === 1, card = kind === 2;
    var ctx = cv.getContext('2d');
    var W = 0, H = 0, parts = [], stars = [], wind = 0;
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) { return false; }
      W = Math.ceil(w / S); H = Math.ceil(h / S);
      cv.width = W; cv.height = H;
      parts = []; stars = [];
      var n = Math.max(mini || card ? 3 : 8, Math.round(W / (mini || card ? 10 : 12)));
      var i;
      for (i = 0; i < n; i++) {
        parts.push({ x: Math.random() * W, y: Math.random() * H, p: Math.random() * 6.28, v: 0.25 + Math.random() * 0.4 });
      }
      var ns = mini ? 5 : (card ? 10 : 22);
      for (i = 0; i < ns; i++) {
        stars.push({ x: Math.floor(Math.random() * W), y: Math.floor(Math.random() * H * 0.5), o: i * 3 });
      }
      return true;
    }
    function R(x, y, w, h) { ctx.fillRect(x, y, w, h); }

    function castle(A, B, t, night, gy) {
      var cx = Math.floor(W * 0.64);
      var y0 = Math.floor(ridge(cx + 40, 0.07, 0.19, 0.41, gy, gy * 0.55));
      var base = Math.max(y0, 15);
      var wall = mix(A.wall, B.wall, t), roof = mix(A.roof, B.roof, t);
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = mix(A.mtn, B.mtn, t);
      R(cx - 7, base, 15, gy - base);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = wall;
      R(cx - 6, base - 1, 13, 2);
      R(cx - 4, base - 4, 9, 3);
      R(cx - 3, base - 8, 7, 3);
      R(cx - 2, base - 11, 5, 2);
      ctx.fillStyle = roof;
      R(cx - 6, base - 5, 13, 1); R(cx - 7, base - 6, 1, 1); R(cx + 7, base - 6, 1, 1);
      R(cx - 5, base - 9, 11, 1); R(cx - 6, base - 10, 1, 1); R(cx + 6, base - 10, 1, 1);
      R(cx - 4, base - 12, 9, 1); R(cx - 5, base - 13, 1, 1); R(cx + 5, base - 13, 1, 1);
      R(cx, base - 16, 1, 4);
      if (((tick >> 1) & 1) === 0) { R(cx + 1, base - 16, 2, 1); } else { R(cx + 1, base - 15, 2, 1); }
      if (night > 0.02) {
        ctx.globalAlpha = night;
        ctx.fillStyle = 'rgb(255,214,110)';
        R(cx - 2, base - 3, 1, 1); R(cx + 2, base - 3, 1, 1);
        R(cx, base - 7, 1, 1); R(cx, base - 10, 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    function village(A, B, t, night, gy) {
      var spots = [0.2, 0.235, 0.265, 0.8, 0.835];
      var wall = mix(A.wall, B.wall, t), roof = mix(A.roof, B.roof, t), door = mix(A.trunk, B.trunk, t);
      for (var i = 0; i < spots.length; i++) {
        var hx = Math.floor(W * spots[i]);
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = wall; R(hx, gy - 3, 5, 3);
        ctx.fillStyle = roof; R(hx - 1, gy - 4, 7, 1); R(hx, gy - 5, 5, 1); R(hx + 1, gy - 6, 3, 1);
        ctx.fillStyle = door; R(hx + 2, gy - 2, 1, 2);
        if (night > 0.02) { ctx.globalAlpha = night; ctx.fillStyle = 'rgb(255,214,110)'; R(hx + 1, gy - 2, 1, 1); R(hx + 4, gy - 2, 1, 1); }
        if (i === 1 || i === 3) {
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = mix(A.mist, B.mist, t);
          for (var k = 0; k < 3; k++) { R(hx + 4 + Math.round(Math.sin(tick * 0.25 + k) + k * 0.5 + wind * k * 0.7), gy - 8 - k * 2, 1, 1); }
        }
      }
      ctx.globalAlpha = 1;
    }

    function pond(idx, a, gy) {
      var x0 = Math.floor(W * 0.5), pw = Math.floor(W * 0.1), x, i;
      var wc = [[150,200,220],[90,170,200],[120,170,190],[200,225,245],[150,190,220],[20,40,70]][idx];
      ctx.globalAlpha = a;
      ctx.fillStyle = rgb(wc); R(x0, gy, pw, H - gy);
      ctx.fillStyle = idx === 5 ? 'rgb(230,236,250)' : 'rgb(255,255,255)';
      for (x = x0; x < x0 + pw; x++) { if ((((tick >> 1) + x * 5) & 15) === 0) { R(x, gy + 1, 1, 1); } }
      if (idx === 0) {
        ctx.fillStyle = 'rgb(250,190,210)';
        for (i = 0; i < 6; i++) { R(x0 + 3 + i * 11, gy + (i & 1), 1, 1); }
      } else if (idx === 1) {
        ctx.fillStyle = 'rgb(60,140,80)';
        R(x0 + 6, gy + 1, 3, 1); R(x0 + 24, gy, 3, 1); R(x0 + 44, gy + 1, 3, 1);
        ctx.fillStyle = 'rgb(255,150,190)';
        R(x0 + 7, gy, 1, 1); R(x0 + 25, gy - 1, 1, 1); R(x0 + 45, gy, 1, 1);
      } else if (idx === 2) {
        ctx.fillStyle = 'rgb(224,120,50)';
        for (i = 0; i < 5; i++) { R(x0 + 4 + i * 13, gy + (i & 1), 1, 1); }
      } else if (idx === 3) {
        ctx.fillStyle = 'rgb(255,255,255)';
        R(x0 + 5, gy + 1, 6, 1); R(x0 + 30, gy, 1, 2); R(x0 + 40, gy + 1, 8, 1);
      } else if (idx === 5) {
        ctx.globalAlpha = a * 0.6; ctx.fillStyle = 'rgb(230,236,250)';
        R(x0 + (pw >> 1) - 1 - ((tick >> 1) & 1), gy + 1, 3 + (((tick >> 1) & 1) * 2), 1);
      }
      ctx.globalAlpha = 1;
    }

    /* village furniture shared by every theme: fence, well, signpost, lanterns, bamboo, rocks */
    function props(night, gy) {
      var x, k;
      var wood = shade([120,90,60], night), stone = shade([150,150,160], night), bam = shade([90,150,90], night);
      ctx.globalAlpha = 0.95;
      var fx0 = Math.floor(W * 0.3), fx1 = Math.floor(W * 0.335);
      ctx.fillStyle = wood;
      for (x = fx0; x <= fx1; x += 3) { R(x, gy - 3, 1, 3); }
      R(fx0, gy - 2, fx1 - fx0 + 1, 1);
      var wx = Math.floor(W * 0.345);
      ctx.fillStyle = stone; R(wx, gy - 2, 4, 2);
      ctx.fillStyle = wood; R(wx, gy - 5, 1, 3); R(wx + 3, gy - 5, 1, 3); R(wx - 1, gy - 6, 6, 1);
      var sp = Math.floor(W * 0.4);
      R(sp, gy - 5, 1, 5); R(sp - 1, gy - 5, 4, 2);
      var lp = [0.46, 0.9];
      for (k = 0; k < 2; k++) {
        var lx = Math.floor(W * lp[k]);
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = wood; R(lx, gy - 7, 1, 7); R(lx - 1, gy - 10, 3, 1);
        ctx.fillStyle = night > 0.5 ? 'rgb(255,200,90)' : 'rgb(200,60,50)'; R(lx - 1, gy - 9, 3, 2);
        if (night > 0.02) {
          ctx.globalAlpha = 0.28 * night; ctx.fillStyle = 'rgb(255,210,110)';
          for (var dy = -5; dy <= 5; dy++) { for (var dx = -5; dx <= 5; dx++) { if (dx * dx + dy * dy <= 25 && ((dx + dy) & 1) === 0) { R(lx + dx, gy - 8 + dy, 1, 1); } } }
        }
      }
      var bp = [0.1, 0.95, 0.965];
      for (k = 0; k < 3; k++) {
        var bx = Math.floor(W * bp[k]), bh = 9 + k;
        var sw = Math.round(wind * 0.8 * Math.sin(tick * 0.15 + bx));
        ctx.globalAlpha = 0.95; ctx.fillStyle = bam; R(bx, gy - bh, 1, bh);
        R(bx - 1 + sw, gy - bh, 1, 1); R(bx + 1 + sw, gy - bh + 1, 1, 1); R(bx - 1 + sw, gy - bh + 3, 1, 1);
      }
      var rk = [0.7, 0.38];
      for (k = 0; k < 2; k++) {
        var rx = Math.floor(W * rk[k]);
        ctx.fillStyle = stone; R(rx, gy - 1, 4, 1); R(rx + 1, gy - 2, 2, 1);
      }
      ctx.globalAlpha = 1;
    }

    /* seasonal ground objects: flowers, sunflowers, fallen leaves, snowmen and more */
    function decor(idx, a, gy) {
      var i, x, k, c;
      ctx.globalAlpha = a;
      if (idx === 0) {
        var fc = [[255,150,190],[255,230,120],[255,255,255],[200,160,255]];
        for (i = 0; 6 + i * 11 < W - 4; i++) {
          x = 6 + i * 11 + (i * 5 - Math.floor(i * 5 / 7) * 7);
          c = fc[i & 3];
          ctx.fillStyle = 'rgb(80,160,90)'; R(x, gy - 1, 1, 1);
          ctx.fillStyle = rgb(c); R(x, gy - 2, 1, 1);
          if (i & 1) { R(x - 1, gy - 2, 1, 1); R(x + 1, gy - 2, 1, 1); }
        }
        ctx.fillStyle = 'rgb(250,190,210)';
        for (i = 0; i < W; i += 6) { R(i + (i & 3), gy + ((i >> 2) & 1), 1, 1); }
      } else if (idx === 1) {
        for (i = 0; i * 4 < W; i++) {
          ctx.fillStyle = (i & 1) ? 'rgb(70,150,80)' : 'rgb(100,180,100)';
          R(i * 4 + (i & 1), gy - 1 - (i & 1), 1, 2 + (i & 1));
        }
        var sf = [0.05, 0.13, 0.72, 0.86, 0.93];
        for (i = 0; i < sf.length; i++) {
          x = Math.floor(W * sf[i]);
          ctx.fillStyle = 'rgb(60,130,70)'; R(x, gy - 4, 1, 4);
          ctx.fillStyle = 'rgb(250,205,40)'; R(x - 1, gy - 6, 3, 2);
          ctx.fillStyle = 'rgb(110,70,30)'; R(x, gy - 5, 1, 1);
        }
      } else if (idx === 2) {
        var lcol = [[200,80,42],[224,138,60],[232,180,70],[170,60,40]];
        var pl = [0.07, 0.17, 0.31, 0.38, 0.53, 0.73, 0.88];
        for (i = 0; i < pl.length; i++) {
          x = Math.floor(W * pl[i]);
          ctx.fillStyle = rgb(lcol[i & 3]); R(x - 2, gy - 1, 5, 1); R(x - 1, gy - 2, 3, 1);
          ctx.fillStyle = rgb(lcol[(i + 1) & 3]); R(x, gy - 3, 1, 1); R(x - 2, gy, 1, 1); R(x + 2, gy, 1, 1);
        }
        for (i = 0; i < W; i += 5) { ctx.fillStyle = rgb(lcol[(i >> 2) & 3]); R(i + (i & 3), gy + ((i >> 2) & 1), 1, 1); }
        if (!card) {
          for (k = 0; k < 2; k++) {
            x = Math.floor(W * (0.285 + k * 0.012));
            ctx.fillStyle = 'rgb(228,120,30)'; R(x, gy - 2, 3, 2);
            ctx.fillStyle = 'rgb(80,130,60)'; R(x + 1, gy - 3, 1, 1);
          }
          var hs = [0.15, 0.76];
          for (k = 0; k < 2; k++) {
            x = Math.floor(W * hs[k]);
            ctx.fillStyle = 'rgb(230,196,100)'; R(x - 2, gy - 2, 5, 2); R(x - 1, gy - 3, 3, 1);
          }
        }
      } else if (idx === 3) {
        var pp = [0.06, 0.12, 0.43, 0.72, 0.78, 0.92];
        for (i = 0; i < pp.length; i++) {
          x = Math.floor(W * pp[i]);
          ctx.fillStyle = 'rgb(90,66,50)'; R(x, gy - 2, 1, 2);
          ctx.fillStyle = 'rgb(46,86,78)'; R(x - 2, gy - 4, 5, 2); R(x - 1, gy - 6, 3, 2); R(x, gy - 7, 1, 1);
          ctx.fillStyle = 'rgb(250,252,255)'; R(x - 2, gy - 4, 5, 1); R(x - 1, gy - 6, 3, 1); R(x, gy - 7, 1, 1);
        }
        if (!card) {
          var sm = [0.287, 0.675];
          for (k = 0; k < 2; k++) {
            x = Math.floor(W * sm[k]);
            ctx.fillStyle = 'rgb(250,252,255)'; R(x - 1, gy - 2, 4, 2); R(x, gy - 4, 2, 2); R(x, gy - 5, 2, 1);
            ctx.fillStyle = 'rgb(200,60,50)'; R(x, gy - 4, 2, 1);
            ctx.fillStyle = 'rgb(240,130,40)'; R(x + 2, gy - 5, 1, 1);
            ctx.fillStyle = 'rgb(40,40,50)'; R(x, gy - 5, 1, 1);
          }
          var spots = [0.2, 0.235, 0.265, 0.8, 0.835];
          ctx.fillStyle = 'rgb(250,252,255)';
          for (k = 0; k < spots.length; k++) {
            x = Math.floor(W * spots[k]);
            R(x + 1, gy - 7, 3, 1); R(x + 1, gy - 6, 3, 1); R(x - 1, gy - 4, 1, 1); R(x + 5, gy - 4, 1, 1);
          }
        }
      } else if (idx === 4) {
        ctx.fillStyle = 'rgb(110,190,110)';
        for (i = 0; i * 13 + 5 < W; i++) { x = 5 + i * 13; R(x, gy - 1, 1, 1); R(x + 1, gy - 2, 1, 2); }
        if (!card) {
          var hm = [0.15, 0.76];
          for (k = 0; k < 2; k++) {
            x = Math.floor(W * hm[k]);
            ctx.fillStyle = 'rgb(230,196,100)'; R(x - 2, gy - 2, 5, 2); R(x - 1, gy - 3, 3, 1);
          }
        }
      } else if (idx === 5 && !card) {
        x = Math.floor(W * 0.29);
        var fl = (tick >> 1) & 1;
        ctx.globalAlpha = a * 0.22; ctx.fillStyle = 'rgb(255,170,70)';
        for (var dy = -5; dy <= 5; dy++) { for (var dx = -6; dx <= 6; dx++) { if (dx * dx + dy * dy <= 30 && ((dx + dy) & 1) === 0) { R(x + dx, gy - 2 + dy, 1, 1); } } }
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgb(90,60,40)'; R(x - 1, gy - 1, 3, 1);
        ctx.fillStyle = 'rgb(240,110,30)'; R(x, gy - 2 - fl, 1, 1 + fl);
        if (fl) { ctx.fillStyle = 'rgb(255,220,90)'; R(x, gy - 3, 1, 1); }
        ctx.fillStyle = 'rgb(255,200,90)'; R(x + (tick & 3) - 1, gy - 5 - ((tick >> 1) & 3), 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    function walkers(A, B, t, night, gy) {
      var zones = [[0.19, 0.3], [0.79, 0.87]];
      var robe = mix(A.roof, B.roof, t);
      for (var z = 0; z < 4; z++) {
        var zn = zones[z & 1];
        var wx = Math.floor(W * (zn[0] + (zn[1] - zn[0]) * (0.5 + 0.5 * Math.sin(tick * 0.02 + z * 2.1))));
        var step = ((tick >> 1) + z) & 1;
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = robe; R(wx, gy - 2 + step, 1, 2 - step);
        ctx.fillStyle = 'rgb(230,190,150)'; R(wx, gy - 3 + step, 1, 1);
        if (night > 0.02) { ctx.globalAlpha = night; ctx.fillStyle = 'rgb(255,214,110)'; R(wx + 1, gy - 2, 1, 1); }
      }
      ctx.globalAlpha = 1;
    }

    function skyFx(idx, a) {
      if (idx !== 5) { return; }
      var x;
      /* aurora ribbons and an occasional shooting star */
      for (x = 0; x < W; x++) {
        var ay = 2 + Math.round(Math.sin(x * 0.05 + tick * 0.03) * 2 + Math.sin(x * 0.13 - tick * 0.02));
        ctx.globalAlpha = 0.11 * a;
        ctx.fillStyle = x * 2 < W ? 'rgb(90,230,170)' : 'rgb(150,120,240)';
        R(x, ay, 1, 4);
        ctx.globalAlpha = 0.07 * a;
        R(x, ay + 4, 1, 3);
      }
      var ph = wrapX(tick, 170);
      if (ph < 10) {
        var sx = Math.floor(W * 0.8 - ph * 5), sy = 2 + ph;
        ctx.fillStyle = 'rgb(240,245,255)';
        for (var k = 0; k < 5; k++) { ctx.globalAlpha = a * (1 - k / 5); R(sx + k * 2, sy - k, 1, 1); }
      }
      ctx.globalAlpha = 1;
    }

    function groundFx(idx, a, gy, ox, oy) {
      var x, k;
      if (idx === 0) {
        ctx.fillStyle = 'rgb(255,200,222)'; ctx.globalAlpha = 0.09 * a; R(0, gy - 9, W, 7);
      } else if (idx === 1) {
        ctx.fillStyle = 'rgb(255,255,255)';
        for (x = 0; x < W; x += 2) {
          if (Math.sin(x * 0.3 + tick * 0.4) > 0.55) { ctx.globalAlpha = 0.22 * a; R(x, gy - 6 + Math.round(Math.sin(tick * 0.2 + x * 0.1)), 1, 1); }
        }
      } else if (idx === 2) {
        ctx.fillStyle = 'rgb(255,200,120)'; ctx.globalAlpha = 0.09 * a; R(0, gy - 10, W, 8);
        ctx.globalAlpha = 0.07 * a; R(0, gy - 16, W, 6);
      } else if (idx === 3) {
        ctx.fillStyle = 'rgb(220,232,248)'; ctx.globalAlpha = 0.24 * a; R(0, gy - 9, W, 8);
        ctx.fillStyle = 'rgb(255,255,255)';
        for (x = 0; x < W; x += 7) {
          if ((((tick >> 1) + x * 3) & 15) === 0) { ctx.globalAlpha = 0.95 * a; R(x + (x & 3), gy + 1, 1, 1); }
        }
      } else if (idx === 4) {
        /* sunrise rays, dew and valley fog */
        ctx.fillStyle = 'rgb(255,232,170)';
        for (k = 0; k < 7; k++) {
          var ang = -0.25 - k * 0.45;
          ctx.globalAlpha = (0.10 + 0.05 * Math.sin(tick * 0.05 + k)) * a;
          for (var d = 7; d < W * 0.6; d += 3) {
            var px = Math.floor(ox + Math.cos(ang) * d), py = Math.floor(oy + Math.sin(ang) * d * 0.5);
            if (py < 0) { break; }
            if (px >= 0 && px < W) { R(px, py, 1, 1); }
          }
        }
        ctx.fillStyle = 'rgb(255,255,255)';
        for (x = 0; x < W; x += 9) {
          if ((((tick >> 1) + x) & 15) === 0) { ctx.globalAlpha = 0.9 * a; R(x + (x & 3), gy - 1, 1, 1); }
        }
        ctx.fillStyle = 'rgb(255,240,220)'; ctx.globalAlpha = 0.12 * a; R(0, gy - 8, W, 6);
      } else if (idx === 5) {
        ctx.fillStyle = 'rgb(120,150,200)'; ctx.globalAlpha = 0.08 * a; R(0, gy - 8, W, 6);
      }
      ctx.globalAlpha = 1;
    }

    function flock(n, spread, col, a, gy) {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85 * a;
      for (var i = 0; i < n; i++) {
        var bx = Math.floor(wrapX(tick * 0.9 + i * spread, W + 40)) - 20;
        var by = Math.floor(gy * 0.3 + Math.sin(tick * 0.1 + i * 2) * 2 + i * 2);
        if (((tick >> 1) + i) & 1) { R(bx - 1, by, 1, 1); R(bx + 1, by, 1, 1); R(bx, by + 1, 1, 1); }
        else { R(bx - 1, by + 1, 1, 1); R(bx + 1, by + 1, 1, 1); R(bx, by, 1, 1); }
      }
    }

    /* every theme has its own animals */
    function fauna(idx, a, gy) {
      var i, k;
      ctx.globalAlpha = a;
      if (idx === 0) {
        var bc = ['rgb(255,160,195)', 'rgb(255,230,140)', 'rgb(255,255,255)', 'rgb(190,160,255)'];
        for (i = 0; i < 4; i++) {
          var bx = Math.floor(W * (0.12 + i * 0.24) + Math.sin(tick * 0.07 + i * 2) * 10 + Math.sin(tick * 0.031 + i) * 6);
          var by = Math.floor(gy * 0.62 + Math.sin(tick * 0.11 + i * 1.3) * 4 - (i & 1) * 3);
          ctx.fillStyle = bc[i];
          if (((tick >> 1) + i) & 1) { R(bx - 1, by - 1, 1, 2); R(bx + 1, by - 1, 1, 2); } else { R(bx - 1, by, 1, 1); R(bx + 1, by, 1, 1); }
          ctx.fillStyle = 'rgb(70,50,50)'; R(bx, by, 1, 1);
        }
      } else if (idx === 1) {
        for (i = 0; i < 3; i++) {
          var dx = Math.floor(W * (0.3 + i * 0.22) + Math.sin(tick * 0.06 + i * 2.3) * 14 * Math.cos(tick * 0.017 + i));
          var dy = Math.floor(gy * 0.6 + Math.sin(tick * 0.09 + i * 1.7) * 4);
          ctx.fillStyle = 'rgb(30,150,180)'; R(dx, dy, 4, 1);
          ctx.fillStyle = 'rgb(240,250,255)';
          if ((tick + i) & 1) { R(dx + 1, dy - 1, 2, 1); } else { R(dx + 1, dy + 1, 2, 1); }
        }
        for (i = 0; i < 2; i++) {
          var ex = Math.floor(wrapX(tick * 0.35 + i * W * 0.45, W + 40)) - 20;
          var ey = Math.floor(gy * 0.26 + Math.sin(tick * 0.04 + i) * 2 + i * 3);
          ctx.fillStyle = 'rgb(120,135,150)'; R(ex + 1, ey + 1, 2, 1);
          ctx.fillStyle = 'rgb(252,252,248)'; R(ex, ey, 4, 1); R(ex + 4, ey - 1, 1, 1);
          if (((tick >> 2) + i) & 1) { R(ex + 1, ey - 2, 2, 1); } else { R(ex + 1, ey + 1, 2, 1); }
        }
      } else if (idx === 2) {
        var gx0 = Math.floor(wrapX(tick * 0.5, W + 80)) - 40, gy0 = Math.floor(gy * 0.3);
        ctx.fillStyle = 'rgb(70,58,52)';
        for (k = 0; k < 7; k++) {
          var side = (k & 1) ? 1 : -1, rank = (k + 1) >> 1;
          if (k === 0) { rank = 0; side = 0; }
          var gx1 = gx0 - rank * 4, gy1 = gy0 + side * rank * 2 + Math.round(Math.sin(tick * 0.15 + k) * 0.6);
          if (((tick >> 1) + k) & 1) { R(gx1 - 1, gy1 - 1, 1, 1); R(gx1 + 1, gy1 - 1, 1, 1); R(gx1, gy1, 1, 1); }
          else { R(gx1 - 1, gy1 + 1, 1, 1); R(gx1 + 1, gy1 + 1, 1, 1); R(gx1, gy1, 1, 1); }
        }
      } else if (idx === 3) {
        var dxw = Math.floor(wrapX(tick * 0.12 + W * 0.5, W + 30)) - 15;
        var st = (tick >> 3) & 1;
        ctx.fillStyle = 'rgb(140,100,72)';
        R(dxw, gy - 4, 5, 2); R(dxw + st, gy - 2, 1, 2); R(dxw + 3 + st, gy - 2, 1, 2);
        R(dxw + 5, gy - 5, 1, 2); R(dxw + 5, gy - 6, 2, 1);
        ctx.fillStyle = 'rgb(100,75,55)'; R(dxw + 5, gy - 8, 1, 2); R(dxw + 6, gy - 7, 1, 1);
        var rx = Math.floor(wrapX(tick * 0.25 + W * 0.15, W + 20)) - 10;
        var hop = Math.round(Math.abs(Math.sin(tick * 0.3)) * 3);
        ctx.fillStyle = 'rgb(200,190,180)'; R(rx, gy - 2 - hop, 3, 2); R(rx + 2, gy - 4 - hop, 1, 2);
        ctx.fillStyle = 'rgb(60,50,50)'; R(rx + 2, gy - 3 - hop, 1, 1);
      } else if (idx === 4) {
        flock(5, 7, 'rgb(60,50,50)', a, gy);
        ctx.globalAlpha = a;
        if (!card) {
          var rx2 = Math.floor(W * 0.215), bob = ((tick >> 2) & 7) === 0 ? 1 : 0;
          ctx.fillStyle = 'rgb(180,80,40)'; R(rx2, gy - 3, 3, 2); R(rx2 + 2, gy - 5 + bob, 1, 2); R(rx2 - 1, gy - 4, 1, 2);
          ctx.fillStyle = 'rgb(200,40,40)'; R(rx2 + 2, gy - 6 + bob, 1, 1);
          ctx.fillStyle = 'rgb(255,190,60)'; R(rx2 + 3, gy - 5 + bob, 1, 1);
        }
      } else if (idx === 5) {
        ctx.fillStyle = 'rgb(75,75,110)';
        for (i = 0; i < 4; i++) {
          var tx2 = Math.floor(W * (0.45 + i * 0.1) + Math.sin(tick * 0.09 + i * 3) * 16 * Math.cos(tick * 0.021 + i));
          var ty2 = Math.floor(gy * 0.3 + Math.sin(tick * 0.17 + i * 1.9) * 5 + i);
          if (tick & 1) { R(tx2 - 2, ty2 - 1, 2, 1); R(tx2 + 1, ty2 - 1, 2, 1); R(tx2, ty2, 1, 1); }
          else { R(tx2 - 2, ty2 + 1, 2, 1); R(tx2 + 1, ty2 + 1, 2, 1); R(tx2, ty2, 1, 1); }
        }
        if (!card) {
          var ow = 52 + (52 * 7 - Math.floor(52 * 7 / 9) * 9), oh = 6 + (52 * 3 - Math.floor(52 * 3 / 4) * 4);
          if (ow < W - 3) {
            ctx.fillStyle = 'rgb(120,100,82)'; R(ow - 1, gy - oh - 6, 3, 2); R(ow - 1, gy - oh - 7, 1, 1); R(ow + 1, gy - oh - 7, 1, 1);
            if ((((tick >> 2) & 15)) !== 0) { ctx.fillStyle = 'rgb(255,225,80)'; R(ow - 1, gy - oh - 6, 1, 1); R(ow + 1, gy - oh - 6, 1, 1); }
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    function draw() {
      if (!W || Math.ceil(cv.clientWidth / S) !== W) { if (!size()) { return; } }
      var fx = fixed === 'auto' ? (Math.floor(tick / 60) & 3) : fixed;
      var lc = fx === undefined ? cur : fx, lp = fx === undefined ? prev : fx, t = fx === undefined ? fade : 1;
      var A = PAL[lp], B = PAL[lc];
      var night = (lc === 5 ? t : 0) + (lp === 5 && lc !== 5 ? 1 - t : 0);
      var wa = (lc >= 4 ? t : 0) + (lp >= 4 ? 1 - t : 0);
      wind = wa * (0.5 + Math.sin(tick * 0.04) * 0.6 + Math.sin(tick * 0.11) * 0.4);
      var gy = mini ? H - 2 : (card ? H - 4 : H - 3);
      var i, x, r;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;

      var bands = mini ? 4 : 6;
      for (r = 0; r < bands; r++) {
        var f = r / (bands - 1);
        var y0 = Math.floor(gy * r / bands), y1 = Math.floor(gy * (r + 1) / bands);
        var ca = [lerp(A.top[0], A.bot[0], f), lerp(A.top[1], A.bot[1], f), lerp(A.top[2], A.bot[2], f)];
        var cb = [lerp(B.top[0], B.bot[0], f), lerp(B.top[1], B.bot[1], f), lerp(B.top[2], B.bot[2], f)];
        ctx.fillStyle = mix(ca, cb, t);
        R(0, y0, W, y1 - y0 + 1);
      }

      if (night > 0.02) {
        ctx.fillStyle = 'rgb(220,230,245)';
        for (i = 0; i < stars.length; i++) {
          if (((tick + stars[i].o) & 7) < 6) { ctx.globalAlpha = 0.8 * night; R(stars[i].x, stars[i].y, 1, 1); }
        }
        ctx.globalAlpha = 1;
      }

      if (!mini) { skyFx(lc, t); if (lp !== lc && t < 1) { skyFx(lp, 1 - t); } }

      if (!mini) {
        var ox = Math.floor(W * (card ? 0.74 : 0.4)), oy = Math.floor(gy * lerp(A.oy, B.oy, t)), rr = card ? 3 : 4;
        var dx, dy;
        ctx.fillStyle = mix(A.orb, B.orb, t);
        ctx.globalAlpha = 0.18;
        for (dy = -rr - 3; dy <= rr + 3; dy++) {
          for (dx = -rr - 3; dx <= rr + 3; dx++) {
            var d = dx * dx + dy * dy;
            if (d > rr * rr && d <= (rr + 3) * (rr + 3) && ((dx + dy) & 1) === 0) { R(ox + dx, oy + dy, 1, 1); }
          }
        }
        ctx.globalAlpha = 0.92;
        for (dy = -rr; dy <= rr; dy++) {
          for (dx = -rr; dx <= rr; dx++) {
            if (dx * dx + dy * dy <= rr * rr) { R(ox + dx, oy + dy, 1, 1); }
          }
        }
      }

      if (!mini) {
        ctx.fillStyle = mix(A.mist, B.mist, t);
        ctx.globalAlpha = lerp(0.6, 0.18, night);
        for (i = 0; i < 3; i++) {
          var windPos = tick * 0.5 - 15 * Math.cos(tick * 0.04) - 3.6 * Math.cos(tick * 0.11);
          var cxp = Math.floor(wrapX(tick * (0.05 + i * 0.02) + wa * windPos * (0.35 + i * 0.1) + i * W * 0.37, W + 30)) - 15;
          var cyp = 3 + i * 3;
          R(cxp + 2, cyp - 1, 5, 1); R(cxp, cyp, 11, 1); R(cxp + 3, cyp + 1, 7, 1);
        }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = mix(A.mtn, B.mtn, t);
      ctx.globalAlpha = 0.35;
      for (x = 0; x < W; x++) {
        var yt = Math.floor(ridge(x, 0.045, 0.11, 0.27, gy, gy * (mini ? 0.7 : 0.85)));
        R(x, yt, 1, gy - yt);
      }
      if (!mini) {
        ctx.globalAlpha = 0.6;
        for (x = 0; x < W; x++) {
          var y2 = Math.floor(ridge(x + 40, 0.07, 0.19, 0.41, gy, gy * 0.55));
          R(x, y2, 1, gy - y2);
        }
        if (!card) { castle(A, B, t, night, gy); }
      }

      ctx.fillStyle = mix(A.mist, B.mist, t);
      ctx.globalAlpha = lerp(0.32, 0.16, night);
      var off = Math.floor(tick / 2);
      for (var my = gy - (mini ? 4 : 7); my < gy; my += 2) {
        for (var mx = 0; mx < W; mx++) {
          if ((((mx >> 1) + off + my * 3) & 7) < 3) { R(mx, my, 1, 1); }
        }
      }

      ctx.globalAlpha = 1;
      ctx.fillStyle = mix(A.gnd, B.gnd, t);
      R(0, gy, W, H - gy);
      /* winter: rolling snowdrifts over the ground */
      var snow = (lc === 3 ? t : 0) + (lp === 3 && lc !== 3 ? 1 - t : 0);
      if (snow > 0.02) {
        ctx.fillStyle = 'rgb(248,251,255)';
        ctx.globalAlpha = snow;
        for (x = 0; x < W; x++) {
          var dh = 2 + Math.round(Math.sin(x * 0.13) * 1.2 + Math.sin(x * 0.31 + 1) * 0.8);
          R(x, gy - dh + 1, 1, dh);
        }
        ctx.fillStyle = 'rgb(205,220,238)';
        for (x = 0; x < W; x += 3) { R(x, gy + 1, 1, 1); }
        ctx.globalAlpha = 1;
      }

      if (!mini) { groundFx(lc, t, gy, ox, oy); if (lp !== lc && t < 1) { groundFx(lp, 1 - t, gy, ox, oy); } }

      if (!mini && !card) { pond(lc, t, gy); if (lp !== lc && t < 1) { pond(lp, 1 - t, gy); } props(night, gy); }

      if (!mini) {
        if (!card) { village(A, B, t, night, gy); walkers(A, B, t, night, gy); }
        ctx.globalAlpha = 0.6;
        for (var tx0 = 12; tx0 < W; tx0 += (card ? 22 : 40)) {
          var tx = tx0 + (tx0 * 7 - Math.floor(tx0 * 7 / 9) * 9);
          var th = (card ? 3 : 6) + (tx0 * 3 - Math.floor(tx0 * 3 / 4) * 4);
          ctx.fillStyle = mix(A.trunk, B.trunk, t);
          R(tx, gy - th, 1, th);
          ctx.fillStyle = mix(A.crown, B.crown, t);
          var sw = Math.round(Math.sin(tick * 0.12 + tx0 * 0.3) * 0.7 * Math.max(0, wind));
          R(tx - 1 + sw, gy - th - 4, 3, 1); R(tx - 2 + sw, gy - th - 3, 5, 2); R(tx - 3, gy - th - 1, 7, 2); R(tx - 1, gy - th + 1, 3, 1);
        }
        ctx.globalAlpha = 1;
      }

      if (!mini) {
        decor(lc, t, gy);
        if (lp !== lc && t < 1) { decor(lp, 1 - t, gy); }
        fauna(lc, t, gy);
        if (lp !== lc && t < 1) { fauna(lp, 1 - t, gy); }
        if (!card) {
          /* a cultivator crosses the sky on a flying sword now and then */
          var ph = wrapX(tick + 200, 300);
          if (ph < 140) {
            var sx = Math.floor(-10 + ph / 140 * (W + 20));
            var sy = Math.floor(gy * 0.24 + Math.sin(ph * 0.09) * 2);
            ctx.fillStyle = night > 0.5 ? 'rgb(150,240,210)' : 'rgb(110,190,160)';
            for (var tk = 1; tk <= 8; tk++) { ctx.globalAlpha = 0.6 * (1 - tk / 9); R(sx - 3 - tk, sy + 1, 1, 1); }
            ctx.globalAlpha = 1;
            ctx.fillStyle = night > 0.5 ? 'rgb(225,232,244)' : 'rgb(110,125,150)'; R(sx - 3, sy + 1, 7, 1);
            ctx.fillStyle = mix(A.roof, B.roof, t); R(sx, sy - 2, 1, 3);
            ctx.fillStyle = 'rgb(235,200,165)'; R(sx, sy - 3, 1, 1);
          }
        }
      }

      /* falling petals, leaves and snow; blinking fireflies; rising morning dust */
      var kind = (lc === 1 || lc === 5) ? 1 : (lc === 4 ? 2 : 0);
      ctx.fillStyle = mix(A.part, B.part, t);
      for (i = 0; i < parts.length; i++) {
        var q = parts[i];
        if (kind === 1) {
          q.p += 0.12;
          q.x += Math.sin(q.p) * 0.3;
          q.y += Math.cos(q.p * 0.7) * 0.2;
          if (Math.sin(q.p * 1.3) < 0) { continue; }
        } else if (kind === 2) {
          q.p += 0.1;
          q.x += Math.sin(q.p) * 0.2 + wind * 0.12;
          q.y -= 0.12;
          if (q.y < 0) { q.y = gy; q.x = Math.random() * W; }
        } else {
          q.y += q.v * (lc === 3 ? 0.8 : 1);
          q.p += 0.15;
          q.x += Math.sin(q.p) * (lc === 3 ? 0.25 : 0.5) + (lc === 2 ? 0.25 : 0.1) + wind * 0.3;
          if (q.y > gy) { q.y = -1; q.x = Math.random() * W; }
        }
        if (q.x > W) { q.x = 0; }
        if (q.x < 0) { q.x = W - 1; }
        if (q.y < 0) { q.y = 0; }
        var px = Math.floor(q.x), py = Math.floor(q.y);
        R(px, py, 1, 1);
        if (lc === 0 || lc === 2) { R(px + 1, py, 1, 1); }
        if (lc === 3) { R(px + 4, py + 2, 1, 1); if ((i & 1) === 0) { R(px - 1, py, 3, 1); R(px, py - 1, 1, 3); } }
        if (kind === 1) { ctx.globalAlpha = 0.3; R(px - 1, py, 3, 1); R(px, py - 1, 1, 3); ctx.globalAlpha = 1; }
      }
      ctx.globalAlpha = 1;
    }
    return { draw: draw };
  }

  var scenes = [makeScene(document.getElementById('seasonCv'), 0)];
  Array.prototype.forEach.call(document.querySelectorAll('canvas.mini'), function (c) { scenes.push(makeScene(c, 1)); });
  Array.prototype.forEach.call(document.querySelectorAll('canvas.card-cv'), function (c) {
    var key = c.getAttribute('data-scene');
    scenes.push(makeScene(c, 2, key === 'auto' ? 'auto' : IDX[key]));
  });
  function drawAll() { scenes.forEach(function (sc) { sc.draw(); }); }
  function refreshScenes() {
    advance();
    if (reduce) { prev = cur; fade = 1; }
    drawAll();
  }
  window.addEventListener('resize', drawAll);
  if (!reduce) {
    setInterval(function () { if (!document.hidden) { advance(); drawAll(); tick += 1; } }, 120);
  }

  /* reader: shows one chapter, remembers text settings and where you stopped */
  var curEd = 'en';
  var homeEl = document.getElementById('top');
  var rdEl = document.getElementById('reader');
  var rdBody = document.getElementById('rdBody');
  var rdBar = document.getElementById('rdBar');
  var rdTop = document.getElementById('rdTop');
  var rdDock = document.getElementById('rdDock');
  var rdNoKm = document.getElementById('rdNoKm');
  var rdText = document.getElementById('rdText');
  var rdNotes = document.getElementById('rdNotes');
  var rdNoteList = document.getElementById('rdNoteList');
  var curCh = 0, saveT = null, curWords = 0;
  var SIZES = [16, 17, 18, 19, 20, 22, 24], LH = [1.55, 1.85, 2.1, 2.4], PG = ['0.7em', '1.15em', '1.7em'], WD = ['56ch', '70ch', '88ch', '120ch'];
  var FW = [300, 400, 500, 700], LSP = ['-0.01em', '0', '0.02em', '0.05em'], WSP = ['0', '0.12em', '0.25em'], PXD = ['24px', '54px', '110px'], PXM = ['14px', '22px', '34px'], BRT = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65];
  var COLW = ['760px', '', 'min(94vw,1800px)', 'min(99vw,2400px)'], ASP = [0, 28, 55, 95];
  var ACC = { green: null, blue: ['#2b6cb0', '#6cb4ff'], purple: ['#7c4dcc', '#b794f6'], orange: ['#c05a12', '#f2a65a'], pink: ['#c2417a', '#f08bb8'] };
  function defaults() { return { s: window.innerWidth < 640 ? 2 : 3, f: 'serif', l: 1, p: 1, w: 1, a: 'left', i: 0, c: 'white', b: 1, d: 1, k: 0, g: 1, e: 1, q: 0, m: 1, h: 0, o: 0, x: 'green', n: 1, t: 1, u: 1, r: 0 }; }
  var prefs = defaults();
  try {
    var sv = JSON.parse(recall('ri-rd') || 'null');
    if (sv && typeof sv === 'object') {
      Object.keys(prefs).forEach(function (k) { if (sv[k] !== undefined && sv[k] !== null) { prefs[k] = sv[k]; } });
    }
  } catch (e) {}
  function clampPrefs() {
    var d = defaults();
    prefs.s = Math.min(SIZES.length - 1, Math.max(0, parseInt(prefs.s, 10) || 0));
    prefs.l = Math.min(LH.length - 1, Math.max(0, parseInt(prefs.l, 10) || 0));
    prefs.p = Math.min(PG.length - 1, Math.max(0, parseInt(prefs.p, 10)));
    if (isNaN(prefs.p)) { prefs.p = d.p; }
    prefs.w = Math.min(WD.length - 1, Math.max(0, parseInt(prefs.w, 10)));
    if (isNaN(prefs.w)) { prefs.w = d.w; }
    if (["serif", "lora", "merri", "garamond", "source", "classic", "sans", "atkinson", "nunito"].indexOf(prefs.f) < 0) { prefs.f = d.f; }
    if (['left', 'justify'].indexOf(prefs.a) < 0) { prefs.a = d.a; }
    if (prefs.c === 'slate' || prefs.c === 'black') { prefs.c = 'dark'; }
    if (['white', 'dark'].indexOf(prefs.c) < 0) { prefs.c = d.c; }
    ['i', 'k'].forEach(function (k) { prefs[k] = parseInt(prefs[k], 10) ? 1 : 0; });
    prefs.b = 1; prefs.d = 1;
    [['g', FW], ['e', LSP], ['q', WSP], ['m', PXD], ['o', BRT], ['r', ASP]].forEach(function (p) {
      var v = parseInt(prefs[p[0]], 10);
      prefs[p[0]] = isNaN(v) ? d[p[0]] : Math.min(p[1].length - 1, Math.max(0, v));
    });
    if (!ACC.hasOwnProperty(prefs.x)) { prefs.x = d.x; }
    ['h', 'n', 't', 'u'].forEach(function (k) { prefs[k] = parseInt(prefs[k], 10) ? 1 : 0; });
  }
  prefs.r = 0;
  var wakeLock = null;
  function keepAwake() {
    try {
      if (prefs.k && !rdEl.hidden && !document.hidden && navigator.wakeLock) {
        if (!wakeLock) {
          navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; l.addEventListener('release', function () { wakeLock = null; }); }).catch(function () {});
        }
      } else if (wakeLock) { wakeLock.release(); wakeLock = null; }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', keepAwake);
  var stOv = document.getElementById('stOv');
  var asRaf = 0, asLast = 0, asAcc = 0, asPause = 0;
  function asLoop(ts) {
    asRaf = 0;
    if (!prefs.r || rdEl.hidden) { return; }
    if (!asLast) { asLast = ts; }
    var dt = Math.min(100, ts - asLast); asLast = ts;
    var chO = document.getElementById('chOv');
    if (stOv.hidden && (!chO || chO.hidden) && ts > asPause) {
      asAcc += ASP[prefs.r] * dt / 1000;
      var step = Math.floor(asAcc);
      if (step >= 1) { asAcc -= step; window.scrollBy({ top: step, left: 0, behavior: 'instant' }); }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) { prefs.r = 0; applyPrefs(); return; }
    }
    asRaf = requestAnimationFrame(asLoop);
  }
  function asSync() { if (prefs.r && !rdEl.hidden && !asRaf) { asLast = 0; asRaf = requestAnimationFrame(asLoop); } }
  ['wheel', 'touchstart', 'touchmove', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, function () { asPause = performance.now() + 2500; }, { passive: true }); });
  setInterval(asSync, 800);
  function applyPrefs() {
    clampPrefs();
    rdEl.style.setProperty('--rd-size', SIZES[prefs.s] + 'px');
    rdEl.style.setProperty('--rd-lh', String(LH[prefs.l]));
    rdEl.style.setProperty('--rd-pg', PG[prefs.p]);
    rdEl.style.setProperty('--rd-w', WD[prefs.w]);
    rdEl.style.setProperty('--rd-al', prefs.a);
    rdEl.style.setProperty('--rd-in', prefs.i ? '1.6em' : '0');
    rdEl.style.setProperty('--rd-fw', FW[prefs.g]); rdEl.style.setProperty('--rd-ls', LSP[prefs.e]); rdEl.style.setProperty('--rd-ws', WSP[prefs.q]); rdEl.style.setProperty('--rd-hy', prefs.h ? 'auto' : 'manual');
    rdEl.style.setProperty('--rd-px', PXD[prefs.m]); rdEl.style.setProperty('--rd-pxm', PXM[prefs.m]);
    if (COLW[prefs.w]) { root.style.setProperty('--colw', COLW[prefs.w]); } else { root.style.removeProperty('--colw'); }
    root.style.setProperty('--rd-flt', BRT[prefs.o] < 1 ? 'brightness(' + BRT[prefs.o] + ')' : 'none');
    var ac = ACC[prefs.x];
    if (!ac) { ['--acc', '--acc-h', '--acc-t'].forEach(function (k) { root.style.removeProperty(k); }); root.removeAttribute('data-acc'); }
    else {
      var hx = ac[prefs.c === 'dark' ? 1 : 0];
      root.setAttribute('data-acc', '1'); root.style.setProperty('--acc', hx); root.style.setProperty('--acc-h', hx);
      root.style.setProperty('--acc-t', 'rgba(' + parseInt(hx.slice(1, 3), 16) + ',' + parseInt(hx.slice(3, 5), 16) + ',' + parseInt(hx.slice(5, 7), 16) + ',' + (prefs.c === 'dark' ? '.13' : '.09') + ')');
    }
    root.setAttribute('data-rdhead', String(prefs.n)); root.setAttribute('data-rdwc', String(prefs.t)); root.setAttribute('data-rs', String(prefs.u));
    rdBody.setAttribute('data-font', prefs.f);
    root.setAttribute('data-rt', prefs.c);
    root.setAttribute('data-rdbar', String(prefs.b));
    root.setAttribute('data-rddock', String(prefs.d));
    document.getElementById('stBright').value = String(prefs.o); document.getElementById('stBrightOut').textContent = Math.round(BRT[prefs.o] * 100) + '%';
    document.getElementById('stSize').textContent = SIZES[prefs.s] + 'px';
    var rng = document.getElementById('stRange'); if (String(rng.value) !== String(prefs.s)) { rng.value = String(prefs.s); }
    var pv = document.getElementById('stPrev');
    pv.setAttribute('data-font', prefs.f);
    pv.style.setProperty('--rd-size', SIZES[prefs.s] + 'px');
    pv.style.setProperty('--rd-lh', String(LH[prefs.l]));
    pv.style.setProperty('--rd-pg', PG[prefs.p]);
    pv.style.setProperty('--rd-al', prefs.a);
    pv.style.setProperty('--rd-in', prefs.i ? '1.6em' : '0');
    pv.style.setProperty('--rd-fw', FW[prefs.g]); pv.style.setProperty('--rd-ls', LSP[prefs.e]); pv.style.setProperty('--rd-ws', WSP[prefs.q]); pv.style.setProperty('--rd-hy', prefs.h ? 'auto' : 'manual');
    Array.prototype.forEach.call(stOv.querySelectorAll('.seg button'), function (b) {
      b.setAttribute('aria-pressed', String(prefs[b.getAttribute('data-k')]) === b.getAttribute('data-v') ? 'true' : 'false');
    });
    remember('ri-rd', JSON.stringify(prefs));
    keepAwake(); asSync();
  }
  function openSettings() { setBars(true); stOv.hidden = false; document.getElementById('stClose').focus(); }
  function closeSettings() { if (!stOv.hidden) { stOv.hidden = true; document.getElementById('rdSet').focus(); } }
  document.getElementById('rdSet').addEventListener('click', openSettings);
  document.getElementById('stClose').addEventListener('click', closeSettings);
  stOv.addEventListener('click', function (e) { if (e.target === stOv) { closeSettings(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeSettings(); } });
  stOv.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b) { return; }
    if (b.hasAttribute('data-step')) { prefs.s += parseInt(b.getAttribute('data-step'), 10); }
    else if (b.hasAttribute('data-k')) { prefs[b.getAttribute('data-k')] = b.getAttribute('data-v'); }
    else { return; }
    applyPrefs(); progress();
  });
  document.getElementById('stBright').addEventListener('input', function (e) { prefs.o = parseInt(e.target.value, 10); applyPrefs(); });
  document.getElementById('stRange').addEventListener('input', function (e) { prefs.s = parseInt(e.target.value, 10); applyPrefs(); progress(); });
  document.getElementById('stReset').addEventListener('click', function () { prefs = defaults(); applyPrefs(); progress(); });
  applyPrefs();

  function updateNoKm() { rdNoKm.hidden = !(curEd === 'km' && !rdEl.hidden); }

  function addText(p, text, notes, id) {
    var re = /\[(\d+)\]/g, last = 0, m;
    while ((m = re.exec(text))) {
      p.appendChild(document.createTextNode(text.slice(last, m.index)));
      if (notes && notes[m[1]]) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'fn'; b.id = id + '-' + m[1];
        b.setAttribute('aria-label', 'Note ' + m[1]);
        b.textContent = '[' + m[1] + ']';
        b.addEventListener('click', function () { rdNotes.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
        p.appendChild(b);
      } else {
        p.appendChild(document.createTextNode(m[0]));
      }
      last = m.index + m[0].length;
    }
    p.appendChild(document.createTextNode(text.slice(last)));
  }

  function setNav(el, n, ok) {
    if (ok) { el.setAttribute('href', '#chapter-' + n); el.removeAttribute('aria-disabled'); }
    else { el.setAttribute('href', '#top'); el.setAttribute('aria-disabled', 'true'); el.setAttribute('tabindex', '-1'); }
  }

  /* chapter list: a pop-up with every chapter number, a search box and a sort switch */
  var chOv = document.getElementById('chOv'), chQ = document.getElementById('chQ'), chGrid = document.getElementById('chGrid'), chNone = document.getElementById('chNone');
  var chSort = 'asc', chVol = 0;
  function volOf(n) { for (var i = 0; i < VOLS.length; i++) { if (n >= VOLS[i].first && n <= VOLS[i].last) { return VOLS[i].number; } } return 0; }
  function renderChapters() {
    var q = chQ.value.trim().toLowerCase();
    renderVols(!!q);
    var nums = Object.keys(INDEX).map(Number).sort(function (a, b) { return chSort === 'asc' ? a - b : b - a; });
    if (!q && chVol) { nums = nums.filter(function (k) { return volOf(k) === chVol; }); }
    if (q) { nums = nums.filter(function (k) { return String(k).indexOf(q) >= 0 || String(INDEX[String(k)]).toLowerCase().indexOf(q) >= 0; }); }
    chGrid.textContent = '';
    var frag = document.createDocumentFragment();
    nums.forEach(function (k) {
      var a = document.createElement('a'), b = document.createElement('b'), t = document.createElement('span');
      a.href = '#chapter-' + k; b.textContent = String(k); t.textContent = INDEX[String(k)];
      a.appendChild(b); a.appendChild(t);
      if (k === (curCh && !rdEl.hidden ? curCh : lastRead())) { a.setAttribute('aria-current', 'true'); }
      frag.appendChild(a);
    });
    chGrid.appendChild(frag);
    chNone.hidden = nums.length > 0;
  }
  function renderVols(searching) {
    var box = document.getElementById('chVols'), cap = document.getElementById('chVcap');
    var vw = document.getElementById('chVW').textContent, aw = document.getElementById('chAW').textContent;
    box.textContent = '';
    var items = [{ n: 0, label: aw }].concat(VOLS.map(function (v) { return { n: v.number, label: vw + ' ' + v.number }; }));
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('data-vol', String(it.n)); b.textContent = it.label;
      b.setAttribute('aria-selected', String(!searching && it.n === chVol));
      box.appendChild(b);
    });
    var cur = VOLS.filter(function (v) { return v.number === chVol; })[0];
    cap.textContent = '';
    if (cur && !searching) {
      var bb = document.createElement('b'); bb.textContent = vw + ' ' + cur.number;
      cap.appendChild(bb); cap.appendChild(document.createTextNode(' · ' + cur.title + ' · ' + cur.first + '–' + cur.last));
    } else { cap.appendChild(document.createTextNode(VOLS.length + ' ' + vw.toLowerCase() + ' · ' + Object.keys(INDEX).length)); }
  }
  function lastRead() { var n = parseInt(recall('ri-last'), 10); return n && INDEX[String(n)] ? n : 0; }
  function updateStart() {
    var n = lastRead();
    document.getElementById('startBtn').setAttribute('href', '#chapter-' + (n || 1));
    document.getElementById('startTxt').hidden = !!n;
    document.getElementById('contTxt').hidden = !n;
    if (n) { document.getElementById('contN').textContent = String(n); }
  }
  document.getElementById('browseBtn').addEventListener('click', function () { openChapters(); });
  function openChapters() { chQ.value = ''; chVol = volOf(curCh && !rdEl.hidden ? curCh : lastRead()); renderChapters(); chOv.hidden = false; document.getElementById('chClose').focus(); var cur = chGrid.querySelector('[aria-current]'); if (cur && cur.scrollIntoView) { cur.scrollIntoView({ block: 'center' }); } }
  function closeChapters() { chOv.hidden = true; }
  Array.prototype.forEach.call(document.querySelectorAll('[data-chbtn]'), function (btn) { btn.addEventListener('click', openChapters); });
  document.getElementById('chClose').addEventListener('click', closeChapters);
  chOv.addEventListener('click', function (e) {
    if (e.target === chOv) { closeChapters(); return; }
    var vb = e.target.closest ? e.target.closest('#chVols [data-vol]') : null;
    if (vb) { chVol = +vb.getAttribute('data-vol'); chQ.value = ''; renderChapters(); chGrid.parentNode.scrollTop = 0; var sel = document.querySelector('#chVols [aria-selected="true"]'); if (sel && sel.scrollIntoView) { sel.scrollIntoView({ inline: 'center', block: 'nearest' }); } return; }
    var sb = e.target.closest ? e.target.closest('#chSort') : null;
    if (sb) { chSort = chSort === 'asc' ? 'desc' : 'asc'; sb.setAttribute('data-dir', chSort); renderChapters(); return; }
    if (e.target.closest && e.target.closest('.ch-list a')) { closeChapters(); }
  });
  chQ.addEventListener('input', renderChapters);
  chQ.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { var q = chQ.value.trim(); if (/^[0-9]+$/.test(q) && INDEX[String(parseInt(q, 10))]) { window.location.hash = '#chapter-' + parseInt(q, 10); closeChapters(); } }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeChapters(); } });

  bindMenu(document.getElementById('rdMoreBtn'), document.getElementById('rdMoreMenu'));
  function syncMore() {
    Array.prototype.forEach.call(document.querySelectorAll('#rdMoreMenu [data-ed]'), function (o) { o.setAttribute('aria-pressed', String(o.getAttribute('data-ed') === curEd)); });
    Array.prototype.forEach.call(document.querySelectorAll('#rdMoreMenu [data-th2]'), function (o) { o.setAttribute('aria-pressed', String(o.getAttribute('data-th2') === theme)); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#rdMoreMenu [data-ed]'), function (o) {
    o.addEventListener('click', function () { setEdition(o.getAttribute('data-ed')); syncMore(); closeMenus(null); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#rdMoreMenu [data-th2]'), function (o) {
    o.addEventListener('click', function () { setTheme(o.getAttribute('data-th2')); syncMore(); closeMenus(null); });
  });

  var loadTok = 0, rdReady = false;
  function pad4(n) { return ('0000' + n).slice(-4); }
  function loadChapter(n) {
    if (CACHE[n]) { return Promise.resolve(CACHE[n]); }
    var pk = Math.floor((n - 1) / 25), key = ('000' + pk).slice(-3);
    if (!PACKS[key]) {
      PACKS[key] = fetch(LIB + 'packs/' + key + '.json').then(function (r) {
        if (!r.ok) { throw new Error('http ' + r.status); }
        return r.json();
      }).then(function (d) { Object.keys(d).forEach(function (k) { CACHE[+k] = d[k]; }); return d; })
        .catch(function (e) { delete PACKS[key]; throw e; });
    }
    return PACKS[key].then(function () {
      if (!CACHE[n]) { throw new Error('missing'); }
      return CACHE[n];
    });
  }
  function setNavState(n) {
    var hasPrev = !!INDEX[String(n - 1)], hasNext = !!INDEX[String(n + 1)];
    Array.prototype.forEach.call(document.querySelectorAll('[data-nav="prev"]'), function (a) { setNav(a, n - 1, hasPrev); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-nav="next"]'), function (a) { setNav(a, n + 1, hasNext); });
    document.getElementById('rdSoon').hidden = hasNext;
  }
  function renderChapter(ch) {
    var words = 0;
    ch.paragraphs.forEach(function (t) { if (t.trim() !== '...') { words += t.trim().split(/ +/).length; } });
    curWords = words;
    document.getElementById('rdWC').textContent = words.toLocaleString('en-US');
    document.getElementById('rdWords').hidden = false;
    document.getElementById('rdTitle').textContent = ch.title; document.getElementById('rdTitle2').textContent = ch.title;
    document.getElementById('rtTitle').textContent = ch.title;
    rdText.textContent = '';
    ch.paragraphs.forEach(function (t, i) {
      if (t.trim() === '...') {
        var d = document.createElement('div');
        d.className = 'brk'; d.setAttribute('role', 'separator');
        d.innerHTML = '<i></i><i></i><i></i>';
        rdText.appendChild(d);
      } else {
        var p = document.createElement('p');
        addText(p, t, ch.notes, 'rdp' + i);
        rdText.appendChild(p);
      }
    });
    if (ch.notes) {
      Object.keys(ch.notes).forEach(function (k) {
        var li = document.createElement('li');
        li.appendChild(document.createTextNode(ch.notes[k]));
        var back = document.createElement('button');
        back.type = 'button'; back.textContent = '↑';
        back.setAttribute('aria-label', 'Back to the text');
        back.addEventListener('click', function () {
          var ref = rdText.querySelector('button.fn'); if (ref) { ref.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        });
        li.appendChild(back);
        rdNoteList.appendChild(li);
      });
      rdNotes.hidden = false;
    }
  }
  function showMessage(text, retryN) {
    rdText.textContent = '';
    var p = document.createElement('p'); p.textContent = text; rdText.appendChild(p);
    if (retryN) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Try again';
      b.addEventListener('click', function () { showChapter(retryN); });
      rdText.appendChild(b);
    }
  }
  function showChapter(n, done) {
    curCh = n;
    var tok = ++loadTok;
    rdReady = false;
    rdNoteList.textContent = '';
    rdNotes.hidden = true;
    document.getElementById('rdNum').textContent = String(n); document.getElementById('rdNum2').textContent = String(n);
    document.getElementById('rtNum').textContent = String(n);
    Array.prototype.forEach.call(document.querySelectorAll('.rd-chnum'), function (b) { b.textContent = String(n); });
    var known = INDEX[String(n)];
    document.getElementById('rdTitle').textContent = known || '—'; document.getElementById('rdTitle2').textContent = known || '—';
    document.getElementById('rtTitle').textContent = known || '';
    setNavState(n);
    updateNoKm();
    if (known) { remember('ri-last', String(n)); updateStart(); }
    document.getElementById('rdWords').hidden = true;
    showMessage('Loading…');
    loadChapter(n).then(function (ch) {
      if (tok !== loadTok) { return; }
      renderChapter(ch);
      rdReady = true;
      if (INDEX[String(n + 1)]) { loadChapter(n + 1).catch(function () {}); }
      if (done) { done(); }
    }).catch(function () {
      if (tok !== loadTok) { return; }
      showMessage(known ? 'Could not load this chapter. Check your connection and try again.' : 'This chapter is not available yet.', known ? n : 0);
      rdReady = true;
      if (done) { done(); }
    });
  }

  var topHdr = document.querySelector('header.top'), hdrY = 0;
  window.addEventListener('scroll', function () {
    if (root.getAttribute('data-view') === 'reader' || !topHdr) { return; }
    var y = window.scrollY;
    if (y < 60) { topHdr.classList.remove('away'); }
    else if (y - hdrY > 6) { topHdr.classList.add('away'); closeMenus(null); }
    else if (hdrY - y > 6) { topHdr.classList.remove('away'); }
    hdrY = y;
  }, { passive: true });
  var lastY = 0;
  function setBars(on) {
    var v = on ? '1' : '0';
    if (root.getAttribute('data-bars') !== v) {
      root.setAttribute('data-bars', v);
      if (!on) { closeMenus(null); }
    }
  }
  rdEl.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('a,button,.fn')) { return; }
    var sel = window.getSelection ? String(window.getSelection()) : '';
    if (sel) { return; }
    setBars(root.getAttribute('data-bars') === '0');
    lastY = window.scrollY;
  });

  /* reading stats: a rolling 24-hour window kept in this browser only */
  var DAY_MS = 86400000;
  var stats = { since: 0, t: 0, w: 0, done: {}, cs: {} }, mxMap = {}, lastAct = Date.now(), statsDirty = false;
  try {
    var sj = JSON.parse(recall('ri-stats') || 'null');
    if (sj && typeof sj === 'object') { stats.since = +sj.since || 0; stats.t = +sj.t || 0; stats.w = +sj.w || 0; stats.done = sj.done || {}; stats.cs = sj.cs || {}; }
    var mj = JSON.parse(recall('ri-mx') || 'null'); if (mj && typeof mj === 'object') { mxMap = mj; }
  } catch (e) {}
  function statsExpire() {
    if (stats.since && Date.now() - stats.since >= DAY_MS) { stats = { since: 0, t: 0, w: 0, done: {}, cs: {} }; statsDirty = true; }
  }
  statsExpire();
  function saveStats() {
    if (!statsDirty) { return; }
    statsDirty = false;
    remember('ri-stats', JSON.stringify(stats)); remember('ri-mx', JSON.stringify(mxMap));
  }
  function statsStart() { if (!stats.since) { stats.since = Date.now(); statsDirty = true; } }
  function statsProgress(f) {
    if (!curCh || !rdReady) { return; }
    var mx = mxMap[curCh] || 0;
    if (f > mx) {
      var dlt = f - mx;
      if (dlt <= 0.25 && curWords) { statsExpire(); statsStart(); stats.w += dlt * curWords; }
      mxMap[curCh] = f; statsDirty = true;
    }
    if (f >= 0.97 && !stats.done[curCh]) { statsExpire(); statsStart(); stats.done[curCh] = 1; statsDirty = true; }
  }
  ['scroll', 'wheel', 'touchstart', 'touchmove', 'keydown', 'mousedown', 'mousemove'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastAct = Date.now(); }, { passive: true });
  });
  function su(k) { var el = document.querySelector('#rsU [data-u="' + k + '"]'); return el ? el.textContent : k; }
  function fmtShort(sec) {
    sec = Math.round(sec);
    if (sec < 60) { return sec + su('s'); }
    var m = Math.round(sec / 60);
    if (m < 60) { return m + su('m'); }
    var r = m % 60;
    return Math.floor(m / 60) + su('h') + (r ? ' ' + r + su('m') : '');
  }
  var best = { t: 0, ch: 0, wpm: 0, pace: 0 };
  try { var bj = JSON.parse(recall('ri-best') || 'null'); if (bj && typeof bj === 'object') { best.t = +bj.t || 0; best.ch = +bj.ch || 0; best.wpm = +bj.wpm || 0; best.pace = +bj.pace || 0; } } catch (e) {}
  function bestUpdate() {
    var ch = Object.keys(stats.done).length, o = JSON.stringify(best), sum = 0;
    if (stats.t > best.t) { best.t = stats.t; }
    if (ch > best.ch) { best.ch = ch; }
    if (stats.t >= 60 && stats.w >= 30) { var w = stats.w / (stats.t / 60); if (w > best.wpm) { best.wpm = w; } }
    if (ch) { Object.keys(stats.done).forEach(function (k) { sum += stats.cs[k] || 0; }); var p = sum / ch; if (p >= 20 && (!best.pace || p < best.pace)) { best.pace = p; } }
    if (JSON.stringify(best) !== o) { remember('ri-best', JSON.stringify(best)); }
  }
  var sbOv = document.getElementById('sbOv');
  function openStats() { setBars(true); sbOv.hidden = false; statsPaint(); document.getElementById('sbClose').focus(); }
  function closeStats() { if (!sbOv.hidden) { sbOv.hidden = true; document.getElementById('rdStats').focus(); } }
  document.getElementById('rdStats').addEventListener('click', openStats);
  document.getElementById('sbClose').addEventListener('click', closeStats);
  sbOv.addEventListener('click', function (e) { if (e.target === sbOv) { closeStats(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeStats(); } });
  function statsPaint() {
    if (rdEl.hidden || sbOv.hidden) { return; }
    var t = stats.t, wpm = t >= 60 && stats.w >= 30 ? stats.w / (t / 60) : 0;
    var nDone = Object.keys(stats.done).length, pace = '-';
    if (nDone) {
      var sum = 0; Object.keys(stats.done).forEach(function (k) { sum += stats.cs[k] || 0; });
      pace = sum > 0 ? fmtShort(sum / nDone) : '-';
    } else if (curCh && (stats.cs[curCh] || 0) >= 20) {
      var hh = document.documentElement.scrollHeight - window.innerHeight, f = hh > 0 ? window.scrollY / hh : 0;
      if (f >= 0.1) { pace = '~' + fmtShort(stats.cs[curCh] / Math.min(1, f)); }
    }
    document.getElementById('rsTime').textContent = fmtShort(t);
    document.getElementById('rsCh').textContent = String(nDone);
    document.getElementById('rsWpm').textContent = wpm ? Math.round(wpm) + ' ' + su('wpm') : '-';
    document.getElementById('rsPace').textContent = pace;
    document.getElementById('bsTime').textContent = best.t ? fmtShort(best.t) : '-';
    document.getElementById('bsCh').textContent = best.ch ? String(best.ch) : '-';
    document.getElementById('bsWpm').textContent = best.wpm ? Math.round(best.wpm) + ' ' + su('wpm') : '-';
    document.getElementById('bsPace').textContent = best.pace ? fmtShort(best.pace) : '-';
    var h2 = document.documentElement.scrollHeight - window.innerHeight, pf = h2 > 0 ? Math.max(0, Math.min(1, window.scrollY / h2)) : 0;
    document.getElementById('sbNum').textContent = String(curCh || '');
    document.getElementById('sbFill').style.width = Math.round(pf * 100) + '%';
    document.getElementById('sbPct').textContent = Math.round(pf * 100) + '%';
  }
  setInterval(function () {
    statsExpire();
    if (!rdEl.hidden && !document.hidden && Date.now() - lastAct < 45000) {
      statsStart(); stats.t += 1; statsDirty = true;
      if (curCh) { stats.cs[curCh] = (stats.cs[curCh] || 0) + 1; }
    }
    bestUpdate(); saveStats(); statsPaint();
  }, 1000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { saveStats(); } });
  window.addEventListener('pagehide', saveStats);

  function progress() {
    if (rdEl.hidden) { return; }
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var f = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
    rdBar.style.width = (f * 100) + '%';
    Array.prototype.forEach.call(document.querySelectorAll('.rd-chpct'), function (b) { b.textContent = Math.round(f * 100) + '%'; });
    rdDock.classList.add('show');
    var y = window.scrollY;
    if (y <= 60 || y >= h - 4) { setBars(true); }
    else if (Math.abs(y - lastY) > 8) { setBars(false); }
    lastY = y;
    statsProgress(f);
    if (curCh && rdReady) { clearTimeout(saveT); saveT = setTimeout(function () { remember('ri-pos-' + curCh, String(f)); }, 300); }
  }
  window.addEventListener('scroll', progress, { passive: true });

  function route() {
    var m = /^#chapter-(\d+)$/.exec(window.location.hash);
    if (m) {
      var n = parseInt(m[1], 10);
      var saved = parseFloat(recall('ri-pos-' + n));
      homeEl.hidden = true; rdEl.hidden = false; rdBar.hidden = false; rdDock.hidden = false; rdTop.hidden = false; root.setAttribute('data-view', 'reader'); root.setAttribute('data-bars', '1'); lastY = 0; syncMore(); keepAwake();
      window.scrollTo(0, 0);
      showChapter(n, function () {
        requestAnimationFrame(function () {
          var h = document.documentElement.scrollHeight - window.innerHeight;
          if (saved > 0.02 && saved < 0.98 && h > 0) { window.scrollTo(0, saved * h); }
          progress();
        });
      });
      progress();
    } else {
      var wasReader = !rdEl.hidden;
      rdEl.hidden = true; rdBar.hidden = true; rdDock.hidden = true; rdDock.classList.remove('show'); rdTop.hidden = true; root.setAttribute('data-view', 'home'); homeEl.hidden = false; keepAwake();
      updateNoKm();
      if (wasReader) { window.scrollTo(0, 0); }
    }
  }
  window.addEventListener('hashchange', route);

  /* quote box: one life in four seasons, drawn as a small pixel scene */
  function makeLife(box) {
    var cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
    if (!ctx) { return; }
    var S = 3, W = 0, H = 0, vis = true, tick = 0, trees = [], t0 = Date.now();
    var SEASON = 10000;
    function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
    var RAW = [
      { skyA: '#9fd8ee', skyB: '#eaf7ef', far: '#8fc1ae', near: '#5aa65f', tree: '#3f8f4a', ground: '#86c768', sun: '#fff3b0', cloud: '#ffffff', leaf: '#f4a9c4', roof: '#a8553b' },
      { skyA: '#5bb8ee', skyB: '#d8f2ff', far: '#5fae8f', near: '#2f9448', tree: '#1f7a36', ground: '#55b043', sun: '#ffe66b', cloud: '#ffffff', leaf: '#2f9448', roof: '#a8553b' },
      { skyA: '#e9b27c', skyB: '#fbe4c0', far: '#b9987a', near: '#c98a3a', tree: '#b5532a', ground: '#b9a050', sun: '#ffd08a', cloud: '#fff1dc', leaf: '#e07a2b', roof: '#9a4d36' },
      { skyA: '#9fb2c8', skyB: '#e8eef6', far: '#a9b8cb', near: '#cfd9e6', tree: '#4f7a68', ground: '#f2f6fb', sun: '#f6f2e8', cloud: '#f4f7fb', leaf: '#e9eef4', roof: '#8d4a38' }
    ];
    var KEYS = Object.keys(RAW[0]);
    var P = RAW.map(function (o) { var r = {}; KEYS.forEach(function (k) { r[k] = rgb(o[k]); }); return r; });
    var LEAFD = [0.9, 1, 0.75, 0], SUNY = [-46, -48, -36, -44], SUNR = [5, 6, 7, 4];
    function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    function css(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a === undefined ? 1 : a) + ')'; }
    function rc(h) { return css(rgb(h)); }
    function r(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
    function line(x0, y0, x1, y1, c) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy, n = 0;
      ctx.fillStyle = c;
      while (n < 60) {
        ctx.fillRect(x0, y0, 1, 1); n += 1;
        if (x0 === x1 && y0 === y1) { break; }
        var e2 = 2 * e;
        if (e2 >= dy) { e += dy; x0 += sx; }
        if (e2 <= dx) { e += dx; y0 += sy; }
      }
    }
    function rng(seed) { var s = seed; return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
    function farY(x) { return H - 34 + 7 * Math.sin(x * 0.05 + 1) + 4 * Math.sin(x * 0.13 + 2); }
    function nearY(x) { return H - 24 - Math.max(0, W * 0.42 - x) * 0.22 + Math.max(0, x - W * 0.86) * 0.18 + 3 * Math.sin(x * 0.07); }
    function layout() {
      var bw = box.clientWidth;
      if (!bw) { return false; }
      var ns = bw >= 1100 ? 4 : (bw >= 560 ? 3 : 2);
      if (ns !== S || box.style.getPropertyValue('--scene-h') === '') { S = ns; box.style.setProperty('--scene-h', (56 * S) + 'px'); }
      W = Math.ceil(bw / S); H = Math.ceil(box.clientHeight / S);
      cv.width = W; cv.height = H;
      var g = rng(7), gy = H - 14;
      trees = [];
      for (var i = 0; i < Math.round(W * 0.2); i += 1) {
        var x = g() < 0.86 ? g() * W * 0.52 : W * (0.86 + g() * 0.14);
        var ny = nearY(x), y = ny + 2 + g() * Math.max(2, gy - ny - 7);
        trees.push({ x: x, y: Math.min(y, gy - 5), big: g() < 0.3 });
      }
      trees.sort(function (a, b) { return a.y - b.y; });
      return true;
    }
    function dark(c, k) { return css(mixc(rgb(c), [0, 0, 0], k)); }
    function person(x, fy, o) {
      var h = o.h, hd = o.hd || 4, bw = o.bw || 5, torso = Math.max(3, Math.round((h - hd) * 0.5)), lh = Math.max(2, h - hd - torso);
      var d = o.dir || 1, lean = o.bent ? d : 0, bob = o.bob || 0;
      var st = o.walk ? ((tick >> (o.slow ? 2 : 1)) & 1) : 0, walking = !!o.walk;
      var base = Math.round(fy - bob), top = base - h, bx = Math.round(x - bw / 2);
      var shoe = o.shoe || '#2a1f1a', clothD = dark(o.cloth, 0.22), skinD = dark(o.skin, 0.2);
      var ty = top + hd, hxh = bx + (d > 0 ? 1 : 0) + lean, back = d > 0 ? hxh : hxh + hd - 1, front = d > 0 ? hxh + hd - 1 : hxh;
      ctx.globalAlpha = o.a === undefined ? 1 : o.a;
      /* legs and shoes */
      var la = walking && st ? 1 : 0, lb = walking && !st ? 1 : 0;
      r(bx, base - lh, 2, lh - la, o.pants); r(bx + bw - 2, base - lh, 2, lh - lb, o.pants);
      r(bx - (d < 0 && walking && !la ? 1 : 0), base - 1 - la, 2 + (d > 0 ? 0 : 0), 1, shoe); r(bx + bw - 2, base - 1 - lb, 2, 1, shoe);
      if (d > 0) { r(bx + 1, base - 1 - la, 1, 1, shoe); r(bx + bw - 1, base - 1 - lb, 1, 1, shoe); }
      /* torso */
      r(bx + lean, ty, bw, torso, o.cloth);
      r(bx + (d > 0 ? 0 : bw - 1) + lean, ty, 1, torso, clothD);
      r(bx + 1 + lean, ty, bw - 2, 1, dark(o.cloth, 0.1));
      if (o.skirt) { r(bx - 1 + lean, ty + torso - 1, bw + 2, 3, o.cloth); r(bx - 1 + lean, ty + torso + 1, bw + 2, 1, clothD); }
      else { r(bx + lean, ty + torso - 1, bw, 1, dark(o.pants, 0.05)); }
      /* arms and hands */
      var al = Math.max(2, torso - 1), sw = walking ? (st ? 1 : 0) : 0;
      r(bx - 1 + lean, ty + 1 + sw, 1, al - sw, clothD); r(bx - 1 + lean, ty + 1 + al, 1, 1, o.skin);
      r(bx + bw + lean, ty + 1 + (walking ? 1 - sw : 0), 1, al - (walking ? 1 - sw : 0), clothD); r(bx + bw + lean, ty + 1 + al, 1, 1, o.skin);
      /* head */
      r(hxh, top, hd, hd, o.skin);
      r(hxh, top, hd, 1, o.hair);
      r(back, top + 1, 1, o.long ? 4 : 2, o.hair);
      if (o.long) { r(back + (d > 0 ? -1 : 1), top + 1, 1, 3, o.hair); }
      if (!o.kid) { r(front, top + 1, 1, 1, o.hair); }
      if (o.band) { r(hxh - 1, top + 1, hd + 2, 1, o.band); }
      if (o.bun) { r(hxh + 1, top - 1, 2, 1, o.hair); r(hxh + 1, top - 2, 2, 1, o.hair); }
      r(d > 0 ? front - 1 : front + 1, top + 2, 1, 1, '#1d1612');
      if (o.kid) { r(d > 0 ? front - 1 : front + 1, top + 3, 1, 1, '#c25a4a'); }
      if (o.beard) { r(front, top + 3, 1, 1, o.beard); r(d > 0 ? front - 1 : front + 1, top + 3, 1, 1, o.beard); r(back, top + 3, 1, 1, skinD); }
      ctx.globalAlpha = 1;
      return { hx: bx + (d > 0 ? bw : -1) + lean, hy: ty + 1 + al };
    }
    function grave(gx, fy, snow, a) {
      ctx.globalAlpha = a;
      r(gx - 5, fy - 2, 11, 2, rc('#8d7a5f')); r(gx - 3, fy - 3, 7, 1, rc('#8d7a5f'));
      r(gx - 1, fy - 10, 3, 7, rc('#aab1b9')); r(gx, fy - 11, 1, 1, rc('#aab1b9')); r(gx, fy - 9, 1, 3, rc('#7d858e'));
      if (snow > 0) { ctx.globalAlpha = a * snow; r(gx - 3, fy - 4, 7, 1, '#ffffff'); r(gx - 1, fy - 11, 3, 1, '#ffffff'); r(gx - 2, fy - 3, 5, 1, '#ffffff'); }
      ctx.globalAlpha = a;
      r(gx + 4, fy - 4, 1, 1, '#f4f0e6'); r(gx - 5, fy - 3, 1, 1, '#f4f0e6');
      ctx.globalAlpha = 1;
    }
    function smallGrave(gx, fy, snow, a) {
      ctx.globalAlpha = a;
      r(gx - 2, fy - 1, 5, 1, rc('#8d7a5f')); r(gx - 1, fy - 5, 3, 4, rc('#aab1b9')); r(gx, fy - 6, 1, 1, rc('#aab1b9'));
      if (snow > 0) { ctx.globalAlpha = a * snow; r(gx - 1, fy - 6, 3, 1, '#ffffff'); r(gx - 2, fy - 2, 5, 1, '#ffffff'); }
      ctx.globalAlpha = a; r(gx + 2, fy - 3, 1, 1, '#f1d86a'); ctx.globalAlpha = 1;
    }
    function particles(kind, a, t) {
      if (a <= 0.01) { return; }
      var i, n, x, y;
      ctx.globalAlpha = a;
      if (kind === 0) {
        for (i = 0; i < 16; i += 1) {
          x = (i * 37.3 + t * (3 + (i % 3)) + Math.sin(t * 0.9 + i) * 4) % W; y = ((i * 53.7 + t * (5 + (i % 4))) % (H + 6)) - 3;
          r(x, y, i % 3 === 0 ? 2 : 1, 1, i % 2 ? '#ffc9dc' : '#ffffff');
        }
      } else if (kind === 1) {
        for (i = 0; i < 12; i += 1) {
          x = (i * 41 + t * 2 + Math.sin(t * 0.6 + i) * 6) % W; y = H - 14 - 6 - ((i * 17 + t * 3) % 40);
          ctx.globalAlpha = a * (0.5 + 0.5 * Math.sin(t * 2 + i));
          r(x, y, 1, 1, '#fffbd0');
        }
        ctx.globalAlpha = a;
        for (i = 0; i < 3; i += 1) {
          x = ((t * 9 + i * 53) % (W + 24)) - 12; y = H - 50 - i * 5 + Math.sin(t * 2 + i) * 2;
          var up = ((tick + i) >> 1) & 1;
          r(x, y + (up ? 0 : 1), 1, 1, '#33404c'); r(x + 1, y + (up ? 1 : 0), 1, 1, '#33404c'); r(x + 2, y + (up ? 0 : 1), 1, 1, '#33404c');
        }
      } else if (kind === 2) {
        var cols = ['#d9622b', '#e8a33a', '#b5432a', '#c9792a'];
        for (i = 0; i < 20; i += 1) {
          x = (i * 31.7 + t * (4 + (i % 4)) + Math.sin(t * 1.3 + i) * 6) % W; y = ((i * 47.3 + t * (6 + (i % 5))) % (H + 6)) - 3;
          r(x, y, 2, 1, cols[i % 4]); r(x + (i % 2), y + 1, 1, 1, cols[(i + 1) % 4]);
        }
      } else {
        for (i = 0; i < 46; i += 1) {
          x = (i * 29.3 + Math.sin(t * 0.8 + i) * 3 + t * 1.5) % W; y = ((i * 43.7 + t * (7 + (i % 6) * 1.6)) % (H + 4)) - 2;
          r(x, y, 1, 1, '#ffffff'); if (i % 9 === 0) { r(x, y + 1, 1, 1, '#ffffff'); }
        }
      }
      ctx.globalAlpha = 1;
    }
    function draw(now) {
      if (!W) { return; }
      var t = (now - t0) / 1000, tt = (now - t0) % (SEASON * 4);
      var s = Math.floor(tt / SEASON), f = (tt % SEASON) / SEASON, s2 = (s + 1) % 4;
      var nb = f > 0.88 ? (f - 0.88) / 0.12 : 0; nb = nb * nb * (3 - 2 * nb);
      var C = {}; KEYS.forEach(function (k) { C[k] = mixc(P[s][k], P[s2][k], nb); });
      var snowW = s === 3 ? Math.min(1, f / 0.12) * (1 - nb) : (s === 2 ? nb : 0);
      var gy = H - 14, hx = Math.round(W * 0.64), i;
      var vis2 = Math.min(1, f / 0.08, (1 - f) / 0.08 + 0.0001);
      /* sky */
      for (i = 0; i < 10; i += 1) { r(0, Math.floor(i * H / 10), W, Math.ceil(H / 10) + 1, css(mixc(C.skyA, C.skyB, i / 9))); }
      /* sun */
      var sy = H + (SUNY[s] + (SUNY[s2] - SUNY[s]) * nb), sr = SUNR[s] + (SUNR[s2] - SUNR[s]) * nb, sx = Math.round(W * 0.2);
      ctx.fillStyle = css(C.sun, 0.35); ctx.beginPath(); ctx.arc(sx, sy, sr + 3 + (s === 1 ? Math.sin(t * 2) : 0), 0, 6.3); ctx.fill();
      ctx.fillStyle = css(C.sun); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.3); ctx.fill();
      /* clouds */
      for (i = 0; i < 3; i += 1) {
        var cx = ((i * W / 3 + t * (2 + i * 0.6)) % (W + 40)) - 20, cy = H - 52 - i * 4;
        ctx.globalAlpha = 0.9; ctx.fillStyle = css(C.cloud);
        ctx.fillRect(Math.round(cx), Math.round(cy), 12, 2); ctx.fillRect(Math.round(cx) + 2, Math.round(cy) - 1, 7, 1); ctx.fillRect(Math.round(cx) + 1, Math.round(cy) + 2, 9, 1);
        ctx.globalAlpha = 1;
      }
      /* cultivation sky: runic ring, floating immortal peaks, a sword flier */
      ctx.globalAlpha = 0.55;
      for (i = 0; i < 14; i += 1) {
        var ra = t * 0.35 + i * 0.449, rr = sr + 11;
        r(sx + Math.cos(ra) * rr, sy + Math.sin(ra) * rr, (i % 3 === 0) ? 2 : 1, 1, css(C.sun));
      }
      ctx.globalAlpha = 1;
      var fu = (t / 13) % 1, fx = -16 + fu * (W + 32), fyy = H - 62 + Math.sin(fu * 6.28) * 3;
      for (i = 1; i < 12; i += 1) { ctx.globalAlpha = 0.6 - i * 0.05; r(fx - i * 2, fyy + 1 + (i % 2), 1, 1, '#bfeaff'); }
      ctx.globalAlpha = 1;
      line(fx - 3, fyy + 2, fx + 4, fyy, '#f4fbff'); r(fx + 4, fyy - 1, 1, 1, '#9fe0ff');
      r(fx, fyy - 4, 1, 1, '#f0c9a0'); r(fx, fyy - 3, 1, 2, '#3b8ea5'); r(fx - 1, fyy - 3, 1, 1, '#3b8ea5');
      /* mountains */
      var x, y;
      for (x = 0; x < W; x += 1) { y = Math.round(farY(x)); r(x, y, 1, H - y, css(C.far)); }
      /* a pagoda on the far ridge */
      var pgx = Math.round(W * 0.52), pgy = Math.round(farY(pgx)), pw = mixc(rgb('#d9c7a4'), C.far, 0.3), pr = mixc(C.roof, C.far, 0.25);
      r(pgx - 2, pgy - 2, 5, 3, css(pw)); r(pgx - 3, pgy - 3, 7, 1, css(pr)); r(pgx - 1, pgy - 5, 3, 2, css(pw)); r(pgx - 2, pgy - 6, 5, 1, css(pr));
      r(pgx, pgy - 8, 1, 2, css(pw)); r(pgx - 1, pgy - 9, 3, 1, css(pr)); r(pgx, pgy - 11, 1, 2, '#e0b84a');
      for (x = 0; x < W; x += 1) { y = Math.round(nearY(x)); r(x, y, 1, gy - y + 1, css(C.near)); if (snowW > 0.05 && (x + y) % 3 === 0) { ctx.globalAlpha = snowW; r(x, y, 1, 1, '#ffffff'); ctx.globalAlpha = 1; } }
      /* drifting mist */
      for (i = 0; i < 3; i += 1) {
        ctx.globalAlpha = 0.3 * (1 - snowW * 0.4); y = Math.round(H - 33 + i * 5);
        for (x = ((t * (2 + i)) % 34) - 34; x < W; x += 34) { r(x + i * 9, y, 16 + i * 4, 1, '#ffffff'); r(x + i * 9 + 3, y - 1, 9, 1, '#ffffff'); }
      }
      ctx.globalAlpha = 1;
      /* green scenery on the mountain side */
      var tc = css(C.tree), tl = css(mixc(C.tree, [255, 255, 255], 0.25));
      trees.forEach(function (tr) {
        var sz = tr.big ? 4 : 3;
        r(tr.x + 1, tr.y + sz - 1, 1, 2, '#5b3b24');
        r(tr.x, tr.y, sz, sz - 1, tc); r(tr.x + 1, tr.y - 1, sz - 2, 1, tc); r(tr.x, tr.y, 1, 1, tl);
        if (snowW > 0.05) { ctx.globalAlpha = snowW; r(tr.x + 1, tr.y - 1, sz - 2, 1, '#ffffff'); ctx.globalAlpha = 1; }
      });
      /* yard */
      r(0, gy, W, H - gy, css(C.ground));
      var dk = css(mixc(C.ground, [0, 0, 0], 0.18));
      for (x = 0; x < W; x += 4) { y = gy + 1 + ((x * 7) % 11); if (y < H) { r(x, y, 1, 1, dk); } }
      if (snowW > 0.05) { ctx.globalAlpha = snowW; for (x = 0; x < W; x += 9) { r(x, gy + 2 + ((x * 5) % 9), 5, 1, '#ffffff'); } ctx.globalAlpha = 1; }
      /* the old house */
      r(hx + 1, gy - 11, 26, 11, '#e6d9be');
      r(hx + 1, gy - 11, 1, 11, '#7a5233'); r(hx + 26, gy - 11, 1, 11, '#7a5233'); r(hx + 1, gy - 6, 26, 1, '#cdbf9f');
      r(hx + 11, gy - 7, 5, 7, '#5a3a22'); r(hx + 14, gy - 4, 1, 1, '#e0b84a');
      r(hx + 4, gy - 9, 4, 4, '#7a5233'); r(hx + 5, gy - 8, 2, 2, '#f3d777');
      r(hx + 19, gy - 9, 4, 4, '#7a5233'); r(hx + 20, gy - 8, 2, 2, '#f3d777');
      for (i = 0; i < 9; i += 1) {
        var rowc = (i % 2) ? css(mixc(C.roof, [0, 0, 0], 0.12)) : css(C.roof);
        var sh = i > 5 ? 1 : 0;
        r(hx - 2 + i + sh, gy - 12 - i, 32 - 2 * i - sh, 1, rowc);
        if (snowW > 0.05) { ctx.globalAlpha = snowW * (i >= 2 ? 0.95 : 0.5); r(hx - 2 + i + sh, gy - 12 - i, 32 - 2 * i - sh, 1, '#ffffff'); ctx.globalAlpha = 1; }
      }
      r(hx + 5, gy - 15, 2, 1, '#6f8f48'); r(hx + 20, gy - 13, 3, 1, '#6f8f48');
      r(hx + 22, gy - 23, 3, 7, '#8a5a44'); if (snowW > 0.05) { ctx.globalAlpha = snowW; r(hx + 22, gy - 23, 3, 1, '#ffffff'); ctx.globalAlpha = 1; }
      for (i = 0; i < 6; i += 1) {
        var pyy = (t * 5 + i * 4) % 24;
        ctx.globalAlpha = Math.max(0, 0.7 - pyy / 30); r(hx + 23 + Math.sin(t + i) * 2 + pyy * 0.15, gy - 25 - pyy, 2, 1, '#f4f4f4'); ctx.globalAlpha = 1;
      }
      /* the tree beside the house */
      var tx = Math.min(hx + 40, W - 12), dens = LEAFD[s] + (LEAFD[s2] - LEAFD[s]) * nb;
      r(tx, gy - 13, 3, 13, '#6b4a2f'); r(tx - 4, gy - 14, 4, 1, '#6b4a2f'); r(tx + 3, gy - 17, 4, 1, '#6b4a2f'); r(tx - 4, gy - 17, 1, 3, '#6b4a2f'); r(tx + 6, gy - 20, 1, 3, '#6b4a2f');
      if (dens > 0.02) {
        ctx.globalAlpha = dens; ctx.fillStyle = css(C.leaf);
        for (i = -6; i <= 6; i += 1) { var wd = Math.round(Math.sqrt(36 - i * i) * 2); ctx.fillRect(Math.round(tx + 1 - wd / 2), gy - 18 + i, wd, 1); }
        ctx.fillStyle = css(mixc(C.leaf, [255, 255, 255], 0.3)); ctx.fillRect(tx - 2, gy - 22, 3, 1); ctx.fillRect(tx + 2, gy - 19, 2, 1);
        ctx.globalAlpha = 1;
      }
      if (snowW > 0.05) { ctx.globalAlpha = snowW; r(tx - 4, gy - 15, 4, 1, '#ffffff'); r(tx + 3, gy - 18, 4, 1, '#ffffff'); r(tx - 1, gy - 14, 5, 1, '#ffffff'); ctx.globalAlpha = 1; }
      /* a few broken fence posts */
      for (i = 0; i < 4; i += 1) { if (i !== 2) { r(hx + 30 + i * 2, gy - 3 - (i % 2), 1, 4 + (i % 2), '#8b6b4a'); } }
      /* the family, season by season */
      var fy = gy + 5, A = vis2, ca;
      var DK = '#2b2118', SK = '#f0c9a0', GR = '#c9c9c9';
      if (s === 0) {
        var kx = W * 0.12 + (Math.sin(t * 0.7) * 0.5 + 0.5) * (hx - 16 - W * 0.12), kd = Math.cos(t * 0.7) > 0 ? 1 : -1;
        var hop = Math.abs(Math.sin(t * 5)) * 2;
        ctx.globalAlpha = 1; r(kx + kd * 7, fy - 1 - Math.abs(Math.sin(t * 6)) * 5, 2, 2, '#e04b4b');
        person(kx, fy, { h: 9, hd: 4, bw: 4, kid: true, walk: true, bob: hop, dir: kd, skin: SK, hair: DK, cloth: '#e8a23a', pants: '#3b5b8c', a: A });
        person(hx + 8, gy - 1, { h: 14, dir: -1, skin: SK, hair: DK, cloth: '#3a6ea5', pants: '#2a2a38', bob: (Math.sin(t * 1.2) > 0.6 ? 1 : 0), a: A });
        person(hx + 18, gy - 1, { h: 13, dir: -1, skin: SK, hair: DK, long: true, cloth: '#c0504d', skirt: true, pants: '#6a3b3b', bob: (Math.sin(t * 1.2 + 1) > 0.6 ? 1 : 0), a: A });
        var bx2 = hx - 6 + Math.sin(t * 1.5) * 8, by2 = gy - 14 + Math.cos(t * 2.1) * 3;
        ctx.globalAlpha = A; r(bx2, by2, 1, 1, '#ffd23a'); r(bx2 + 1, by2 + ((tick & 1) ? 0 : 1), 1, 1, '#ffd23a'); ctx.globalAlpha = 1;
      } else if (s === 1) {
        var ph = t * 1.8, yx = W * 0.3 + Math.sin(ph) * 5;
        var yp = person(yx, fy, { h: 13, hd: 4, bw: 5, walk: true, band: '#d6453d', dir: 1, skin: SK, hair: DK, cloth: '#3b8ea5', pants: '#3a3a4a', a: A });
                var ang = -1.3 + (Math.sin(ph * 2) * 0.5 + 0.5) * 1.7;
        ctx.globalAlpha = A; line(yp.hx, yp.hy, yp.hx + Math.cos(ang) * 10, yp.hy + Math.sin(ang) * 10, '#dfe6ee'); r(yp.hx, yp.hy, 1, 1, '#6b4a2b'); ctx.globalAlpha = 1;
        person(hx + 8, gy - 1, { h: 14, dir: -1, skin: SK, hair: GR, cloth: '#2f5f93', pants: '#2a2a38', bent: true, a: A });
        person(hx + 18, gy - 1, { h: 13, dir: -1, skin: SK, hair: GR, long: true, cloth: '#b0453f', skirt: true, pants: '#6a3b3b', bent: true, a: A });
      } else if (s === 2) {
        var mx = W * 0.2 + (Math.sin(t * 0.35) * 0.5 + 0.5) * (hx - 22 - W * 0.2), md = Math.cos(t * 0.35) > 0 ? 1 : -1;
        var mp = person(mx, fy, { h: 14, hd: 4, bw: 5, walk: true, slow: true, dir: md, skin: SK, hair: DK, bun: true, beard: '#3a2c20', cloth: '#7a5b3a', pants: '#2a2a38', a: A });
        ctx.globalAlpha = A; line(mp.hx, mp.hy + 1, mp.hx - md * 3, mp.hy - 8, '#7a5b3a'); r(mp.hx - md * 3 - (md > 0 ? 0 : 1), mp.hy - 9, 2, 1, '#9aa3ad'); ctx.globalAlpha = 1;
        smallGrave(hx - 11, gy + 6, snowW, A); smallGrave(hx - 4, gy + 6, snowW, A);
      } else {
        var gx = Math.round(W * 0.3), ow = f < 0.5 ? (f / 0.5) : 1, ox = W * 0.16 + (gx - W * 0.16) * ow;
        var manA = f < 0.6 ? 1 : Math.max(0, 1 - (f - 0.6) / 0.2), graveA = f < 0.7 ? 0 : Math.min(1, (f - 0.7) / 0.15);
        smallGrave(hx - 11, gy + 6, snowW, 1); smallGrave(hx - 4, gy + 6, snowW, 1);
        if (manA > 0.01) {
          var sit = f > 0.52;
          var op = person(ox, fy, { h: sit ? 9 : 12, hd: 4, bw: 5, walk: !sit, slow: true, bent: true, dir: 1, skin: SK, hair: '#f2f2f2', beard: '#f2f2f2', cloth: '#6b6f7a', pants: '#3a3a4a', a: manA * A });
          ctx.globalAlpha = manA; line(op.hx + 1, op.hy + 1, op.hx + 1, fy, '#7a5b3a'); r(op.hx, op.hy, 2, 1, '#7a5b3a'); ctx.globalAlpha = 1;
        }
        if (f > 0.58 && f < 0.9) {
          for (i = 0; i < 7; i += 1) {
            var sp = ((f - 0.58) * 9 + i * 0.13) % 1;
            ctx.globalAlpha = Math.max(0, 1 - sp) * 0.9; r(gx - 3 + i * 1.1 + Math.sin(t * 2 + i) * 2, fy - 9 - sp * 26, 1, 1, '#f6fbff'); ctx.globalAlpha = 1;
          }
        }
        if (graveA > 0.01) { grave(gx, gy + 7, Math.max(snowW, 0.7), graveA * (nb > 0 ? (1 - nb) : 1)); }
      }
      if (s === 0 && f < 0.1) { grave(Math.round(W * 0.3), gy + 7, 0, 1 - f / 0.1); }
      /* spirit qi and gu glow rising from the ground */
      var QC = ['#9fe8ff', '#ffe29a', '#c9a6ff'];
      for (i = 0; i < 16; i += 1) {
        var qx = (i * 37.7 + Math.sin(t * 0.7 + i) * 5) % W, qy = gy + 4 - ((t * (3 + (i % 3)) + i * 11) % 46), qa = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
        ctx.globalAlpha = 0.18 * qa; r(qx - 1, qy - 1, 3, 3, QC[i % 3]);
        ctx.globalAlpha = 0.5 + 0.5 * qa; r(qx, qy, 1, 1, QC[i % 3]);
      }
      ctx.globalAlpha = 1;
      /* the seasons' own weather */
      particles(s, 1 - nb, t); if (nb > 0) { particles(s2, nb, t); }
    }
    function frame() { if (!vis || document.hidden) { return; } tick += 1; draw(Date.now()); }
    function start() {
      if (!layout()) { return; }
      if (reduce) { t0 = Date.now() - SEASON * 0.3; draw(Date.now()); }
      else { draw(Date.now()); }
    }
    start();
    if (window.ResizeObserver) { new ResizeObserver(function () { if (layout()) { draw(Date.now()); } }).observe(box); }
    if (window.IntersectionObserver) { new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }).observe(box); }
    if (!reduce) { setInterval(function () { if (!W) { layout(); } frame(); }, 100); }
  }
  makeLife(document.getElementById('lifeBox'));

  setEdition(recall('ri-edition') || recall('ri-lang'));
  updateStart();
  route();
  fetch(LIB + 'index.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (ix) {
    if (!ix || !ix.chapters) { return; }
    var fresh = {};
    ix.chapters.forEach(function (c) { fresh[String(c.n)] = c.t; });
    INDEX = fresh;
    updateStart();
    if (curCh && !rdEl.hidden) { setNavState(curCh); }
    if (!chOv.hidden) { renderChapters(); }
  }).catch(function () {});
  setTheme(recall('ri-theme') || (recall('ri-mode') === 'black' ? 'night' : 'auto'));
})();
