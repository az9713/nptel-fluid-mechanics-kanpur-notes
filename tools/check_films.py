"""Check the explainer films against ANIMATION_PLAN.md (sections 2, 5 and 8).

Opens all 17 chapters from file:// with the network blocked. A pass shows that the films
obey the plan mechanically. It does not show that a film explains its concept.
"""
from __future__ import annotations

import argparse
import itertools
import json
import math
import re
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

from build_book import ROOT, digest, original_body, read

PILOT = {'L05', 'L22'}
PHASE2 = PILOT | {'L03', 'X03', 'X05', 'L06', 'L07', 'L08', 'L20', 'L25', 'L26', 'X26', 'L27', 'L28', 'L29', 'L31', 'L32', 'X32'}
# Text that a film must show in each beat. Each string must also be in the storyboard of the plan.
SHOWN = {
    'L05': [[], [], [], [], ['0.995', '15.915', '13.19', '50661']],
    'L22': [['250'], ['500', '1000', '1200', '1800'], ['1800'], ['1900', '2300', '2040'],
            ['4000', '0.0160', '0.0398', '2.49'], ['12,800', '100,000', 'quiet tank', 'Pfenniger 1961']],
    'L03': [[], ['0.001 Pa', '1 mm', '6.0'], ['0.1 mm', '602', '6.0×10⁴'], []],
    'X03': [['−120', '−80', '30'], [], [], ['−100', '36.06', '−63.94', '−136.06']],
    'X05': [[], [], ['(5, 0)'], ['(3.54, 3.54)'], ['(8.54, 3.54)']],
    'L06': [['(1, 1)', '√2'], ['1.65'], ['28.6°'], ['−0.05 s⁻¹', '−0.10 s⁻¹'], []],
    'L07': [['3 m/s', '10 cm', '2 m/s', '6 cm', '5 m'], [], [], [], ['9.12×10⁻⁴']],
    'L08': [[], ['0.4', '−0.300'], ['850', '998'], ['2.96', '552 s'], []],
}
# Labels that the storyboard requires, with the film times at which they must be visible.
ALWAYS = {'L05': [('slow motion', 0, 68)], 'X05': [('flow time', 0, 62)], 'L06': [('shear rate 0.1', 0, 66)],
          'L07': [('time compressed', 59, 70)], 'L08': [('time compressed', 43, 55.5)], 'L22': [('time is compressed', 55, 110), ('view moves with the mean flow', 79.5, 95)]}

# Record each text that a film draws: string, size, opacity and box in CSS pixels.
RECORD = '''(() => {
  window.__texts = [];
  const original = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y) {
    const m = this.measureText(s);
    window.__texts.push({s: String(s), px: parseFloat(this.font.match(/([\\d.]+)px/)[1]), alpha: this.globalAlpha,
      l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent});
    return original.apply(this, arguments);
  };
  window.__frame = (id, t) => { window.__texts = []; FluidFilms.seek(id, t); return window.__texts; };
  window.__pixels = id => document.querySelector(`#film-${id} .film-live canvas`).toDataURL();
})()'''
# Put a copy of each film in a second section, to test that only one film plays at a time.
DUPLICATE = '''(() => {
  const list = []; list.push = film => Array.prototype.push.call(list, film, {...film, id: film.id + '-copy', section: '%s'});
  window.FluidFilmData = list;
})()'''


# Flash frequency on exact seek-rendered frames (the method of Tess's flash_r1.py, QA round 1). WCAG 2.x relative
# luminance. A transition is a change of 0.10 or more with the darker state below 0.80. A pixel flashes at time t when
# its last 4 reversals (opposing transitions) are within 1 s, that is more than 3 flashes in 1 s. The result is the
# largest fraction of flashing pixels in any window of 341 x 256 canvas pixels (the whole canvas when it is smaller),
# over all frames, and the largest fraction over the whole picture. Limit 0.25.
FLASH_LIMIT = 0.25
FLASH = '''([id, fps]) => {
  const c = document.querySelector(`#film-${id} .film-live canvas`), g = c.getContext('2d', {willReadFrequently: true});
  const W = c.width, H = c.height, N = W * H, ww = Math.min(W, 341), wh = Math.min(H, 256);
  const lut = new Float32Array(256); for (let v = 0; v < 256; v++) { const x = v / 255; lut[v] = x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }
  const sign = new Int8Array(N), rev = new Float32Array(N * 4).fill(-9), head = new Uint8Array(N), I = new Int32Array((W + 1) * (H + 1));
  let prev = null, L = new Float32Array(N), worst = 0, at = 0, whole = 0, wholeAt = 0;
  const seconds = FluidFilms.list().find(f => f.id === id).seconds, steps = Math.round(seconds * fps);
  for (let n = 0; n <= steps; n++) {
    const t = n / fps; FluidFilms.seek(id, t); if (window.__texts) window.__texts.length = 0;   // RECORD keeps every text
    const d = g.getImageData(0, 0, W, H).data;
    for (let k = 0, j = 0; j < N; k += 4, j++) L[j] = 0.2126 * lut[d[k]] + 0.7152 * lut[d[k + 1]] + 0.0722 * lut[d[k + 2]];
    if (prev) for (let j = 0; j < N; j++) {
      const dl = L[j] - prev[j];
      if ((dl >= 0.1 || dl <= -0.1) && Math.min(L[j], prev[j]) < 0.8) {
        const s = dl > 0 ? 1 : -1;
        if (sign[j] && sign[j] !== s) { rev[j * 4 + head[j]] = t; head[j] = (head[j] + 1) & 3; }
        sign[j] = s;
      }
    }
    const limit = t - 1.0; let count = 0;
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { const j = y * W + x, on = rev[j * 4 + head[j]] > limit ? 1 : 0; row += on; count += on; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    if (count / N > whole) { whole = count / N; wholeAt = t; }
    if (count > worst * ww * wh) {
      for (let y = 0; y + wh <= H; y += 2) for (let x = 0; x + ww <= W; x += 2) {
        const s = (I[(y + wh) * (W + 1) + x + ww] - I[y * (W + 1) + x + ww] - I[(y + wh) * (W + 1) + x] + I[y * (W + 1) + x]) / (ww * wh);
        if (s > worst) { worst = s; at = t; }
      }
    }
    const swap = prev || new Float32Array(N); prev = L; L = swap;
  }
  return {worst, at, whole, wholeAt, frames: steps + 1, canvas: [W, H], window: [ww, wh]};
}'''


