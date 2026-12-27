// Vite: хоёр хуудас (index, 404) ба service worker-ийг бүтээнэ.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import { englishPage } from './tools/english-page.mjs';

const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);

/** Англи хуудас /en/: бүтээхэд жинхэнэ HTML файл; dev серверт index.html (хэлийг хаягаас уншина) */
function english() {
  return {
    name: 'english-page',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        req.url = req.url.replace(/^\/en\/?(?=\?|$)/, '/');
        next();
      });
    },
    writeBundle({ dir }) {
      const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
      fs.mkdirSync(path.join(dir, 'en'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'en/index.html'), englishPage(html, fs.readdirSync(path.join(dir, 'assets'))));
    },
  };
}

/** src/sw.js → dist/sw.js: офлайн хадгалах файлын жагсаалт, хувилбарыг оруулна */
function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    writeBundle({ dir }) {
      const assets = fs.readdirSync(path.join(dir, 'assets')).map((f) => `/assets/${f}`);
      // 2D-д хэрэгтэй бүхэн: 3D хэсэг, ховор үсгийн фонтоос бусад
      const shell = assets.filter((f) => !/(scene3d|post|interior|state-emblem)-|latin-ext/.test(f));
      const media = ['sfx', 'tex', 'models', 'basis'].flatMap((d) =>
        fs.readdirSync(path.join(dir, d)).map((f) => `${d}/${f}:${hash(fs.readFileSync(path.join(dir, d, f)))}`),
      );
      const files = ['/', '/en/', '/manifest.webmanifest', '/manifest-en.webmanifest', '/brand/favicon.svg', ...shell];
      const html = ['index.html', 'en/index.html'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join();
      const code = fs
        .readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', JSON.stringify(hash(html + files.join())))
        .replace('__MEDIA_VERSION__', JSON.stringify(hash(media.join())))
        .replace('__SHELL_FILES__', JSON.stringify(files))
        .replace('__ASSET_FILES__', JSON.stringify(assets));
      fs.writeFileSync(path.join(dir, 'sw.js'), code);
    },
  };
}

/** dist/_headers: CSP-д HTML доторх скриптийн hash-ийг оруулна. Локал preview ижил толгойг өгдөг тул тест CSP зөрчлийг барина */
function headers() {
  const read = () => fs.readFileSync('dist/_headers', 'utf8');
  return {
    name: 'headers',
    writeBundle({ dir }) {
      const inline = new Set();
      for (const f of ['index.html', 'en/index.html', '404.html'])
        for (const [, code] of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))
          inline.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
      const file = path.join(dir, '_headers');
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(' __INLINE_SCRIPTS__;', `${[...inline].map((h) => ` ${h}`).join('')};`));
    },
    configurePreviewServer(server) {
      const all = read().split('\n/*\n')[1].trim().split('\n');
      const list = all
        .map((l) =>
          l
            .trim()
            .match(/^([\w-]+): (.*)$/)
            .slice(1),
        )
        .filter(([k]) => k !== 'Strict-Transport-Security');
      server.middlewares.use((req, res, next) => {
        for (const [k, v] of list) res.setHeader(k, v);
        next();
      });
    },
  };
}

/** Локал preview Cloudflare шиг байхгүй хаягт 404.html өгнө */
function notFoundPage() {
  return {
    name: 'not-found-page',
    configurePreviewServer(server) {
      // worker/index.js-тэй ижил: /?lang=en → /en/
      server.middlewares.use((req, res, next) => {
        const u = new URL(req.url, 'http://localhost');
        if (u.pathname !== '/' || u.searchParams.get('lang') !== 'en') return next();
        u.searchParams.delete('lang');
        res.writeHead(301, { Location: `/en/${u.search}` });
        res.end();
      });
      return () => {
        server.middlewares.use((req, res, next) => {
          const { pathname } = new URL(req.url, 'http://localhost');
          if (!req.headers.accept?.includes('text/html') || pathname === '/' || fs.existsSync(path.join('dist', pathname))) return next();
          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(fs.readFileSync('dist/404.html'));
        });
      };
    },
  };
}

export default defineConfig({
  appType: 'mpa', // байхгүй хаягт index.html биш, 404
  build: {
    target: 'es2020',
    cssTarget: ['chrome87', 'edge88', 'firefox78', 'safari14'],
    // three.js хэсэг (~1 MB) зөвхөн 3D горимд, нүүр хуудас нээгдсэний дараа татагдана
    chunkSizeWarningLimit: 1100,
    // Үндсэн файл аль хэдийн ачаалагдсан: дахин preload хийвэл Safari анхааруулга өгдөг
    modulePreload: { resolveDependencies: (file, deps) => deps.filter((d) => !/\/index-[^/]*\.js$/.test(d)) },
    rollupOptions: { input: ['index.html', '404.html'] },
  },
  plugins: [english(), serviceWorker(), headers(), notFoundPage()],
});
