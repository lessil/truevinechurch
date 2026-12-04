/* ============================================================
   참포도나무교회 v5 「Cinematic」 — main.js
   · 시네마틱 히어로 (스크롤 고정 + 파랄락스 + Canvas 파티클)
   · 상단 진행 바 · 플로팅 글래스 내비게이션
   · 말씀 낭독 플레이어 (Web Speech API · ko-KR · 0.92)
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
      sharePage('참포도나무교회 이번 주 주보', '참포도나무교회 이번 주 주보 (2026. 11. 29) · 제26권 48호', '이번 주 주보 주소가 복사되었습니다');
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

  /* ---------------- 스크롤 진행 · 헤더 · 독 ---------------- */
  var progress = doc.querySelector('.progress');
  var progressBar = $('progressBar');
  var header = $('siteHeader');
  var navLinks = [].slice.call(doc.querySelectorAll('.nav a'));
  var dockLinks = [].slice.call(doc.querySelectorAll('.dock a'));
  var heroStage = $('heroStage');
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
        heroMedia.style.transform = 'scale(' + (1.06 + 0.13 * hp).toFixed(4) + ') translate3d(0,' + (-1.4 * hp).toFixed(2) + '%,0)';
      }
      if (heroDim) heroDim.style.opacity = (0.16 * out + 0.58 * inn).toFixed(3);
      if (heroCue) heroCue.style.opacity = (1 - out).toFixed(3);
    }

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
    var bokeh = [], snow = [], raf = 0, last = 0, visible = true;
    var tx = 0, ty = 0, px = 0, py = 0;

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
      ctx.globalAlpha = 1;

      if (t !== undefined) last = t;
    }

    function resize() {
      var box = cvs.getBoundingClientRect();
      W = Math.max(1, Math.round(box.width));
      H = Math.max(1, Math.round(box.height));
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

    var hero = cvs.parentNode;
    hero.addEventListener('pointermove', function (e) {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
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

  /* ---------------- 말씀 낭독 플레이어 ---------------- */
  (function player() {
    var btn = $('listenBtn');
    var stopBtn = $('stopBtn');
    var box = $('player');
    var label = $('listenLabel');
    var status = $('playerStatus');
    if (!btn || !box) return;

    var synth = window.speechSynthesis;
    var canSpeak = !!(synth && window.SpeechSynthesisUtterance);
    var state = 'idle'; /* idle | playing | paused */
    var queue = [];
    var qi = 0;
    var voice = null;
    var runId = 0;

    function clean(s) {
      return (s || '').replace(/\s+/g, ' ').trim();
    }
    function toSpeech(s) {
      return clean(s).replace(/(\d+)\s*:\s*(\d+)/g, '$1장 $2절');
    }
    function pickVoice() {
      if (!synth) return null;
      var list = synth.getVoices() || [];
      for (var i = 0; i < list.length; i++) {
        if (/^ko/i.test(list[i].lang)) return list[i];
      }
      return null;
    }

    function buildQueue() {
      var items = [];
      var word = doc.querySelector('.bcard--word');
      var herald = doc.querySelector('.bcard--herald');

      if (word) {
        var wv = word.querySelector('.wd-verse');
        var wr = word.querySelector('.wd-ref');
        items.push({
          part: '12월 묵상 말씀',
          text: '12월 묵상 말씀. ' + toSpeech(wv ? wv.textContent : '') + ' ' + toSpeech(wr ? wr.textContent : '')
        });
      }
      if (herald) {
        var hv = herald.querySelector('.hd-verse');
        var hr = herald.querySelector('.hd-ref');
        var hn = herald.querySelector('.hd-note');
        items.push({
          part: '대강절 인사',
          text: '대강절 인사. ' + toSpeech(hv ? hv.textContent : '') + ' ' + toSpeech(hr ? hr.textContent : '') +
                ' ' + toSpeech(hn ? hn.textContent : '')
        });
      }

      /* 긴 문장은 나눠서 — 일부 브라우저에서 긴 낭독이 끊기는 문제 방지 */
      var out = [];
      items.forEach(function (item) {
        var chunks = item.text.split(/(?<=[.!?。])\s+/);
        if (!chunks.length) chunks = [item.text];
        chunks.forEach(function (c) {
          if (clean(c)) out.push({ part: item.part, text: clean(c) });
        });
      });
      return out;
    }

    function setLabel() {
      if (!label) return;
      label.textContent = state === 'playing' ? '일시정지' : (state === 'paused' ? '이어서 듣기' : '오늘의 말씀 듣기');
    }
    function setState(next) {
      state = next;
      box.classList.toggle('is-playing', next === 'playing');
      setLabel();
    }
    function say(msg) {
      if (status) status.textContent = msg;
    }

    function next() {
      if (qi >= queue.length) {
        setState('idle');
        say('낭독을 마쳤습니다. 다시 들으시려면 위 버튼을 눌러 주세요.');
        return;
      }
      var item = queue[qi];
      var myRun = runId;
      var u = new window.SpeechSynthesisUtterance(item.text);
      u.lang = 'ko-KR';
      u.rate = 0.92;
      u.pitch = 1;
      if (voice) u.voice = voice;

      u.onstart = function () {
        if (myRun !== runId) return;
        say(item.part + ' 낭독 중…');
      };
      u.onend = function () {
        if (myRun !== runId) return;
        if (state !== 'playing' && state !== 'paused') return;
        qi += 1;
        next();
      };
      u.onerror = function (e) {
        if (myRun !== runId) return;
        if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
        setState('idle');
        say('음성 낭독을 이 기기에서 시작하지 못했습니다. 잠시 뒤 다시 눌러 주세요. (기기에 한국어 음성이 없을 수 있습니다)');
      };
      try { synth.speak(u); }
      catch (err) {
        setState('idle');
        say('이 브라우저에서는 음성 낭독을 시작하지 못했습니다. 글로 읽어 주세요.');
      }
    }

    function start() {
      runId += 1;
      voice = pickVoice();
      queue = buildQueue();
      qi = 0;
      setState('playing');
      synth.cancel();
      window.setTimeout(function () {
        if (state === 'playing') next();
      }, 90);
    }

    if (!canSpeak) {
      say('이 브라우저에서는 음성 듣기를 지원하지 않습니다. 글로 읽어 주세요.');
      btn.disabled = true;
      btn.style.opacity = '0.55';
      if (stopBtn) stopBtn.disabled = true;
      return;
    }

    if (didChangeVoicesNeeded()) {
      synth.addEventListener('voiceschanged', function () { voice = pickVoice(); });
    }
    function didChangeVoicesNeeded() {
      return typeof synth.addEventListener === 'function';
    }

    btn.addEventListener('click', function () {
      if (state === 'playing') {
        try { synth.pause(); } catch (err) {}
        setState('paused');
        say('잠시 멈췄습니다. 이어서 들으시려면 다시 눌러 주세요.');
      } else if (state === 'paused') {
        try { synth.resume(); } catch (err) {}
        setState('playing');
        say('이어서 낭독합니다…');
      } else {
        start();
      }
    });

    if (stopBtn) {
      stopBtn.addEventListener('click', function () {
        runId += 1;
        try { synth.cancel(); } catch (err) {}
        setState('idle');
        say('멈췄습니다. 다시 들으시려면 위 버튼을 눌러 주세요.');
      });
    }

    window.addEventListener('pagehide', function () { try { synth.cancel(); } catch (err) {} });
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
      img.src = 'assets/bulletin_' + n + '.png';
      img.alt = '주보 ' + n + '면 — 2026년 11월 29일';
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

  /* ---------------- 주보 전체 펼치기 ---------------- */
  (function jubo() {
    var btn = $('juboToggle');
    var end = $('juboToggleEnd');
    var wrap = $('webjubo');
    if (!btn || !wrap) return;
    var label = btn.querySelector('.jt-label');

    function setOpen(next) {
      btn.setAttribute('aria-expanded', String(next));
      if (label) label.textContent = next ? '주보 접기' : '주보 전체 펼치기';
      wrap.classList.remove('is-open');
      if (next) {
        wrap.hidden = false;
        void wrap.offsetWidth;
        wrap.classList.add('is-open');
      } else {
        wrap.hidden = true;
      }
    }

    btn.addEventListener('click', function () {
      setOpen(btn.getAttribute('aria-expanded') !== 'true');
    });

    if (end) {
      end.addEventListener('click', function () {
        setOpen(false);
        var sec = $('jubo');
        if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (btn.focus) btn.focus({ preventScroll: true });
      });
    }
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

      var url = 'assets/bulletin.pdf';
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

  /* ---------------- 히어로를 상단 바 아래까지 끌어올림 ---------------- */
  function fitHeroTop() {
    if (!heroStage) return;
    var ribbon = doc.querySelector('.season-bar');
    var head = $('siteHeader');
    if (!ribbon || !head) return;
    var off = ribbon.offsetHeight + head.offsetHeight;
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
})();
