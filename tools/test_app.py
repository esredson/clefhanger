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
# Key signatures in each clef, in order, also by hand: seven sharps, then seven flats.
SIGNATURES = {
 "Treble": ("F5 C5 G5 D5 A4 E5 B4", "B4 E5 A4 D5 G4 C5 F4"),
 "Bass":   ("F3 C3 G3 D3 A2 E3 B2", "B2 E3 A2 D3 G2 C3 F2"),
 "Alto":   ("F4 C4 G4 D4 A3 E4 B3", "B3 E4 A3 D4 G3 C4 F3"),
 "Tenor":  ("F3 C4 G3 D4 A3 E4 B3", "B3 E4 A3 D4 G3 C4 F3"),
}
SEMITONE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
SIGN = {"sharp": ("♯", 1), "flat": ("♭", -1), "natural": ("", 0)}
GEO = """() => { const s = document.querySelector('.stage svg'), top = s.getBoundingClientRect().top;
  const mid = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 - top };
  const ys = [...s.querySelectorAll(':scope > g:not(.note):not(.guide) > .staffline')].map(mid).sort((a, b) => b - a);
  const heads = [...s.querySelectorAll('.note .head')].map(mid), W = s.clientWidth;
  const G = CH.glyphs[CH.theme().glyphs], left = e => e.getBoundingClientRect().left, right = e => e.getBoundingClientRect().right;
  const signature = [...s.querySelectorAll('.keysig .glyph')], sign = s.querySelector('.note .sign'), head = s.querySelector('.note .head');
  const before = signature.length ? right(signature.at(-1)) : right(s.querySelector(':scope > .glyph'));
  return { bottom: ys[0], step: (ys[0] - ys[4]) / 8, n: ys.length, heads,
    signature: signature.map(e => [e.getAttribute('d') === G.sharp.d ? 'sharp' : 'flat', +e.getAttribute('transform').match(/translate\\(\\S+ ([^)]+)/)[1]]),
    sign: sign && ['sharp', 'flat', 'natural'].find(c => sign.classList.contains(c)),
    apart: !head || left(sign || head) > before, inside: !head || right(head) < s.getBoundingClientRect().right } }"""
# Presses a piano key for real, scrolling the keyboard there first if it has to scroll.
KEY = """midi => { const k = document.querySelector(`.bed [data-midi="${midi}"]`), s = document.querySelector('.scroller');
  if (s.parentElement.classList.contains('scrolls')) s.scrollLeft = k.offsetLeft + k.offsetWidth / 2 - s.clientWidth / 2;
  const r = k.getBoundingClientRect(), l = Math.max(r.left, 0), e = Math.min(r.right, innerWidth);
  return [(l + e) / 2, r.top + r.height * (k.classList.contains('black') ? .6 : .9), e - l] }"""

def read_note(g, clef, notes):
    """What the staff says, worked out from the drawing: (name, MIDI number, plain MIDI number, came from the signature)."""
    at = lambda y: (g["bottom"] - y) / g["step"]
    pos = at(g["heads"][0]); idx = round(pos) + 4; assert abs(pos - round(pos)) < .3, pos
    letter, octave = notes[idx]; alter = 0
    if g["signature"]:
        kind = g["signature"][0][0]; assert all(k == kind for k, _ in g["signature"])
        shown = [notes[round(at(y)) + 4] for _, y in g["signature"]]
        assert shown == SIGNATURES[clef][kind == "flat"].split()[:len(shown)], (clef, kind, shown)
        if letter in [n[0] for n in shown]: alter = SIGN[kind][1]
    from_key = alter != 0 and not g["sign"]
    if g["sign"]:
        new = SIGN[g["sign"]][1]; assert new != alter, "needless accidental"; alter = new
    plain = 12 * (int(octave) + 1) + SEMITONE[letter]
    return idx, letter + {1: "♯", 0: "", -1: "♭"}[alter] + octave, plain + alter, plain, from_key
