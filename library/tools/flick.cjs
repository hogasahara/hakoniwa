// チラツキを測る：node flick.cjs <html> <幅x高さ> "視点[:カメラ];…" <出力の頭> [慣らしコマ] [測るコマ] [URL引数]
// 時刻を 1/60 秒ずつ進めて続けて描き、|b-(a+c)/2|（なめらかな動きは消え、点滅だけ残る）を画素ごとに平均する。粒状は切る
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = (() => { try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } })();
(async () => {
  const [f, size, views, out, warm = '8', n = '8', q = ''] = process.argv.slice(2), [W, H] = size.split('x').map(Number), root = path.resolve(__dirname, '..', '..');
  let h = fs.readFileSync(f, 'utf8'); const rep = (a, b) => { if (!h.includes(a)) { console.log('置換できない', a); process.exit(1); } h = h.replace(a, b); };
  rep('FIXED_T !== null ? FIXED_T : clock.getElapsedTime()', 'window.__T'); rep('lastFrame = nowMs;', 'lastFrame = nowMs; DT = 1 / 60;');
  rep('function autoScale(ms) {', 'function autoScale(ms) { return;'); rep('  state.frames++;\n', '  state.frames++; window.__after && window.__after();\n');
  h = h.replace(/col \+= \(n - 0\.5\) \* [\d.]+/, 'col += (n - 0.5) * 0.0');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) console.log(m.text().slice(0, 600)); });
  await p.addInitScript(() => { window.__stopAt = 2; window.__T = Number(new URLSearchParams(location.search).get('T0') || 30); });
  await p.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('http://lib.local/')) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: h });
    if (u.includes('three@')) return r.fulfill({ contentType: 'text/javascript', path: path.join(root, 'vendor/three', path.basename(new URL(u).pathname)) }); return r.abort(); });
  const t0 = Date.now(); await p.goto('http://lib.local/?ui=0' + q); await p.waitForFunction('window.__lib && __lib.frames >= 2', null, { timeout: 110000 });
  let i = 0;
  for (const v of views.split(';')) {
    const [no, cam] = v.split(':'), t1 = Date.now();
    const r = await p.evaluate(([no, cam, warm, n]) => new Promise((ok) => {
      const cv = document.getElementById('gl'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d', { willReadFrequently: true });
      const N = c.width * c.height, acc = new Float32Array(N); let A = null, B = null, k = 0;
      window.__after = () => { window.__T += 1 / 60; k++; if (k <= warm) return; g.drawImage(cv, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, L = new Float32Array(N);
        for (let j = 0; j < N; j++) L[j] = d[j * 4] * 0.3 + d[j * 4 + 1] * 0.59 + d[j * 4 + 2] * 0.11;
        if (A) for (let j = 0; j < N; j++) acc[j] += Math.abs(B[j] - (A[j] + L[j]) / 2) / (n - 2); A = B; B = L;
        if (k === warm + n) { window.__after = null; __lib.stopAt = __lib.frames; let s = 0, m = 0; for (const x of acc) { s += x; if (x > 3) m++; }
          const im = g.createImageData(c.width, c.height); for (let j = 0; j < N; j++) { const x = Math.min(255, acc[j] * 24); im.data.set([x, x * 0.75, 40, 255], j * 4); }
          const o = document.createElement('canvas'); o.width = c.width; o.height = c.height * 2; const q = o.getContext('2d'); q.drawImage(c, 0, 0); q.putImageData(im, 0, c.height); ok({ mean: s / N, bad: m / N * 100, png: o.toDataURL('image/png') }); } };
      __lib.show(no - 1, cam); __lib.stopAt = 1e9;
    }), [Number(no), cam ? cam.split(',').map(Number) : null, Number(warm), Number(n)]);
    fs.writeFileSync(`${out}-${++i}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
    console.log(path.basename(f), v, '平均', r.mean.toFixed(3), ' 点滅画素', r.bad.toFixed(2) + '%', `(${Date.now() - t1}ms)`);
  }
  console.log('全体', Date.now() - t0, 'ms'); await b.close();
})();
