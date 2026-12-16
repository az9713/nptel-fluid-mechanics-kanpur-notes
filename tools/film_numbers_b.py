"""Independent number checks for the phase-3 batch B films.

The film scripts expose the values they draw. This module calculates those values
again. A film that is not part of this batch returns None.

The shared film checker does not import this module, so the shared file can stay
byte-identical across pull requests. Run this file on its own:

    python3 tools/film_numbers_b.py
"""
from __future__ import annotations

import math

SHOWN_B = {
    'L15': [[], ['1000 W'], ['enthalpy'], ['3.507', '0.200', '3.007', '0.700'], ['1000 W']],
    'L16': [[], ['v³'], ['45 W', '90 W'], ['α = 2', 'n = 7', '1.3207', 'n = 50', '1.0464']],
    'L17': [['500 W', '18.8207 m/s'], ['−265.665 Pa'], ['4000 W'], ['37.641 m/s']],
    'L18': [['0.100', '0.050'], [], ['15000', '1.52905'], ['1.414', '5.657', 'not to scale']],
    'L19': [['synthetic'], ['(−1, −2, −2)'], ['(−1, −1, −1)'], []],
    'L21': [['synthetic'], [], ['0.020800', '0.036885', '1.77'], ['synthetic']],
    'X22': [[], [], [], ['0.05601', '0.055935', '1000', '56']],
    'L23': [['35'], [], ['30.0582', '4.9418', '2.330632', '4.576185', '136032', '0.0271428'], ['35']],
    'L24': [['0.08175'], [], ['1/3', '2/3'], []],
    'L30': [['Cp = 1'], ['−3'], ['30°'], [], []],
    'L33': [['0.260'], ['0.600', '0.30'], ['0.12159'], ['30 cm', '12 cm']],
}
ALWAYS_B = {
    'L19': [('synthetic', 0, 54)],
    'L21': [('synthetic', 0, 46)],
}


def _near(bad, name, film, mine, places, tol=1e-6):
    if abs(film - mine) > max(tol, abs(mine) * 1e-6) or round(film, places) != round(mine, places):
        bad.append(f'number {name}: film {film}, check {mine}')


def _alpha(n):
    integ = 0.5 - 3 / (n + 2) + 3 / (2 * n + 2) - 1 / (3 * n + 2)
    mean = n / (n + 2)
    return 2 * integ / mean ** 3


def _alpha_simpson(n, steps=4000):
    h = 1 / steps
    total_v = total_3 = 0.0
    for i in range(steps + 1):
        s = i * h
        weight = 1 if i in (0, steps) else 4 if i % 2 else 2
        v = 1 - s ** n
        total_v += weight * v * s
        total_3 += weight * v ** 3 * s
    mean = 2 * total_v * h / 3
    third = 2 * total_3 * h / 3
    return third / mean ** 3


def _l15(numbers):
    mass, g = 10.0, 9.81
    pressure = mass * 1e5 / 1000
    kinetic = mass * 3 ** 2 / 2
    potential = mass * g * 20
    mechanical = pressure + kinetic + potential
    shaft = mechanical + mass * 50
    heat = 200.0
    internal = heat + mass * 50
    bad = []
    _near(bad, 'pressure_W', numbers['pressure_W'], pressure, 0)
    _near(bad, 'kinetic_W', numbers['kinetic_W'], kinetic, 0)
    _near(bad, 'potential_W', numbers['potential_W'], potential, 0)
    _near(bad, 'mechanical_kW', numbers['mechanical_kW'], mechanical / 1000, 3)
    _near(bad, 'shaft_kW', numbers['shaft_kW'], shaft / 1000, 3)
    _near(bad, 'heat_kW', numbers['heat_kW'], heat / 1000, 3)
    _near(bad, 'remainder_kW', numbers['remainder_kW'], internal / 1000, 3)
    _near(bad, 'double_count_W', numbers['double_count_W'], pressure, 0)
    if [round(v) for v in numbers['parts_W']] != [1000, 45, 1962, 700]:
        bad.append(f'parts {numbers["parts_W"]}')
    return bad


