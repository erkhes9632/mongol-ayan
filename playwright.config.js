// Playwright тохиргоо. Матриц: 7 дэлгэц × (Chromium, WebKit) × 2 горим = 28 төсөл (2D) + 3D төслүүд.
//   full  — дуутай, бүтэн хөдөлгөөнтэй      calm — дуугүй, хөдөлгөөн багасгасан
// BASE_URL өгвөл тэр хаягийг (preview, production) шалгана; үгүй бол dist/-ийг vite preview-ээр асаана.
// 3d-* төслүүдэд GPU хэрэгтэй тул CI дээр ажиллахгүй; оронд нь cloud-3d (программ хангамжаар зурна, удаан) — README «Тест».
import { defineConfig } from '@playwright/test';

const BASE_URL = process.env.BASE_URL;
const PORT = 4173;
const SIZES = {
  small: [320, 568],
  landscape: [844, 390],
  phone: [390, 844],
  android: [412, 915],
  tablet: [768, 1024],
  laptop: [1280, 800],
  desktop: [1920, 1080],
};
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];

const SOFTWARE_GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const projects = [];
for (const [size, [width, height]] of Object.entries(SIZES)) {
  const touch = ['small', 'landscape', 'phone', 'android', 'tablet'].includes(size);
  for (const browserName of ['chromium', 'webkit']) {
    const device = { browserName, viewport: { width, height }, hasTouch: touch, isMobile: touch };
    for (const flavour of ['full', 'calm']) {
      projects.push({
        name: `${browserName}-${size}-${flavour}`,
        testIgnore: /(3d|shots)\.spec/,
        metadata: { sound: flavour === 'full', mode: '2d' },
        use: { ...device, contextOptions: { reducedMotion: flavour === 'calm' ? 'reduce' : 'no-preference' } },
      });
    }
    if (!process.env.CI) {
      projects.push({
        name: `3d-${browserName}-${size}`,
        testMatch: /\/3d\.spec/,
        metadata: { sound: true, mode: '3d' },
        use: { ...device, ...(browserName === 'chromium' ? { channel: 'chrome', launchOptions: { args: GPU } } : {}) },
      });
    }
  }
}

// Дэлгэцийн зураг (шалгалт биш): SHOTS=1 npx playwright test --project=shots → shots/*.jpg
if (process.env.SHOTS) {
  projects.push({ name: 'shots', testMatch: /shots\.spec/, timeout: 480_000, use: { browserName: 'chromium' } });
  projects.push({
    name: 'shots3d',
    testMatch: /shots3d\.spec/,
    timeout: 1_200_000,
    use: { browserName: 'chromium', launchOptions: { args: SOFTWARE_GL } },
  });
}

if (process.env.CI) {
  projects.push({
    name: 'cloud-3d',
    testMatch: /cloud3d\.spec/,
    timeout: 480_000,
    use: {
      browserName: 'chromium',
      viewport: { width: 412, height: 700 },
      contextOptions: { reducedMotion: 'reduce' },
      launchOptions: { args: SOFTWARE_GL },
    },
  });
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
