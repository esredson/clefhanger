// Notes, clefs and staff positions. Position 0 is the bottom line, 1 the space above it, 8 the top line.
CH.music = (() => {
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const SEMITONES = [0, 2, 4, 5, 7, 9, 11];
  // bottom = the note on the bottom line, counted in letters from C0. at = the line the clef sits on.
  const CLEFS = {
    treble: { name: 'Treble', glyph: 'gClef', bottom: 4 * 7 + 2, at: 2 },
    bass: { name: 'Bass', glyph: 'fClef', bottom: 2 * 7 + 4, at: 6 },
    alto: { name: 'Alto', glyph: 'cClef', bottom: 3 * 7 + 3, at: 4 },
    tenor: { name: 'Tenor', glyph: 'cClef', bottom: 3 * 7 + 1, at: 6 },
  };
  const RANGES = {
    staff: { name: 'On the staff', min: -1, max: 9 },
    ledger: { name: 'With ledger lines', min: -4, max: 12 },
  };
  const note = (clef, pos) => {
    const n = CLEFS[clef].bottom + pos, letter = LETTERS[n % 7], octave = Math.floor(n / 7);
    return { pos, letter, octave, alter: 0, id: letter + octave, midi: 12 * (octave + 1) + SEMITONES[n % 7] };
  };
  const pool = (clef, range) => {
    const out = [];
    for (let p = RANGES[range].min; p <= RANGES[range].max; p++) out.push(note(clef, p));
    return out;
  };

  // Accidentals: alter is -1 (flat), 0 (natural) or 1 (sharp).
  const SIGNS = { '-1': '♭', 0: '', 1: '♯' };
  const GLYPHS = { '-1': 'flat', 0: 'natural', 1: 'sharp' };
  const altered = (n, alter) => ({ ...n, alter, id: n.letter + SIGNS[alter] + n.octave, midi: n.midi + alter });
  /** Spellings that land on a white key (E♯, B♯, F♭, C♭). They only appear when a key signature asks for them. */
  const isOdd = (letter, alter) => (alter === 1 && 'EB'.includes(letter)) || (alter === -1 && 'FC'.includes(letter));

  // Key signatures: key is the number of sharps (1 to 7) or flats (-1 to -7).
  const SHARPS = 'FCGDAEB', FLATS = 'BEADGCF';
  const KEY_POSITIONS = {
    treble: [[8, 5, 9, 6, 3, 7, 4], [4, 7, 3, 6, 2, 5, 1]],
    bass: [[6, 3, 7, 4, 1, 5, 2], [2, 5, 1, 4, 0, 3, -1]],
    alto: [[7, 4, 8, 5, 2, 6, 3], [3, 6, 2, 5, 1, 4, 0]],
    tenor: [[2, 6, 3, 7, 4, 8, 5], [5, 8, 4, 7, 3, 6, 2]],
  };
  const keyAlter = (key, letter) => key > 0 ? +SHARPS.slice(0, key).includes(letter) : key < 0 ? -FLATS.slice(0, -key).includes(letter) || 0 : 0;
  const keyPositions = (clef, key) => KEY_POSITIONS[clef][key < 0 ? 1 : 0].slice(0, Math.abs(key));

  const isBlack = midi => [1, 3, 6, 8, 10].includes(midi % 12);
  /** The name of a piano key. Black keys have two names, so say which one you want. */
  const keyName = (midi, flat) => {
    const white = isBlack(midi) ? midi + (flat ? 1 : -1) : midi;
    return LETTERS[SEMITONES.indexOf(white % 12)] + (white === midi ? '' : flat ? '♭' : '♯') + (Math.floor(white / 12) - 1);
  };
  return { CLEFS, RANGES, GLYPHS, note, pool, altered, isOdd, keyAlter, keyPositions, isBlack, keyName };
})();
