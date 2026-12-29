(() => {
  const $ = id => document.getElementById(id), foil = $('foil'), x = foil.getContext('2d');
  /* 刮開的地方用 52×28 的格子記錄，不必回讀畫布像素，手機上才會順 */
  const COLS = 52, ROWS = 28, CELL = 20, BRUSH = 92, cells = new Uint8Array(COLS * ROWS);
  const coat = new Image();
  let state = 'loading', item = null, last = null, zone = [];   /* loading → new → open → shown（獎項已露出，仍可繼續刮）。重新開啟頁面就是新的一張 */

  function reset() {
    item = null; last = null; zone = []; cells.fill(0);
    const ok = Store.available('scratch');
    state = ok ? 'new' : 'empty';
    $('cardLabel').textContent = ok ? '' : '謝謝參與'; $('cardPrize').textContent = ok ? '' : '獎品已全數抽完';
    $('card').className = 'card';
    $('scratchNote').textContent = '';
    foil.style.visibility = ok ? '' : 'hidden';
    x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, foil.width, foil.height);
    if (coat.naturalWidth) x.drawImage(coat, 0, 0); else { x.fillStyle = '#b9bec7'; x.fillRect(0, 0, foil.width, foil.height); }
  }

  /* 第一次碰到塗層才抽獎並扣庫存 */
  function open() {
    if (state !== 'new') return state === 'open' || state === 'shown';
    const res = Store.draw('scratch');
    if (!res) { reset(); return false; }
    item = res.item; state = 'open';
    $('cardLabel').textContent = item.win ? '恭喜中獎' : '這次沒有中獎';
    $('cardPrize').textContent = item.name;
    $('card').classList.toggle('lose', !item.win);
    /* 獎項文字蓋到的格子 */
    const f = foil.getBoundingClientRect(), kx = COLS / f.width, ky = ROWS / f.height;
    for (const id of ['cardLabel', 'cardPrize']) {
      const r = $(id).getBoundingClientRect();
      for (let j = Math.max(0, Math.floor((r.top - f.top) * ky)); j < Math.min(ROWS, (r.bottom - f.top) * ky); j++)
        for (let i = Math.max(0, Math.floor((r.left - f.left) * kx)); i < Math.min(COLS, (r.right - f.left) * kx); i++) zone.push(j * COLS + i);
    }
    return true;
  }

  /* 公布結果，塗層維持玩家刮的樣子 */
  function announce() {
    if (state !== 'open') return;
    state = 'shown';
    $('scratchNote').textContent = item.win ? `恭喜抽中「${item.name}」` : '謝謝參與';
    if (item.win) burst($('card'));
  }

  const at = e => { const r = foil.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * foil.width, (e.clientY - r.top) / r.height * foil.height]; };
  function rub(p) {
    const a = last || p;
    x.globalCompositeOperation = 'destination-out'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = BRUSH;
    x.beginPath(); x.moveTo(...a); x.lineTo(p[0] + .1, p[1]); x.stroke();
    const dx = p[0] - a[0], dy = p[1] - a[1], n = Math.ceil(Math.hypot(dx, dy) / CELL) || 1, R = BRUSH / 2 - 6;
    for (let k = 0; k <= n; k++) {
      const cx = a[0] + dx * k / n, cy = a[1] + dy * k / n;
      for (let j = Math.max(0, (cy - R) / CELL | 0); j < ROWS && j * CELL < cy + R; j++)
        for (let i = Math.max(0, (cx - R) / CELL | 0); i < COLS && i * CELL < cx + R; i++)
          if (Math.hypot((i + .5) * CELL - cx, (j + .5) * CELL - cy) < R) cells[j * COLS + i] = 1;
    }
    last = p;
  }
  const check = () => { if (state === 'open' && zone.reduce((n, c) => n + cells[c], 0) >= zone.length * .85) announce(); };   /* 獎項文字刮出 85% 才算看到結果 */

  foil.onpointerdown = e => { if (e.button || !open()) return; foil.setPointerCapture(e.pointerId); last = null; rub(at(e)); };
  foil.onpointermove = e => { if (!last || !open()) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) rub(at(q)); check(); };
  foil.onpointerup = foil.onpointercancel = () => { if (last) { last = null; check(); } };

  coat.onload = coat.onerror = reset;
  coat.src = 'assets/foil.webp';
  addEventListener('pageshow', e => { if (e.persisted && state !== 'open' && state !== 'shown') reset(); });
})();
