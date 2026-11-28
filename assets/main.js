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
  var printBtn = doc.getElementById('printBulletin');
  if (printBtn) {
    printBtn.addEventListener('click', function () { window.print(); });
  }

  /* ---------------- 주소 복사 ---------------- */
  var copyBtn = doc.getElementById('copyAddress');
  var copyStatus = doc.getElementById('copyStatus');
  var copyTimer = null;

  function sayCopy(msg) {
    if (!copyStatus) return;
    copyStatus.textContent = msg;
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(function () { copyStatus.textContent = ''; }, 4000);
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.dataset.address || '';
      function done() { sayCopy('주소를 복사했습니다. 붙여넣기 해 보세요.'); }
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
        sayCopy(ok ? '주소를 복사했습니다. 붙여넣기 해 보세요.' : '주소: ' + text);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else {
        fallback();
      }
    });
  }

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
