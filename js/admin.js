(() => {
  const root = document.getElementById('admin'), NAMES = { wheel: '轉盤', scratch: '刮刮樂' };
  const LIMIT = { wheel: [2, 12], scratch: [1, 20] };
  let open = false, tab = 'wheel', draft = null, dirty = {}, msg = null;

  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v);
    e.append(...kids.filter(k => k != null)); return e;
  };
  const r2 = v => Math.round(v * 100) / 100;
  const total = items => r2(items.reduce((s, i) => s + (Number(i.prob) || 0), 0));
  const button = (text, onclick, className = 'ghost', extra = {}) => h('button', { type: 'button', className, textContent: text, onclick, ...extra });
  const say = (text, bad) => { msg = { text, bad }; const m = root.querySelector('.msg'); if (m) { m.textContent = text; m.classList.toggle('bad', !!bad); } };

  /* 從哪個遊戲進來，就回到哪個遊戲 */
  const from = new URLSearchParams(location.search).get('from');
  const back = (from === 'wheel' || from === 'scratch' ? from : 'index') + '.html';

  function login() {
    const pw = h('input', { type: 'password', id: 'pw', autocomplete: 'current-password', required: true });
    const err = h('p', { className: 'msg bad', role: 'alert' });
    root.replaceChildren(h('form', { className: 'panel login', onsubmit: e => {
      e.preventDefault();
      if (!Store.checkPassword(pw.value)) { err.textContent = '密碼不正確，請再試一次'; pw.select(); return; }
      const c = Store.config(); open = true; draft = { wheel: c.wheel, scratch: c.scratch }; dirty = {}; panel();
    } }, h('h1', { textContent: '後台管理' }), h('label', { htmlFor: 'pw', textContent: '請輸入密碼' }), pw, err, h('button', { className: 'btn', textContent: '進入後台' }), h('a', { className: 'back', href: back, textContent: '返回' })));
    pw.focus();
  }

  function panel() {
    const tabs = [['wheel', '轉盤獎項'], ['scratch', '刮刮樂獎項'], ['log', '抽獎紀錄'], ['system', '連結與密碼']];
    root.replaceChildren(h('div', { className: 'panel' },
      h('div', { className: 'head' }, h('h1', { textContent: '後台管理' }), button('離開後台', () => { location.href = back; })),
      h('div', { className: 'tabs' }, ...tabs.map(([k, t]) => button(t + (dirty[k] ? '（未儲存）' : ''), () => { tab = k; msg = null; panel(); }, 'tab', { 'aria-pressed': String(tab === k) }))),
      tab === 'log' ? log() : tab === 'system' ? system() : items(tab)));
  }

  function items(game) {
    const list = draft[game], used = Store.state().used[game], [min, max] = LIMIT[game];
    const sum = h('strong'), bar = h('i'), save = button('儲存' + NAMES[game] + '設定', () => commit(game), 'btn');
    const touch = () => {
      const t = total(list); dirty[game] = true;
      sum.textContent = t + '%'; bar.style.width = Math.min(100, t) + '%'; bar.parentNode.classList.toggle('bad', t !== 100);
      say('有尚未儲存的變更');
    };
    const row = (it, n) => {
      const f = (label, input, cls) => h('label', { className: cls }, h('span', { textContent: label }), input);
      const left = it.qty === '' || it.qty == null ? '不限量' : `剩 ${Math.max(0, it.qty - (used[it.id] || 0))}`;
      const leftEl = h('span', { className: 'left', textContent: `已抽出 ${used[it.id] || 0}，${left}` });
      const inp = (id, type, value, set, extra) => h('input', { id: `${game}-${id}-${it.id}`, type, value: value ?? '', oninput: e => { set(e.target.value); touch(); }, ...extra });
      return h('li', {},
        f('品項名稱', inp('name', 'text', it.name, v => it.name = v, { maxLength: 20 }), 'name'),
        f('機率 %', inp('prob', 'number', it.prob, v => it.prob = v, { min: 0, max: 100, step: .01, inputMode: 'decimal' })),
        f('數量', inp('qty', 'number', it.qty, v => { it.qty = v; const u = used[it.id] || 0; leftEl.textContent = `已抽出 ${u}，${v === '' ? '不限量' : '剩 ' + Math.max(0, v - u)}`; }, { min: 0, step: 1, inputMode: 'numeric', placeholder: '不限' })),
        h('label', { className: 'check' }, h('input', { type: 'checkbox', id: `${game}-win-${it.id}`, checked: it.win, onchange: e => { it.win = e.target.checked; touch(); } }), '算中獎'),
        leftEl,
        button('刪除', () => { list.splice(n, 1); dirty[game] = true; msg = { text: '有尚未儲存的變更' }; panel(); }, 'ghost del', { disabled: list.length <= min, 'aria-label': `刪除 ${it.name || '品項'}` }));
    };
    const scale = even => {
      const t = total(list);
      list.forEach(i => { i.prob = r2(even || !t ? 100 / list.length : (Number(i.prob) || 0) / t * 100); });
      const big = list.reduce((a, b) => b.prob > a.prob ? b : a); big.prob = r2(big.prob + 100 - total(list));
      dirty[game] = true; msg = { text: '機率已調整，記得儲存' }; panel();
    };
    const view = h('div', {},
      h('p', { className: 'help', textContent: (game === 'wheel' ? `轉盤有幾格，就是這裡有幾個品項（${min} 到 ${max} 格）。` : '每張卡會刮出下列其中一項。') + '數量留空代表不限量；抽完的獎項不會再出現，它的機率會轉給沒勾「算中獎」的品項。' }),
      h('ul', { className: 'items' }, ...list.map(row)),
      h('div', { className: 'row' },
        button('新增品項', () => { list.push({ id: game[0] + Date.now().toString(36), name: '', prob: 0, qty: '', win: true }); dirty[game] = true; msg = { text: '有尚未儲存的變更' }; panel(); [...root.querySelectorAll('.items .name input')].pop().focus(); }, 'ghost', { disabled: list.length >= max }),
        button('按比例補滿 100%', () => scale(false)), button('平均分配', () => scale(true)),
        button('已抽出數量歸零', () => { if (confirm(`把${NAMES[game]}所有品項的已抽出數量歸零？此動作無法復原。`)) { Store.resetUsed(game); msg = { text: '已抽出數量已歸零' }; panel(); } })),
      h('div', { className: 'savebar' }, h('div', { className: 'sum' }, h('span', {}, '機率合計 ', sum), h('div', { className: 'meter' }, bar)), h('p', { className: 'msg', role: 'status' }), save));
    const t = total(list); sum.textContent = t + '%'; bar.style.width = Math.min(100, t) + '%'; bar.parentNode.classList.toggle('bad', t !== 100);
    const m = view.querySelector('.msg'); if (!msg && dirty[game]) msg = { text: '有尚未儲存的變更' };
    if (msg) { m.textContent = msg.text; m.classList.toggle('bad', !!msg.bad); }
    return view;
  }

  function commit(game) {
    const out = [];
    for (const i of draft[game]) {
      const name = i.name.trim(), prob = Number(i.prob), blank = i.qty === '' || i.qty == null, qty = blank ? null : Number(i.qty);
      if (!name) return say('有品項還沒填名稱', true);
      if (i.prob === '' || !(prob >= 0 && prob <= 100)) return say(`「${name}」的機率要在 0 到 100 之間`, true);
      if (!blank && !(Number.isInteger(qty) && qty >= 0)) return say(`「${name}」的數量要是 0 以上的整數，或留空`, true);
      out.push({ id: i.id, name, prob, qty, win: !!i.win });
    }
    if (total(out) !== 100) return say(`機率合計要剛好 100%，目前是 ${total(out)}%`, true);
    if (!Store.save({ [game]: out })) return say('瀏覽器不允許儲存（可能是無痕模式），設定重新整理後會消失', true);
    draft[game] = structuredClone(out); dirty[game] = false; msg = { text: '已儲存，遊戲立即套用' }; panel();
  }

  function log() {
    const all = Store.state().log;
    if (!all.length) return h('p', { className: 'help', textContent: '還沒有抽獎紀錄。有人玩過之後，時間和結果會列在這裡。' });
    return h('div', {},
      h('p', { className: 'help', textContent: `共 ${all.length} 筆，其中中獎 ${all.filter(l => l.win).length} 筆${all.length > 200 ? '。以下顯示最近 200 筆' : ''}` }),
      h('table', {}, h('thead', {}, h('tr', {}, ...['時間', '遊戲', '結果'].map(t => h('th', { textContent: t })))),
        h('tbody', {}, ...all.slice(0, 200).map(l => h('tr', { className: l.win ? 'win' : '' }, h('td', { textContent: new Date(l.t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) }), h('td', { textContent: NAMES[l.game] }), h('td', { textContent: l.name }))))),
      h('div', { className: 'row' }, button('清除紀錄', () => { if (confirm('清除所有抽獎紀錄？此動作無法復原。')) { Store.clearLog(); panel(); } })));
  }

  function system() {
    const a = h('input', { type: 'password', id: 'np1', autocomplete: 'new-password', minLength: 4, required: true });
    const b = h('input', { type: 'password', id: 'np2', autocomplete: 'new-password', required: true });
    const m = h('p', { className: 'msg', role: 'status', textContent: msg ? msg.text : '' });
    const link = g => {
      const url = new URL(g + '.html', location.href).href.split('?')[0], i = h('input', { id: 'url-' + g, readOnly: true, value: url, onfocus: e => e.target.select() });
      const b = button('複製', async () => { try { await navigator.clipboard.writeText(url); } catch { i.select(); document.execCommand('copy'); } b.textContent = '已複製'; setTimeout(() => { b.textContent = '複製'; }, 1500); });
      return h('div', { className: 'link' }, h('label', { htmlFor: i.id, textContent: NAMES[g] + '網址' }), i, b);
    };
    return h('div', { className: 'two' },
      h('div', { className: 'wide' }, h('h2', { textContent: '遊戲連結' }), h('p', { className: 'help', textContent: '在 LINE 官方帳號為不同關鍵字設定自動回應，各貼上一個網址。網站部署上線後，從線上的後台複製才是正確網址。' }), link('wheel'), link('scratch')),
      h('form', { onsubmit: e => {
        e.preventDefault();
        if (a.value !== b.value) { m.textContent = '兩次輸入的密碼不一樣'; m.classList.add('bad'); return; }
        const ok = Store.setPassword(a.value); msg = { text: ok ? '密碼已更新' : '瀏覽器不允許儲存，密碼沒有更新' }; panel();
      } }, h('h2', { textContent: '更換密碼' }), h('label', { htmlFor: 'np1', textContent: '新密碼（至少 4 個字）' }), a, h('label', { htmlFor: 'np2', textContent: '再輸入一次' }), b, m, h('button', { className: 'btn', textContent: '更新密碼' })),
      h('div', {}, h('h2', { textContent: '套用到其他裝置' }),
        h('p', { className: 'help', textContent: '設定只存在這台裝置的瀏覽器。要讓其他裝置或所有訪客使用同一份獎項，請先儲存設定，再下載設定檔，取代專案裡的 js/config.js。各裝置的已抽出數量仍分開計算。' }),
        button('下載設定檔', () => {
          const u = URL.createObjectURL(new Blob(['window.LUCKY_CONFIG = ' + JSON.stringify(Store.config(), null, 2) + ';\n'], { type: 'text/javascript' }));
          h('a', { href: u, download: 'config.js' }).click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
        })));
  }

  addEventListener('beforeunload', e => { if (open && (dirty.wheel || dirty.scratch)) e.preventDefault(); });
  login();
})();
