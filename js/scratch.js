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

  /* 看得到塗層的格子：被票券外框蓋住的不算，免得玩家看不出哪裡還沒刮 */
  function visible() {
    const all = [...cells.keys()], f = document.querySelector('.frame'), c = document.createElement('canvas');
    try {
      const w = c.width = 580, h = c.height = 340, g = c.getContext('2d');
      g.drawImage(f, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      return all.filter(n => {
        const u = foil.offsetLeft + (n % COLS + .5) / COLS * foil.offsetWidth, v = foil.offsetTop + ((n / COLS | 0) + .5) / ROWS * foil.offsetHeight;
        return d[((v / f.offsetHeight * h | 0) * w + (u / f.offsetWidth * w | 0)) * 4 + 3] < 128;
      });
    } catch { return all; }   /* 直接雙擊檔案開啟時讀不到圖片像素，就算整張 */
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
    zone = visible();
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
  const check = () => { if (state === 'open' && zone.reduce((n, c) => n + cells[c], 0) >= zone.length * .98) announce(); };   /* 整張刮完才公布；留 2% 給肉眼難辨的碎屑 */

  foil.onpointerdown = e => { if (e.button || !open()) return; foil.setPointerCapture(e.pointerId); last = null; rub(at(e)); };
  foil.onpointermove = e => { if (!last || !open()) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) rub(at(q)); check(); };
  foil.onpointerup = foil.onpointercancel = () => { if (last) { last = null; check(); } };

  /* 手指在卡片上時，不讓 LINE 把這個動作當成「往下拉關閉視窗」；雙指放大不受影響 */
  for (const t of ['touchstart', 'touchmove']) $('card').addEventListener(t, e => { if (e.touches.length < 2 && e.cancelable) e.preventDefault(); }, { passive: false });

  coat.onload = coat.onerror = reset;
  coat.src = 'assets/foil.webp';
  addEventListener('pageshow', e => { if (e.persisted && state !== 'open' && state !== 'shown') reset(); });
})();
