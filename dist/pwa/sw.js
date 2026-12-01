// Service Worker для PWA "Огненный Ветер" (GitHub Pages tftl308.github.io)
const CACHE_NAME = 'ov-cache-v4.3.6-1791547270';

// Кэшируем только файлы приложения (без MP3 музыки!)
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './data/version.json',
  './data/songs.csv',
  './data/playlists.csv',
  './data/playlist_items.csv',
  './data/user_notes.csv',
  './data/audio.csv',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './404.html',
  './verify.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('[SW] Precache partial warning:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[SW] Deleting obsolete cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Никогда не кэшируем в Service Worker внешние MP3 и музыку!
  if (url.pathname.endsWith('.mp3') || url.pathname.endsWith('.wav') || url.pathname.endsWith('.m4a') || url.pathname.includes('/music/')) {
    return; // Pass through to network or indexedDB
  }

  // При ручном обновлении (запросы с меткой времени _t= или _v=) опрашиваем сеть
  if (url.search.includes(_t=) || url.search.includes(_v=)) {
    event.respondWith(
      fetch(event.request, { cache: no-store }).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, resClone));
        }
        return networkResponse;
      }).catch(() => caches.match(event.request))
    );
    return;
  }

  // version.json и файлы данных (*.csv) при обычном запуске отдаются мгновенно из кэша (Cache-First)
  if (url.pathname.includes(version.json) || url.pathname.endsWith(.csv)) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request, { cache: no-store }).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const resClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, resClone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // HTML страницы (index.html, ./) — Cache-First: мгновенный оффлайн-запуск без ожидания сети
  if (event.request.mode === navigate || url.pathname.endsWith(.html) || url.pathname.endsWith(/)) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          // В фоне тихо обновляем кэш страницы без задержки отображения
          fetch(event.request, { cache: no-store }).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((c) => c.put(event.request, networkResponse));
            }
          }).catch(() => {});
          return cachedResponse;
        }
        return fetch(event.request, { cache: no-store }).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const resClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, resClone));
          }
          return networkResponse;
        }).catch(() => caches.match(./index.html));
      })
    );
    return;
  }

  // Для остальных статических ассетов (иконки, шрифты): Stale-While-Revalidate
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
          }
        }).catch(() => {});
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && event.request.method === 'GET') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache));
        }
        return networkResponse;
      });
    })
  );
});
