/* 製圖工具用的小函式（網站本身不會載入）：模糊，以及解 Poisson 方程得到像水滴表面張力的平滑厚度 */
(() => {
  const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  function blur(src, w, h, r, n = 2) {
    r = Math.max(1, Math.round(r));
    const tmp = new Float32Array(src.length), k = 1 / (2 * r + 1);
    const pass = (A, B, off, step, len) => {
      const at = i => A[off + Math.min(len - 1, Math.max(0, i)) * step];
      let s = 0; for (let i = -r; i <= r; i++) s += at(i);
      for (let i = 0; i < len; i++) { B[off + i * step] = s * k; s += at(i + r + 1) - at(i - r); }
    };
    while (n--) { for (let y = 0; y < h; y++) pass(src, tmp, y * w, 1, w); for (let x = 0; x < w; x++) pass(tmp, src, x, w, h); }
    return src;
  }

  /* 多層解析度求解 ∇²u − u/L² = −1；L 控制多寬之後會變平 */
  function solve(m, w, h, L) {
    const u = new Float32Array(w * h);
    if (Math.min(w, h) > 20) {
      const W = w >> 1, H = h >> 1, c = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 2 * y * w + 2 * x; c[y * W + x] = m[i] + m[i + 1] + m[i + w] + m[i + w + 1] > 2 ? 1 : 0; }
      const q = solve(c, W, H, L / 2);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) u[y * w + x] = 4 * q[Math.min(H - 1, y >> 1) * W + Math.min(W - 1, x >> 1)];
    }
    const k = 1 / (4 + 1 / (L * L));
    for (let n = 0; n < 50; n++) {
      const om = n < 40 ? 1.6 : 1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (!m[i]) continue;
        const l = x ? u[i - 1] : u[i], r = x < w - 1 ? u[i + 1] : u[i], t = y ? u[i - w] : u[i], b = y < h - 1 ? u[i + w] : u[i];
        u[i] += om * ((l + r + t + b + 1) * k - u[i]);
      }
    }
    return u;
  }

  window.Metal = { mk, blur, solve };
})();
