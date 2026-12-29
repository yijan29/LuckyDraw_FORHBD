/* 中獎時噴出的金屬水珠 */
window.burst = el => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect(), box = document.createElement('div');
  box.className = 'burst'; (document.querySelector('dialog[open]') || document.body).append(box);
  for (let i = 0; i < 30; i++) {
    const s = document.createElement('i'), a = Math.random() * 6.283, d = 120 + Math.random() * 300, z = 8 + Math.random() * 20;
    s.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:${z}px;height:${z}px`;
    box.append(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(1)`, opacity: 1, offset: .55 },
      { transform: `translate(${Math.cos(a) * d * 1.1}px,${Math.sin(a) * d + 170}px) scale(.6)`, opacity: 0 }],
      { duration: 1500 + Math.random() * 800, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' });
  }
  setTimeout(() => box.remove(), 2400);
};
