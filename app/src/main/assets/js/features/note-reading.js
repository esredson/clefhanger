// Note reading: play the note you see on a piano, or put a named note on the staff.
CH.features = CH.features || [];
{
  const { h, staff, music } = CH, ID = 'reading';
  const MODES = {
    name: { name: 'Name the note', hint: 'See it, play it on the piano' },
    place: { name: 'Place the note', hint: 'See its name, tap its spot' },
  };
  const SWITCHES = {
    ledger: ['Ledger lines', 'Up to two, above and below'],
    keys: ['Key signatures', 'Changing every few notes'],
    accidentals: ['Accidentals', 'Sharps, flats and naturals'],
  };
  const NOTES_PER_KEY = 6, ACCIDENTAL_SHARE = 0.4;
  const setting = () => ({
    mode: CH.store.setting('reading.mode', 'name'),
    clef: CH.store.setting('reading.clef', 'treble'),
    range: CH.store.setting('reading.range', 'staff'),
    keys: CH.store.setting('reading.keys', false),
    accidentals: CH.store.setting('reading.accidentals', false),
  });
  // A line or space stays the same whatever the sharps and flats, so those options are only for naming notes.
  const get = () => { const o = setting(); return o.mode === 'name' ? o : { ...o, keys: false, accidentals: false }; };
  // e.g. "reading/name/treble/staff/keys+accidentals". The last part is left out when both are off.
  const trackOf = o => [ID, o.mode, o.clef, o.range, ['keys', 'accidentals'].filter(k => o[k]).join('+')].filter(Boolean).join('/');
  const deckOf = o => [ID, o.mode, o.clef].join('/');
  const parse = track => {
    const [, mode, clef, range, extra = ''] = track.split('/');
    return { mode, clef, range, keys: extra.includes('keys'), accidentals: extra.includes('accidentals') };
  };
  /** How much slower than the plain table of levels an exercise is expected to be. */
  const factor = track => { const t = parse(track); return 0.8 - (t.keys ? 0.1 : 0) - (t.accidentals ? 0.1 : 0); };
  /** Every way the note at one position can be spelled with these options. */
  const spellings = (o, n) => [0, 1, -1].filter(a => a === 0 || o.keys || (o.accidentals && !music.isOdd(n.letter, a))).map(a => music.altered(n, a));

  // ── Setup and progress ────────────────────────────────────────────────

  const clefTile = key => {
    const g = staff.geo(74, 38, 4.6);
    return staff.svg(74, 76, '', staff.lines(g), staff.clef(g, key, (74 - staff.clefWidth(g, key)) / 2));
  };

  /** One staff with every note of the range, coloured by how well you know it. */
  const knownNotes = o => {
    const boxes = CH.store.boxes(deckOf(o)), pool = music.pool(o.clef, o.range), box = h('div', { class: 'known' });
    const known = n => spellings(o, n).filter(s => boxes[s.id] != null);
    const state = n => {
      const b = known(n).map(s => boxes[s.id]);
      return !b.length ? 'new' : Math.min(...b) <= 1 ? 'bad' : Math.min(...b) >= 4 ? 'ok' : 'learning';
    };
    const weak = pool.flatMap(known).filter(s => boxes[s.id] <= 1).map(s => s.id), ok = pool.filter(n => state(n) === 'ok').length;
    new ResizeObserver(() => {
      const W = box.clientWidth, step = Math.min(6, W / 58), g = staff.geo(W, step * 10, step);
      const x0 = 2 * step + staff.clefWidth(g, o.clef), gap = (W - x0 - step) / pool.length;
      box.replaceChildren(staff.svg(W, step * 20, `${ok} of ${pool.length} notes mastered`, staff.lines(g), staff.clef(g, o.clef, step),
        pool.map((n, i) => staff.note(g, n.pos, x0 + gap * (i + 0.5), state(n), false))));
    }).observe(box);
    return h('div', {}, box,
      h('p', { class: 'key' }, h('span', { class: 'ok' }, 'Mastered'), h('span', { class: 'learning' }, 'Learning'), h('span', { class: 'bad' }, 'Weak'), h('span', { class: 'new' }, 'Not seen')),
      h('p', { class: 'sub' }, weak.length ? `Coming up more often: ${weak.join(', ')}.` : `${ok} of ${pool.length} mastered.`));
  };

  const setup = () => {
    const o = get(), track = trackOf(o), sessions = CH.store.sessions(track);
    const pick = (key, options, cls, render) => h('div', { class: cls, role: 'group' }, Object.keys(options).map(k =>
      h('button', {
        class: 'option', 'aria-pressed': String(o[key] === k),
        onclick: () => { CH.store.setSetting('reading.' + key, k); CH.app.redraw(); },
      }, render(k, options[k]))));
    const toggle = (key, on, flip) => h('button', { class: 'switch', role: 'switch', 'aria-checked': String(on), onclick: () => { flip(!on); CH.app.redraw(); } },
      h('span', { class: 'grow' }, h('strong', {}, SWITCHES[key][0]), h('span', { class: 'sub' }, SWITCHES[key][1])), h('i', {}));
    const option = key => toggle(key, o[key], v => CH.store.setSetting('reading.' + key, v));
    const confirm = h('div', { class: 'confirm', hidden: true },
      h('p', {}, `Erase the history and progress of "${name(track)}"? The colours in Your notes start over for this clef and exercise. This can't be undone.`),
      h('button', { class: 'quiet', onclick: () => { confirm.hidden = true; } }, 'Keep it'),
      h('button', { class: 'quiet danger', onclick: () => { CH.store.clear(track, deckOf(o)); CH.app.redraw(); } }, 'Erase'));
    return h('main', { class: 'page setup' },
      CH.app.themePicker(),
      h('header', { class: 'bar' }, h('button', { class: 'round', 'aria-label': 'Back', onclick: () => CH.app.back() }, CH.icon('back')), h('h1', {}, 'Note reading')),
      h('h2', {}, 'Choose a clef'),
      pick('clef', music.CLEFS, 'grid4', (k, c) => [clefTile(k), h('span', {}, c.name)]),
      h('h2', {}, 'Exercise'),
      pick('mode', MODES, 'grid2', (k, m) => [h('strong', {}, m.name), h('span', { class: 'sub' }, m.hint)]),
      h('div', { class: 'card switches' },
        toggle('ledger', o.range === 'ledger', v => CH.store.setSetting('reading.range', v ? 'ledger' : 'staff')),
        o.mode === 'name' && [option('keys'), option('accidentals')]),
      h('button', { class: 'primary', onclick: () => CH.app.go('practice', ID) }, 'Start'),
      h('section', {}, h('h2', {}, 'Your progress'),
        h('p', { class: 'sub' }, name(track)),
        sessions.length ? [
          h('div', { class: 'card' }, h('h3', {}, 'Right answers per minute'), CH.chart(sessions, factor(track))),
          h('div', { class: 'card' }, h('h3', {}, 'Your notes'), knownNotes(o)),
          h('button', { class: 'text', onclick: () => { confirm.hidden = false; confirm.scrollIntoView({ block: 'center' }); } }, 'Erase this progress'), confirm,
        ] : h('p', {}, 'No sessions yet for this combination. Each one you finish adds a point to your chart.')));
  };

  // ── Practice ──────────────────────────────────────────────────────────

  const practice = () => {
    const o = get(), placing = o.mode === 'place', pool = music.pool(o.clef, o.range);
    const cards = Object.fromEntries(pool.flatMap(n => spellings(o, n)).map(n => [n.id, n]));
    const deck = new CH.Deck(deckOf(o), Object.keys(cards)), { min, max } = music.RANGES[o.range];
    let note = null, busy = false, ghost = null, answer = null, right = 0, wrong = 0, timer, waiting;
    const missed = {};
    // The clock stops while the app is in the background.
    let ms = 0, since = performance.now();
    const elapsed = () => ms + (since == null ? 0 : performance.now() - since);
    const onHide = () => { if (document.hidden) { ms = elapsed(); since = null; } else since = performance.now(); };

    const time = h('span', { class: 'time' }, '0:00'), tr = h('b', {}, '0'), tw = h('b', {}, '0');
    const say = h('p', { class: 'say', 'aria-live': 'polite' });
    const prompt = placing && h('p', { class: 'prompt' });
    const stage = h('div', { class: 'stage' + (placing ? ' placing' : ''), tabindex: placing ? 0 : null });
    const midis = Object.values(cards).map(n => n.midi);
    const piano = !placing && CH.piano(Math.min(...midis), Math.max(...midis), midi => check(midi), o.keys || o.accidentals);

    // Key signature: a new random one every few notes.
    let key = 0, left = 0, fresh = false;
    const turnKey = () => {
      fresh = false;
      if (!o.keys || left-- > 0) return;
      const old = key; left = NOTES_PER_KEY - 1; fresh = note != null;
      do key = Math.floor(Math.random() * 15) - 7; while (key === old);
    };
    const pickCard = () => {
      if (placing) return deck.next(note?.id);
      const plain = [], marked = []; // notes as the key has them, and notes that need a sign
      for (const n of pool) for (const s of spellings(o, n)) {
        if (s.alter === music.keyAlter(key, n.letter)) plain.push(s.id);
        else if (o.accidentals && !music.isOdd(n.letter, s.alter)) marked.push(s.id);
      }
      return deck.next(note?.id, Math.random() < ACCIDENTAL_SHARE && marked.length ? marked : plain, [...plain, ...marked]);
    };

    let g, noteX;
    const draw = () => {
      const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
      // Leave room for seven sharps and an accidental when they can appear, so the staff never changes size.
      const spaces = 7 + (o.keys ? staff.keyWidth(7) + 0.3 : 0) + (o.accidentals ? 1.5 : 0);
      const step = Math.min(placing ? 26 : 17, H / (Math.max(max - 4, 7) * 2 + 3.5), W / (o.keys || o.accidentals ? spaces * 2 : 13.5));
      const x = step * 1.2, sig = x + 6.1 * step, edge = key ? sig + staff.keyWidth(key) * 2 * step : x + 5.6 * step;
      g = staff.geo(W, H / 2, step); noteX = edge + (W - edge) / 2 + (o.accidentals ? step : 0);
      const kids = [staff.lines(g), staff.clef(g, o.clef, x),
        key !== 0 && staff.keySignature(g, o.clef, key, sig, fresh && !answer ? 'fresh' : '', answer?.keyMissed && note.letter)];
      if (placing) {
        for (const p of [-4, 12]) if (p >= min && p <= max) kids.push(staff.ledgers(g, p, noteX, 'guide'));
        const band = ghost ?? answer?.pos;
        if (band != null) kids.unshift(h('rect', { x: 0, width: W, y: g.y(band) - step / 2, height: step, class: 'band' }));
        if (ghost != null) kids.push(staff.note(g, ghost, noteX, 'ghost', false));
        if (answer) {
          const off = Math.abs(answer.pos - note.pos) === 1 ? step * 1.4 : 0; // neighbours sit side by side
          if (!answer.ok) kids.push(staff.note(g, answer.pos, noteX + off, 'bad', false));
          kids.push(staff.note(g, note.pos, noteX - off, 'ok', false));
        }
      } else if (note) {
        const sign = note.alter === music.keyAlter(key, note.letter) ? null : music.GLYPHS[note.alter];
        kids.push(staff.note(g, note.pos, noteX, answer ? (answer.ok ? 'ok' : 'bad') : '', true, sign));
      }
      stage.replaceChildren(staff.svg(W, H, placing ? `${o.clef} clef staff` : `A note on the ${o.clef} clef staff`, ...kids.filter(Boolean)));
    };
    const ro = new ResizeObserver(draw); ro.observe(stage);

    const ask = () => {
      turnKey();
      note = cards[pickCard()]; busy = false; answer = null; ghost = null;
      say.className = 'say';
      say.textContent = placing ? 'Tap the line or space where it goes' : !fresh ? 'Which note is this?' : key ? 'New key signature' : 'Now no sharps or flats';
      if (placing) prompt.replaceChildren(note.letter, h('sub', {}, String(note.octave)));
      else piano.clear();
      draw();
    };
    const check = given => { // a piano key (MIDI number), or a staff position
      if (busy) return;
      busy = true;
      const ok = placing ? given === note.pos : given === note.midi;
      ok ? right++ : wrong++;
      if (!ok) missed[note.id] = (missed[note.id] || 0) + 1;
      deck.record(note.id, ok); ghost = null;
      const plain = music.note(o.clef, note.pos); // the note without the key signature
      answer = { ok, pos: given, keyMissed: !ok && !placing && given === plain.midi && note.alter === music.keyAlter(key, note.letter) };
      const flat = note.alter < 0 || (!note.alter && key < 0);
      tr.textContent = right; tw.textContent = wrong;
      say.className = 'say ' + (ok ? 'ok' : 'bad');
      say.replaceChildren(CH.icon(ok ? 'check' : 'cross', 20), ok ? `Yes, ${note.id}`
        : placing ? `You tapped ${music.note(o.clef, given).id}. Green is ${note.id}`
          : answer.keyMissed ? `Not ${plain.id}: the key makes it ${note.id}` : `Not ${music.keyName(given, flat)}. This is ${note.id}`);
      if (!placing) {
        piano.mark(note.midi, 'ok');
        if (!ok) { piano.mark(given, 'bad'); piano.reveal(note.midi); }
      }
      if (CH.sound.on()) CH.sound.play(note.midi);
      draw();
      waiting = setTimeout(ask, ok ? 450 : 1900);
    };

    if (placing) {
      // Press shows a ghost note, sliding adjusts it, lifting the finger answers.
      const at = e => {
        const p = Math.round(4 - (e.clientY - stage.getBoundingClientRect().top - g.mid) / g.step);
        return p < min - 2 || p > max + 2 ? null : Math.max(min, Math.min(max, p));
      };
      const move = e => { if (busy) return; const p = at(e); if (p !== ghost) { ghost = p; draw(); } };
      let down = false;
      stage.addEventListener('pointerdown', e => { if (busy || !e.isPrimary) return; down = true; try { stage.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } move(e); });
      stage.addEventListener('pointermove', e => { if (down && e.isPrimary) move(e); });
      stage.addEventListener('pointerup', e => { if (!down || !e.isPrimary) return; down = false; if (!busy && ghost != null) check(ghost); });
      stage.addEventListener('pointercancel', () => { down = false; ghost = null; if (!busy) draw(); });
    }
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (placing && !busy && /^Arrow(Up|Down)$/.test(e.key)) {
        e.preventDefault(); ghost = Math.max(min, Math.min(max, (ghost ?? 4) + (e.key === 'ArrowUp' ? 1 : -1))); draw();
      }
      if (placing && e.key === 'Enter' && document.activeElement === stage && ghost != null) check(ghost);
    };
    const stop = () => CH.app.finish(ID, { track: trackOf(o), at: Date.now(), correct: right, wrong, ms: Math.round(elapsed()), missed });

    const soundBtn = h('button', { class: 'round', 'aria-label': 'Sound', 'aria-pressed': String(CH.sound.on()), onclick: () => {
      const on = CH.sound.toggle(); soundBtn.setAttribute('aria-pressed', String(on)); soundBtn.replaceChildren(CH.icon(on ? 'sound' : 'mute'));
    } }, CH.icon(CH.sound.on() ? 'sound' : 'mute'));

    // Names on the piano keys: on until hidden, and remembered.
    const namesBtn = piano && h('button', { class: 'round', onclick: () => { CH.store.setSetting('keyNames', !CH.store.setting('keyNames', true)); showNames(); } });
    const showNames = () => {
      const on = CH.store.setting('keyNames', true);
      piano.names(on); namesBtn.replaceChildren(CH.icon(on ? 'eyeOff' : 'eye'));
      namesBtn.setAttribute('aria-label', on ? 'Hide the note names on the keys' : 'Show the note names on the keys');
    };
    if (piano) showNames();

    return {
      view: h('main', { class: 'practice' },
        h('header', { class: 'bar' }, h('button', { class: 'stop', onclick: stop }, 'Stop'), time,
          h('span', { class: 'tally' }, h('span', { class: 'ok' }, CH.icon('check', 18), tr), h('span', { class: 'bad' }, CH.icon('cross', 18), tw)), h('span', { class: 'tools' }, namesBtn, soundBtn)),
        h('div', { class: 'card score' }, prompt, stage, say), piano && piano.el),
      start() {
        ask(); document.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onHide);
        timer = setInterval(() => { const s = Math.floor(elapsed() / 1000); time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 250);
      },
      stop,
      cleanup() {
        clearInterval(timer); clearTimeout(waiting); ro.disconnect(); piano && piano.destroy();
        document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide);
      },
    };
  };

  const recap = s => {
    const ids = Object.keys(s.missed || {}); if (!ids.length) return null;
    return h('p', { class: 'recap' }, `Missed this time: ${ids.sort((a, b) => s.missed[b] - s.missed[a]).join(', ')}. Missed notes come up more often.`);
  };
  const name = track => {
    const t = parse(track);
    return `${music.CLEFS[t.clef].name} clef, ${MODES[t.mode].name.toLowerCase()}`
      + Object.keys(SWITCHES).filter(k => t[k] || (k === 'ledger' && t.range === 'ledger')).map((k, i) => (i ? ', ' : ' with ') + SWITCHES[k][0].toLowerCase()).join('');
  };

  CH.features.push({
    id: ID, title: 'Note reading', blurb: 'Play the notes you see, or place them on the staff',
    trackName: name, factor, setup, practice, recap,
  });
}