def parse_plan():
    plan = (ROOT / 'ANIMATION_PLAN.md').read_text(encoding='utf-8')
    films = {}
    for line in plan.split('<!-- MAP-START -->')[1].split('<!-- MAP-END -->')[0].splitlines():
        cell = [c.strip() for c in line.strip().strip('|').split('|')]
        if len(cell) == 10 and cell[1].isdigit():
            films[cell[0]] = dict(chapter=int(cell[1]), section=cell[3].strip('`#'), title=cell[5], label=cell[7], seconds=float(cell[8]))
    for fid, film in films.items():
        part = plan.split(f'\n#### {fid}. ')[1]
        part = re.split(r'\n#{3,4} ', part)[0]
        film['storyboard'] = part
        film['question'] = re.search(r'\*\*Question:\*\* (.+)', part)[1].strip()
        film['beats'] = [(float(a), float(b), caption.strip()) for a, b, caption in
                         re.findall(r'^\| (\d+)-(\d+) \|.*\| (.+?) \|$', part, re.M)]
    return films


def accepted_bodies():
    """Body digests from the acceptance record, and from main if git has it (a shallow CI checkout does not)."""
    record = json.loads(read(ROOT / 'completion.json'))['chapter_acceptance']
    sources = {'completion.json': {c['file']: c.get('preserved_body_sha256', c['body_sha256']) for c in record}}
    for ref in ('main', 'origin/main'):
        found = {}
        for path in ROOT.glob('chapter-*.html'):
            run = subprocess.run(['git', 'show', f'{ref}:{path.name}'], cwd=ROOT, capture_output=True)
            if run.returncode == 0:
                found[path.name] = digest(original_body(run.stdout.decode('utf-8-sig')))
        if found:
            sources[f'git {ref}'] = found
            break
    return sources


