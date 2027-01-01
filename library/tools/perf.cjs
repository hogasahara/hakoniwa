// 1 コマの重さを段ごとに測る（SwiftShader。絶対値ではなく、割合と、切ったときの差を見る）
//   node library/tools/perf.cjs <html> 960x540 "1;4" [&引数] [差し込む JS]
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = (() => { try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } })();
(async () => {
  const [, , f, size = '960x540', views = '1;4', q = '', inject = ''] = process.argv, root = path.resolve(__dirname, '..', '..'), [width, height] = size.split('x').map(Number);
  let html = fs.readFileSync(f, 'utf8'); const k = html.lastIndexOf('</script>');
  html = html.slice(0, k) + `
  ${inject}
  { const gl = renderer.getContext(), px = new Uint8Array(4), sync = () => { const b = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, b); };
    const P = window.__P = { t: {}, c: {}, tri: {}, n: 0 }, names = new Map(Object.entries(post).filter(([a, m]) => m && m.isMaterial).map(([a, m]) => [m, a])), R = renderer.render.bind(renderer), SR = renderer.shadowMap.render.bind(renderer.shadowMap);
    const add = (n, ms) => { P.t[n] = (P.t[n] || 0) + ms; };
    renderer.info.autoReset = false;
    renderer.shadowMap.render = (...a) => { const c0 = renderer.info.render.calls, n0 = renderer.info.render.triangles; sync(); const t = performance.now(); SR(...a); sync(); const d = performance.now() - t; add('影', d); P.sh = (P.sh || 0) + d; P.c['影'] = renderer.info.render.calls - c0; P.tri['影'] = renderer.info.render.triangles - n0; };
    renderer.render = (s, c) => { const n = s === scene ? '場面' : s === fxScene ? '雪と埃' : names.get(post.quad.material) || '?'; const c0 = renderer.info.render.calls, n0 = renderer.info.render.triangles; P.sh = 0; sync(); const t = performance.now(); R(s, c); sync(); add(n, performance.now() - t - P.sh); if (s === scene || s === fxScene) { P.c[n] = renderer.info.render.calls - c0 - (s === scene ? P.c['影'] || 0 : 0); P.tri[n] = renderer.info.render.triangles - n0 - (s === scene ? P.tri['影'] || 0 : 0); P.c['影'] = s === scene ? P.c['影'] : P.c['影']; } };
  }
` + html.slice(k);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width, height } });
  p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) console.log(m.text().slice(0, 400)); });
  await p.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('http://x/')) return r.fulfill({ contentType: 'text/html', body: html });
    if (u.includes('three@')) { const s = path.join(root, 'vendor/three', path.basename(new URL(u).pathname)); if (fs.existsSync(s)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(s) }); } return r.abort(); });
  await p.addInitScript(() => { window.__stopAt = 3; const s = performance.now(); window.__t0 = s; });
  await p.goto('http://x/?t=57&ui=0' + q); await p.waitForFunction(() => window.__lib && window.__lib.frames >= 3, null, { timeout: 90000, polling: 100 });
  console.log('開くまで', await p.evaluate(() => Math.round(performance.now())), 'ms  プログラム', await p.evaluate(() => window.__progs ? window.__progs() : ''));
  for (const v of views.split(';')) {
    const r = await p.evaluate(async (v) => { const L = window.__lib, P = window.__P; L.show(v - 1, null); L.stopAt = L.frames + 2; const w = (n) => new Promise((ok) => { const i = setInterval(() => { if (L.frames >= n) { clearInterval(i); ok(); } }, 10); }); await w(L.stopAt); P.t = {}; const n0 = L.frames; L.stopAt = n0 + 3; await w(n0 + 3); return { t: Object.fromEntries(Object.entries(P.t).map(([a, x]) => [a, +(x / 3).toFixed(1)])), c: P.c, tri: P.tri }; }, Number(v));
    const s = Object.values(r.t).reduce((a, x) => a + x, 0), top = Object.entries(r.t).sort((a, x) => x[1] - a[1]);
    console.log(`視点${v} 合計 ${s.toFixed(0)}ms ｜ ` + top.map(([a, x]) => `${a} ${x.toFixed(0)}(${(x / s * 100).toFixed(0)}%)`).join(' ') + ` ｜ 呼び出し ${JSON.stringify(r.c)} 三角形 ${JSON.stringify(r.tri)}`);
  }
  await b.close();
})();
