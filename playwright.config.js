// Playwright тохиргоо. Матриц: 4 дэлгэц × (Chromium, WebKit) × 2 горим = 16 төсөл (2D) + 3D төслүүд.
//   full  — дуутай, бүтэн хөдөлгөөнтэй      calm — дуугүй, хөдөлгөөн багасгасан
// BASE_URL өгвөл тэр хаягийг (preview, production) шалгана; үгүй бол dist/-ийг vite preview-ээр асаана.
// 3D төслүүдэд GPU хэрэгтэй тул CI дээр ажиллахгүй (README — «Тест»).
import { defineConfig } from '@playwright/test';

const BASE_URL = process.env.BASE_URL;
const PORT = 4173;
const SIZES = { phone: [375, 812], tablet: [768, 1024], laptop: [1280, 800], desktop: [1920, 1080] };
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];

const projects = [];
for (const [size, [width, height]] of Object.entries(SIZES)) {
  const touch = size === 'phone' || size === 'tablet';
  for (const browserName of ['chromium', 'webkit']) {
    const device = { browserName, viewport: { width, height }, hasTouch: touch, isMobile: touch };
    for (const flavour of ['full', 'calm']) {
      projects.push({
        name: `${browserName}-${size}-${flavour}`,
        testIgnore: /3d\.spec/,
        metadata: { sound: flavour === 'full', mode: '2d' },
        use: { ...device, contextOptions: { reducedMotion: flavour === 'calm' ? 'reduce' : 'no-preference' } },
      });
    }
    if (!process.env.CI) {
      projects.push({
        name: `3d-${browserName}-${size}`,
        testMatch: /3d\.spec/,
        metadata: { sound: true, mode: '3d' },
        use: { ...device, ...(browserName === 'chromium' ? { channel: 'chrome', launchOptions: { args: GPU } } : {}) },
      });
    }
  }
}

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 8,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['dot'], ['json', { outputFile: process.env.REPORT || 'test-results/report.json' }]],
  use: { baseURL: BASE_URL || `http://localhost:${PORT}`, actionTimeout: 10_000, screenshot: 'only-on-failure', serviceWorkers: 'block' },
  webServer: BASE_URL ? undefined : { command: `npx vite preview --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: true },
  projects,
});