def _l16(numbers):
    bad = []
    flat = 0.5 * 10 * 3 ** 2
    _near(bad, 'flat_W', numbers['flat_W'], flat, 0)
    _near(bad, 'parabola_W', numbers['parabola_W'], 2 * flat, 0)
    for key, n, want in (('alpha_parabola', 2, 2), ('alpha_n7', 7, 1.3207), ('alpha_n50', 50, 1.0464)):
        closed, simpson = _alpha(n), _alpha_simpson(n)
        if abs(numbers[key] - closed) > 1e-9 or abs(closed - simpson) > 5e-4 or round(closed, 4) != want:
            bad.append(f'{key}: film {numbers[key]}, closed {closed}, simpson {simpson}, plan {want}')
    return bad


def _l17(numbers):
    rho, area = 1.5, 0.1
    speed = lambda power: (2 * power / (rho * area)) ** (1 / 3)
    v500, v4000 = speed(500), speed(4000)
    suction = -rho * v500 ** 2 / 2
    bad = []
    _near(bad, 'speed_500', numbers['speed_500'], v500, 4)
    _near(bad, 'speed_4000', numbers['speed_4000'], v4000, 3)
    _near(bad, 'suction_Pa', numbers['suction_Pa'], suction, 3)
    if abs(v4000 / v500 - 2) > 1e-9 or numbers['power_4000'] != 4000:
        bad.append(f'double speed {v4000 / v500}, power {numbers["power_4000"]}')
    return bad


def _l18(numbers):
    ratio = (0.1 / 0.05) ** 2
    v1 = math.sqrt(2 * 15000 / (1000 * (ratio ** 2 - 1)))
    bad = []
    _near(bad, 'speed_wide', numbers['speed_wide'], v1, 3)
    _near(bad, 'speed_throat', numbers['speed_throat'], ratio * v1, 3)
    _near(bad, 'head_m', numbers['head_m'], 15000 / (1000 * 9.81), 5)
    if numbers['delta_p'] != 15000 or numbers['diameter_wide'] != 0.1 or numbers['diameter_throat'] != 0.05:
        bad.append('venturi inputs differ')
    return bad


def _l19(numbers):
    """Exponents of density, speed and length. Speed has dimensions L T^-1, so its time exponent is the quantity's."""
    bad = []
    def solve(dims):
        a = -dims[0]
        b = dims[2]
        c = -dims[1] + 3 * a - b
        return [a, b, c]
    if list(numbers['drag_exponents']) != solve((1, 1, -2)) or list(numbers['viscosity_exponents']) != solve((1, -1, -1)):
        bad.append(f'exponents {numbers["drag_exponents"]} {numbers["viscosity_exponents"]}')
    if numbers.get('synthetic') is not True:
        bad.append('points are not marked synthetic')
    return bad


def _l21(numbers):
    def ca(s):
        return 0.020 + 0.0008 / s
    def cb(s):
        return ca(s) + 0.02 * (s - 0.06) * (s - 0.07) * (s - 0.08)
    bad = []
    _near(bad, 'c_a', numbers['c_a'], ca(1), 6)
    _near(bad, 'c_b', numbers['c_b'], cb(1), 6)
    if round(numbers['ratio'], 2) != 1.77 or abs(numbers['ratio'] - cb(1) / ca(1)) > 1e-9:
        bad.append(f'ratio {numbers["ratio"]}')
    for s, film in zip((0.06, 0.07, 0.08), numbers['agree']):
        if abs(ca(s) - cb(s)) > 1e-12 or abs(film - ca(s)) > 1e-12:
            bad.append(f'curves differ at {s}')
    return bad


def _x22(numbers):
    asym = 0.055935
    length = (0.6044 ** 1.5975 + (asym * 1000) ** 1.5975) ** (1 / 1.5975)
    bad = []
    if numbers['asymptotic_coefficient'] != asym or numbers['test_coefficient'] != 0.05601:
        bad.append('entrance coefficients differ')
    _near(bad, 'diameters_at_1000', numbers['diameters_at_1000'], length, 2)
    if numbers['centre_over_mean'] != 2 or numbers['reynolds'] != 1000:
        bad.append('centre ratio or Reynolds number differs')
    if abs(length - 55.96) > 0.01:
        bad.append(f'chapter entrance length {length}')
    return bad