def check_numbers(fid, numbers):
    """Calculate the planned numbers again, with a different method where that is possible."""
    if fid == 'L05':
        n, length = 200000, 0.030
        speed = [8e-4 / (math.pi * (0.016 - 0.4 * length * i / n) ** 2) for i in range(n + 1)]
        transit = sum(length / n * (1 / a + 1 / b) / 2 for a, b in itertools.pairwise(speed))
        gradient = (3 * speed[-1] - 4 * speed[-2] + speed[-3]) / (2 * length / n)
        want = {'inlet': 0.995, 'exit': 15.915, 'transit_ms': 13.19, 'exit_acceleration': 50661}
        mine = {'inlet': speed[0], 'exit': speed[-1], 'transit_ms': transit * 1e3, 'exit_acceleration': speed[-1] * gradient}
        tolerance = {'inlet': 5e-4, 'exit': 5e-4, 'transit_ms': 5e-3, 'exit_acceleration': 0.5}
        return [f'number {k}: film {numbers[k]}, check {mine[k]}, plan {want[k]}' for k in want
                if abs(numbers[k] - want[k]) > tolerance[k] or abs(mine[k] - want[k]) > 2 * tolerance[k]]
    if fid == 'L22':
        bad = [f'Reynolds chain {numbers["reynolds_chain"]}'] if [round(v, 6) for v in numbers['reynolds_chain']] != [250, 500, 1000, 1200, 1800] else []
        for key, want, tolerance in (('friction_laminar', 0.0160, 5e-5), ('friction_turbulent', 0.0398, 5e-5), ('friction_ratio', 2.49, 5e-3),
                                     ('time_to_die_1900', 2500, 50), ('time_to_split_2300', 1600, 50)):
            if abs(numbers[key] - want) > tolerance:
                bad.append(f'number {key}: film {numbers[key]}, plan {want}')
        return bad
    if fid == 'L03':   # torque (T_xy - T_yx) s^2 over the moment of inertia rho s^2 (s^2 + s^2) / 12 (chapter 2)
        mine = [1e-3 * s * s / (996.556 * s * s * 2 * s * s / 12) for s in (1e-3, 1e-4, 1e-5)]
        want = [6.0, 602, 6.0e4]
        return [f'angular acceleration at {s} m: film {a}, check {m}, plan {p}' for s, a, m, p in zip(numbers['sides'], numbers['accelerations'], mine, want)
                if abs(a - m) > 1e-9 * m or float(f'{m:.2g}' if p != 602 else f'{m:.0f}') != p]
    if fid == 'X03':   # principal stresses of the 2 x 2 state from the quadratic, and (2.6) for the chapter's check
        a, b, c = -120, -80, 30
        root = math.sqrt((a - b) ** 2 + 4 * c * c) / 2
        mine = {'centre': (a + b) / 2, 'radius': root, 'shear_free': sorted([(a + b) / 2 + root, (a + b) / 2 - root], reverse=True)}
        want = {'centre': -100, 'radius': 36.06, 'shear_free': [-63.94, -136.06]}
        bad = [f'number {k}: film {numbers[k]}, check {mine[k]}, plan {want[k]}' for k in want
               if any(abs(x - y) > 1e-9 or round(y, 2) != z for x, y, z in zip(*[[v] if not isinstance(v, list) else v for v in (sorted(numbers[k], reverse=True) if k == 'shear_free' else numbers[k], mine[k], want[k])]))]
        rows, n = [(-120, 30, 0), (30, -80, 10), (0, 10, -100)], (1 / 3, 2 / 3, 2 / 3)
        t = [sum(n[i] * rows[i][j] for i in range(3)) for j in range(3)]
        if [round(x, 2) for x in numbers['sloping_traction']] != [round(x, 2) for x in t] or [round(x, 2) for x in t] != [-20, -36.67, -60] or max(map(abs, numbers['face_sum'])) > 1e-9:
            bad.append(f'sloping traction {numbers["sloping_traction"]}, check {t}')
        return bad
    if fid == 'X05':   # step each puff through the wind (3.17) with small Euler steps
        def where(t0, end, dt=1e-3):
            x = y = 0.0
            for i in range(round((end - t0) / dt)):
                u, v = (1, 0) if t0 + (i + 0.5) * dt <= 5 else (math.sqrt(0.5), math.sqrt(0.5))
                x, y = x + u * dt, y + v * dt
            return [round(x, 2), round(y, 2)]
        mine = {'first_puff_10': where(0, 10), 'path_bend': where(0, 5), 'streak_bend': where(5, 10)}
        want = {'first_puff_10': [8.54, 3.54], 'path_bend': [5, 0], 'streak_bend': [3.54, 3.54]}
        return [f'number {k}: film {numbers[k]}, check {mine[k]}, plan {want[k]}' for k in want
                if [round(v, 2) for v in numbers[k]] != mine[k] or mine[k] != want[k]]
    if fid == 'L06':   # Runge-Kutta steps of dX/dt = A X for 10 s, for the three velocity gradients
        def run(a, p, steps=2000):
            dt, (x, y) = 10 / steps, p
            f = lambda x, y: (a[0][0] * x + a[0][1] * y, a[1][0] * x + a[1][1] * y)
            for _ in range(steps):
                k1 = f(x, y); k2 = f(x + dt / 2 * k1[0], y + dt / 2 * k1[1]); k3 = f(x + dt / 2 * k2[0], y + dt / 2 * k2[1]); k4 = f(x + dt * k3[0], y + dt * k3[1])
                x, y = x + dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), y + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
            return x, y
        edge = run([[0, 0.1], [0, 0]], (0, 1))
        stretch = math.hypot(*run([[0, 0.05], [0.05, 0]], (1, 1))) / math.sqrt(2)
        turn = -math.degrees(math.atan2(*reversed(run([[0, 0.05], [-0.05, 0]], (1, 0)))))
        mine = {'edge': edge[0], 'stretch': stretch, 'turn_deg': turn, 'rotation_rate': -0.05, 'vorticity': -0.10}
        want = {'edge': 1.0, 'stretch': 1.65, 'turn_deg': 28.6, 'rotation_rate': -0.05, 'vorticity': -0.10}
        places = {'edge': 2, 'stretch': 2, 'turn_deg': 1, 'rotation_rate': 2, 'vorticity': 2}
        return [f'number {k}: film {numbers[k]}, check {mine[k]}, plan {want[k]}' for k in want
                if abs(numbers[k] - mine[k]) > 1e-6 or round(mine[k], places[k]) != want[k]]
    if fid == 'L07':   # mass balance of the chapter's tank with rho = 1000 kg/m^3
        rho, m_in, m_out = 1000, 1000 * 3 * math.pi * 0.1 ** 2 / 4, 1000 * 2 * math.pi * 0.06 ** 2 / 4
        rise = (m_in - m_out) / (rho * math.pi * 5 ** 2 / 4)
        return [f'rise: film {numbers["rise"]}, check {rise}, plan 9.12e-4'] if abs(numbers['rise'] - rise) > 1e-12 or round(rise, 6) != 9.12e-4 else []
    if fid == 'L08':   # finite differences for panel 1; the tank of the chapter's lead for panel 3
        V, rho, d = (lambda x: 2 * (1 + x / 5)), (lambda x: 1.2 / (1 + x / 5)), 1e-5
        div, rate = (V(3 + d) - V(3 - d)) / (2 * d), V(3) * (rho(3 + d) - rho(3 - d)) / (2 * d)
        r1, r2 = 1.013e5 / (287 * 300), 3e5 / (287 * 300)
        fill = (r2 - r1) * (math.pi / 6) / (r2 * 2 * math.pi * 0.01 ** 2)
        bad = []
        for key, film, mine, want, places in (('divergence', numbers['divergence'], div, 0.4, 1), ('material_rate_x3', numbers['material_rate_x3'], rate, -0.300, 3),
                                              ('ratio', numbers['ratio'], r2 / r1, 2.96, 2), ('fill_s', numbers['fill_s'], fill, 552, 0)):
            if abs(film - mine) > 1e-6 * max(1, abs(mine)) or round(mine, places) != want:
                bad.append(f'number {key}: film {film}, check {mine}, plan {want}')
        return bad + ([f'densities {numbers["light"]}, {numbers["dense"]}'] if (numbers['light'], numbers['dense']) != (850, 998) else [])
    return ['no number check is written for this film']

