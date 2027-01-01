// Small helpers and saved data, shared by every feature.
window.CH = window.CH || {};

/** Builds an element: h('p', {class:'x', onclick: fn}, 'text', child). Text is never parsed as HTML. */
CH.h = function (tag, attrs, ...kids) {
  const svg = /^(svg|path|g|line|rect|circle|ellipse|text|use)$/.test(tag);
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
};

CH.ICONS = {
  back: 'M15 5l-7 7 7 7', check: 'M5 13l5 5 9-11', cross: 'M6 6l12 12M18 6L6 18', next: 'M9 5l7 7-7 7',
  eye: 'M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  eyeOff: 'M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 100 6 3 3 0 000-6zM4.500 20.500l15-17',
  sound: 'M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11',
  mute: 'M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
};
CH.icon = (name, size = 22) => CH.h('svg', {
  viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
  'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
}, CH.h('path', { d: CH.ICONS[name] }));

/**
 * Saved data. On Android it goes to SharedPreferences through the NativeStore bridge
 * (see MainActivity); in a browser it goes to localStorage.
 */
CH.store = (() => {
  const native = window.NativeStore;
  const memory = {};
  const read = key => {
    try {
      const raw = native ? native.get(key) : localStorage.getItem('clefhanger.' + key);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* unreadable or blocked: fall through */ }
    return memory[key];
  };
  const write = (key, value) => {
    memory[key] = value;
    const raw = JSON.stringify(value);
    try { native ? native.set(key, raw) : localStorage.setItem('clefhanger.' + key, raw); } catch (e) { /* keep in memory */ }
  };
  return {
    setting: (name, fallback) => (read('settings') || {})[name] ?? fallback,
    setSetting(name, value) { write('settings', { ...read('settings'), [name]: value }); },
    /** All finished sessions, oldest first. track = which exercise, e.g. "reading/name/treble/staff". */
    sessions: track => (read('sessions') || []).filter(s => !track || s.track === track),
    addSession(s) { write('sessions', [...(read('sessions') || []), s]); },
    /** Flashcard box (0 to 4) of every card seen in a deck. */
    boxes: deck => (read('boxes') || {})[deck] || {},
    setBoxes(deck, boxes) { write('boxes', { ...read('boxes'), [deck]: boxes }); },
    clear(track, deck) {
      write('sessions', (read('sessions') || []).filter(s => s.track !== track));
      const b = { ...read('boxes') }; delete b[deck]; write('boxes', b);
    },
  };
})();

/**
 * Flashcard scheduling (Leitner boxes), the same rules as Nihongo Dojo:
 * a miss sends the card to box 0 and brings it back after 3 others; a hit moves it up one box.
 * While some cards have never been answered, those come first, in random order, with weak cards
 * from earlier sessions slipped in every few cards. Once every card has been seen, lower boxes
 * are drawn more often: 8x, 4x, 2x, 1x, 0.5x.
 */
CH.Deck = class {
  constructor(name, ids) { this.name = name; this.ids = ids; this.boxes = { ...CH.store.boxes(name) }; this.retry = this.carryOver(); }
  static weight(box) { return 8 / 2 ** box; }
  unseen(ids = this.ids) { return ids.filter(id => this.boxes[id] == null); }
  /** Weak cards from earlier sessions, worst first, spread out among the unseen ones. */
  carryOver() {
    if (!this.unseen().length) return [];
    return this.ids.filter(id => this.boxes[id] <= 1).map(id => ({ id, sort: this.boxes[id] + Math.random() }))
      .sort((a, b) => a.sort - b.sort).map(({ id }, i) => ({ id, wait: 4 * (i + 1) }));
  }
  record(id, ok) {
    this.boxes[id] = ok ? Math.min((this.boxes[id] ?? 2) + 1, 4) : 0;
    CH.store.setBoxes(this.name, this.boxes);
    this.retry = this.retry.filter(r => r.id !== id);
    if (!ok) this.retry.push({ id, wait: 3 });
  }
  /** ids: what to draw from now. allowed: what a returning card may be (some only fit certain key signatures). */
  next(current, ids = this.ids, allowed = ids) {
    this.retry.forEach(r => r.wait--);
    const due = this.retry.find(r => r.wait < 0 && r.id !== current && allowed.includes(r.id));
    if (due) { this.retry = this.retry.filter(r => r !== due); return due.id; }
    const fresh = this.unseen(ids).filter(id => id !== current);
    if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    const pool = ids.filter(id => id !== current);
    const weights = pool.map(id => CH.Deck.weight(this.boxes[id] ?? 2));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) if ((r -= weights[i]) <= 0) return pool[i];
    return pool[pool.length - 1];
  }
};

/** Performance: correct answers per minute. Sessions under 30 seconds count as 30 seconds. */
CH.score = s => s.correct / Math.max(s.ms / 60000, 0.5);

/** Six levels, named after dynamics: the better you get, the louder you play. */
CH.LEVELS = [['pp', 0], ['p', 8], ['mp', 14], ['mf', 20], ['f', 28], ['ff', 36]].map(([mark, min], i) => ({ mark, min, i }));
CH.level = (score, factor = 1) => CH.LEVELS.filter(l => score >= l.min * factor).pop();
