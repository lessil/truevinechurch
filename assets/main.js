/* ============================================================
   참포도나무교회 v4 — main.js
   · 주보 확대 뷰어 (100%~300%, 1면/2면, 키보드)
   · 주보 인쇄 / PDF 저장
   · 주소 복사
   · 현재 섹션 메뉴 표시
   ============================================================ */
(function () {
  'use strict';

  var doc = document;

  /* ---------------- 주보 확대 뷰어 ---------------- */
  var viewer      = doc.getElementById('viewer');
  var stage       = doc.getElementById('viewerStage');
  var img         = doc.getElementById('viewerImg');
  var errBox      = doc.getElementById('viewerError');
  var title       = doc.getElementById('viewerTitle');
  var zoomLabel   = doc.getElementById('zoomLabel');
  var zoomInBtn   = doc.getElementById('zoomIn');
  var zoomOutBtn  = doc.getElementById('zoomOut');
  var closeBtn    = doc.getElementById('viewerClose');
  var pageBtns    = [].slice.call(doc.querySelectorAll('.page-btn'));
  var openBtns    = [].slice.call(doc.querySelectorAll('.bulletin-thumb, .zoom-btn, [data-open-viewer]'));

  var page = 1;
  var zoom = 1;
  var opener = null;
  var prevOverflow = '';
  var STEP = 0.25;
  var MIN = 1;
  var MAX = 3;

  function setZoom(value, keepCenter) {
    zoom = Math.min(MAX, Math.max(MIN, Math.round(value * 100) / 100));
    img.style.width = (zoom * 100) + '%';
    zoomLabel.textContent = Math.round(zoom * 100) + '%';
    zoomOutBtn.disabled = zoom <= MIN + 0.001;
    zoomInBtn.disabled = zoom >= MAX - 0.001;
    if (keepCenter && zoom > MIN) {
      // 확대할 때 주보의 가운데가 화면 가운데에 오도록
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
    pageBtns.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.page) === n));
    });
    stage.scrollTop = 0;
    stage.scrollLeft = 0;
    setZoom(1);
  }

  function openViewer(n, trigger) {
    opener = trigger || null;
    prevOverflow = doc.body.style.overflow;
    doc.body.style.overflow = 'hidden';
    viewer.hidden = false;
    showPage(n);
    window.requestAnimationFrame(function () { closeBtn.focus(); });
  }

  function closeViewer() {
    if (viewer.hidden) return;
    viewer.hidden = true;
    doc.body.style.overflow = prevOverflow;
    if (opener && typeof opener.focus === 'function') opener.focus();
  }

  openBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      openViewer(Number(btn.dataset.page || btn.dataset.openViewer) || 1, btn);
    });
  });

  pageBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var n = Number(btn.dataset.page) || 1;
      if (n !== page) showPage(n);
    });
  });

  zoomInBtn.addEventListener('click', function () { setZoom(zoom + STEP, true); });
  zoomOutBtn.addEventListener('click', function () { setZoom(zoom - STEP, true); });
  closeBtn.addEventListener('click', closeViewer);

  img.addEventListener('error', function () {
    img.hidden = true;
    errBox.hidden = false;
  });

  // 바깥 여백을 누르면 닫기 (그림을 누를 때는 닫히지 않음)
  stage.addEventListener('click', function (e) {
    if (e.target === stage) closeViewer();
  });

  doc.addEventListener('keydown', function (e) {
    if (viewer.hidden) return;

    if (e.key === 'Escape') { e.preventDefault(); closeViewer(); return; }
    if (e.key === '+' || e.key === '=' || e.key === 'Add') { e.preventDefault(); setZoom(zoom + STEP, true); return; }
    if (e.key === '-' || e.key === 'Subtract') { e.preventDefault(); setZoom(zoom - STEP, true); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); if (page !== 2) showPage(2); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (page !== 1) showPage(1); return; }

    // 초점을 뷰어 안에 가둠
    if (e.key === 'Tab') {
      var focusables = [].slice.call(
        viewer.querySelectorAll('button:not([disabled])')
      ).filter(function (el) { return el.offsetParent !== null; });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------------- 주보 전체 펼치기 / 접기 ---------------- */
  var juboBtn  = doc.getElementById('juboToggle');
  var juboEnd  = doc.getElementById('juboToggleEnd');
  var webjubo  = doc.getElementById('webjubo');

  if (juboBtn && webjubo) {
    var juboLabel = juboBtn.querySelector('.jt-label');

    var setJuboOpen = function (next) {
      juboBtn.setAttribute('aria-expanded', String(next));
      if (juboLabel) juboLabel.textContent = next ? '주보 접기' : '주보 전체 펼치기';
      webjubo.classList.remove('is-open');
      if (next) {
        webjubo.hidden = false;
        void webjubo.offsetWidth; /* 애니메이션을 다시 재생하기 위한 리플로우 */
        webjubo.classList.add('is-open');
      } else {
        webjubo.hidden = true;
      }
    };

    juboBtn.addEventListener('click', function () {
      setJuboOpen(juboBtn.getAttribute('aria-expanded') !== 'true');
    });

    /* 펼친 주보 맨 아래의 '주보 접기' — 접은 뒤 카드 자리로 돌아갑니다 */
    if (juboEnd) {
      juboEnd.addEventListener('click', function () {
        setJuboOpen(false);
        var section = doc.getElementById('jubo');
        if (section && section.scrollIntoView) {
          section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        if (juboBtn.focus) { juboBtn.focus({ preventScroll: true }); }
      });
    }
  }

  /* ---------------- 주보 인쇄 / PDF ---------------- */
  /* PC 일반 브라우저는 인쇄 대화상자, 아이폰·안드로이드·카톡/네이버 등 인앱 브라우저는
     window.print() 가 막히므로 A4 2쪽 PDF(assets/bulletin.pdf)를 바로 엽니다. */
  var printBtn = doc.getElementById('printBulletin');
  if (printBtn) {
    printBtn.addEventListener('click', function () {
      var ua = navigator.userAgent || '';
      var inApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|wadiz|inapp/i.test(ua);
      var iPad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
      var mobile = /iPhone|iPad|iPod|Android/i.test(ua) || iPad;
      var canPrint = !mobile && !inApp && typeof window.print === 'function';

      if (canPrint) { window.print(); return; }

      var url = 'assets/bulletin.pdf';
      var w = null;
      try { w = window.open(url, '_blank'); } catch (err) { w = null; }
      if (!w) { window.location.href = url; }
    });
  }

  /* ---------------- 주소 · 계좌번호 복사 ---------------- */
  function bindCopy(btnId, statusId, okMsg, label) {
    var btn = doc.getElementById(btnId);
    var status = doc.getElementById(statusId);
    var timer = null;

    function say(msg) {
      if (!status) return;
      status.textContent = msg;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { status.textContent = ''; }, 4000);
    }

    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = btn.dataset.address || btn.dataset.account || '';
      function done() { say(okMsg); }
      function fallback() {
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
        say(ok ? okMsg : label + ': ' + text);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else {
        fallback();
      }
    });
  }

  bindCopy('copyAddress', 'copyStatus', '주소를 복사했습니다. 붙여넣기 해 보세요.', '주소');
  bindCopy('copyAccount', 'accountStatus', '계좌번호가 복사되었습니다', '계좌번호');

  /* ---------------- 오늘 요일에 맞춰 예배 카드 강조 ---------------- */
  /* 교회가 서울에 있으므로 방문자 기기 시간대와 관계없이 한국 시간(Asia/Seoul) 기준으로 셉니다.
     일(0) 주일예배 · 수(3) 수요기도회 · 목(4) 신앙상담 · 금(5) 금요기도회만 그날 카드를 강조하고,
     예배·상담이 없는 월·화·토는 어떤 카드도 강조하지 않아 5개 카드가 모두 흰색으로 보입니다. */
  var serviceCards = [].slice.call(doc.querySelectorAll('.service'));

  if (serviceCards.length) {
    var now = new Date();
    var utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    var kstDay = new Date(utcMs + 9 * 3600000).getDay();

    /* 한국시간 요일과 맞는 카드 하나만 고릅니다. 없으면(null) 강조 없음. */
    var pick = serviceCards.filter(function (el) {
      if (!el.dataset.day) return false;
      return el.dataset.day.split(',').map(Number).indexOf(kstDay) !== -1;
    })[0] || null;

    serviceCards.forEach(function (el) {
      var tag = el.querySelector('.s-tag');
      var featured = el === pick;
      el.classList.toggle('is-featured', featured);
      el.classList.toggle('is-today', featured);
      if (featured) el.setAttribute('aria-current', 'date');
      else el.removeAttribute('aria-current');
      if (!tag) return;
      if (featured) {
        tag.textContent = el.dataset.tag || '오늘 예배';
        tag.hidden = false;
      } else {
        tag.textContent = '';
        tag.hidden = true;
      }
    });
  }

  /* ---------------- 히어로 성탄 트리 반짝임 ---------------- */
  /* 사진은 object-fit: cover 로 잘려 보입니다. 사진 속 트리 꼭대기 별·전구 좌표(%)를
     화면에 실제로 그려진 사진 영역의 좌표로 옮겨 빛망울을 얹습니다.
     창 크기나 사진이 바뀌면 다시 계산합니다. (움직임은 styles.css @keyframes) */
  (function heroTwinkle() {
    var layer = doc.querySelector('.hero-twinkles');
    if (!layer) return;
    var hero = layer.parentNode;
    var photo = hero ? hero.querySelector('.hero-media img') : null;
    if (!hero || !photo) return;

    var dots = [].slice.call(layer.children);
    if (!dots.length) return;

    /* 사진 기준 % 값 → 0~1 */
    function ratio(value) {
      var n = parseFloat(value);
      if (isNaN(n)) n = 50;
      return Math.min(1, Math.max(0, n / 100));
    }

    /* object-position 의 한 축 → 0~1 (백분율이 아니면 가운데) */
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

      var drawScale = Math.max(boxW / natW, boxH / natH); /* cover 배율 */
      var drawW = natW * drawScale;
      var drawH = natH * drawScale;

      var pos = (getComputedStyle(photo).objectPosition || '50% 50%').split(/\s+/);
      var offX = (boxW - drawW) * align(pos[0]);
      var offY = (boxH - drawH) * align(pos[1]);

      var heroBox = hero.getBoundingClientRect();
      var photoBox = photo.getBoundingClientRect();
      var originX = photoBox.left - heroBox.left + offX;
      var originY = photoBox.top - heroBox.top + offY;

      /* 빛망울 크기는 사진이 그려진 폭에 비례 (휴대전화 5px ~ 데스크톱 13px) */
      var unit = Math.min(13, Math.max(5, drawW * 0.0088));
      layer.style.setProperty('--k', unit.toFixed(2) + 'px');

      dots.forEach(function (dot) {
        var x = originX + ratio(dot.style.getPropertyValue('--x')) * drawW;
        var y = originY + ratio(dot.style.getPropertyValue('--y')) * drawH;
        dot.style.left = x.toFixed(1) + 'px';
        dot.style.top = y.toFixed(1) + 'px';
      });

      /* 좌표를 다 잡은 뒤에야 서서히 나타납니다 */
      layer.classList.add('is-ready');
    }

    place();
    if (photo.complete) place();
    else photo.addEventListener('load', place);

    window.addEventListener('resize', place, { passive: true });
    window.addEventListener('orientationchange', place);
    window.addEventListener('load', place);

    if ('ResizeObserver' in window) {
      new ResizeObserver(function () {
        window.requestAnimationFrame(place);
      }).observe(hero);
    }
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(place);
  })();

  /* ---------------- 현재 섹션 메뉴 표시 ---------------- */
  var navLinks = [].slice.call(doc.querySelectorAll('.nav a'));
  var sections = navLinks.map(function (a) {
    var id = a.getAttribute('href').slice(1);
    return doc.getElementById(id);
  }).filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.id;
        navLinks.forEach(function (a) {
          a.classList.toggle('is-current', a.getAttribute('href') === '#' + id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { observer.observe(s); });
  }
})();
