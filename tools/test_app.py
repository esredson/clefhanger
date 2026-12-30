"""Plays full sessions in a real browser and checks every answer against an independent note table.
Needs: pip install playwright && playwright install chromium"""
import pathlib, re, random
from playwright.sync_api import sync_playwright
URL = (pathlib.Path(__file__).parent.parent / "app/src/main/assets/index.html").as_uri()
# Written out by hand: every note from two ledger lines below the staff to two above, low to high.
TABLE = {
 "Treble": "A3 B3 C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 B5 C6",
 "Bass":   "C2 D2 E2 F2 G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 C4 D4 E4",
 "Alto":   "B2 C3 D3 E3 F3 G3 A3 B3 C4 D4 E4 F4 G4 A4 B4 C5 D5",
 "Tenor":  "G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 C4 D4 E4 F4 G4 A4 B4",
}
GEO = """() => { const s = document.querySelector('.stage svg'), top = s.getBoundingClientRect().top;
  const mid = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 - top };
  const ys = [...s.querySelectorAll(':scope > g:not(.note):not(.guide) > .staffline')].map(mid).sort((a, b) => b - a);
  const heads = [...s.querySelectorAll('.note .glyph')].map(mid);
  return { bottom: ys[0], step: (ys[0] - ys[4]) / 8, n: ys.length, heads } }"""
# The deck on its own: all cards once before any repeats, misses back after three others, weak cards carried over.
DECK = """() => { const ids = [...'abcdefghijklmnopq'], name = 'test/deck', out = {};
  const play = (deck, n, ok) => { const shown = []; let last; for (let i = 0; i < n; i++) { last = deck.next(last); shown.push(last); deck.record(last, ok(i)); } return shown };
  out.pass = play(new CH.Deck(name, ids), 17, () => true).join('');
  CH.store.setBoxes(name, {}); out.miss = play(new CH.Deck(name, ids), 18, i => i !== 2).join('');
  CH.store.setBoxes(name, { a: 0, b: 1, c: 3 }); out.carry = play(new CH.Deck(name, ids), 16, () => true).join('');
  CH.store.clear(name, name); return out }"""
with sync_playwright() as p:
    b = p.chromium.launch(); errors = []; seen = {}
    pg = b.new_page(); pg.goto(URL)
    for _ in range(50):
        d = pg.evaluate(DECK); m = d["miss"]
        assert len(set(d["pass"])) == 17, d
        assert m[6] == m[2] and len(set(m)) == 17, d
        assert d["carry"][4] == "a" and d["carry"][8] == "b", d
        assert "c" not in d["carry"], d
    pg.close()
    for look in ("classical", "rock", "jazz"):
        pg = b.new_page(viewport={"width": 360, "height": 740})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(URL); pg.click(".theme-" + look); pg.click(".feature")
        for clef, row in TABLE.items():
            notes = row.split()
            for rng, lo, hi in (("On the staff", 3, 13), ("With ledger lines", 0, 16)):
                for mode in ("Name the note", "Place the note"):
                    pg.click(f".grid4 .option:has-text('{clef}')"); pg.click(f"text={rng}"); pg.click(f"text={mode}")
                    pg.click(".primary"); right = wrong = 0
                    for i in range(9):
                        pg.wait_for_function("!document.querySelector('.say.ok, .say.bad') && document.querySelector('.stage svg')")
                        g = pg.evaluate(GEO); assert g["n"] == 5, g
                        miss = i == 4
                        if mode.startswith("Name"):
                            pos = (g["bottom"] - g["heads"][0]) / g["step"]; idx = round(pos) + 4
                            assert abs(pos - round(pos)) < .3, pos
                            assert lo <= idx <= hi; want = notes[idx]
                            letter = want[0] if not miss else random.choice([l for l in "ABCDEFG" if l != want[0]])
                            pg.click(f".keys [data-l={letter}]")
                        else:
                            want = pg.inner_text(".prompt").replace("\n", "").strip(); idx = notes.index(want); assert lo <= idx <= hi
                            t = idx if not miss else random.choice([k for k in range(lo, hi + 1) if k != idx])
                            bx = pg.locator(".stage").bounding_box()
                            pg.mouse.click(bx["x"] + bx["width"] * random.uniform(.1, .9), bx["y"] + g["bottom"] - (t - 4) * g["step"] + g["step"] * random.uniform(-.4, .4))
                        say = pg.inner_text(".say")
                        assert ("ok" in pg.get_attribute(".say", "class")) == (not miss), (look, clef, mode, want, say)
                        assert want in say, (want, say)
                        right += not miss; wrong += miss; seen.setdefault((clef, rng), set()).add(want)
                    pg.click(".stop"); dl = pg.inner_text("dl")
                    assert re.search(rf"Right\n+{right}\n+Wrong\n+{wrong}\n", dl), dl
                    pg.click(".quiet:text-is('Done')")
        n = pg.evaluate("CH.store.sessions().length"); assert n == 16, n
        pg.reload(); assert pg.evaluate("CH.store.sessions().length") == 16
        assert pg.evaluate("document.documentElement.dataset.look") == look
        pg.click(".feature"); pg.click("text=Erase this progress"); pg.click(".danger")
        assert pg.evaluate("CH.store.sessions().length") == 15
        assert pg.evaluate("CH.app.back()") is True and pg.evaluate("CH.app.back()") is False
        pg.close(); print(look, "ok")
    for w, hgt in ((320, 568), (360, 640), (412, 915), (800, 1200)):
        pg = b.new_page(viewport={"width": w, "height": hgt}); pg.goto(URL)
        for look in ("classical", "rock", "jazz"):
            pg.click(".theme-" + look)
            for go in (None, ".feature", ".primary"):
                if go: pg.click(go)
                pg.wait_for_timeout(60)
                assert pg.evaluate("document.documentElement.scrollWidth") <= w, (w, look, go)
            assert pg.evaluate("document.documentElement.scrollHeight") <= hgt, "practice scrolls"
            pg.evaluate("CH.app.back()"); pg.evaluate("CH.app.back()")
        pg.close()
    assert not errors, errors
    print("all ok;", {k: len(v) for k, v in seen.items()})
