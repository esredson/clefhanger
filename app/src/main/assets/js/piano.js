// A piano keyboard to answer on. Keys are MIDI numbers: 60 is middle C.
// nameBlacks also names the black keys, for exercises where they can be the answer.
CH.piano = (low, high, onpick, nameBlacks = false) => {
  const { h, music } = CH, { isBlack } = music;
  // Real keyboards don't start on a black key: half a white key peeks in beside it.
  const first = isBlack(low) ? low - 1 : low, last = isBlack(high) ? high + 1 : high;
  const keys = new Map(), whites = [];
  for (let m = first; m <= last; m++) {
    const name = music.keyName(m), black = isBlack(m);
    if (!black) whites.push(m);
    const label = m % 12 === 0 ? name : name[0]; // octave numbers on the Cs, as landmarks
    keys.set(m, h('button', { 'data-midi': m, class: black ? 'black' : 'white' + (m < low || m > high ? ' cut' : ''), 'aria-label': black ? `${name}, ${music.keyName(m, true)}` : name, onclick: () => onpick(m) }, !black ? h('span', {}, label) : nameBlacks && h('span', {}, h('span', {}, name.slice(0, -1)), h('span', {}, music.keyName(m, true).slice(0, -1)))));
  }
  const bed = h('div', { class: 'bed' }, [...keys.values()]), scroller = h('div', { class: 'scroller' }, bed);
  const thumb = h('i', {}), el = h('div', { class: 'piano' }, h('div', { class: 'felt' }, thumb), scroller);
  const NUDGE = { 1: -0.09, 3: 0.09, 6: -0.11, 8: 0, 10: 0.11 }; // black keys aren't quite centred

  const track = () => {
    const all = scroller.scrollWidth || 1;
    thumb.style.width = 100 * scroller.clientWidth / all + '%';
    thumb.style.marginLeft = 100 * scroller.scrollLeft / all + '%';
  };
  let middle = 0.5; // what the screen is centred on, kept when the size changes
  const layout = () => {
    const W = scroller.clientWidth; if (!W) return;
    const cutLeft = first !== low ? 0.5 : 0, cutRight = last !== high ? 0.5 : 0;
    const units = whites.length - cutLeft - cutRight, fits = W / units >= 27;
    const u = fits ? W / units : Math.max(40, W / 8.5), x0 = fits ? -cutLeft * u : 0, bw = u * 0.66;
    el.classList.toggle('scrolls', !fits);
    bed.style.width = fits ? W + 'px' : whites.length * u + 'px';
    for (const [m, b] of keys) {
      const i = whites.filter(w => w < m).length; // white keys to the left
      b.style.width = (isBlack(m) ? bw : u) + 'px';
      b.style.left = x0 + (isBlack(m) ? (i + NUDGE[m % 12]) * u - bw / 2 : i * u) + 'px';
    }
    scroller.scrollLeft = middle * bed.offsetWidth - W / 2;
    track();
  };
  scroller.addEventListener('scroll', () => { middle = (scroller.scrollLeft + scroller.clientWidth / 2) / bed.offsetWidth; track(); });
  const ro = new ResizeObserver(layout); ro.observe(scroller);

  return {
    el,
    /** Shows or hides the names. A key marked right or wrong always shows its own. */
    names(on) { el.classList.toggle('nameless', !on); },
    mark(midi, cls) { keys.get(midi).classList.add(cls); },
    clear() { for (const b of keys.values()) b.classList.remove('ok', 'bad'); },
    /** Scrolls a key into view, if it isn't already. */
    reveal(midi) {
      const b = keys.get(midi), x = b.offsetLeft - scroller.scrollLeft;
      if (x < 0 || x + b.offsetWidth > scroller.clientWidth) scroller.scrollTo({ left: b.offsetLeft + b.offsetWidth / 2 - scroller.clientWidth / 2, behavior: 'smooth' });
    },
    destroy() { ro.disconnect(); },
  };
};
