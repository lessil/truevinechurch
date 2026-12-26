/* ============================================================
   참포도나무교회 · TRUE VINE CHURCH — Service Worker
   네트워크 우선 (Network-First)

   · 주보 이미지·문구·음성은 매주 토요일 바뀝니다.
     온라인일 때는 언제나 서버의 최신본을 그대로 받아 옵니다.
   · 네트워크가 끊겼을 때만 캐시에 남은 사본을 보여 줍니다.
   · 모든 경로는 상대 경로(./)만 씁니다.
     GitHub Pages 서브패스(/truevinechurch/)에서도 그대로 동작합니다.
   ============================================================ */

var VERSION = 'v1-2026-12-27.2';
var CACHE_NAME = 'tvc-' + VERSION;
var CACHE_PREFIX = 'tvc-';
var MAX_ENTRIES = 80; /* 캐시가 끝없이 불어나지 않도록 하는 넉넉한 상한 */

/* 오프라인 첫 화면에 필요한 최소 파일 (사진·폰트는 처음 열 때 자동 저장) */
var PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/styles.css',
  './assets/main.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png'
];

/* ---------- 설치 ---------- */
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      /* 한 파일이 실패해도 설치 자체는 끝나도록 하나씩 담습니다. */
      return Promise.all(
        PRECACHE.map(function (url) {
          return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

/* ---------- 활성화 ---------- */
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME && key.indexOf(CACHE_PREFIX) === 0) return caches.delete(key);
        })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

/* ---------- 요청 처리 : 네트워크 우선 → 실패하면 캐시 ---------- */
self.addEventListener('fetch', function (event) {
  var request = event.request;

  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (request.headers.has('range')) return; /* 사진·음성 부분 요청은 브라우저에 맡깁니다. */

  event.respondWith(networkFirst(request));
});

function networkFirst(request) {
  return fetchFresh(request).then(function (response) {
    /* 정상 응답만 복사해 둡니다. (리다이렉트·오류 응답 제외) */
    if (response && response.ok && response.type === 'basic') {
      var copy = response.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.put(request, copy).then(function () { trim(cache); });
      }).catch(function () {});
    }
    return response;
  }).catch(function () {
    return caches.match(request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;

      /* 페이지 요청인데 캐시에 없으면 저장해 둔 첫 화면을 보여 줍니다. */
      if (request.mode === 'navigate') {
        return caches.match('./index.html').then(function (page) {
          return page || Response.error();
        });
      }
      return Response.error();
    });
  });
}

/* 브라우저 임시 캐시에 남은 사본을 그대로 쓰지 않고, 서버에 한 번 물어본 뒤 받아 옵니다.
   (304이면 내려받는 양이 거의 없어 빠르고, 바뀐 주보는 바로 반영됩니다.) */
function fetchFresh(request) {
  try {
    return fetch(request, { cache: 'no-cache' }).catch(function () {
      return fetch(request);
    });
  } catch (err) {
    return fetch(request);
  }
}

/* 오래된 사본부터 조금씩 정리합니다. */
function trim(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= MAX_ENTRIES) return;
    return Promise.all(
      keys.slice(0, keys.length - MAX_ENTRIES).map(function (key) { return cache.delete(key); })
    );
  }).catch(function () {});
}
