// Lighthouse-ийг бүтээц бүр дээр 5 удаа, ээлжлэн ажиллуулж медианыг хэвлэнэ (зөвхөн GitHub Actions — test.yml).
// node tools/lighthouse.mjs dist [харьцуулах dist]
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const RUNS = 5;
const builds = process.argv.slice(2).filter((dir) => fs.existsSync(dir));
fs.mkdirSync('lighthouse-reports', { recursive: true });

const servers = builds.map((dir, i) =>
  spawn('npx', ['vite', 'preview', '--port', String(4173 + i), '--strictPort', '--outDir', path.resolve(dir)], {
    stdio: 'ignore',
    detached: true,
  }),
);
const url = (i) => `http://localhost:${4173 + i}/`;
for (const i of builds.keys())
  execFileSync('curl', ['-so', '/dev/null', '--retry', '20', '--retry-delay', '1', '--retry-connrefused', url(i)]);

const METRICS = {
  Performance: (r) => r.categories.performance.score * 100,
  Accessibility: (r) => r.categories.accessibility.score * 100,
  'Best practices': (r) => r.categories['best-practices'].score * 100,
  SEO: (r) => r.categories.seo.score * 100,
  'FCP ms': (r) => r.audits['first-contentful-paint'].numericValue,
  'LCP ms': (r) => r.audits['largest-contentful-paint'].numericValue,
  'TBT ms': (r) => r.audits['total-blocking-time'].numericValue,
  CLS: (r) => r.audits['cumulative-layout-shift'].numericValue,
  'Script ms': (r) => r.audits['mainthread-work-breakdown'].details.items.find((x) => x.group === 'scriptEvaluation').duration,
  'Style/layout ms': (r) => r.audits['mainthread-work-breakdown'].details.items.find((x) => x.group === 'styleLayout').duration,
};
const results = builds.map(() => []);
for (let n = 0; n < RUNS; n++) {
  for (const i of builds.keys()) {
    const file = `lighthouse-reports/${i ? 'compare' : 'current'}-${n + 1}.json`;
    execFileSync('npx', [
      'lighthouse',
      url(i),
      '--quiet',
      '--chrome-flags=--headless=new --no-sandbox',
      '--output=json',
      `--output-path=${file}`,
    ]);
    results[i].push(JSON.parse(fs.readFileSync(file, 'utf8')));
  }
}
const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
const show = (v) => (v < 1 && v > 0 ? v.toFixed(3) : Math.round(v));
console.log(
  `| Медиан (${RUNS}) | ${builds.map((_, i) => (i ? 'Харьцуулсан' : 'Энэ салбар')).join(' | ')} |\n|---|${'---|'.repeat(builds.length)}`,
);
for (const [name, get] of Object.entries(METRICS)) {
  const cells = results.map((runs) => {
    const values = runs.map(get);
    return `${show(median([...values]))} (${show(Math.min(...values))}–${show(Math.max(...values))})`;
  });
  console.log(`| ${name} | ${cells.join(' | ')} |`);
}
for (const s of servers) process.kill(-s.pid);