def text_problems(texts, width, height):
    """Text that is too small, has raw TeX, is cut off, or is on top of other text."""
    problems = {f'text {x["s"]!r} is {x["px"]} px' for x in texts if x['px'] < 12}
    problems |= {f'text {x["s"]!r} has raw TeX' for x in texts if re.search(r'[\\$]', x['s'])}
    clear = [x for x in texts if x['alpha'] > 0.5 and x['s'].strip()]
    problems |= {f'text {x["s"]!r} is cut off' for x in clear if x['l'] < 0 or x['t'] < 0 or x['r'] > width or x['b'] > height}
    for a, b in itertools.combinations(clear, 2):
        if min(a['r'], b['r']) - max(a['l'], b['l']) > 1 and min(a['b'], b['b']) - max(a['t'], b['t']) > 1:
            problems.add(f'text {a["s"]!r} overlaps {b["s"]!r}')
    return problems


def check_film(page, fid, plan, fail):
    """One film in a normal page."""
    film = next(f for f in page.evaluate('FluidFilms.list()') if f['id'] == fid)
    figure, picture = page.locator(f'#film-{fid}'), page.locator(f'#film-{fid} .film-live .film-picture')
    for key in ('title', 'label', 'seconds'):
        if film[key] != plan[key]:
            fail(f'{key} is {film[key]!r}, plan {plan[key]!r}')
    if plan['question'] not in figure.locator('.film-title').text_content():
        fail('the question differs from the plan')
    if [(b['from'], b['to'], b['caption']) for b in film['beats']] != plan['beats']:
        fail('beats or captions differ from the storyboard')
    for a, b, caption in plan['beats']:
        rate = len(caption.split()) / (b - a)
        if rate > 2.5:
            fail(f'caption rate {rate:.2f} words/s at {a:g} s')
    if figure.locator('button').all_text_contents()[1:] != ['Replay'] or figure.locator('button').count() != 2:
        fail('the controls are not Play/Pause and Replay')
    for problem in check_numbers(fid, film['numbers']):
        fail(problem)
    drawn = page.evaluate(FLOOR)
    if min(drawn) < 12:
        fail(f'kit.text draws text at {min(drawn)} px when a smaller size is asked for (floor 12 px)')

    # The middle of each beat: caption on the page, and the same picture twice.
    heights = set()
    for k, (a, b, caption) in enumerate(plan['beats']):
        middle = (a + b) / 2
        page.evaluate('([i, t]) => __frame(i, t)', [fid, middle])
        first = page.evaluate('i => __pixels(i)', fid)
        visible = figure.locator('.film-captions .film-caption').evaluate_all("all => all.filter(p => getComputedStyle(p).visibility === 'visible').map(p => p.textContent)")
        if visible != [caption]:
            fail(f'beat {k + 1} shows caption {visible}')
        heights.add(round(figure.bounding_box()['height']))
        page.evaluate('([i, t]) => __frame(i, t)', [fid, (middle + 7) % film['seconds']])
        page.evaluate('([i, t]) => __frame(i, t)', [fid, middle])
        if page.evaluate('i => __pixels(i)', fid) != first:
            fail(f'two draws at {middle} s differ')
    if len(heights) != 1:
        fail(f'the film height changes between beats: {heights}')

    # The full film, every half second, with normal and with large text.
    expected = SHOWN.get(fid)
    if not expected:
        fail('add the planned numbers of this film to SHOWN')
        expected = [[] for _ in plan['beats']]
    for word in itertools.chain(*expected):
        if word not in plan['storyboard']:
            fail(f'{word!r} is not in the storyboard')
    for large in (False, True):
        if large:
            page.locator('#text-toggle').click()
        w, h = picture.evaluate('c => [c.clientWidth, c.clientHeight]')
        seen, problems = [set() for _ in plan['beats']], set()
        for i in range(int(2 * film['seconds']) + 1):
            t = i / 2
            texts = page.evaluate('([i, t]) => __frame(i, t)', [fid, t])
            problems |= text_problems(texts, w, h)
            clear = [x['s'] for x in texts if x['alpha'] > 0.5]
            if film['label'] not in clear:
                problems.add('the evidence label is not visible')
            for words, start, end in ALWAYS.get(fid, []):
                if start <= t <= end and not any(words in s for s in clear):
                    problems.add(f'{words!r} is not visible at {t} s')
            beat = max(k for k, b in enumerate(plan['beats']) if b[0] <= t)
            seen[beat].update(clear)
        for problem in sorted(problems):
            fail(f'{problem} (picture {w} px{", large text" if large else ""})')
        for k, words in enumerate(expected):
            for word in words:
                if not any(word in s for s in seen[k]):
                    fail(f'beat {k + 1} does not show {word!r}')
        if large:
            page.locator('#text-toggle').click()

    # Transcript and sources
    transcript = figure.locator('.film-transcript')
    if transcript.locator('ol li').all_text_contents() != [c for _, _, c in plan['beats']]:
        fail('the transcript differs from the captions')
    for url in re.findall(r'\]\((https://doi\.org/[^)]+)\)', plan['storyboard']):
        if not transcript.locator(f'a[href="{url}"]').count():
            fail(f'the transcript has no source {url}')

    # Theme
    page.evaluate('([i, t]) => __frame(i, t)', [fid, 5])
    dark = page.evaluate('i => __pixels(i)', fid)
    page.locator('#theme-toggle').click()
    page.wait_for_function('([i, old]) => __pixels(i) !== old', arg=[fid, dark], timeout=2000)
    page.locator('#theme-toggle').click()


