// The three looks. Colours and type are in css/themes.css; this holds what CSS can't.
CH.THEMES = {
  classical: {
    name: 'Classical', bg: '#C9DAC6', lightBar: true, glyphs: 'engraved', line: 0.11, bold: 0, wobble: 0,
    levels: ['Pupil', 'Chorister', 'Chamber player', 'Concertmaster', 'Soloist', 'Maestro'],
    phrase: [0, 2, 4, 7, 6, 4, 5], beats: [1, 1, 1, 1, 1, 1, 2], tempo: 0.27,
  },
  rock: {
    name: 'Rock', bg: '#FFD60A', lightBar: true, glyphs: 'engraved', line: 0.2, bold: 0.07, wobble: 0,
    levels: ['Roadie', 'Garage band', 'Opening act', 'Headliner', 'Stadium act', 'Rock legend'],
    phrase: [0, 0, 2, 0, 6, 4, 3], beats: [1, 1, 2, 1, 2, 1, 2], tempo: 0.17,
  },
  jazz: {
    name: 'Jazz', bg: '#1B3A73', lightBar: false, glyphs: 'handwritten', line: 0.12, bold: 0, wobble: 0.07,
    levels: ['Newcomer', 'Jam regular', 'Sideman', 'Improviser', 'Bandleader', 'Jazz giant'],
    phrase: [-1, 1, 3, 5, 4, 2, 0], beats: [2, 1, 2, 1, 2, 1, 3], tempo: 0.15,
  },
};
CH.theme = () => CH.THEMES[CH.store.setting('theme', 'classical')] || CH.THEMES.classical;
CH.applyTheme = () => {
  const key = Object.keys(CH.THEMES).find(k => CH.THEMES[k] === CH.theme());
  document.documentElement.dataset.look = key;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', CH.theme().bg);
  try { window.NativeStore?.chrome(CH.theme().bg, CH.theme().lightBar); } catch (e) { /* not on Android */ }
};
