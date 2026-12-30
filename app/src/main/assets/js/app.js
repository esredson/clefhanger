// The shell every feature plugs into: theme selector, home, results and navigation.
{
  const { h, staff } = CH, root = document.getElementById('app');
  let screen = 'home', onBack = null, cleanup = null;

  const feature = id => CH.features.find(f => f.id === id);
  const featureOf = track => feature(track.split('/')[0]);

  const themePicker = () => h('div', { class: 'themes', role: 'group', 'aria-label': 'Visual theme' },
    Object.entries(CH.THEMES).map(([key, th]) => h('button', {
      class: 'theme-' + key, 'aria-pressed': String(th === CH.theme()),
      onclick: () => {
        if (th === CH.theme()) return;
        CH.store.setSetting('theme', key); CH.applyTheme(); app.redraw({ swing: true });
      },
    }, th.name)));

  // ── Home ──────────────────────────────────────────────────────────────

  /** The clef hangs from the top line like a sign from its hook. Tap the staff to hear the theme. */
  const hero = swing => {
    const box = h('button', { class: 'hero', 'aria-label': `Hear a ${CH.theme().name.toLowerCase()} phrase` });
    const draw = () => {
      const W = box.clientWidth; if (!W) return;
      const th = CH.theme(), step = Math.min(11, W / 34), g = staff.geo(W, step * 9, step);
      const x0 = 8 * step, gap = (W - x0 - step) / th.phrase.length;
      const hook = `${3.7 * step}px ${g.y(8) - 2.2 * step}px`;
      const clef = h('g', { class: 'hanging' + (swing ? ' swing' : ''), style: `transform-origin:${hook}` }, staff.clef(g, 'treble', 1.4 * step));
      const notes = th.phrase.map((p, i) => staff.note(g, p, x0 + gap * (i + 0.5)));
      const svg = staff.svg(W, step * 18, '', staff.lines(g), clef, notes);
      svg.removeAttribute('role'); svg.removeAttribute('aria-label'); svg.setAttribute('aria-hidden', 'true');
      box.replaceChildren(svg);
      box.onclick = () => {
        let t = 0;
        th.phrase.forEach((p, i) => {
          CH.sound.play(CH.music.note('treble', p).midi, t);
          setTimeout(() => notes[i].classList.add('lit'), t * 1000);
          setTimeout(() => notes[i].classList.remove('lit'), t * 1000 + 380);
          t += th.beats[i] * th.tempo;
        });
        clef.classList.remove('swing'); void clef.getBoundingClientRect(); clef.classList.add('swing');
      };
    };
    new ResizeObserver(draw).observe(box);
    return box;
  };

  const bestOf = sessions => sessions.reduce((a, s) => {
    const l = CH.level(CH.score(s), featureOf(s.track).factor(s.track));
    return !a || l.i > a.i ? l : a;
  }, null);

  const when = at => {
    const d = new Date(at), today = new Date(), y = new Date(); y.setDate(y.getDate() - 1);
    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === today.toDateString()) return 'Today, ' + time;
    if (d.toDateString() === y.toDateString()) return 'Yesterday, ' + time;
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + time;
  };

  const home = ({ swing } = {}) => {
    const all = CH.store.sessions().filter(s => featureOf(s.track));
    return h('main', { class: 'page' },
      themePicker(),
      h('h1', { class: 'title' }, 'Clefhanger'),
      hero(swing),
      h('nav', { class: 'features', 'aria-label': 'Exercises' }, CH.features.map(f => {
        const best = bestOf(all.filter(s => featureOf(s.track) === f));
        return h('button', { class: 'card feature', onclick: () => app.go('setup', f.id) },
          h('span', { class: 'grow' }, h('strong', {}, f.title), h('span', { class: 'sub' }, f.blurb)),
          best ? staff.mark(best.mark, 34) : CH.icon('next', 26));
      })),
      h('section', { class: 'log' }, h('h2', {}, 'Recent practice'),
        all.length ? h('ul', {}, all.slice(-6).reverse().map(s => {
          const f = featureOf(s.track), l = CH.level(CH.score(s), f.factor(s.track));
          return h('li', {},
            h('span', { class: 'badge' }, staff.mark(l.mark, 24)),
            h('span', { class: 'grow' }, h('strong', {}, f.trackName(s.track)), h('span', { class: 'sub' }, when(s.at))),
            h('span', { class: 'num' }, h('strong', {}, CH.score(s).toFixed(1)), h('span', { class: 'sub' }, 'per min')));
        })) : h('p', { class: 'sub' }, 'Your sessions will be listed here, with your speed and level.')));
  };

  // ── Results ───────────────────────────────────────────────────────────

  const result = ({ session, best }) => {
    const f = featureOf(session.track), k = f.factor(session.track), score = CH.score(session);
    const level = CH.level(score, k), next = CH.LEVELS[level.i + 1], secs = Math.round(session.ms / 1000);
    const total = session.correct + session.wrong;
    const row = (label, value) => h('div', {}, h('dt', {}, label), h('dd', {}, value));
    return h('main', { class: 'page result' },
      h('div', { class: 'award' }, staff.mark(level.mark, 104),
        h('h1', {}, CH.theme().levels[level.i]),
        h('p', {}, best ? `New personal best: ${f.trackName(session.track)}` : f.trackName(session.track))),
      h('div', { class: 'card' },
        h('dl', {}, row('Right per minute', score.toFixed(1)), row('Right', session.correct), row('Wrong', session.wrong),
          row('Accuracy', Math.round(100 * session.correct / total) + '%'),
          row('Time', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`)),
        next && h('p', { class: 'goal' }, `${Math.max(0.1, next.min * k - score).toFixed(1)} more per minute to reach`, staff.mark(next.mark, 22), CH.theme().levels[next.i])),
      f.recap?.(session),
      h('button', { class: 'primary', onclick: () => app.go('practice', f.id) }, 'Practice again'),
      h('button', { class: 'quiet', onclick: () => app.go('setup', f.id) }, 'Done'));
  };

  // ── Navigation ────────────────────────────────────────────────────────

  let current = null;
  const app = CH.app = {
    themePicker,
    go(name, arg) { this.show(name, arg); scrollTo(0, 0); },
    redraw(extra) { const y = scrollY; this.show(screen, { home: extra }[screen] ?? current); scrollTo(0, y); },
    show(name, arg) {
      cleanup?.(); cleanup = null; screen = name; current = arg; document.body.dataset.screen = name;
      if (name === 'home') { onBack = null; root.replaceChildren(home(arg)); }
      if (name === 'setup') { onBack = () => app.go('home'); root.replaceChildren(feature(arg).setup()); }
      if (name === 'result') { onBack = () => app.go('setup', featureOf(arg.session.track).id); root.replaceChildren(result(arg)); }
      if (name === 'practice') {
        const p = feature(arg).practice(); // { view, stop, cleanup }
        onBack = p.stop; cleanup = p.cleanup; root.replaceChildren(p.view); p.start?.();
      }
    },
    /** Saves a session and shows its result. Nothing answered: just go back. */
    finish(id, session) {
      if (!session.correct && !session.wrong) return app.go('setup', id);
      const before = CH.store.sessions(session.track).map(CH.score);
      CH.store.addSession(session);
      app.go('result', { session, best: before.length > 0 && CH.score(session) > Math.max(...before) });
    },
    /** Android's back button. Returns false when there is nowhere to go back to. */
    back() { if (!onBack) return false; onBack(); return true; },
  };

  CH.applyTheme();
  app.show('home', { swing: true });
}