def state(page, fid):
    return page.evaluate('i => FluidFilms.state(i)', fid)


# Scroll the window. 'bottom', f: f of the picture height is above the lower edge of the window (the controls are below it).
# 'top', f: only the lower f of the picture is in the window, at its top edge (the controls are in view).
# 'controls': the lower edge of the controls row is 8 px above the lower edge of the window.
SCROLL = '''(figure, [how, f]) => {
  const c = figure.querySelector('.film-live .film-picture').getBoundingClientRect(), k = figure.querySelector('.film-controls').getBoundingClientRect();
  const y = how === 'bottom' ? c.top + f * c.height - innerHeight : how === 'top' ? c.top + (1 - f) * c.height : k.bottom + 8 - innerHeight;
  scrollTo({top: scrollY + y, behavior: 'instant'});
}'''


def scroll(page, fid, how, fraction=0):
    page.locator(f'#film-{fid}').evaluate(SCROLL, [how, fraction])


def check_playback(page, fid, fail):
    """Start only with picture and controls in view, pause when either leaves, keyboard, and the end of the film."""
    toggle, replay = page.locator(f'#film-{fid} button').all()
    if state(page, fid)['playing'] or state(page, fid)['t']:
        fail('the film started before it was in view')

    def stays(playing, how, fraction=0, wait=600):   # "must not change": a fixed wait
        scroll(page, fid, how, fraction)
        page.wait_for_timeout(wait)
        return state(page, fid)['playing'] == playing

    def becomes(playing, how, fraction=0):   # "must change": wait for the state, so that a slow machine does not fail
        scroll(page, fid, how, fraction)
        try:
            page.wait_for_function('([i, p]) => { const s = FluidFilms.state(i); return s.playing === p && (!p || s.t > 0); }',
                                   arg=[fid, playing], timeout=3000)
        except Exception:
            return False
        return True

    def pause_in_view():
        box, height = toggle.bounding_box(), page.viewport_size['height']
        if toggle.text_content() != 'Pause' or not (0 <= box['y'] and box['y'] + box['height'] <= height):
            fail('the Pause button is not in view while the film plays')

    if not stays(False, 'bottom', 0.5):
        fail('the film starts with 50% of the picture in view')
    if not stays(False, 'bottom', 0.65, 1000):
        fail('the film starts with 65% of the picture in view and the controls out of view')
    if not stays(False, 'top', 0.5, 1000):
        fail('the film starts with the controls in view and only 50% of the picture')
    if not becomes(True, 'controls') or state(page, fid)['t'] <= 0:
        fail('the film does not start with the picture and the controls in view')
    pause_in_view()
    if not becomes(False, 'bottom', 1.0):
        fail('the film does not pause when the controls leave the view')
    if not becomes(True, 'controls'):
        fail('the film does not continue when the controls are in view again')
    pause_in_view()
    if not becomes(False, 'bottom', -0.5):
        fail('the film does not pause when it leaves the view')
    if not becomes(True, 'controls'):
        fail('the film does not continue when it is in view again')
    pause_in_view()
    toggle.focus()
    page.keyboard.press('Enter')
    before = state(page, fid)
    page.wait_for_timeout(300)
    if before['playing'] or state(page, fid)['t'] != before['t'] or toggle.get_attribute('aria-label')[:4] != 'Play':
        fail('Pause does not work from the keyboard')
    scroll(page, fid, 'bottom', -0.5), page.wait_for_timeout(300)
    if not stays(False, 'controls'):
        fail('a film that the reader paused starts again by itself')
    toggle.focus()
    page.keyboard.press('Space')
    page.wait_for_timeout(300)
    if not state(page, fid)['playing'] or state(page, fid)['t'] <= before['t']:
        fail('Play does not work from the keyboard')
    replay.focus()
    page.keyboard.press('Enter')
    if not state(page, fid)['playing'] or state(page, fid)['t'] >= before['t']:
        fail('Replay does not work from the keyboard')
    pause_in_view()
    seconds = page.evaluate('i => FluidFilms.list().find(f => f.id === i).seconds', fid)
    page.evaluate('([i, t]) => { FluidFilms.seek(i, t); FluidFilms.play(i); }', [fid, seconds - 0.2])
    page.wait_for_timeout(700)
    scroll(page, fid, 'bottom', -0.5), page.wait_for_timeout(300)
    if not stays(False, 'controls') or state(page, fid)['t'] != seconds:
        fail('the film does not stop on its final picture')