def _colebrook_speed():
    rho, mu, g, d, length, eps, k, head = 996.556, 8.537e-4, 9.81, 0.05, 200, 0.00015, 17.85, 35
    def friction(re):
        lo, hi = 0.008, 0.1
        for _ in range(70):
            f = (lo + hi) / 2
            left = 1 / math.sqrt(f)
            right = -2 * math.log10(eps / d / 3.7 + 2.51 / (re * math.sqrt(f)))
            lo, hi = (f, hi) if left > right else (lo, f)
        return (lo + hi) / 2
    lo, hi = 0.3, 6
    for _ in range(70):
        v = (lo + hi) / 2
        re = rho * v * d / mu
        loss = (friction(re) * length / d + k) * v * v / (2 * g)
        lo, hi = (lo, v) if loss > head else (v, hi)
    v = (lo + hi) / 2
    re = rho * v * d / mu
    f = friction(re)
    pipe = f * (length / d) * v * v / (2 * g)
    fittings = k * v * v / (2 * g)
    flow = v * math.pi * d * d / 4 * 1000
    return v, flow, re, f, pipe, fittings


def _l23(numbers):
    v, flow, re, f, pipe, fittings = _colebrook_speed()
    bad = []
    _near(bad, 'speed', numbers['speed'], v, 6, 1e-5)
    _near(bad, 'flow_Lps', numbers['flow_Lps'], flow, 6, 1e-5)
    _near(bad, 'reynolds', numbers['reynolds'], re, 0, 1e-4)
    _near(bad, 'friction', numbers['friction'], f, 7, 1e-5)
    _near(bad, 'pipe_m', numbers['pipe_m'], pipe, 4, 1e-5)
    _near(bad, 'fittings_m', numbers['fittings_m'], fittings, 4, 1e-5)
    if abs(pipe + fittings - 35) > 1e-6 or numbers['head_m'] != 35:
        bad.append('head does not close')
    return bad


def _l24(numbers):
    radius, g, mu = 50e-6, 9.81, 0.1
    speed = (2 / 9) * (2500 - 1000) * g * radius * radius / mu
    bad = []
    _near(bad, 'settling_m_s', numbers['settling_m_s'], speed, 8)
    _near(bad, 'settling_mm_s', numbers['settling_mm_s'], speed * 1000, 5)
    if numbers['pressure_share'] != 1 / 3 or numbers['shear_share'] != 2 / 3:
        bad.append('drag split differs')
    if abs(2 * math.pi + 4 * math.pi - 6 * math.pi) > 1e-12:
        bad.append('stokes parts do not add')
    return bad


def _l30(numbers):
    def cp(theta):
        return 1 - 4 * math.sin(theta) ** 2
    bad = []
    if numbers['cp_front'] != cp(math.pi) or numbers['cp_rear'] != cp(0) or numbers['cp_shoulder'] != cp(math.pi / 2):
        bad.append(f'Cp {numbers["cp_front"]} {numbers["cp_shoulder"]} {numbers["cp_rear"]}')
    if abs(cp(math.pi / 6)) > 1e-12 or numbers['zero_deg'] != 30:
        bad.append('zero is not at 30 degrees')
    return bad


def _l33(numbers):
    mass, length, speed, side = 0.156, 18, 30, 0.30
    force = 2 * mass * side * speed * speed / (length * length)
    cosine = side * 4 / math.pi ** 2
    bad = []
    _near(bad, 'side_force_N', numbers['side_force_N'], force, 3)
    _near(bad, 'flight_s', numbers['flight_s'], length / speed, 3)
    _near(bad, 'constant_m', numbers['constant_m'], side, 2)
    _near(bad, 'cosine_m', numbers['cosine_m'], cosine, 5)
    if round(force, 3) != 0.260 or round(cosine, 5) != 0.12159:
        bad.append(f'planned swing {force} {cosine}')
    return bad


