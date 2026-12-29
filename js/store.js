/* 設定、庫存、紀錄與抽獎邏輯（存在這台裝置的瀏覽器 localStorage） */
(() => {
  const K = 'luckydraw.config', S = 'luckydraw.state', mem = {};
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return mem[k] || null; } };
  const put = (k, v) => { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

  /* SHA-256（純 JS：直接雙擊 index.html 或用 http 內網開啟時也能用） */
  function sha256(str) {
    const b = [...new TextEncoder().encode(str)], len = b.length * 8, K = [], H = [];
    const rr = (x, n) => x >>> n | x << 32 - n, frac = x => (x - Math.floor(x)) * 2 ** 32 | 0;
    for (let n = 2; K.length < 64; n++) {
      let prime = true;
      for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
      if (prime) { if (H.length < 8) H.push(frac(Math.sqrt(n))); K.push(frac(Math.cbrt(n))); }
    }
    b.push(128); while (b.length % 64 !== 56) b.push(0);
    for (let i = 7; i >= 0; i--) b.push(Math.floor(len / 2 ** (8 * i)) & 255);
    for (let o = 0; o < b.length; o += 64) {
      const w = [];
      for (let i = 0; i < 64; i++) {
        if (i < 16) w[i] = b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3];
        else {
          const x = w[i - 15], y = w[i - 2];
          w[i] = w[i - 16] + (rr(x, 7) ^ rr(x, 18) ^ x >>> 3) + w[i - 7] + (rr(y, 17) ^ rr(y, 19) ^ y >>> 10) | 0;
        }
      }
      let [A, B, C, D, E, F, G, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = h + (rr(E, 6) ^ rr(E, 11) ^ rr(E, 25)) + (E & F ^ ~E & G) + K[i] + w[i] | 0;
        const t2 = (rr(A, 2) ^ rr(A, 13) ^ rr(A, 22)) + (A & B ^ A & C ^ B & C) | 0;
        h = G; G = F; F = E; E = D + t1 | 0; D = C; C = B; B = A; A = t1 + t2 | 0;
      }
      [A, B, C, D, E, F, G, h].forEach((v, i) => H[i] = H[i] + v | 0);
    }
    return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  const hash = (pw, salt) => sha256(salt + ':' + pw);

  const Store = {
    sha256,
    /* 本機儲存與 config.js 取較新的一份 */
    config() {
      const file = window.LUCKY_CONFIG, local = get(K);
      return structuredClone(local && local.updatedAt >= file.updatedAt ? local : file);
    },
    save(patch) { return put(K, { ...Store.config(), ...patch, updatedAt: Date.now() }); },
    state() {
      const s = get(S) || {};
      return { used: { wheel: {}, scratch: {}, ...s.used }, log: s.log || [] };
    },
    left(game, item, used = Store.state().used[game]) {
      return item.qty == null ? Infinity : Math.max(0, item.qty - (used[item.id] || 0));
    },
    /* 實際機率：抽完的獎項，其機率轉給「未中獎」項目；沒有未中獎項目時由剩餘獎項依比例分 */
    odds(items, used) {
      const live = items.map(i => i.prob > 0 && (i.qty == null || i.qty > (used[i.id] || 0)));
      const p = items.map((i, n) => live[n] ? i.prob : 0);
      const gone = items.reduce((s, i, n) => s + (live[n] ? 0 : i.prob), 0);
      const lose = items.reduce((s, i, n) => s + (live[n] && !i.win ? i.prob : 0), 0);
      if (gone && lose) items.forEach((i, n) => { if (live[n] && !i.win) p[n] += gone * i.prob / lose; });
      const sum = p.reduce((a, b) => a + b, 0);
      return sum ? p.map(v => v / sum) : null;
    },
    available(game) { return !!Store.odds(Store.config()[game], Store.state().used[game]); },
    /* 抽出結果並立刻扣庫存、寫紀錄；全部抽完時回傳 null */
    draw(game) {
      const items = Store.config()[game], st = Store.state(), p = Store.odds(items, st.used[game]);
      if (!p) return null;
      let r = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, index = -1;
      for (let i = 0; i < p.length; i++) if (p[i]) { index = i; if ((r -= p[i]) < 0) break; }
      const item = items[index];
      st.used[game][item.id] = (st.used[game][item.id] || 0) + 1;
      st.log.unshift({ t: Date.now(), game, name: item.name, win: item.win });
      st.log.length = Math.min(st.log.length, 1000);
      put(S, st);
      return { index, item };
    },
    resetUsed(game) { const s = Store.state(); s.used[game] = {}; put(S, s); },
    clearLog() { const s = Store.state(); s.log = []; put(S, s); },

    checkPassword(pw) {
      const c = Store.config().password || window.LUCKY_CONFIG.password;
      return hash(pw, c.salt) === c.hash;
    },
    setPassword(pw) {
      const salt = [...crypto.getRandomValues(new Uint8Array(12))].map(v => v.toString(16).padStart(2, '0')).join('');
      return Store.save({ password: { salt, hash: hash(pw, salt) } });
    }
  };
  window.Store = Store;
})();