OVERLAP = '''figure => {
  const c = figure.querySelector('.film-live .film-picture').getBoundingClientRect(), k = figure.querySelector('.film-controls');
  const r = k.getBoundingClientRect();
  return {below: r.top >= c.bottom - 0.5, position: getComputedStyle(k).position};
}'''


def check_controls(page, fid, fail):
    """The controls row is below the picture and never covers it: light and dark, normal and large text, at several scroll positions."""
    figure = page.locator(f'#film-{fid}')
    toggles = [page.locator('#theme-toggle'), page.locator('#text-toggle')]
    for theme, large in itertools.product((False, True), (False, True)):
        for button in toggles[:theme] + toggles[1:1 + large]:
            button.click()
        for how, fraction in (('bottom', 0.3), ('bottom', 0.65), ('bottom', 1.0), ('top', 0.5), ('controls', 0)):
            scroll(page, fid, how, fraction)
            found = figure.evaluate(OVERLAP)
            if not found['below'] or found['position'] != 'static':
                fail(f'the controls cover the picture ({how} {fraction}, {"other theme" if theme else "first theme"}'
                     f'{", large text" if large else ""}, position {found["position"]})')
        for button in toggles[:theme] + toggles[1:1 + large]:
            button.click()


# Ask kit.text for small sizes. It must draw at 12 px or more.
FLOOR = '''() => { const c = document.createElement('canvas').getContext('2d'); c.filmFont = 'serif';
  return [1, 6, 10, 11.9].map(px => { FluidFilms.kit.text(c, 'probe', 0, 20, {px}); return parseFloat(c.font.match(/([\\d.]+)px/)[1]); }); }'''


def font_literals():
    """Font sizes under 12 px that are written in the film scripts directly, not through kit.text."""
    bad = []
    for path in sorted((ROOT / 'assets' / 'films').glob('*.js')):
        text = read(path)
        bad += [f'{path.name}: font size literal {m[0]}' for m in re.finditer(r'(?<![\w.$])(\d+(?:\.\d+)?)px\b', text) if float(m[1]) < 12]
        bad += [f'{path.name}: MIN_LABEL = {m[1]}' for m in re.finditer(r'MIN_LABEL = (\d+(?:\.\d+)?)', text) if float(m[1]) < 12]
    return bad


def check_pair(page, fid, fail):
    copy = f'{fid}-copy'
    playing = lambda: [i for i in (fid, copy) if state(page, i)['playing']]
    for target in (fid, copy, fid):
        page.evaluate('i => FluidFilms.play(i)', target)
        page.wait_for_timeout(150)
        if playing() != [target]:
            fail(f'after Play on {target}, these films play: {playing()}')
    for target in (copy, fid):
        scroll(page, target, 'controls')
        page.wait_for_timeout(500)
        if len(playing()) != 1:
            fail(f'with two films on the page, {len(playing())} play')


def check_stills(page, fid, plan, fail):
    figure = page.locator(f'#film-{fid}')
    figure.scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    if state(page, fid)['playing'] or state(page, fid)['t']:
        fail('reduced motion: the film starts')
    if figure.locator('.film-live').is_visible():
        fail('reduced motion: the moving picture is visible')
    # The hidden picture never enters the view, so the CSS alone keeps the film still. Show the picture and its
    # controls, so that only the player's own reduced-motion rule (plan 5.3) can stop the start.
    shown = page.add_style_tag(content='.film-live{display:block!important}')
    scroll(page, fid, 'controls')
    page.wait_for_timeout(1600)
    if state(page, fid)['playing'] or state(page, fid)['t']:
        fail('reduced motion: the film starts when its picture and controls are in view')
    shown.evaluate('s => s.remove()')
    if figure.locator('.film-live').is_visible():
        fail('reduced motion: the moving picture is visible')
    if figure.locator('.film-stills .film-caption:visible').all_text_contents() != [c for _, _, c in plan['beats']]:
        fail('reduced motion: the captions differ from the plan')
    pictures = figure.locator('.film-stills canvas:visible').evaluate_all('all => all.map(c => c.toDataURL())')
    if len(set(pictures)) != len(plan['beats']):
        fail(f'reduced motion: {len(set(pictures))} different pictures for {len(plan["beats"])} beats')


