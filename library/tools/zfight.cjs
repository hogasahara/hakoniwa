// 同じ平面に重なった、色か材質の違う面を探す：node zfight.cjs <html> [出す数]
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = (() => { try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } })();
(async () => {
  const root = path.resolve(__dirname, '..', '..'); let h = fs.readFileSync(process.argv[2], 'utf8'); const k = h.lastIndexOf('</script>'); h = h.slice(0, k) + '\nwindow.__S = scene; window.__M = M; window.__3 = THREE;\n' + h.slice(k);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 64, height: 40 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message)); await p.addInitScript(() => { window.__stopAt = 1; });
  await p.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('http://lib.local/')) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: h });
    if (u.includes('three@')) return r.fulfill({ contentType: 'text/javascript', path: path.join(root, 'vendor/three', path.basename(new URL(u).pathname)) }); return r.abort(); });
  await p.goto('http://lib.local/?ui=0&t=30&msaa=0'); await p.waitForFunction('window.__lib && __lib.frames >= 1', null, { timeout: 90000 });
  const r = await p.evaluate((top) => {
    const T = __3, name = new Map(Object.entries(__M).map(([a, m]) => [m, a])), cells = new Map(), tri = []; let n = 0;
    const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), N = new T.Vector3(), E = new T.Vector3(), m = new T.Matrix4(), im = new T.Matrix4();
    const add = (k, id) => { const l = cells.get(k); l ? l.push(id) : cells.set(k, [id]); };
    __S.updateMatrixWorld(true);
    __S.traverse((o) => {
      if (!o.isMesh || o.material.transparent || o.material.isShaderMaterial) return; for (let q = o; q; q = q.parent) if (!q.visible && q !== o) return;
      const g = o.geometry, P = g.attributes.position, I = g.index, K = g.attributes.color, cnt = I ? I.count : P.count, mat = name.get(o.material) || o.material.type, inst = o.isInstancedMesh ? o.count : 1;
      if (inst * cnt > 3e6) return;
      for (let s = 0; s < inst; s++) {
        if (o.isInstancedMesh) { o.getMatrixAt(s, im); m.multiplyMatrices(o.matrixWorld, im); } else m.copy(o.matrixWorld);
        for (let i = 0; i < cnt; i += 3) {
          const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
          A.fromBufferAttribute(P, a).applyMatrix4(m); B.fromBufferAttribute(P, b).applyMatrix4(m); C.fromBufferAttribute(P, c).applyMatrix4(m);
          if (Math.abs(A.x) > 16 || A.z > 17 || A.z < -12) continue;
          N.subVectors(B, A).cross(E.subVectors(C, A)); const ar = N.length() / 2; if (ar < 6e-5) continue; N.normalize(); if (N.y < -0.9) continue; n++;
          const d = N.dot(A), ax = Math.abs(N.x) > 0.6 ? 0 : Math.abs(N.y) > 0.6 ? 1 : 2, uv = (v) => ax === 0 ? [v.y, v.z] : ax === 1 ? [v.x, v.z] : [v.x, v.y], t = [uv(A), uv(B), uv(C)];
          let col = [1, 1, 1]; if (K) col = [K.getX(a), K.getY(a), K.getZ(a)]; if (o.instanceColor) { const f = o.instanceColor; col = [f.getX(s), f.getY(s), f.getZ(s)]; }
          const id = tri.length; tri.push([t, d, mat, col, [(A.x + B.x + C.x) / 3, (A.y + B.y + C.y) / 3, (A.z + B.z + C.z) / 3], N.toArray()]);
          const nk = [N.x, N.y, N.z].map((v) => Math.round(v * 50)).join(), dk = Math.round(d * 200), S = ar > 0.5 ? 0 : 1;
          const u0 = Math.floor(Math.min(t[0][0], t[1][0], t[2][0]) * 4), u1 = Math.floor(Math.max(t[0][0], t[1][0], t[2][0]) * 4), v0 = Math.floor(Math.min(t[0][1], t[1][1], t[2][1]) * 4), v1 = Math.floor(Math.max(t[0][1], t[1][1], t[2][1]) * 4);
          for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) add(nk + '|' + dk + '|' + u + '|' + v, id);
        }
      }
    });
    const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
    const ccw = (p) => area(p) < 0 ? [...p].reverse() : p;
    const clip = (P, Q) => { let o = ccw(P); Q = ccw(Q); for (let i = 0; i < 3 && o.length; i++) { const a = Q[i], b = Q[(i + 1) % 3], f = (v) => (b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0]), r = []; for (let j = 0; j < o.length; j++) { const u = o[j], w = o[(j + 1) % o.length], x = f(u), y = f(w); if (x >= 0) r.push(u); if (x * y < 0) { const t = x / (x - y); r.push([u[0] + (w[0] - u[0]) * t, u[1] + (w[1] - u[1]) * t]); } } o = r; } return o.length > 2 ? Math.abs(area(o)) : 0; };
    const seen = new Set(), G = new Map(); const hex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
    for (const l of cells.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = tri[l[i]], b = tri[l[j]], dd = Math.abs(a[1] - b[1]), out = a[4][0] < -8.2 || a[4][0] > 7.5 || a[4][2] > 7.5 || a[4][2] < -4.7;
      if (dd > (out ? 0.00008 : 0.00003)) continue; if (a[2] === b[2] && Math.abs(a[3][0] - b[3][0]) + Math.abs(a[3][1] - b[3][1]) + Math.abs(a[3][2] - b[3][2]) < 0.02) continue;
      const k = l[i] * 1e7 + l[j]; if (seen.has(k)) continue; seen.add(k); const S = clip(a[0], b[0]); if (S < 2e-5) continue;
      const q = [a[2] + hex(a[3]), b[2] + hex(b[3])].sort().join(' × ') + ' @' + a[4].map((v) => v.toFixed(1)).join(',') + ' n' + a[5].map((v) => Math.round(v)).join(','), e = G.get(q) || { S: 0, d: dd, c: 0 }; e.S += S; e.c++; G.set(q, e);
    }
    const L = [...G].sort((x, y) => y[1].S - x[1].S); return { n, 組: L.length, 面積: L.reduce((s, x) => s + x[1].S, 0).toFixed(3), list: L.slice(0, top).map(([q, e]) => `${(e.S * 1e4).toFixed(1)}cm² ${q}`) };
  }, Number(process.argv[3] || 60));
  console.log('面', r.n, ' 重なりの組', r.組, ' 合計', r.面積, 'm²'); console.log(r.list.join('\n')); await b.close();
})();
