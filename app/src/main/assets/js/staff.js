// Draws staves as SVG. Everything is measured in steps: 1 step = half a staff space = one note up or down.
CH.staff = (() => {
  const h = CH.h;
  const glyph = (name, x, y, space, cls = '') => {
    const th = CH.theme(), g = CH.glyphs[th.glyphs][name];
    return h('path', { d: g.d, class: 'glyph ' + cls, transform: `translate(${x} ${y}) scale(${space})`, 'stroke-width': th.bold });
  };
  const line = (x1, x2, y, space, seed) => {
    const w = CH.theme().wobble * space, len = x2 - x1;
    // The jazz staff is ruled by hand: each line bends very slightly, always the same way.
    const d = w ? `M${x1} ${y + w * Math.sin(seed * 5)}C${x1 + len / 3} ${y + w * Math.sin(seed * 3 + 1)} ${x1 + len * 2 / 3} ${y - w * Math.cos(seed * 4)} ${x2} ${y + w * Math.cos(seed * 7)}`
      : `M${x1} ${y}H${x2}`;
    return h('path', { d, class: 'staffline', 'stroke-width': Math.max(1, CH.theme().line * space) });
  };

  /** Geometry of a staff: step = pixels per step, mid = y of the middle line. */
  const geo = (width, mid, step) => ({ width, mid, step, space: step * 2, y: pos => mid - (pos - 4) * step });

  const lines = (g, x1 = 0, x2 = g.width) => h('g', {}, [0, 2, 4, 6, 8].map(p => line(x1, x2, g.y(p), g.space, p)));
  const clef = (g, name, x) => {
    const c = CH.music.CLEFS[name];
    return glyph(c.glyph, x, g.y(c.at), g.space);
  };
  const clefWidth = (g, name) => CH.glyphs[CH.theme().glyphs][CH.music.CLEFS[name].glyph].box[2] * g.space;

  const ledgers = (g, pos, x, cls = '') => {
    const hw = CH.glyphs[CH.theme().glyphs].head.box[2] / 2, out = [];
    for (let p = -2; p >= pos; p -= 2) out.push(p);
    for (let p = 10; p <= pos; p += 2) out.push(p);
    return h('g', { class: cls }, out.map(p => line(x - (hw + 0.5) * g.space, x + (hw + 0.5) * g.space, g.y(p), g.space, p)));
  };
  const width = name => CH.glyphs[CH.theme().glyphs][name].box[2];
  /** A key signature starting at x: see music.js for key. bad = a letter to show in red. Widths are in staff spaces. */
  const keyAdvance = key => key < 0 ? width('flat') * 1.02 : width('sharp') * 0.98;
  const keyWidth = key => Math.abs(key) * keyAdvance(key);
  const keySignature = (g, clef, key, x, cls = '', bad = null) => h('g', { class: 'keysig ' + cls },
    CH.music.keyPositions(clef, key).map((pos, i) => glyph(key < 0 ? 'flat' : 'sharp', x + i * keyAdvance(key) * g.space, g.y(pos), g.space,
      CH.music.note(clef, pos).letter === bad ? 'bad' : '')));
  /** A note centred on x. cls colours it: ok, bad, ghost, new, learning. sign: sharp, flat or natural in front of it. */
  const note = (g, pos, x, cls = '', stem = true, sign = null) => {
    const box = CH.glyphs[CH.theme().glyphs].head.box, sp = g.space, hw = box[2] / 2 * sp;
    const up = pos < 4, sx = up ? x + hw - 0.06 * sp : x - hw + 0.06 * sp, y = g.y(pos), t = up ? -1 : 1;
    return h('g', { class: 'note ' + cls },
      ledgers(g, pos, x),
      sign && glyph(sign, x - hw - (width(sign) + (pos < -1 || pos > 9 ? 0.62 : 0.3)) * sp, y, sp, 'sign ' + sign),
      glyph('head', x - hw, y, sp, 'head'),
      stem && h('path', { d: `M${sx} ${y + t * 0.16 * sp}V${y + t * 3.4 * sp}`, class: 'stem', 'stroke-width': Math.max(1.2, (0.12 + CH.theme().bold) * sp) }));
  };
  /** A dynamics mark (pp to ff), used as the badge of a level. */
  const mark = (name, height) => {
    const [l, t, r, b] = CH.glyphs[CH.theme().glyphs][name].box, s = height / 2.7;
    return h('svg', { class: 'mark', width: (r - l + 0.2) * s, height, viewBox: `${l - 0.1} ${(t + b) / 2 - 1.35} ${r - l + 0.2} 2.7`, role: 'img', 'aria-label': name },
      glyph(name, 0, 0, 1));
  };
  const svg = (width, height, label, ...kids) =>
    h('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label }, ...kids);

  return { geo, lines, clef, clefWidth, width, keyWidth, keySignature, ledgers, note, mark, svg, glyph };
})();