def check_print(page, fid, plan, fail):
    figure = page.locator(f'#film-{fid}')
    page.emulate_media(media='print')
    if figure.locator('button:visible').count() or figure.locator('.film-live, .film-stills').locator('visible=true').count():
        fail('print: the buttons or the moving picture are visible')
    if not figure.locator('.film-transcript').is_visible():
        fail('print: no transcript')
    paper = figure.locator('.film-print')
    if not paper.is_visible() or paper.bounding_box()['width'] < 250:
        fail('print: no final picture')
    # Draw the final picture again in the same colours and size, and compare.
    same = paper.evaluate('''(c, id) => { const live = document.querySelector(`#film-${id} .film-live canvas`), old = live.className, box = live.parentElement;
      const before = c.toDataURL(); box.style.display = 'block'; live.className = 'film-print'; live.style.cssText = 'display:block;width:640px;height:460px;max-width:none;border:0';
      FluidFilms.seek(id, 1e9); const now = live.toDataURL(); live.className = old; live.style.cssText = ''; box.style.display = ''; return before === now; }''', fid)
    if not same:
        fail('print: the picture is not the final picture of the film')
    page.emulate_media(media='screen')


PAGE_STATE = '''() => {
  const walker = document.createTreeWalker(document.querySelector('#chapter-content'), NodeFilter.SHOW_TEXT);
  let raw = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.parentElement.closest('pre, code, script, style, mjx-container') && /\\\\[([]|\\\\(frac|mathrm|partial)|\\$/.test(node.textContent)) raw++;
  }
  return {raw, overflow: document.documentElement.scrollWidth > innerWidth + 1,
    films: [...document.querySelectorAll('figure.film')].map(f => {
      let heading = f; while (heading && !(heading.tagName === 'H2')) heading = heading.previousElementSibling;
      return [f.id.replace('film-', ''), heading && heading.id];
    })};
}'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--phase', choices=('pilot', '2', 'all'), default='pilot',
                        help='pilot: L05 and L22. 2: the pilot and the 16 films of phase 2. all: the 38 films of the map')
    parser.add_argument('--only', help='comma-separated film IDs: check only these films of the phase (a partial run)')
    parser.add_argument('--font', help='use this font on the pictures, to test the layout on other systems')
    parser.add_argument('--skip-flash', action='store_true', help='do not run the flash test (it seek-renders every frame of every film)')
    parser.add_argument('--flash-fps', default='25', help='comma-separated frame rates for the flash test (default 25; the evidence run uses 25,60)')
    parser.add_argument('--flash-log', help='folder: write flash_<ID>_<width>_<theme>_<fps>.txt and flash_summary.txt there')
    args = parser.parse_args()
    flash_rows = []
    plans = parse_plan()
    failures = []
    if len(plans) != 38 or any(not p['beats'] for p in plans.values()):
        failures.append(f'plan: {len(plans)} films were read, expected 38')
    wanted = {k: v for k, v in plans.items() if args.phase == 'all' or k in {'pilot': PILOT, '2': PHASE2}[args.phase]}
    if args.only:
        only = set(args.only.split(','))
        if only - set(wanted):
            parser.error(f'not films of phase {args.phase}: {sorted(only - set(wanted))}')
        wanted = {k: v for k, v in wanted.items() if k in only}

    chapters = sorted(ROOT.glob('chapter-[0-9][0-9]-*.html'))
    sources = accepted_bodies()
    same = 0
    for path in chapters:
        text = read(path)
        recorded = re.search(r'name="book-content-sha256" content="([a-f0-9]+)"', text)[1]
        actual = digest(text.split('<!-- BOOK-CONTENT-START -->', 1)[1].split('<!-- BOOK-CONTENT-END -->', 1)[0])
        accepted = {name: found.get(path.name) for name, found in sources.items()}
        if {recorded, *accepted.values()} == {actual}:
            same += 1
        else:
            failures.append(f'{path.name}: body digest {actual}, page record {recorded}, accepted {accepted}')
    print(f'Chapter bodies: {same} of {len(chapters)} have the same digest as their page record and as {" and ".join(sources)}.')
    failures += font_literals()
    if len(chapters) != 17:
        failures.append(f'{len(chapters)} chapter pages, expected 17')

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()

        def open_page(path, width, where, *scripts, **options):
            context = browser.new_context(viewport={'width': width, 'height': 900}, **options)

            def guard(route):
                if route.request.url.startswith(('file:', 'data:', 'blob:')):
                    route.continue_()
                else:
                    failures.append(f'{where}: network request {route.request.url}')
                    route.abort()
            context.route('**/*', guard)
            for script in (RECORD, *scripts):
                context.add_init_script(script)
            page = context.new_page()
            # The flash test reads the canvas back on every frame; Chromium then warns about willReadFrequently. The films never read pixels.
            page.on('console', lambda m: failures.append(f'{where}: console {m.type}: {m.text}') if m.type in ('error', 'warning') and 'willReadFrequently' not in m.text else None)
            page.on('pageerror', lambda e: failures.append(f'{where}: script error: {e}'))
            page.goto(path.as_uri(), wait_until='load')
            page.evaluate('async () => { await MathJax.startup.promise; await document.fonts.ready; }')
            if args.font:
                page.add_style_tag(content=f'.film{{font-family:{args.font}!important}}')
            return page

        for path in chapters:
            number = int(path.name[8:10])
            films = {k: v for k, v in wanted.items() if v['chapter'] == number}
            for width in (1280, 390):
                where = f'{path.name[:10]} at {width} px'
                page = open_page(path, width, where)
                found = page.evaluate(PAGE_STATE)
                # A film of the map that is outside this run (a later phase, or not in --only) is checked by that run.
                found['films'] = [f for f in found['films'] if f[0] in wanted or f[0] not in plans]
                if sorted(map(tuple, found['films'])) != sorted((k, v['section']) for k, v in films.items()):
                    failures.append(f'{where}: films {found["films"]}, expected {sorted((k, v["section"]) for k, v in films.items())}')
                if found['raw'] or found['overflow']:
                    failures.append(f'{where}: raw TeX {found["raw"]}, horizontal overflow {found["overflow"]}')
                present = {k: v for k, v in films.items() if k in dict(found['films'])}
                for fid, plan in present.items():
                    fail = lambda message, f=fid: failures.append(f'{where}, {f}: {message}')
                    check_playback(page, fid, fail)
                    check_controls(page, fid, fail)
                    check_film(page, fid, plan, fail)
                    if not args.font:   # the print picture is drawn at load, before the test font
                        check_print(page, fid, plan, fail)
                page.context.close()
                if not present:
                    continue
                page = open_page(path, width, where + ', reduced motion', reduced_motion='reduce')
                for fid, plan in present.items():
                    check_stills(page, fid, plan, lambda message, f=fid: failures.append(f'{where}, {f}: {message}'))
                    if not args.font:
                        check_print(page, fid, plan, lambda message, f=fid: failures.append(f'{where}, {f}, reduced motion: {message}'))
                page.context.close()
                for theme in () if args.skip_flash or args.font else ('light', 'dark'):
                    page = open_page(path, width, f'{where}, flash, {theme}', "localStorage.setItem('book-light', '%s')" % str(theme == 'light').lower())
                    for fid in present:
                        for fps in map(int, args.flash_fps.split(',')):
                            r = page.evaluate(FLASH, [fid, fps])
                            row = f'{fid} {width} {theme} {fps} fps: worst 341x256 window {100 * r["worst"]:.2f}% at {r["at"]:.2f} s, whole picture {100 * r["whole"]:.2f}% at {r["wholeAt"]:.2f} s'
                            print(row, flush=True)
                            flash_rows.append((fid, width, theme, fps, r))
                            if args.flash_log:
                                (Path(args.flash_log) / f'flash_{fid}_{width}_{theme}_{fps}.txt').write_text(row + '\n' + json.dumps(r) + '\n', encoding='utf-8')
                            if r['worst'] > FLASH_LIMIT:
                                failures.append(f'{where}, {theme}, {fid}: flashing pixels {100 * r["worst"]:.1f}% of a 341x256 window at {r["at"]:.2f} s at {fps} fps (limit 25%)')
                    page.context.close()
                for fid, plan in present.items():
                    other = next(i for i in re.findall(r'<h2 id="([^"]+)"', read(path)) if i != plan['section'])
                    page = open_page(path, width, where + ', two films', DUPLICATE % other)
                    check_pair(page, fid, lambda message, f=fid: failures.append(f'{where}, {f}: {message}'))
                    page.context.close()
            # The plan designs for a picture of 278 px. A 312 px window gives that width.
            for fid, plan in films.items():
                where = f'{path.name[:10]} with a 278 px picture'
                page = open_page(path, 312, where)
                if page.locator(f'#film-{fid}').count():
                    check_film(page, fid, plan, lambda message, f=fid: failures.append(f'{where}, {f}: {message}'))
                page.context.close()
            print(f'{path.name[:10]}: checked, films {sorted(films) or "none"}')
        browser.close()

    if args.flash_log and flash_rows:
        lines = ['film width theme fps | worst window % | at s | whole picture % | at s']
        lines += [f'{f} {w} {th} {fps} | {100 * r["worst"]:.2f} | {r["at"]:.2f} | {100 * r["whole"]:.2f} | {r["wholeAt"]:.2f}' for f, w, th, fps, r in sorted(flash_rows, key=lambda x: x[:4])]
        (Path(args.flash_log) / 'flash_summary.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    failures = list(dict.fromkeys(failures))
    for line in failures:
        print('FAIL', line.encode('ascii', 'backslashreplace').decode())
    print(f'Films ({args.phase}{", only " + args.only if args.only else ""}): {", ".join(wanted)}. ' + (f'FAILED, {len(failures)} problems.' if failures else 'All checks passed.'))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
