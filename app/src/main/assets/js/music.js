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
    return { pos, letter, octave, id: letter + octave, midi: 12 * (octave + 1) + SEMITONES[n % 7] };
  };
  const pool = (clef, range) => {
    const out = [];
    for (let p = RANGES[range].min; p <= RANGES[range].max; p++) out.push(note(clef, p));
    return out;
  };
  return { CLEFS, RANGES, note, pool, BUTTONS: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] };
})();
