(() => {
  const $ = id => document.getElementById(id), TAU = Math.PI * 2;
  const FONT = '"Noto Serif TC","PMingLiU","Songti TC",serif';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let angle = 0, busy = false;

  /* 三種盤面金屬：拋光銀、鋼琴黑、槍灰 */
  const TONE = [
    { a: '#f1f3f6', b: '#8f96a1', ink: '#0b0c0f', off: '#5d636d' },
    { a: '#23262d', b: '#050507', ink: '#f3f5f8', off: '#7f8590' },
    { a: '#6a717d', b: '#262a32', ink: '#ffffff', off: '#a3a9b3' }
  ];
  const tone = (i, n) => n % 2 && i === n - 1 ? TONE[2] : TONE[i % 2];

  /* 名稱斷行：中文可逐字斷，英數保持整串 */
  function fit(x, text, width, max) {
    const words = text.match(/[\x21-\x7e]+|\s+|[^\x20-\x7e]/gu) || [], w = s => x.measureText(s.trim()).width;
    const wrap = lim => {
      const L = [''];
      for (const t of words) { const c = L[L.length - 1]; if (c.trim() && w(c + t) > lim) L.push(t.trim()); else L[L.length - 1] += t; }
      return L.map(s => s.trim()).filter(Boolean);
    };
    for (let size = max; ; size -= 2) {
      x.font = `900 ${size}px ${FONT}`;
      let L = wrap(width);
      if (size > 16 && (L.length * size * 1.18 > 165 || L.some(s => w(s) > width) || (L.length > 1 && size > max * .83))) continue;
      for (let m = width; m > 20; m -= 6) { const T = wrap(m); if (T.length > L.length || T.some(s => w(s) > m)) break; L = T; }   /* 各行長度平均，避免落單一字 */
      return { L, size };
    }
  }

  function drawDisc() {
    const items = Store.config().wheel, used = Store.state().used.wheel, n = items.length, seg = TAU / n, R = 500;
    const c = Object.assign(document.createElement('canvas'), { width: 1000, height: 1000 }), x = c.getContext('2d');
    x.translate(500, 500);
    items.forEach((it, i) => {
      const t = tone(i, n), gone = Store.left('wheel', it, used) === 0;
      x.save(); x.rotate(i * seg);
      const g = x.createRadialGradient(0, 0, 90, 0, 0, R);
      g.addColorStop(0, t.b); g.addColorStop(.72, t.a); g.addColorStop(1, t.b);
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, -Math.PI / 2 - seg / 2, -Math.PI / 2 + seg / 2); x.closePath();
      x.fillStyle = g; x.fill();
      x.save(); x.clip(); x.lineWidth = 1;   /* 同心車床紋 */
      for (let r = 110; r < R; r += 3) { x.strokeStyle = r % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.11)'; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); }
      x.restore();
      const width = Math.min(300, 2 * 330 * Math.sin(Math.min(seg, Math.PI * .8) / 2) * .84), { L, size } = fit(x, it.name, width, n <= 4 ? 84 : n <= 6 ? 60 : 46);   /* 格數少，字就大一點 */
      x.fillStyle = gone ? t.off : t.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
      const lh = size * 1.18, mid = -350;
      L.forEach((s, k) => x.fillText(s, 0, mid + (k - (L.length - 1) / 2) * lh));
      if (gone) { x.font = `900 26px ${FONT}`; x.fillText('已抽完', 0, mid + L.length * lh / 2 + 20); }
      x.restore();
    });
    for (let i = 0; i < n; i++) {
      x.save(); x.rotate((i + .5) * seg);
      const g = x.createLinearGradient(-4, 0, 4, 0); g.addColorStop(0, '#050506'); g.addColorStop(.5, '#fff'); g.addColorStop(1, '#30333a');
      x.fillStyle = g; x.fillRect(-3, -R, 6, R);
      const b = x.createRadialGradient(-4, -459, 1, 0, -455, 12);   /* 圓潤的金屬珠 */
      b.addColorStop(0, '#fff'); b.addColorStop(.5, '#aab1bc'); b.addColorStop(1, '#23262d');
      x.fillStyle = b; x.beginPath(); x.arc(0, -455, 12, 0, TAU); x.fill(); x.restore();
    }
    return c;
  }

  const normal = () => { $('disc').style.transform = `rotate(${angle}deg)`; };
  function refresh() {
    if (busy) return;
    $('disc').replaceChildren(drawDisc()); normal();
    const ok = Store.available('wheel');
    $('spinBtn').disabled = !ok;
    $('wheelNote').textContent = ok ? '' : '獎品已全數抽完，謝謝參與';
  }

  async function spin() {
    if (busy) return;
    refresh();                       /* 先同步盤面，確保畫面與抽獎設定一致 */
    const n = Store.config().wheel.length, res = Store.draw('wheel');
    if (!res) return refresh();
    busy = true;
    $('spinBtn').disabled = true; $('wheelNote').textContent = '轉動中…';
    const seg = 360 / n, jitter = (Math.random() - .5) * seg * .74;
    const stop = -(res.index * seg) + jitter;
    const end = angle + 360 * (calm.matches ? 0 : 7) + ((stop - angle) % 360 + 360) % 360;
    const ms = calm.matches ? 400 : 6500;
    $('disc').animate([{ transform: `rotate(${angle}deg)` }, { transform: `rotate(${end}deg)` }], { duration: ms, easing: 'cubic-bezier(.3,.04,.16,1)', fill: 'forwards' });
    await new Promise(r => setTimeout(r, ms + 250));
    $('disc').getAnimations().forEach(a => a.cancel());
    angle = end % 360; busy = false; refresh();
    show(res.item);
  }

  function show(item) {
    $('resLabel').textContent = item.win ? '恭喜中獎' : '這次轉到';
    $('resPrize').textContent = item.name;
    $('result').classList.toggle('lose', !item.win);
    $('resAgain').hidden = !Store.available('wheel');
    $('result').showModal();
    if (item.win) burst($('resArt'));
  }

  $('spinBtn').onclick = spin;
  $('resAgain').onclick = () => { $('result').close(); spin(); };
  $('resClose').onclick = () => $('result').close();
  refresh();
  document.fonts.load('900 40px "Noto Serif TC"', Store.config().wheel.map(i => i.name).join('') + '已抽完').then(refresh, () => {});   /* 字型到了再重畫一次 */
  addEventListener('pageshow', e => { if (e.persisted) refresh(); });
})();