# The deck on its own: all cards once before any repeats, misses back after three others, weak cards carried over.
DECK = """() => { const ids = [...'abcdefghijklmnopq'], name = 'test/deck', out = {};
  const play = (deck, n, ok) => { const shown = []; let last; for (let i = 0; i < n; i++) { last = deck.next(last); shown.push(last); deck.record(last, ok(i)); } return shown };
  out.pass = play(new CH.Deck(name, ids), 17, () => true).join('');
  CH.store.setBoxes(name, {}); out.miss = play(new CH.Deck(name, ids), 18, i => i !== 2).join('');
  CH.store.setBoxes(name, { a: 0, b: 1, c: 3 }); out.carry = play(new CH.Deck(name, ids), 16, () => true).join('');
  CH.store.clear(name, name); return out }"""
with sync_playwright() as p:
    b = p.chromium.launch(); errors = []; seen = {}; counts = dict(sign=0, name=0, key_missed=0)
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
        pg.add_init_script("const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms / 12, ...a)")  # hurry up
        pg.goto(URL); pg.click(".theme-" + look); pg.click(".feature")
        for clef, row in TABLE.items():
            notes = row.split()
            for ledger, lo, hi in ((False, 3, 13), (True, 0, 16)):
                for mode, keys, acc in (("Name", 0, 0), ("Name", 1, 0), ("Name", 0, 1), ("Name", 1, 1), ("Place", 0, 0)):
                    pg.click(f".grid4 .option:has-text('{clef}')"); pg.click(f"text={mode} the note")
                    for label, on in (("Ledger", ledger), ("Key sig", keys), ("Accid", acc))[:3 if mode == "Name" else 1]:
                        sw = pg.locator(f".switch:has-text('{label}')")
                        if (sw.get_attribute("aria-checked") == "true") != bool(on): sw.click()
                    pg.click(".primary"); right = wrong = 0; signatures = []
                    if mode == "Name":
                        pg.wait_for_selector(".bed button[style*='width']")
                        assert (pg.locator(".piano.scrolls").count() == 1) == ledger, (clef, ledger, keys, acc)
                    for i in range(14):
                        pg.wait_for_function("!document.querySelector('.say.ok, .say.bad') && document.querySelector('.stage svg')")
                        g = pg.evaluate(GEO); assert g["n"] == 5, g
                        miss = i in (4, 7, 9)
                        if mode == "Name":
                            idx, want, midi, plain, from_key = read_note(g, clef, notes)
                            assert lo <= idx <= hi and g["apart"] and g["inside"], (look, clef, keys, acc, g)
                            assert keys or not g["signature"]; assert acc or not g["sign"]
                            signatures.append(str(g["signature"])); counts["sign"] += bool(g["sign"]); counts["name"] += acc
                            every = [int(k) for k in pg.evaluate("[...document.querySelectorAll('.bed button')].map(b => b.dataset.midi)")]
                            press = midi
                            if miss:
                                octave = [m for m in every if m != midi and (m - midi) % 12 == 0]
                                press = plain if from_key else octave[0] if octave and i == 4 else random.choice([m for m in every if m != midi])
                            x, y, width = pg.evaluate(KEY, press); assert width > 12, width
                            pg.mouse.click(x, y)
                            if miss and from_key:
                                assert "the key makes it" in pg.inner_text(".say") and pg.locator(".keysig .bad").count() == 1; counts["key_missed"] += 1
                            assert pg.get_attribute(".bed .ok", "data-midi") == str(midi)
                        else:
                            want = pg.inner_text(".prompt").replace("\n", "").strip(); idx = notes.index(want); assert lo <= idx <= hi
                            t = idx if not miss else random.choice([k for k in range(lo, hi + 1) if k != idx])
                            bx = pg.locator(".stage").bounding_box()
                            pg.mouse.click(bx["x"] + bx["width"] * random.uniform(.1, .9), bx["y"] + g["bottom"] - (t - 4) * g["step"] + g["step"] * random.uniform(-.4, .4))
                        say = pg.inner_text(".say")
                        assert ("ok" in pg.get_attribute(".say", "class")) == (not miss), (look, clef, mode, want, say)
                        assert want in say, (want, say)
                        right += not miss; wrong += miss; seen.setdefault((clef, "ledger" if ledger else "staff"), set()).add(notes[idx])
                    if keys: # a new signature every six notes
                        assert len(set(signatures[:6])) == 1 == len(set(signatures[6:12])) and signatures[5] != signatures[6] and signatures[11] != signatures[12]
                    pg.click(".stop"); dl = pg.inner_text("dl")
                    assert re.search(rf"Right\n+{right}\n+Wrong\n+{wrong}\n", dl), dl
                    pg.click(".quiet:text-is('Done')")
        n = pg.evaluate("CH.store.sessions().length"); assert n == 40, n
        pg.reload(); assert pg.evaluate("CH.store.sessions().length") == 40
        assert pg.evaluate("document.documentElement.dataset.look") == look
        pg.click(".feature"); pg.click("text=Erase this progress"); pg.click(".danger")
        assert pg.evaluate("CH.store.sessions().length") == 39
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
            pg.evaluate("document.querySelector('.time').textContent = '12:34'; document.querySelectorAll('.tally b').forEach(b => b.textContent = '88')")
            assert pg.evaluate("(b => b.scrollWidth <= b.clientWidth + 8 && document.querySelector('.time').scrollWidth <= document.querySelector('.time').clientWidth)(document.querySelector('.practice .bar'))"), ("header overflows", w, look)
            pg.evaluate("CH.app.back()"); pg.evaluate("CH.app.back()")
        pg.close()
    # Swiping the keyboard with a finger scrolls it and must not count as an answer.
    cx = b.new_context(viewport={"width": 360, "height": 740}, has_touch=True, is_mobile=True); pg = cx.new_page(); pg.goto(URL)
    pg.tap(".feature"); pg.tap(".switch:has-text('Ledger')"); pg.tap(".primary"); pg.wait_for_timeout(200)
    at = lambda: pg.evaluate("document.querySelector('.scroller').scrollLeft"); before = at(); bx = pg.locator(".scroller").bounding_box()
    finger = cx.new_cdp_session(pg); y = bx["y"] + bx["height"] * .8
    touch = lambda kind, *xs: finger.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y} for x in xs]})
    touch("touchStart", 300)
    for x in range(290, 140, -10): touch("touchMove", x); pg.wait_for_timeout(16)
    touch("touchEnd"); pg.wait_for_timeout(300); assert at() > before + 100, (before, at()); assert pg.inner_text(".tally").split() == ["0", "0"]
    pg.touchscreen.tap(180, bx["y"] + bx["height"] * .9); assert pg.inner_text(".tally").split() != ["0", "0"]
    # Note names on the keys: shown at first, hidden by the crossed-out eye, and remembered.
    shown = lambda: pg.evaluate("getComputedStyle([...document.querySelectorAll('.bed button:not(.ok):not(.bad) > span')].at(-1)).opacity") == "1"
    pg.wait_for_timeout(2200); assert shown(); pg.tap("[aria-label^='Hide the note names']"); pg.wait_for_timeout(300); assert not shown()
    pg.reload(); pg.tap(".feature"); pg.tap(".primary"); pg.wait_for_timeout(300); assert not shown()
    pg.touchscreen.tap(180, bx["y"] + bx["height"] * .9)
    assert pg.evaluate("getComputedStyle(document.querySelector('.bed .ok > span')).opacity") == "1", "the answer shows its name"
    pg.tap("[aria-label^='Show the note names']"); pg.wait_for_timeout(300); assert shown()
    assert not errors, errors
    assert .2 < counts["sign"] / counts["name"] < .6 and counts["key_missed"] > 5, counts
    print("all ok;", counts, {k: len(v) for k, v in seen.items()})
