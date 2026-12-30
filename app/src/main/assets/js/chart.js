// The progress chart: correct answers per minute, one dot per session, over the level thresholds.
CH.chart = (sessions, factor = 1) => {
  const h = CH.h, box = h('div', { class: 'chart' }), tip = h('p', { class: 'charttip', 'aria-live': 'polite' });
  const pts = sessions.slice(-30), values = pts.map(CH.score);
  const best = Math.max(...values), H = 190, L = 44, R = 30, T = 24, B = 26;
  const when = s => new Date(s.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const say = i => { tip.textContent = `${when(pts[i])}: ${values[i].toFixed(1)} per minute, ${pts[i].correct} right and ${pts[i].wrong} wrong`; };
  const draw = () => {
    const W = box.clientWidth; if (!W) return;
    const top = Math.max(best, CH.LEVELS[2].min * factor) * 1.12;
    const x = i => pts.length === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (pts.length - 1);
    const y = v => H - B - (H - T - B) * v / top;
    const cursor = h('circle', { r: 9, class: 'cursor', cx: -99, cy: 0 });
    const last = pts.length - 1;
    const svg = CH.staff.svg(W, H, `Correct answers per minute over the last ${pts.length} sessions. Best ${best.toFixed(1)}.`,
      CH.LEVELS.filter(l => l.min * factor < top).map(l => {
        const yy = y(l.min * factor), m = CH.staff.mark(l.mark, 17);
        m.setAttribute('x', 0); m.setAttribute('y', yy - 9);
        return h('g', {}, h('path', { d: `M${L - 8} ${yy}H${W}`, class: l.i ? 'grid' : 'axis' }), m);
      }),
      h('path', { d: 'M' + values.map((v, i) => `${x(i)} ${y(v)}`).join('L'), class: 'trend' }),
      values.map((v, i) => h('circle', { cx: x(i), cy: y(v), r: i === last ? 6 : pts.length > 15 ? 3 : 4, class: i === last ? 'dot last' : 'dot' })),
      cursor,
      h('text', { x: Math.min(x(last), W - R), y: y(values[last]) - 13, 'text-anchor': 'middle', class: 'value' }, values[last].toFixed(1)),
      h('text', { x: L - 6, y: H - 6 }, pts.length > 1 ? when(pts[0]) : ''),
      h('text', { x: pts.length > 1 ? W : x(0), y: H - 6, 'text-anchor': pts.length > 1 ? 'end' : 'middle' }, when(pts[last])));
    const pick = e => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      const i = values.map((_, k) => k).reduce((a, k) => Math.abs(x(k) - px) < Math.abs(x(a) - px) ? k : a, 0);
      cursor.setAttribute('cx', x(i)); cursor.setAttribute('cy', y(values[i])); say(i);
    };
    svg.addEventListener('pointerdown', pick); svg.addEventListener('pointermove', pick);
    box.replaceChildren(svg);
  };
  new ResizeObserver(draw).observe(box);
  say(pts.length - 1);
  return h('div', {}, box, tip);
};
