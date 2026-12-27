// Service worker: 2D аялал анхны зочлолтын дараа офлайн ажиллана; 3D файл, дуу анх ачаалагдахдаа хадгалагдана.
// vite.config.js бүтээх үед доорх __…__ утгуудыг орлуулж, dist/sw.js болгоно.
const SHELL = `shell-${__VERSION__}`; // HTML, CSS, JS, фонт — хувилбар бүрд шинэ
const ASSETS = 'assets'; // /assets/* (нэрэндээ hash-тай, агуулга нь өөрчлөгддөггүй)
const MEDIA = `media-${__MEDIA_VERSION__}`; // public/ — дуу, текстур, загвар
const SHELL_FILES = __SHELL_FILES__;
const CURRENT = new Set(__ASSET_FILES__);

// public/-ийн файлын нэрэнд hash байхгүй: хөтчийн кэшээс хуучин хувилбарыг хадгалахгүйн тулд серверээс баталгаажуулна
const fresh = (path) => (path.startsWith('/assets/') ? path : new Request(path, { cache: 'no-cache' }));

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(SHELL_FILES.map(fresh)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (![SHELL, ASSETS, MEDIA].includes(name)) await caches.delete(name);
      const assets = await caches.open(ASSETS);
      for (const req of await assets.keys()) if (!CURRENT.has(new URL(req.url).pathname)) await assets.delete(req);
      await self.clients.claim();
    })(),
  );
});

const storeFor = (path) => (path.startsWith('/assets/') ? ASSETS : /^\/(sfx|tex|models|basis)\//.test(path) ? MEDIA : null);

self.addEventListener('message', (e) => {
  const paths = (e.data?.cache || []).map((u) => new URL(u, location.origin)).filter((u) => u.origin === location.origin);
  e.waitUntil(
    Promise.all(
      paths.map(async ({ pathname }) => {
        const store = storeFor(pathname);
        if (!store || (await caches.match(pathname))) return;
        await (await caches.open(store)).add(fresh(pathname)).catch(() => {});
      }),
    ),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || request.headers.has('range')) return;
  // Хуудас: сүлжээ түрүүлнэ (шинэ хувилбар), офлайн бол хадгалсан нүүр
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.match(url.pathname.startsWith('/en') ? '/en/' : '/')));
    return;
  }
  const store = storeFor(url.pathname);
  e.respondWith(
    (async () => {
      const hit = await caches.match(url.pathname);
      if (hit) return hit;
      const res = await fetch(store === MEDIA ? fresh(url.pathname) : request);
      if (store && res.status === 200) {
        const copy = res.clone();
        e.waitUntil(caches.open(store).then((c) => c.put(url.pathname, copy)));
      }
      return res;
    })(),
  );
});
