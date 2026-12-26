/* ============================================================
   참포도나무교회 v5 「Cinematic」 — main.js
   · 시네마틱 히어로 (스크롤 고정 + 파랄락스 + Canvas 파티클)
   · 상단 진행 바 · 플로팅 글래스 내비게이션
   · 말씀 낭독 플레이어 (성우 음성 MP3 · HTMLAudioElement)
   · 주보 3D 틸트 · 확대 뷰어 · 인쇄
   · 벤토 골드 스포트라이트 · 스크롤 리빌
   · 모바일 플로팅 캡슐 독 · 주소/계좌 복사 토스트 · 공유 · 큰 글씨
   ============================================================ */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (id) { return doc.getElementById(id); };
  var clamp = function (v, min, max) { return Math.min(max, Math.max(min, v)); };
  var smooth = function (a, b, x) {
    var t = clamp((x - a) / (b - a || 1), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* ---------------- 토스트 ---------------- */
  var toastEl = $('toast');
  var toastTimer = null;
  function toast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-on');
    }, ms || 2600);
  }

  /* ---------------- 복사 ---------------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    doc.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = doc.execCommand('copy'); } catch (err) { ok = false; }
    doc.body.removeChild(ta);
    return ok;
  }

  ['copyAddress', 'copyAccount'].forEach(function (id) {
    var btn = $(id);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = btn.dataset.address || btn.dataset.account || '';
      var msg = btn.dataset.copied || '복사되었습니다';
      Promise.resolve(copyText(text)).then(function (ok) {
        toast(ok === false ? '복사하지 못했습니다. 길게 눌러 선택해 주세요.' : msg);
      });
    });
  });

  /* ---------------- 공유 ---------------- */
  function sharePage(title, text, copyMsg) {
    var url = location.href.split('#')[0];
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: url }).catch(function (err) {
        if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return;
        fallback();
      });
      return;
    }
    fallback();

    function fallback() {
      Promise.resolve(copyText(url)).then(function (ok) {
        toast(ok === false ? '주소를 복사하지 못했습니다.' : (copyMsg || '교회 홈페이지 주소가 복사되었습니다'));
      });
    }
  }

  var shareTop = $('shareTop');
  if (shareTop) {
    shareTop.addEventListener('click', function () {
      sharePage('참포도나무교회', '참포도나무교회 · 주일예배 오전 11:00 · 서울 중랑구 중랑역로 220', '교회 홈페이지 주소가 복사되었습니다');
    });
  }
  var shareFooter = $('shareFooter');
  if (shareFooter) {
    shareFooter.addEventListener('click', function () {
      sharePage('참포도나무교회', '참포도나무교회 · 주일예배 오전 11:00 · 서울 중랑구 중랑역로 220', '교회 홈페이지 주소가 복사되었습니다');
    });
  }
  var shareJubo = $('shareJubo');
  if (shareJubo) {
    shareJubo.addEventListener('click', function () {
      sharePage('참포도나무교회 이번 주 주보', '참포도나무교회 이번 주 주보 (2026. 12. 27) · 제26권 52호', '이번 주 주보 주소가 복사되었습니다');
    });
  }

  /* ---------------- 큰 글씨 토글 ---------------- */
  (function textSize() {
    var btn = $('textSizeToggle');
    if (!btn) return;
    var KEY = 'tv-big-text';
    var saved = false;
    try { saved = window.localStorage.getItem(KEY) === '1'; } catch (err) { saved = false; }

    function apply(on) {
      root.classList.toggle('big-text', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? '본문 글씨 원래 크기로' : '본문 글씨 크게 보기');
      try { window.localStorage.setItem(KEY, on ? '1' : '0'); } catch (err) {}
      window.setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 60);
    }
    if (saved) apply(true);
    btn.addEventListener('click', function () {
      var on = root.classList.contains('big-text');
      apply(!on);
      toast(on ? '글씨를 원래 크기로 되돌렸습니다' : '글씨를 크게 보여 드립니다', 2000);
    });
  })();

  /* ---------------- 시간대별 앰비언트 라이트 ---------------- */
  /* 아침 06–11 맑은 햇살 · 낮 11–17 아이보리와 초록 · 저녁 17–21 노을 · 밤 21–06 촛불
     CSS 변수만 바꾸므로 레이아웃·페인트 부하는 없습니다. */
  (function ambientLight() {
    var body = doc.body;
    var meta = doc.querySelector('meta[name="theme-color"]');
    var theme = { morning: '#FBF7EC', day: '#F7F4EC', evening: '#FAF4E9', night: '#F3F2EB' };
    function period(h) {
      if (h >= 6 && h < 11) return 'morning';
      if (h >= 11 && h < 17) return 'day';
      if (h >= 17 && h < 21) return 'evening';
      return 'night';
    }
    var last = '';
    function apply() {
      var p = period(new Date().getHours());
      if (p === last) return;
      last = p;
      body.setAttribute('data-time', p);
      if (meta) meta.setAttribute('content', theme[p]);
    }
    apply();
    window.setInterval(apply, 60000);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) apply(); });
  })();

  /* ---------------- 스크롤 진행 · 헤더 · 독 ---------------- */
  var progress = doc.querySelector('.progress');
  var progressBar = $('progressBar');
  var header = $('siteHeader');
  var navLinks = [].slice.call(doc.querySelectorAll('.nav a'));
  var dockLinks = [].slice.call(doc.querySelectorAll('.dock a'));
  var heroStage = $('heroStage');
  var heroFrame = $('heroFrame');
  var heroIntro = $('heroIntro');
  var heroVerse = $('heroVerse');
  var heroMedia = $('heroMedia');
  var heroDim = $('heroDim');
  var heroCue = doc.querySelector('.hero-cue');

  var watched = ['week', 'jubo', 'worship', 'about', 'directions'].map(function (id) {
    return { id: id, el: $(id) };
  }).filter(function (o) { return o.el; });

  function setCurrent(activeId) {
    navLinks.forEach(function (a) {
      a.classList.toggle('is-current', a.getAttribute('href') === '#' + activeId);
    });
    dockLinks.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('href') === '#' + activeId);
      if (a.getAttribute('href') === '#' + activeId) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  var lastActive = '__';

  function scrollFrame() {
    var y = window.pageYOffset || root.scrollTop || 0;
    var docH = root.scrollHeight - window.innerHeight;
    var p = docH > 0 ? clamp(y / docH, 0, 1) : 0;

    if (progressBar) progressBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    if (progress) progress.classList.toggle('is-on', y > 40);
    if (header) header.classList.toggle('is-solid', y > 48);

    /* 히어로 장면 전환 */
    if (heroStage && !reduceMQ.matches) {
      var rect = heroStage.getBoundingClientRect();
      var total = heroStage.offsetHeight - window.innerHeight;
      var hp = total > 0 ? clamp(-rect.top / total, 0, 1) : 0;
      var out = smooth(0.1, 0.4, hp);
      var inn = smooth(0.42, 0.68, hp);

      if (heroIntro) {
        heroIntro.style.opacity = (1 - out).toFixed(3);
        heroIntro.style.transform = 'translate3d(0,' + (-48 * out).toFixed(1) + 'px,0)';
        heroIntro.style.pointerEvents = out > 0.5 ? 'none' : '';
        if ('inert' in heroIntro) heroIntro.inert = out > 0.98;
      }
      if (heroVerse) {
        heroVerse.style.opacity = inn.toFixed(3);
        heroVerse.style.transform = 'translate3d(0,' + (36 * (1 - inn)).toFixed(1) + 'px,0)';
      }
      if (heroMedia) {
        heroMedia.style.transform = 'scale(' + (1.04 + 0.08 * hp).toFixed(4) + ') translate3d(0,' + (-1.2 * hp).toFixed(2) + '%,0)';
      }
      /* 빛의 문 — 스크롤에 따라 히어로 액자가 둥근 카드로 축소 */
      if (heroFrame) {
        var morph = smooth(0.16, 0.78, hp);
        heroFrame.style.setProperty('--fs', (1 - 0.10 * morph).toFixed(4));
        heroFrame.style.setProperty('--fr', (28 * morph).toFixed(1) + 'px');
        heroFrame.style.setProperty('--mo', morph.toFixed(3));
      }
      if (heroDim) heroDim.style.opacity = (0.16 * out + 0.58 * inn).toFixed(3);
      if (heroCue) heroCue.style.opacity = (1 - out).toFixed(3);
    }

    /* v6 — 말씀 리빌 · 주보 쉬머/틸트 */
    v6Scroll();

    /* 현재 위치 메뉴 — 기준선보다 위에 있는 섹션 중 가장 가까운 곳 */
    var line = y + window.innerHeight * 0.42;
    var active = '', bestTop = -Infinity;
    watched.forEach(function (s) {
      var top = s.el.getBoundingClientRect().top + y;
      if (top - 4 <= line && top > bestTop) { bestTop = top; active = s.id; }
    });
    if (active !== lastActive) { lastActive = active; setCurrent(active); }
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      scrollFrame();
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  /* ---------------- 히어로 Canvas 파티클 ---------------- */
  (function heroCanvas() {
    var cvs = $('heroCanvas');
    if (!cvs) return;
    var ctx = cvs.getContext('2d', { alpha: true, desynchronized: true });
    if (!ctx) return;

    var W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    var bokeh = [], snow = [], sparks = [], raf = 0, last = 0, visible = true;
    var tx = 0, ty = 0, px = 0, py = 0;
    var sparkBudget = 0;

    function sprite(size, stops) {
      var c = doc.createElement('canvas');
      c.width = c.height = size;
      var g = c.getContext('2d');
      var r = size / 2;
      var grd = g.createRadialGradient(r, r, 0, r, r, r);
      stops.forEach(function (s) { grd.addColorStop(s[0], s[1]); });
      g.fillStyle = grd;
      g.beginPath();
      g.arc(r, r, r, 0, Math.PI * 2);
      g.fill();
      return c;
    }

    var glow = sprite(128, [
      [0, 'rgba(255, 249, 232, 0.95)'],
      [0.28, 'rgba(255, 226, 172, 0.55)'],
      [0.62, 'rgba(240, 196, 126, 0.16)'],
      [1, 'rgba(240, 196, 126, 0)']
    ]);
    var flake = sprite(64, [
      [0, 'rgba(255, 255, 255, 0.95)'],
      [0.36, 'rgba(240, 248, 255, 0.55)'],
      [1, 'rgba(230, 240, 255, 0)']
    ]);
    var sparkSprite = sprite(64, [
      [0, 'rgba(255, 253, 245, 1)'],
      [0.2, 'rgba(255, 238, 200, 0.95)'],
      [0.48, 'rgba(235, 190, 118, 0.5)'],
      [1, 'rgba(226, 168, 84, 0)']
    ]);

    function rand(a, b) { return a + Math.random() * (b - a); }

    function seed() {
      bokeh = [];
      snow = [];
      var small = W < 660;
      var nb = small ? 16 : (W < 1100 ? 26 : 38);
      var ns = small ? 34 : (W < 1100 ? 56 : 84);

      for (var i = 0; i < nb; i++) {
        var right = Math.random() < 0.68;
        bokeh.push({
          x: right ? rand(W * 0.34, W * 1.04) : rand(-0.04 * W, W * 0.7),
          y: rand(-0.05 * H, H * 1.05),
          r: rand(small ? 9 : 16, small ? 30 : 62),
          a: rand(0.07, small ? 0.2 : 0.3),
          ph: rand(0, Math.PI * 2),
          sp: rand(0.00018, 0.0006),
          vy: rand(-5, 5),
          depth: rand(0.35, 1)
        });
      }
      for (var j = 0; j < ns; j++) {
        snow.push({
          x: rand(0, W),
          y: rand(-0.1 * H, H),
          r: rand(0.7, small ? 2.1 : 2.6),
          a: rand(0.16, 0.5),
          vy: rand(9, 26),
          ph: rand(0, Math.PI * 2),
          sw: rand(0.4, 1.5),
          depth: rand(0.15, 0.6)
        });
      }
    }

    function paint(t) {
      ctx.clearRect(0, 0, W, H);

      var i, b, s;
      for (i = 0; i < bokeh.length; i++) {
        b = bokeh[i];
        var ox = Math.sin(b.ph) * 12 + px * 20 * b.depth;
        var oy = Math.cos(b.ph * 0.83) * 9 + py * 14 * b.depth;
        ctx.globalAlpha = b.a * (0.72 + 0.28 * Math.sin(b.ph * 2.1));
        ctx.drawImage(glow, b.x + ox - b.r, b.y + oy - b.r, b.r * 2, b.r * 2);
      }
      for (i = 0; i < snow.length; i++) {
        s = snow[i];
        var sx = s.x + Math.sin(s.ph) * 9 + px * 26 * s.depth;
        var sy = s.y + py * 18 * s.depth;
        var size = s.r * 6;
        ctx.globalAlpha = s.a;
        ctx.drawImage(flake, sx - size / 2, sy - size / 2, size, size);
      }
      for (i = 0; i < sparks.length; i++) {
        var k = sparks[i];
        var ks = k.r * (0.45 + 0.55 * k.life);
        ctx.globalAlpha = Math.max(0, k.life) * k.a;
        ctx.drawImage(sparkSprite, k.x - ks / 2, k.y - ks / 2, ks, ks);
      }
      ctx.globalAlpha = 1;

      if (t !== undefined) last = t;
    }

    function resize() {
      W = Math.max(1, Math.round(cvs.clientWidth || 1));
      H = Math.max(1, Math.round(cvs.clientHeight || 1));
      cvs.width = Math.round(W * dpr);
      cvs.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      paint();
    }

    function frame(t) {
      raf = window.requestAnimationFrame(frame);
      if (!last) last = t;
      var dt = Math.min(64, t - last);
      if (!dt) return;
      var dts = dt / 1000;
      last = t;

      px += (tx - px) * 0.05;
      py += (ty - py) * 0.05;

      var i;
      for (i = 0; i < bokeh.length; i++) {
        var b = bokeh[i];
        b.ph += b.sp * dt;
        b.y += b.vy * dts;
        if (b.y < -b.r) b.y = H + b.r;
        else if (b.y > H + b.r) b.y = -b.r;
      }
      for (i = 0; i < snow.length; i++) {
        var s = snow[i];
        s.ph += 0.0007 * dt * s.sw;
        s.y += s.vy * dts;
        s.x += Math.sin(s.ph) * 7 * dts;
        if (s.y > H + 8) { s.y = -8; s.x = rand(0, W); }
        if (s.x < -10) s.x = W + 10;
        else if (s.x > W + 10) s.x = -10;
      }
      for (i = sparks.length - 1; i >= 0; i--) {
        var k = sparks[i];
        k.life -= dts / k.ttl;
        if (k.life <= 0) { sparks.splice(i, 1); continue; }
        k.x += k.vx * dts;
        k.y += k.vy * dts;
        k.vx += k.ax * dts;
        k.vy += (k.ay - 18) * dts;
      }
      paint();
    }

    function start() {
      if (raf || reduceMQ.matches) return;
      last = 0;
      raf = window.requestAnimationFrame(frame);
    }
    function stop() {
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    }

    resize();
    if (!reduceMQ.matches) start();

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        resize();
      }, 160);
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible && !doc.hidden) start(); else stop();
      }, { threshold: 0.02 }).observe(cvs);
    }
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) stop(); else if (visible) start();
    });

    var hero = cvs.closest('.hero') || cvs.parentNode;

    /* 손끝 금빛 입자 — 프레임이 축소돼도 좌표가 어긋나지 않게 화면→캔버스 변환 */
    function localPoint(clientX, clientY) {
      var r = cvs.getBoundingClientRect();
      var kx = r.width ? W / r.width : 1;
      var ky = r.height ? H / r.height : 1;
      return { x: (clientX - r.left) * kx, y: (clientY - r.top) * ky };
    }
    function spark(x, y, n, strong) {
      if (reduceMQ.matches) return;
      var count = n || 3;
      for (var i = 0; i < count; i++) {
        if (sparks.length > 90) sparks.shift();
        sparks.push({
          x: x + rand(-7, 7),
          y: y + rand(-7, 7),
          vx: rand(-13, 13),
          vy: rand(-34, -10) * (strong ? 1.7 : 1),
          ax: rand(-9, 9),
          ay: rand(-5, 6),
          r: rand(5, strong ? 17 : 12),
          a: rand(0.5, 0.95),
          life: 1,
          ttl: rand(0.75, strong ? 1.6 : 1.15)
        });
      }
    }

    hero.addEventListener('pointermove', function (e) {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
      /* 터치 드래그는 조금 더 촘촘히, 마우스는 가볍게 */
      sparkBudget += e.pointerType === 'touch' ? 1 : 0.42;
      if (sparkBudget >= 1) {
        sparkBudget = 0;
        var p = localPoint(e.clientX, e.clientY);
        spark(p.x, p.y, 1, false);
      }
    }, { passive: true });
    hero.addEventListener('pointerdown', function (e) {
      var p = localPoint(e.clientX, e.clientY);
      spark(p.x, p.y, 7, true);
    }, { passive: true });
    hero.addEventListener('pointerleave', function () { tx = 0; ty = 0; }, { passive: true });

    reduceMQ.addEventListener('change', function () {
      if (reduceMQ.matches) { stop(); paint(); } else { start(); }
    });
  })();

  /* ---------------- 히어로 트리 반짝임 배치 ---------------- */
  (function twinkle() {
    var layer = doc ? doc.querySelector('.hero-twinkles') : null;
    if (!layer) return;
    var media = layer.parentNode;
    var photo = media ? media.querySelector('img') : null;
    if (!media || !photo) return;

    var dots = [].slice.call(layer.children);
    if (!dots.length) return;

    function ratio(v) {
      var n = parseFloat(v);
      if (isNaN(n)) n = 50;
      return clamp(n / 100, 0, 1);
    }
    function align(token) {
      if (!token || token.indexOf('%') === -1) return 0.5;
      return ratio(token);
    }

    function place() {
      var boxW = photo.clientWidth;
      var boxH = photo.clientHeight;
      var natW = photo.naturalWidth;
      var natH = photo.naturalHeight;
      if (!boxW || !boxH || !natW || !natH) return;

      var scale = Math.max(boxW / natW, boxH / natH);
      var drawW = natW * scale;
      var drawH = natH * scale;

      var pos = (window.getComputedStyle(photo).objectPosition || '50% 50%').split(/\s+/);
      var offX = (boxW - drawW) * align(pos[0]);
      var offY = (boxH - drawH) * align(pos[1]);

      var unit = Math.min(13, Math.max(5, drawW * 0.0088));
      layer.style.setProperty('--k', unit.toFixed(2) + 'px');

      dots.forEach(function (dot) {
        var x = offX + ratio(dot.style.getPropertyValue('--x')) * drawW;
        var y = offY + ratio(dot.style.getPropertyValue('--y')) * drawH;
        dot.style.left = x.toFixed(1) + 'px';
        dot.style.top = y.toFixed(1) + 'px';
      });
      layer.classList.add('is-ready');
    }

    place();
    if (photo.complete) place();
    else photo.addEventListener('load', place);

    var t = null;
    window.addEventListener('resize', function () {
      window.clearTimeout(t);
      t = window.setTimeout(place, 140);
    }, { passive: true });
  })();

  /* ---------------- 스크롤 리빌 ---------------- */
  (function reveal() {
    var els = [].slice.call(doc.querySelectorAll('.reveal'));
    if (!els.length) return;
    if (reduceMQ.matches || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ---------------- 벤토 골드 스포트라이트 ---------------- */
  (function spotlight() {
    var cards = [].slice.call(doc.querySelectorAll('.spot'));
    if (!cards.length) return;

    cards.forEach(function (card) {
      var raf = 0, mx = 50, my = 0;
      function paint() {
        raf = 0;
        card.style.setProperty('--mx', mx.toFixed(1) + '%');
        card.style.setProperty('--my', my.toFixed(1) + '%');
      }
      function move(e) {
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        mx = ((e.clientX - r.left) / r.width) * 100;
        my = ((e.clientY - r.top) / r.height) * 100;
        if (!raf) raf = window.requestAnimationFrame(paint);
      }
      card.addEventListener('pointermove', move, { passive: true });
      card.addEventListener('pointerdown', move, { passive: true });
      card.addEventListener('pointerleave', function () {
        mx = 50; my = 0;
        if (!raf) raf = window.requestAnimationFrame(paint);
      }, { passive: true });
    });
  })();

  /* ---------------- 주보 3D 틸트 ---------------- */
  (function tilt() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (reduceMQ.matches) return;

    var cards = [].slice.call(doc.querySelectorAll('[data-tilt]'));
    cards.forEach(function (card) {
      var raf = 0, rx = 0, ry = 0, gx = 50, gy = 0, active = false;

      function paint() {
        raf = 0;
        card.style.setProperty('--rx', rx.toFixed(2) + 'deg');
        card.style.setProperty('--ry', ry.toFixed(2) + 'deg');
        card.style.setProperty('--gx', gx.toFixed(1) + '%');
        card.style.setProperty('--gy', gy.toFixed(1) + '%');
      }
      function move(e) {
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var nx = clamp((e.clientX - r.left) / r.width, 0, 1) - 0.5;
        var ny = clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5;
        rx = -ny * 7;
        ry = nx * 7;
        gx = (nx + 0.5) * 100;
        gy = (ny + 0.5) * 100;
        if (!raf) raf = window.requestAnimationFrame(paint);
      }
      function reset() {
        active = false;
        rx = 0; ry = 0; gx = 50; gy = 0;
        if (!raf) raf = window.requestAnimationFrame(paint);
      }
      card.addEventListener('pointerenter', function () { active = true; }, { passive: true });
      card.addEventListener('pointermove', move, { passive: true });
      card.addEventListener('pointerleave', reset, { passive: true });
      card.addEventListener('blur', reset, true);
    });
  })();

  /* ---------------- 말씀 낭독 플레이어 (성우 음성 MP3) ---------------- */
  /* 두 낭독(12월 묵상 말씀 · 이번 주 설교 본문)이 겹쳐 재생되지 않도록
     한쪽을 누르면 다른 쪽은 스스로 멈춥니다. */
  (function players() {
    var live = [];

    function init(cfg) {
      var btn = $(cfg.btn);
      var stopBtn = $(cfg.stopBtn);
      var box = $(cfg.box);
      var label = $(cfg.label);
      var status = $(cfg.status);
      if (!btn || !box) return;

      var TRACK = { part: cfg.part, src: cfg.src };
      var LABEL_PLAY = cfg.play;
      var LABEL_PAUSE = '일시정지';
      var LABEL_RESUME = '이어서 듣기';

      var audio = $(cfg.audio);
      if (!audio) {
        audio = new window.Audio();
        audio.preload = 'metadata';
      }
      if (!audio.getAttribute('src')) audio.src = TRACK.src;

      var state = 'idle'; /* idle | playing | paused */

      function setLabel() {
        if (!label) return;
        label.textContent = state === 'playing' ? LABEL_PAUSE
          : (state === 'paused' ? LABEL_RESUME : LABEL_PLAY);
      }
      function setState(next) {
        state = next;
        box.classList.toggle('is-playing', next === 'playing');
        setLabel();
      }
      function say(msg) {
        if (status) status.textContent = msg;
      }
      function fail() {
        setState('idle');
        say('음성을 재생하지 못했습니다. 잠시 뒤 다시 눌러 주세요.');
      }
      function play() {
        var p;
        try { p = audio.play(); }
        catch (err) { fail(); return; }
        if (p && typeof p.catch === 'function') p.catch(fail);
      }
      function rewind() {
        try { audio.pause(); } catch (err) {}
        try { audio.currentTime = 0; } catch (err) {}
      }

      var api = {
        pauseFromOther: function () {
          if (state === 'idle') {
            try { audio.pause(); } catch (err) {}
            return;
          }
          setState('idle');
          rewind();
          say('다른 말씀을 듣고 계셔서 멈췄습니다. 다시 들으시려면 위 버튼을 눌러 주세요.');
        }
      };
      live.push(api);

      function hushOthers() {
        live.forEach(function (other) {
          if (other !== api) other.pauseFromOther();
        });
      }

      btn.addEventListener('click', function () {
        if (state === 'playing') {
          try { audio.pause(); } catch (err) {}
          setState('paused');
          say('잠시 멈췄습니다. 이어서 들으시려면 다시 눌러 주세요.');
          return;
        }
        if (state === 'paused') {
          hushOthers();
          setState('playing');
          say(TRACK.part + ' 낭독 중…');
          play();
          return;
        }
        hushOthers();
        try { audio.currentTime = 0; } catch (err) {}
        setState('playing');
        say(TRACK.part + ' 낭독 중…');
        play();
      });

      if (stopBtn) {
        stopBtn.addEventListener('click', function () {
          rewind();
          setState('idle');
          say('멈췄습니다. 다시 들으시려면 위 버튼을 눌러 주세요.');
        });
      }

      audio.addEventListener('playing', function () {
        if (state !== 'playing') setState('playing');
        say(TRACK.part + ' 낭독 중…');
      });
      audio.addEventListener('waiting', function () {
        if (state === 'playing') say('잠시 음성을 준비하고 있습니다…');
      });
      audio.addEventListener('pause', function () {
        if (state === 'playing' && !audio.ended) {
          setState('paused');
          say('잠시 멈췄습니다. 이어서 들으시려면 다시 눌러 주세요.');
        }
      });
      audio.addEventListener('ended', function () {
        setState('idle');
        say('낭독을 마쳤습니다. 다시 들으시려면 위 버튼을 눌러 주세요.');
        try { audio.currentTime = 0; } catch (err) {}
      });
      audio.addEventListener('error', fail);

      window.addEventListener('pagehide', function () {
        try { audio.pause(); } catch (err) {}
      });
    }

    /* ① 12월 묵상 말씀 (이번 주 · 말씀 섹션) */
    init({
      btn: 'listenBtn', stopBtn: 'stopBtn', box: 'player',
      label: 'listenLabel', status: 'playerStatus', audio: 'wordAudio',
      part: '12월 묵상 말씀', src: 'assets/audio/month-word.mp3', play: '오늘의 말씀 듣기'
    });

    /* ② 이번 주 설교 본문 (주보 섹션 · 이번 주 설교 카드) */
    init({
      btn: 'sermonListenBtn', stopBtn: 'sermonStop', box: 'sermonPlayer',
      label: 'sermonListenLabel', status: 'sermonStatus', audio: 'sermonAudio',
      part: '이번 주 설교 본문', src: 'assets/audio/week-word.mp3', play: '본문 말씀 듣기'
    });
  })();

  /* ---------------- 주보 확대 뷰어 ---------------- */
  (function viewer() {
    var box = $('viewer');
    if (!box) return;
    var stage = $('viewerStage');
    var img = $('viewerImg');
    var errBox = $('viewerError');
    var title = $('viewerTitle');
    var zoomLabel = $('zoomLabel');
    var zoomInBtn = $('zoomIn');
    var zoomOutBtn = $('zoomOut');
    var closeBtn = $('viewerClose');
    var pageBtns = [].slice.call(doc.querySelectorAll('.page-btn'));
    var openBtns = [].slice.call(doc.querySelectorAll('.bulletin-thumb, .zoom-btn, [data-open-viewer]'));

    var page = 1, zoom = 1, opener = null, prevOverflow = '';
    var STEP = 0.25, MIN = 1, MAX = 3;

    function setZoom(v, keepCenter) {
      zoom = Math.min(MAX, Math.max(MIN, Math.round(v * 100) / 100));
      img.style.width = (zoom * 100) + '%';
      zoomLabel.textContent = Math.round(zoom * 100) + '%';
      zoomOutBtn.disabled = zoom <= MIN + 0.001;
      zoomInBtn.disabled = zoom >= MAX - 0.001;
      if (keepCenter && zoom > MIN) {
        window.requestAnimationFrame(function () {
          stage.scrollLeft = Math.max(0, (stage.scrollWidth - stage.clientWidth) / 2);
        });
      }
    }

    function showPage(n) {
      page = n;
      errBox.hidden = true;
      img.hidden = false;
      img.src = 'assets/bulletin_' + n + '.png?v=57';
      img.alt = '주보 ' + n + '면 — 2026년 12월 27일';
      title.innerHTML = '주보 <span class="num">' + n + '</span>면';
      pageBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.page) === n));
      });
      stage.scrollTop = 0;
      stage.scrollLeft = 0;
      setZoom(1);
    }

    function open(n, trigger) {
      opener = trigger || null;
      prevOverflow = doc.body.style.overflow;
      doc.body.style.overflow = 'hidden';
      box.hidden = false;
      showPage(n);
      window.requestAnimationFrame(function () { closeBtn.focus(); });
    }
    function close() {
      if (box.hidden) return;
      box.hidden = true;
      doc.body.style.overflow = prevOverflow;
      if (opener && typeof opener.focus === 'function') opener.focus();
    }

    openBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        open(Number(b.dataset.page || b.dataset.openViewer) || 1, b);
      });
    });
    pageBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var n = Number(b.dataset.page) || 1;
        if (n !== page) showPage(n);
      });
    });

    zoomInBtn.addEventListener('click', function () { setZoom(zoom + STEP, true); });
    zoomOutBtn.addEventListener('click', function () { setZoom(zoom - STEP, true); });
    closeBtn.addEventListener('click', close);

    img.addEventListener('error', function () {
      img.hidden = true;
      errBox.hidden = false;
    });
    stage.addEventListener('click', function (e) {
      if (e.target === stage) close();
    });

    doc.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === '+' || e.key === '=' || e.key === 'Add') { e.preventDefault(); setZoom(zoom + STEP, true); return; }
      if (e.key === '-' || e.key === 'Subtract') { e.preventDefault(); setZoom(zoom - STEP, true); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); if (page !== 2) showPage(2); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); if (page !== 1) showPage(1); return; }
      if (e.key === 'Tab') {
        var f = [].slice.call(box.querySelectorAll('button:not([disabled])')).filter(function (el) {
          return el.offsetParent !== null;
        });
        if (!f.length) return;
        var first = f[0], lastEl = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && doc.activeElement === lastEl) { e.preventDefault(); first.focus(); }
      }
    });
  })();

  /* ---------------- 주보 보기 방식 — 이미지 ⇄ 큰 글씨 ---------------- */
  (function juboSeg() {
    var seg = $('juboSeg');
    if (!seg) return;
    var tabs = [].slice.call(seg.querySelectorAll('[role="tab"]'));
    var panels = { image: $('bulletin'), text: $('webjubo') };
    if (!tabs.length || !panels.image || !panels.text) return;
    var keys = ['image', 'text'];
    var current = 'image';

    function show(key) {
      current = key;
      tabs.forEach(function (t) {
        var on = t.dataset.panel === key;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      keys.forEach(function (k) {
        var panel = panels[k];
        if (!panel) return;
        if (k === key) {
          panel.hidden = false;
          panel.classList.remove('is-in');
          void panel.offsetWidth;
          panel.classList.add('is-in');
        } else {
          panel.hidden = true;
          panel.classList.remove('is-in');
        }
      });
    }

    seg.addEventListener('click', function (e) {
      var tab = e.target.closest('[role="tab"]');
      if (!tab) return;
      var key = tab.dataset.panel;
      if (key && key !== current) show(key);
    });

    seg.addEventListener('keydown', function (e) {
      var idx = keys.indexOf(current);
      var next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % keys.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx + keys.length - 1) % keys.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = keys.length - 1;
      if (next === null) return;
      e.preventDefault();
      show(keys[next]);
      var focusTab = tabs.filter(function (t) { return t.dataset.panel === keys[next]; })[0];
      if (focusTab) focusTab.focus();
    });
  })();

  /* ---------------- 주보 인쇄 / PDF ---------------- */
  (function print() {
    var btn = $('printBulletin');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var ua = navigator.userAgent || '';
      var inApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|wadiz|inapp/i.test(ua);
      var iPad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
      var mobile = /iPhone|iPad|iPod|Android/i.test(ua) || iPad;
      var canPrint = !mobile && !inApp && typeof window.print === 'function';

      if (canPrint) { window.print(); return; }

      var url = 'assets/bulletin.pdf?v=57';
      var w = null;
      try { w = window.open(url, '_blank'); } catch (err) { w = null; }
      if (!w) window.location.href = url;
    });
  })();

  /* ---------------- 오늘 요일 예배 강조 (한국 시간) ---------------- */
  (function today() {
    var cards = [].slice.call(doc.querySelectorAll('.scr'));
    if (!cards.length) return;

    var now = new Date();
    var utc = now.getTime() + now.getTimezoneOffset() * 60000;
    var kst = new Date(utc + 9 * 3600000).getDay();

    var pick = cards.filter(function (el) {
      if (!el.dataset.day) return false;
      return el.dataset.day.split(',').map(Number).indexOf(kst) !== -1;
    })[0] || null;

    cards.forEach(function (el) {
      var tag = el.querySelector('.s-tag');
      var featured = el === pick;
      el.classList.toggle('is-featured', featured);
      if (featured) el.setAttribute('aria-current', 'date');
      else el.removeAttribute('aria-current');
      if (!tag) return;
      if (featured) { tag.textContent = el.dataset.tag || '오늘 예배'; tag.hidden = false; }
      else { tag.textContent = ''; tag.hidden = true; }
    });
  })();

  /* ---------------- 현재 위치에서 길찾기 ---------------- */
  (function route() {
    var btn = $('routeFromHere');
    if (!btn) return;

    var DEST = '서울특별시 중랑구 중랑역로 220';
    var KAKAO = 'https://map.kakao.com/?q=' + encodeURIComponent(DEST);

    btn.addEventListener('click', function () {
      if (!navigator.geolocation) {
        toast('이 브라우저에서는 위치를 쓸 수 없어 카카오맵으로 엽니다');
        window.open(KAKAO, '_blank', 'noopener');
        return;
      }

      var win = null;
      try { win = window.open('about:blank', '_blank'); } catch (err) { win = null; }

      toast('현재 위치를 확인하고 있어요…', 4000);

      navigator.geolocation.getCurrentPosition(
        function (pos) {
          var origin = pos.coords.latitude.toFixed(6) + ',' + pos.coords.longitude.toFixed(6);
          var url = 'https://www.google.com/maps/dir/?api=1&origin=' + origin +
                    '&destination=' + encodeURIComponent(DEST) + '&travelmode=walking';
          if (win && !win.closed) win.location.href = url;
          else window.open(url, '_blank', 'noopener');
          toast('현재 위치에서 걷기 길찾기를 열었습니다');
        },
        function () {
          if (win && !win.closed) win.location.href = KAKAO;
          else window.open(KAKAO, '_blank', 'noopener');
          toast('위치를 확인할 수 없어 카카오맵으로 열었습니다');
        },
        { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 }
      );
    });
  })();

  /* ============================================================
     v6 · 시네마틱 인터랙션
     1) 오프닝 커튼 2) 다음 예배 카운트다운 3) 말씀 단어 리빌
     4) 예배 시간 숫자 롤링 5) 주보 스크롤 틸트·쉬머
     6) 기도 카드 플립·아멘 7) 약도 경로 드로잉
     ============================================================ */

  /* ---------------- 1. 오프닝 커튼 ---------------- */
  (function introCurtain() {
    var c = $('introCurtain');
    if (!c) return;
    if (reduceMQ.matches) {
      if (c.parentNode) c.parentNode.removeChild(c);
      return;
    }
    window.requestAnimationFrame(function () { c.classList.add('is-draw'); });
    window.setTimeout(function () { c.classList.add('is-open'); }, 660);
    window.setTimeout(function () { c.classList.add('is-done'); }, 1280);
  })();

  /* ---------------- 2. 다음 주일예배 카운트다운 (한국 시간 기준) ---------------- */
  (function countdown() {
    var box = $('heroCount');
    var label = $('heroCountLabel');
    var time = $('heroCountTime');
    if (!box || !time) return;

    var KST = 9 * 3600000;
    var DAY = 86400000;
    var HOUR = 3600000;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };

    function paint() {
      var now = Date.now() + KST;            /* UTC 필드 = 한국 벽시계 */
      var d = new Date(now);
      var day = d.getUTCDay();
      var hh = d.getUTCHours();
      var midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

      if (day === 0 && hh === 11) {
        box.classList.add('is-live');
        if (label) label.textContent = '지금';
        time.textContent = '주일예배 시간입니다';
        return;
      }
      box.classList.remove('is-live');
      if (label) label.textContent = '다음 주일예배까지';

      var targetMidnight = midnight + ((7 - day) % 7) * DAY;
      var target = targetMidnight + 11 * HOUR;
      if (target <= now) {
        target += 7 * DAY;
        targetMidnight += 7 * DAY;
      }
      var diff = Math.max(0, target - now);
      var days = Math.max(0, Math.round((targetMidnight - midnight) / DAY));
      var h2 = Math.floor((diff % DAY) / HOUR);
      var m = Math.floor((diff % HOUR) / 60000);
      var s = Math.floor((diff % 60000) / 1000);
      time.textContent = 'D-' + days + ' · ' + pad(h2) + ':' + pad(m) + ':' + pad(s);
    }

    paint();
    window.setInterval(function () { if (!doc.hidden) paint(); }, 1000);
  })();

  /* ---------------- 3. 한 어절씩 불이 켜지는 말씀 ---------------- */
  var wordParas = [];
  (function wordReveal() {
    var els = [].slice.call(doc.querySelectorAll('[data-word-reveal]'));
    if (!els.length) return;

    els.forEach(function (el) {
      var source = el.textContent.replace(/\s+/g, ' ').trim();
      var parts = source.split(' ');
      el.textContent = '';
      var spans = [];
      parts.forEach(function (w, i) {
        var sp = doc.createElement('span');
        sp.className = 'word-reveal';
        sp.textContent = w;
        el.appendChild(sp);
        if (i < parts.length - 1) el.appendChild(doc.createTextNode(' '));
        spans.push(sp);
      });
      wordParas.push({ el: el, spans: spans, lit: -1 });
    });

    if (reduceMQ.matches || !('IntersectionObserver' in window)) {
      wordParas.forEach(function (p) {
        p.spans.forEach(function (s) { s.classList.add('is-on'); });
      });
      wordParas = [];
    }
  })();

  function v6Words() {
    if (!wordParas || !wordParas.length) return;
    var vh = window.innerHeight;
    wordParas.forEach(function (p) {
      var r = p.el.getBoundingClientRect();
      if (r.bottom < -120 || r.top > vh + 120) return;
      var prog = clamp((vh * 0.94 - r.top) / (vh * 0.30), 0, 1);
      var n = Math.round(prog * p.spans.length);
      if (n === p.lit) return;
      for (var i = 0; i < p.spans.length; i++) {
        var on = i < n;
        p.spans[i].classList.toggle('is-on', on);
        p.spans[i].classList.toggle('is-lit', on && i === n - 1 && n < p.spans.length);
      }
      p.lit = n;
    });
  }

  /* ---------------- 4. 예배 시간 숫자 롤링 ---------------- */
  (function rollNumbers() {
    var els = [].slice.call(doc.querySelectorAll('[data-roll]'));
    if (!els.length) return;
    if (reduceMQ.matches || !('IntersectionObserver' in window)) return;

    var pad = function (n) { return (n < 10 ? '0' : '') + n; };

    function roll(el) {
      var target = (el.textContent || '').trim();
      var m = /^(\d{1,2}):(\d{2})$/.exec(target);
      if (!m) return;
      var total = Number(m[1]) * 60 + Number(m[2]);
      var dur = 1150;
      var start = 0;
      function step(t) {
        if (!start) start = t;
        var p = clamp((t - start) / dur, 0, 1);
        var e = 1 - Math.pow(1 - p, 3);
        var v = Math.round(total * e);
        el.textContent = pad(Math.floor(v / 60)) + ':' + pad(v % 60);
        if (p < 1) window.requestAnimationFrame(step);
        else el.textContent = target;
      }
      window.requestAnimationFrame(step);
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        roll(en.target);
      });
    }, { threshold: 0.45 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ---------------- 5. 주보 스크롤 틸트 · 금빛 쉬머 ---------------- */
  var tiltCards = [].slice.call(doc.querySelectorAll('[data-tilt]'));
  var coarseMQ = window.matchMedia('(hover: none), (max-width: 760px)');

  function v6Tilt() {
    if (!tiltCards || !tiltCards.length || reduceMQ.matches) return;
    var vh = window.innerHeight;
    var coarse = coarseMQ.matches;
    tiltCards.forEach(function (card) {
      var r = card.getBoundingClientRect();
      if (r.bottom < -240 || r.top > vh + 240) return;
      var c = clamp((r.top + r.height / 2 - vh / 2) / (vh * 0.9), -1, 1);
      var inner = card.querySelector('.bc-inner');
      if (inner) {
        inner.style.setProperty('--shim', (50 + c * 72).toFixed(1) + '%');
        inner.style.setProperty('--sho', (0.16 + 0.42 * (1 - Math.abs(c))).toFixed(3));
      }
      if (coarse) {
        card.style.setProperty('--sx', (c * -4.2).toFixed(2) + 'deg');
        card.style.setProperty('--sy', (c * 3.4).toFixed(2) + 'deg');
      }
    });
  }

  function v6Scroll() {
    v6Words();
    v6Tilt();
  }

  /* ---------------- 6. 3D 플립 기도 카드 · 함께 아멘 ---------------- */
  (function prayerCard() {
    var card = $('prayerCard');
    if (!card) return;
    var front = $('prayerFront');
    var back = $('prayerBack');
    var btn = $('amenBtn');
    var numEl = $('amenNum');
    var countEl = $('amenCount');
    var KEY = 'tv-amen-count';
    var count = 0;
    try { count = Math.max(0, parseInt(window.localStorage.getItem(KEY), 10) || 0); } catch (err) { count = 0; }
    if (numEl) numEl.textContent = String(count);
    if (btn) btn.tabIndex = -1;

    /* 오늘의 말씀 — 1일부터 31일까지, 그날의 한 구절 */
    var VERSES = [
      ['시편 23:1', '여호와는 나의 목자시니 내게 부족함이 없으리로다'],
      ['이사야 41:10', '두려워하지 말라 내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라'],
      ['마태복음 11:28', '수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라'],
      ['시편 46:1', '하나님은 우리의 피난처시요 힘이시니 환난 중에 만날 큰 도움이시라'],
      ['시편 34:18', '여호와는 마음이 상한 자를 가까이 하시고 충심으로 통회하는 자를 구원하시는도다'],
      ['빌립보서 4:13', '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라'],
      ['시편 121:2', '나의 도움은 천지를 지으신 여호와에게서로다'],
      ['잠언 3:5', '너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라'],
      ['이사야 40:31', '오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개치며 올라감 같을 것이요'],
      ['시편 27:1', '여호와는 나의 빛이요 나의 구원이시니 내가 누구를 두려워하리요'],
      ['마태복음 5:9', '화평하게 하는 자는 복이 있나니 그들이 하나님의 아들이라 일컬음을 받을 것임이요'],
      ['요한복음 14:27', '평안을 너희에게 끼치노니 곧 나의 평안을 너희에게 주노라'],
      ['시편 119:105', '주의 말씀은 내 발에 등이요 내 길에 빛이니이다'],
      ['로마서 15:13', '소망의 하나님이 모든 기쁨과 평강을 믿음 안에서 너희에게 충만하게 하시기를 원하노라'],
      ['시편 62:1', '나의 영혼이 잠잠히 하나님만 바람이여 나의 구원이 그에게서 나오는도다'],
      ['이사야 43:1', '두려워하지 말라 내가 너를 구속하였고 내가 너를 지명하여 불렀나니 너는 내 것이라'],
      ['시편 16:8', '내가 여호와를 항상 내 앞에 모심이여 그가 나의 오른쪽에 계시므로 내가 흔들리지 아니하리로다'],
      ['갈라디아서 5:22', '오직 성령의 열매는 사랑과 희락과 화평과 오래 참음과 자비와 양선과 충성과'],
      ['시편 37:5', '너의 길을 여호와께 맡기라 저를 의지하면 저가 이루시고'],
      ['데살로니가전서 5:16-18', '항상 기뻐하라 쉬지 말고 기도하라 범사에 감사하라'],
      ['시편 91:1', '지존자의 은밀한 곳에 거주하며 전능자의 그늘 아래에 사는 자여'],
      ['마태복음 6:34', '그러므로 내일 일을 위하여 염려하지 말라 내일 일은 내일이 염려할 것이요'],
      ['시편 118:24', '이 날은 여호와께서 정하신 것이라 이 날에 우리가 즐거워하고 기뻐하리로다'],
      ['요한복음 8:12', '나는 세상의 빛이니 나를 따르는 자는 어둠에 다니지 아니하고 생명의 빛을 얻으리라'],
      ['잠언 16:3', '너의 행사를 여호와께 맡기라 그리하면 네가 경영하는 것이 이루어지리라'],
      ['시편 42:11', '내 영혼아 네가 어찌하여 낙심하며 어찌하여 내 속에서 불안해 하는가 너는 하나님께 소망을 두라'],
      ['이사야 26:3', '심지가 견고한 자를 평강하고 평강하도록 지키시리니 이는 그가 주를 신뢰함이니이다'],
      ['시편 145:18', '여호와께서는 자기에게 간구하는 모든 자 곧 진실하게 간구하는 모든 자에게 가까이 하시는도다'],
      ['요한복음 16:33', '세상에서는 너희가 환난을 당하나 담대하라 내가 세상을 이기었노라'],
      ['시편 121:8', '여호와께서 너의 출입을 지금부터 영원까지 지키시리로다'],
      ['시편 121:1', '내가 산을 향하여 눈을 들리라 나의 도움이 어디서 올까']
    ];
    var litWrap = $('amenLit');
    var dwText = $('dwText');
    var dwRef = $('dwRef');
    var wordShare = $('wordShare');
    var todayVerse = VERSES[(new Date().getDate() - 1) % VERSES.length];
    if (dwText) dwText.textContent = '\u201C' + todayVerse[1] + '\u201D';
    if (dwRef) dwRef.textContent = todayVerse[0];

    var lit = false;
    var flipped = false;
    function syncFocus() {
      if (btn) btn.tabIndex = flipped ? 0 : -1;
      if (wordShare) wordShare.tabIndex = (flipped && lit) ? 0 : -1;
    }
    function lightCandle() {
      if (lit) return;
      lit = true;
      if (litWrap) {
        litWrap.classList.add('is-on');
        litWrap.setAttribute('aria-hidden', 'false');
      }
      if (back) back.classList.add('is-lit');
      syncFocus();
    }
    if (count > 0) lightCandle();
    syncFocus();

    function setFlip(next) {
      flipped = next;
      card.classList.toggle('is-flipped', next);
      card.setAttribute('aria-pressed', String(next));
      card.setAttribute('aria-label', next ? '합심 기도 카드 — 눌러서 접기' : '합심 기도 카드 — 눌러서 함께 기도하기');
      if (front) front.setAttribute('aria-hidden', String(next));
      if (back) back.setAttribute('aria-hidden', String(!next));
      syncFocus();
    }

    card.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.amen-btn')) return;
      setFlip(!flipped);
    });
    card.addEventListener('keydown', function (e) {
      if (e.target !== card) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        setFlip(!flipped);
      }
    });

    function burst(ev) {
      if (!back || reduceMQ.matches) return;
      var r = back.getBoundingClientRect();
      var x = r.width / 2, y = r.height / 2;
      if (ev && ev.clientX) { x = ev.clientX - r.left; y = ev.clientY - r.top; }
      for (var i = 0; i < 16; i++) {
        var s = doc.createElement('span');
        var ang = (Math.PI * 2) * (i / 16) + Math.random() * 0.5;
        var dist = 46 + Math.random() * 66;
        s.className = 'amen-spark';
        s.style.left = x.toFixed(1) + 'px';
        s.style.top = y.toFixed(1) + 'px';
        s.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
        s.style.setProperty('--dy', (Math.sin(ang) * dist - 26).toFixed(1) + 'px');
        s.style.setProperty('--sc', (0.5 + Math.random() * 0.9).toFixed(2));
        back.appendChild(s);
        (function (el) { window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1000); })(s);
      }
    }

    if (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        count += 1;
        if (numEl) numEl.textContent = String(count);
        try { window.localStorage.setItem(KEY, String(count)); } catch (err) {}
        if (countEl) {
          countEl.classList.remove('is-bump');
          void countEl.offsetWidth;
          countEl.classList.add('is-bump');
        }
        burst(e);
        lightCandle();
      });
      btn.addEventListener('keydown', function (e) { e.stopPropagation(); });
    }

    /* 오늘의 말씀 나누기 — Web Share API, 미지원이면 복사 후 안내 */
    if (wordShare) {
      wordShare.addEventListener('click', function (e) {
        e.stopPropagation();
        var text = '오늘의 말씀\n' + '\u201C' + todayVerse[1] + '\u201D\n\u2014 ' + todayVerse[0];
        var url = location.href.split('#')[0];
        if (navigator.share) {
          navigator.share({ title: '오늘의 말씀 · 참포도나무교회', text: text, url: url }).catch(function (err) {
            if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return;
            fallback();
          });
          return;
        }
        fallback();
        function fallback() {
          Promise.resolve(copyText(text + '\n' + url)).then(function (ok) {
            toast(ok === false ? '복사하지 못했습니다. 길게 눌러 선택해 주세요.' : '오늘의 말씀과 주소가 복사되었습니다');
          });
        }
      });
      wordShare.addEventListener('keydown', function (e) { e.stopPropagation(); });
    }
  })();

  /* ---------------- 7. 그려지는 오시는 길 ---------------- */
  (function routeDraw() {
    var line = $('routePath');
    if (!line) return;
    var arrows = [].slice.call(doc.querySelectorAll('.route-arrow'));

    function showArrows() {
      arrows.forEach(function (a) { a.style.opacity = '1'; });
    }
    if (reduceMQ.matches || !('IntersectionObserver' in window) || !line.getTotalLength) {
      showArrows();
      return;
    }

    var L = 0;
    try { L = line.getTotalLength(); } catch (err) { L = 0; }
    if (!L) { showArrows(); return; }

    line.style.strokeDasharray = L + ' ' + L;
    line.style.strokeDashoffset = String(L);

    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      line.style.transition = 'stroke-dashoffset 1.7s cubic-bezier(0.3, 0.7, 0.2, 1)';
      window.requestAnimationFrame(function () { line.style.strokeDashoffset = '0'; });
      arrows.forEach(function (a, i) {
        a.style.transition = 'opacity 0.5s ease ' + (1.45 + i * 0.18).toFixed(2) + 's';
        a.style.opacity = '1';
      });
      window.setTimeout(function () { line.style.transition = ''; }, 1900);
    }, { threshold: 0.35 });
    io.observe(line.closest('.map-card') || line);
  })();

  /* ---------------- 히어로를 상단 바 아래까지 끌어올림 ---------------- */
  function fitHeroTop() {
    if (!heroStage) return;
    var ribbon = doc.querySelector('.season-bar');
    var head = $('siteHeader');
    if (!head) return;
    var off = (ribbon ? ribbon.offsetHeight : 0) + head.offsetHeight;
    heroStage.style.marginTop = off ? '-' + off + 'px' : '';
  }
  fitHeroTop();
  window.addEventListener('load', function () { fitHeroTop(); scrollFrame(); });
  window.addEventListener('resize', fitHeroTop, { passive: true });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { fitHeroTop(); scrollFrame(); });

  /* ---------------- 첫 프레임 ---------------- */
  scrollFrame();
  window.addEventListener('load', scrollFrame, { once: true });
  reduceMQ.addEventListener('change', function () {
    if (reduceMQ.matches) {
      if (heroIntro) { heroIntro.style.opacity = ''; heroIntro.style.transform = ''; heroIntro.style.pointerEvents = ''; }
      if (heroVerse) { heroVerse.style.opacity = ''; heroVerse.style.transform = ''; }
      if (heroMedia) heroMedia.style.transform = '';
      if (heroDim) heroDim.style.opacity = '';
    }
    scrollFrame();
  });

  /* ---------------- 서비스 워커 (네트워크 우선 · 오프라인일 때만 캐시) ---------------- */
  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  /* ---------------- 홈 화면에 앱으로 담기 ---------------- */
  (function installApp() {
    var band = $('installBand');
    var btn = $('installBtn');
    var modal = $('installModal');
    if (!band || !btn || !modal) return;

    var descEl = $('installModalDesc');
    var noteEl = $('installNote');
    var stepsEl = $('installSteps');
    var closeBtn = $('installClose');
    var okBtn = $('installOk');
    var lastFocus = null;

    /* 이미 앱으로 열려 있으면 안내가 필요 없습니다. */
    function isStandalone() {
      return window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches ||
        window.navigator.standalone === true;
    }
    if (isStandalone()) {
      if (band.parentNode) band.parentNode.removeChild(band);
      return;
    }
    root.classList.add('has-install');

    var ua = navigator.userAgent || '';
    var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/.test(ua);
    var isKakao = /KAKAOTALK/i.test(ua);
    var isSamsung = /SamsungBrowser/i.test(ua);
    var isOtherInApp = /NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps/i.test(ua);
    var isIPadLike = isIOS && Math.min(window.screen.width, window.screen.height) >= 700;

    var deferred = null;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferred = e;
    });
    window.addEventListener('appinstalled', function () {
      deferred = null;
      root.classList.remove('has-install');
      toast('홈 화면에 추가되었습니다');
    });

    /* 환경에 맞는 안내 문구와 순서 */
    function guide() {
      var share = '<span class="im-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.8v9.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M8.5 7.1 12 3.6l3.5 3.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.2 11.4H5.5A1.5 1.5 0 0 0 4 12.9v5.7a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-5.7a1.5 1.5 0 0 0-1.5-1.5h-1.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
      var dots = '<span class="im-glyph" aria-hidden="true">⋮</span>';
      var bars = '<span class="im-glyph" aria-hidden="true">≡</span>';

      if (isKakao) {
        return {
          desc: '카카오톡 안에서는 홈 화면에 바로 담을 수 없어요. 브라우저로 한 번만 옮겨 주시면 됩니다.',
          note: '',
          steps: [
            '오른쪽 아래(또는 위) ' + dots + ' 버튼을 누릅니다.',
            '<b>다른 브라우저로 열기</b>를 선택합니다.',
            '열린 브라우저에서 이 화면의 <b>홈 화면에 추가하기</b> 버튼을 다시 눌러 주세요.'
          ]
        };
      }

      if (isIOS) {
        if (isOtherInApp || /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)) {
          return {
            desc: '아이폰에서는 사파리(Safari) 브라우저로 열어야 홈 화면에 담을 수 있어요.',
            note: '지금 보시는 브라우저에서는 바로 담을 수 없습니다.',
            steps: [
              '오른쪽 아래(또는 위) ' + dots + ' 메뉴에서 <b>Safari로 열기</b>를 선택합니다.',
              '열린 사파리에서 아래 가운데 ' + share + ' <b>공유</b> 버튼을 누릅니다.',
              '목록을 내려 <b>홈 화면에 추가</b>를 누른 뒤 오른쪽 위 <b>추가</b>를 누릅니다.'
            ]
          };
        }
        return {
          desc: isIPadLike
            ? '아이패드 사파리에서 두세 번만 눌러 주시면 됩니다.'
            : '아이폰 사파리에서 두세 번만 눌러 주시면 됩니다.',
          note: '',
          steps: [
            '화면 아래 가운데 ' + share + ' <b>공유</b> 버튼을 누릅니다.',
            '목록을 조금 내려 <b>홈 화면에 추가</b>를 누릅니다.',
            '오른쪽 위 <b>추가</b>를 누릅니다.'
          ]
        };
      }

      if (isSamsung) {
        return {
          desc: '삼성 인터넷에서 세 번만 눌러 주시면 됩니다.',
          note: '',
          steps: [
            '오른쪽 아래 ' + bars + ' 메뉴를 누릅니다.',
            '<b>현재 페이지 추가</b>를 누릅니다.',
            '<b>홈 화면</b>을 선택합니다.'
          ]
        };
      }

      if (isAndroid) {
        return {
          desc: '크롬 브라우저에서 세 번만 눌러 주시면 됩니다.',
          note: '',
          steps: [
            '오른쪽 위 ' + dots + ' 메뉴를 누릅니다.',
            '<b>앱 설치</b>(또는 <b>홈 화면에 추가</b>)를 누릅니다.',
            '<b>설치</b>를 누릅니다.'
          ]
        };
      }

      return {
        desc: '휴대폰에서 이 홈페이지를 열면 바탕화면에 앱처럼 담을 수 있어요.',
        note: '',
        steps: [
          '휴대폰 브라우저에서 <b>lessil.github.io/truevinechurch</b> 를 엽니다.',
          '화면 아래 <b>홈 화면에 추가하기</b> 버튼을 누릅니다.',
          '안내에 따라 <b>추가</b>를 누릅니다.'
        ]
      };
    }

    function openModal() {
      var g = guide();
      stepsEl.innerHTML = '';
      g.steps.forEach(function (text, i) {
        var li = doc.createElement('li');
        li.className = 'im-step';
        li.innerHTML = '<span class="im-n">' + (i + 1) + '</span><span>' + text + '</span>';
        stepsEl.appendChild(li);
      });
      if (descEl) descEl.textContent = g.desc;
      if (noteEl) {
        noteEl.innerHTML = g.note || '';
        noteEl.hidden = !g.note;
      }

      lastFocus = doc.activeElement;
      modal.hidden = false;
      var sbw = window.innerWidth - root.clientWidth;
      root.classList.add('install-lock');
      if (sbw > 0) doc.body.style.paddingRight = sbw + 'px';
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }

    function closeModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      root.classList.remove('install-lock');
      doc.body.style.paddingRight = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      lastFocus = null;
    }

    btn.addEventListener('click', function () {
      if (deferred && typeof deferred.prompt === 'function') {
        var prompt = deferred;
        deferred = null;
        prompt.prompt();
        if (prompt.userChoice && prompt.userChoice.then) {
          prompt.userChoice.then(function (res) {
            if (res && res.outcome === 'accepted') toast('홈 화면에 추가되었습니다');
            else openModal();
          }).catch(function () { openModal(); });
        }
        return;
      }
      openModal();
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (okBtn) okBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-im-close')) closeModal();
    });

    doc.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key !== 'Tab') return;
      var items = modal.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])');
      var list = Array.prototype.filter.call(items, function (el) {
        return !el.disabled && el.offsetParent !== null;
      });
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && (doc.activeElement === first || doc.activeElement === modal)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && doc.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  })();

  /* ---------------- 2027 새해 말씀 뽑기 (말씀 뽑기 버튼 · 로고 5번 탭 이스터 에그) ---------------- */
  (function verseDraw() {
    var modal = $('verseModal');
    if (!modal) return;
    var panel = modal.querySelector('.vm-panel');
    var closeBtn = $('verseClose');
    var againBtn = $('verseAgain');
    var copyBtn = $('verseCopy');
    var card = $('verseCard');
    var refEl = $('verseRef');
    var textEl = $('verseText');
    var tagEl = $('verseTag');
    var canvas = $('verseSparks');
    var triggerBtn = $('verseDrawBtn');
    var brandMark = doc.querySelector('.brand-mark');

    /* 성경전서 개역개정판(대한성서공회) 본문 그대로 — 19구절 */
    var VERSES = [
      { ref: '갈라디아서 4:19', tag: '2027 새해 표어', text: '나의 자녀들아 너희 속에 그리스도의 형상을 이루기까지 다시 너희를 위하여 해산하는 수고를 하노니' },
      { ref: '골로새서 3:9-10', tag: '2027년 1월 묵상 말씀', text: '너희가 서로 거짓말을 하지 말라 옛 사람과 그 행위를 벗어 버리고 새 사람을 입었으니 이는 자기를 창조하신 이의 형상을 따라 지식에까지 새롭게 하심을 입은 자니라' },
      { ref: '야고보서 4:10', tag: '', text: '주 앞에서 낮추라 그리하면 주께서 너희를 높이시리라' },
      { ref: '요한복음 15:5', tag: '', text: '나는 포도나무요 너희는 가지라 그가 내 안에, 내가 그 안에 거하면 사람이 열매를 많이 맺나니 나를 떠나서는 너희가 아무 것도 할 수 없음이라' },
      { ref: '시편 23:1', tag: '', text: '여호와는 나의 목자시니 내게 부족함이 없으리로다' },
      { ref: '잠언 3:5-6', tag: '', text: '너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라' },
      { ref: '빌립보서 4:13', tag: '', text: '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라' },
      { ref: '이사야 41:10', tag: '', text: '두려워하지 말라 내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라 참으로 나의 의로운 오른손으로 너를 붙들리라' },
      { ref: '로마서 8:28', tag: '', text: '우리가 알거니와 하나님을 사랑하는 자 곧 그의 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라' },
      { ref: '여호수아 1:9', tag: '', text: '내가 네게 명령한 것이 아니냐 강하고 담대하라 두려워하지 말며 놀라지 말라 네가 어디로 가든지 네 하나님 여호와가 너와 함께 하느니라 하시니라' },
      { ref: '마태복음 11:28', tag: '', text: '수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라' },
      { ref: '데살로니가전서 5:16-18', tag: '', text: '항상 기뻐하라 쉬지 말고 기도하라 범사에 감사하라 이것이 그리스도 예수 안에서 너희를 향하신 하나님의 뜻이니라' },
      { ref: '시편 121:1-2', tag: '', text: '내가 산을 향하여 눈을 들리라 나의 도움이 어디서 올까 나의 도움은 천지를 지으신 여호와에게서로다' },
      { ref: '예레미야 29:11', tag: '', text: '여호와의 말씀이니라 너희를 향한 나의 생각을 내가 아나니 평안이요 재앙이 아니니라 너희에게 미래와 희망을 주는 것이니라' },
      { ref: '시편 119:105', tag: '', text: '주의 말씀은 내 발에 등이요 내 길에 빛이니이다' },
      { ref: '요한복음 14:27', tag: '', text: '평안을 너희에게 끼치노니 곧 나의 평안을 너희에게 주노라 내가 너희에게 주는 것은 세상이 주는 것과 같지 아니하니라 너희는 마음에 근심하지도 말고 두려워하지도 말라' },
      { ref: '마태복음 6:33', tag: '', text: '그런즉 너희는 먼저 그의 나라와 그의 의를 구하라 그리하면 이 모든 것을 너희에게 더하시리라' },
      { ref: '시편 46:1', tag: '', text: '하나님은 우리의 피난처시요 힘이시니 환난 중에 만날 큰 도움이시라' },
      { ref: '시편 118:24', tag: '', text: '이 날은 여호와께서 정하신 것이라 이 날에 우리가 즐거워하고 기뻐하리로다' }
    ];

    var lastIdx = -1;
    var current = null;
    var lastFocus = null;

    function pick() {
      var i;
      do { i = Math.floor(Math.random() * VERSES.length); } while (VERSES.length > 1 && i === lastIdx);
      lastIdx = i;
      return VERSES[i];
    }

    function render(v, animate) {
      current = v;
      refEl.textContent = v.ref;
      textEl.textContent = '“' + v.text + '”';
      if (tagEl) {
        tagEl.textContent = v.tag || '';
        tagEl.hidden = !v.tag;
      }
      if (animate) {
        card.classList.remove('is-drawn');
        void card.offsetWidth;
        card.classList.add('is-drawn');
      }
    }

    function copyString(v) {
      var lines = [];
      if (v.tag) lines.push('[' + v.tag + ']');
      lines.push('“' + v.text + '”');
      lines.push(v.ref + ' · 개역개정');
      lines.push('참포도나무교회 · 2027 새해 말씀 뽑기');
      return lines.join('\n');
    }

    /* ---- 은은한 황금빛 폭죽/반짝임 (캔버스 파티클) ---- */
    var sparks = [];
    var sparkRaf = 0;
    var sparkLast = 0;
    var sparkCtx = canvas ? canvas.getContext('2d') : null;

    function sizeCanvas() {
      if (!canvas) return;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      if (sparkCtx) sparkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnSparks(count, strong) {
      if (!canvas || reduceMQ.matches) return;
      var W = window.innerWidth, H = window.innerHeight;
      var cx = W / 2, cy = H * (strong ? 0.34 : 0.42);
      var colors = ['#F6DFAE', '#EBC47C', '#FFF4D8', '#D9AE5E', '#F0D3A0'];
      for (var i = 0; i < count; i++) {
        var ang = Math.random() * Math.PI * 2;
        var sp = (strong ? 1.6 : 0.9) + Math.random() * (strong ? 2.8 : 1.6);
        sparks.push({
          x: cx + (Math.random() - 0.5) * (strong ? W * 0.34 : W * 0.2),
          y: cy + (Math.random() - 0.5) * (strong ? 90 : 50),
          vx: Math.cos(ang) * sp * 60,
          vy: Math.sin(ang) * sp * 60 - (strong ? 40 : 20),
          life: 0.9 + Math.random() * 0.7,
          age: 0,
          r: (strong ? 1.4 : 1) + Math.random() * 1.8,
          c: colors[(Math.random() * colors.length) | 0]
        });
      }
      if (!sparkRaf) sparkRaf = window.requestAnimationFrame(sparkFrame);
    }

    function sparkFrame(t) {
      sparkRaf = 0;
      if (!sparkCtx) return;
      var dt = sparkLast ? Math.min(0.05, (t - sparkLast) / 1000) : 0.016;
      sparkLast = t;
      sparkCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      var alive = [];
      for (var i = 0; i < sparks.length; i++) {
        var s = sparks[i];
        s.age += dt;
        if (s.age >= s.life) continue;
        s.vy += 60 * dt;
        s.vx *= 0.985;
        s.vy *= 0.985;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        var k = 1 - s.age / s.life;
        sparkCtx.globalAlpha = Math.max(0, k) * 0.9;
        sparkCtx.fillStyle = s.c;
        sparkCtx.beginPath();
        sparkCtx.arc(s.x, s.y, s.r * (0.4 + k * 0.8), 0, Math.PI * 2);
        sparkCtx.fill();
        alive.push(s);
      }
      sparkCtx.globalAlpha = 1;
      sparks = alive;
      if (sparks.length) {
        sparkRaf = window.requestAnimationFrame(sparkFrame);
      } else {
        sparkLast = 0;
        sparkCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }

    function openModal(trigger, easter) {
      lastFocus = trigger || doc.activeElement;
      render(pick(), false);
      modal.hidden = false;
      root.classList.add('verse-lock');
      if (canvas) sizeCanvas();
      if (easter) {
        spawnSparks(90, true);
        window.setTimeout(function () { spawnSparks(46, false); }, 380);
      } else {
        spawnSparks(26, false);
      }
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }

    function closeModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      root.classList.remove('verse-lock');
      sparks = [];
      if (sparkCtx) sparkCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      lastFocus = null;
    }

    if (triggerBtn) triggerBtn.addEventListener('click', function () { openModal(triggerBtn, false); });
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-vm-close')) closeModal();
    });
    if (againBtn) againBtn.addEventListener('click', function () {
      render(pick(), true);
      spawnSparks(18, false);
    });
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (!current) return;
      Promise.resolve(copyText(copyString(current))).then(function (ok) {
        toast(ok === false ? '복사하지 못했습니다. 길게 눌러 선택해 주세요.' : '말씀이 복사되었습니다. 카톡에 붙여 나눠 보세요.');
      });
    });

    doc.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key !== 'Tab') return;
      var items = panel.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])');
      var list = Array.prototype.filter.call(items, function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && (doc.activeElement === first || !panel.contains(doc.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && doc.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    window.addEventListener('resize', function () { if (!modal.hidden && canvas) sizeCanvas(); });

    /* 로고 5번 탭 — 은은한 황금빛 폭죽과 함께 같은 말씀 뽑기 모달 (이스터 에그) */
    if (brandMark) {
      var taps = 0, tapTimer = 0;
      brandMark.addEventListener('click', function (e) {
        taps += 1;
        brandMark.classList.remove('is-tap');
        void brandMark.offsetWidth;
        brandMark.classList.add('is-tap');
        window.clearTimeout(tapTimer);
        tapTimer = window.setTimeout(function () { taps = 0; }, 2400);
        if (taps >= 5) {
          taps = 0;
          window.clearTimeout(tapTimer);
          e.preventDefault();
          e.stopPropagation();
          openModal(brandMark, true);
        }
      });
    }
  })();
})();