_CHECKS = {
    'L15': _l15, 'L16': _l16, 'L17': _l17, 'L18': _l18, 'L19': _l19, 'L21': _l21,
    'X22': _x22, 'L23': _l23, 'L24': _l24, 'L30': _l30, 'L33': _l33,
}


def check_batch_b(fid, numbers):
    check = _CHECKS.get(fid)
    if check is None:
        return None
    return check(numbers)


# The shared checker stays byte-identical with the other film PRs, so it does not import this module.
# Run this file to check the batch B numbers and the strings each beat must show.
_RECORD = '''(() => {
  window.__texts = [];
  const original = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y) {
    window.__texts.push({s: String(s), alpha: this.globalAlpha});
    return original.apply(this, arguments);
  };
  window.__frame = (id, t) => { window.__texts = []; FluidFilms.seek(id, t); return window.__texts; };
})()'''


def _plans():
    import re
    from pathlib import Path
    plan = (Path(__file__).resolve().parents[1] / 'ANIMATION_PLAN.md').read_text(encoding='utf-8')
    films = {}
    for line in plan.split('<!-- MAP-START -->')[1].split('<!-- MAP-END -->')[0].splitlines():
        cell = [c.strip() for c in line.strip().strip('|').split('|')]
        if len(cell) == 10 and cell[1].isdigit() and cell[0] in _CHECKS:
            films[cell[0]] = {'chapter': int(cell[1])}
    for fid, film in films.items():
        part = plan.split(f'\n#### {fid}. ')[1]
        part = re.split(r'\n#{3,4} ', part)[0]
        film['storyboard'] = part
        film['beats'] = [(float(a), float(b)) for a, b in re.findall(r'^\| (\d+)-(\d+) \|', part, re.M)]
    return films


def main():
    from pathlib import Path
    from playwright.sync_api import sync_playwright
    root = Path(__file__).resolve().parents[1]
    films = _plans()
    failures = []
    if set(films) != set(_CHECKS):
        failures.append(f'plan is missing {sorted(set(_CHECKS) - set(films))}')
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        chapters = {}
        for fid, film in films.items():
            chapters.setdefault(film['chapter'], []).append(fid)
        for chapter, ids in sorted(chapters.items()):
            path = next(root.glob(f'chapter-{chapter:02d}-*.html'))
            context = browser.new_context(viewport={'width': 1280, 'height': 900})
            context.add_init_script(_RECORD)
            page = context.new_page()
            page.goto(path.as_uri(), wait_until='load')
            page.evaluate('async () => { await MathJax.startup.promise; await document.fonts.ready; }')
            listed = {item['id']: item for item in page.evaluate('FluidFilms.list()')}
            for fid in ids:
                film = listed[fid]
                try:
                    problems = check_batch_b(fid, film['numbers'])
                except Exception as error:
                    problems = [str(error)]
                failures += [f'{fid}: {problem}' for problem in problems]
                seen = [set() for _ in films[fid]['beats']]
                for step in range(int(2 * film['seconds']) + 1):
                    t = step / 2
                    texts = page.evaluate('([id, t]) => __frame(id, t)', [fid, t])
                    clear = [item['s'] for item in texts if item['alpha'] > 0.5]
                    beat = max(k for k, bounds in enumerate(films[fid]['beats']) if bounds[0] <= t)
                    seen[beat].update(clear)
                    for words, start, end in ALWAYS_B.get(fid, []):
                        if start <= t <= end and not any(words in s for s in clear):
                            failures.append(f'{fid}: {words!r} is not visible at {t} s')
                for k, words in enumerate(SHOWN_B[fid]):
                    for word in words:
                        if word not in films[fid]['storyboard']:
                            failures.append(f'{fid}: {word!r} is not in the storyboard')
                        if not any(word in s for s in seen[k]):
                            failures.append(f'{fid}: beat {k + 1} does not show {word!r}')
            context.close()
        browser.close()
    for line in failures:
        print('FAIL', line)
    print(f'Batch B numbers: {len(_CHECKS)} films. ' + (f'FAILED, {len(failures)} problems.' if failures else 'All checks passed.'))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
