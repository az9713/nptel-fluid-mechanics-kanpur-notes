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

from playwright.sync_api import Error as PlaywrightError, sync_playwright

from build_book import ROOT, digest, original_body, read

PILOT = {'L05', 'L22'}
PHASE2 = PILOT | {'L03', 'X03', 'X05', 'L06', 'L07', 'L08', 'L20', 'L25', 'L26', 'X26', 'L27', 'L28', 'L29', 'L31', 'L32', 'X32'}
BATCH_A = {'L01', 'L02', 'L04', 'L09', 'L10', 'L11', 'L12', 'L13', 'L14'}
PHASE3 = PHASE2 | BATCH_A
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
    'L25': [['Re = 1000', '0.0316'], ['0.0316'], [], []],
    'L20': [['same shape'], ['same speed'], ['speed ratio', 'Reynolds numbers'], ['time ratio', 'faster clock']],
    'L28': [['Unit strength', '2π'], ['zero'], ['2π'], ['2π', 'zero']],
    'L29': [[], [], [], ['(2, 1)', '0.032615', '0.008038', '0.002002', '0.000500']],
    'L26': [['solid disk'], ['free vortex', 'r > 0'], ['shear flow'], ['vorticity']],
    'L27': [['a = 0.50', '(1, 0.50)'], ['−0.50', '1.00 m²/s'], ['square grid'], ['corner']],
    'X26': [['ideal vortex', 'c = 1', '2π'], ['constant density', 'conservative body force'], ['viscous vortex', 'Lamb–Oseen'], ['side by side']],
    'L31': [['no lift'], ['β = 0.5', '30°', '150°'], ['−75.40 N/m'], ['β = 1', 'β = 1.5', '2.618R'], ['2.618R']],
    'L32': [[], ['times the distance', 'two times the thickness'], [], ['1.72079', '0.664115'], ['0.332057', 'front edge']],
    'X32': [[], [], ['assumed Pohlhausen profile', '2 + Λ/6', 'Λ = −12'], ['2 + Λ/6', 'Λ = −12']],
    'L01': [['Re = 20'], ['Re = 26'], ['40 to 47'], ['Re = 60'], ['Re = 100']],
    'L02': [['1 mm'], [], ['0.573'], ['0.0313']],
    'L04': [['1 m'], ['1 mm'], ['4905', '4.905'], []],
    'L09': [['10 m/s', '60'], ['−3.927', '6.802'], ['7.854'], ['15.708', '180']],
    'L10': [['zero'], [], [], []],
    'L11': [['1 m/s'], [], [], ['−10', '10 rad/s', '0.1 m']],
    'L12': [['five'], [], ['0.857143', 'five'], ['42.857', '8.571', '0.042857']],
    'L13': [[], ['1.125', '0.5'], ['−1/4'], [], ['−0.75']],
    'L14': [[], ['0.0017', '0.028', '0.44'], ['16', '2735'], ['7.1', '2.0', '8 mm']],
}
# Labels that the storyboard requires, with the film times at which they must be visible.
ALWAYS = {'L05': [('slow motion', 0, 68)], 'X05': [('flow time', 0, 62)], 'L06': [('shear rate 0.1', 0, 66)],
          'L07': [('time compressed', 59, 70)], 'L08': [('time compressed', 43, 55.5)], 'L22': [('time is compressed', 55, 110), ('view moves with the mean flow', 79.5, 95)], 'L26': [('slow motion', 28, 40.5), ('slow motion', 42, 52)], 'X32': [('assumed Pohlhausen profile', 27, 50), ('wall slope 2 + Λ/6', 25, 50)]}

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
  // Compare the picture with its labels removed. A stroke or a hard edge inside a label box is a line on text.
  // Four odd pixels catch a thin tick. The old count of eight missed a five-pixel tick through "x = L".
  // where === 'print' reads canvas.film-print, the final picture. Otherwise the live picture.
  window.__lineHits = (id, where) => {
    const print = where === 'print';
    const canvas = document.querySelector(print ? `#film-${id} canvas.film-print` : `#film-${id} .film-live canvas`);
    const proto = CanvasRenderingContext2D.prototype, hooked = proto.fillText;
    let texts;
    if (print) {
      window.__texts = [];
      FluidFilms.repaintPrint(id);
      texts = window.__texts.filter(x => x.alpha > 0.5 && String(x.s).trim());
    } else texts = window.__texts.filter(x => x.alpha > 0.5 && String(x.s).trim());
    // The print bitmap is 640 by 460 CSS pixels, not the displayed width (the element is often hidden).
    const coordW = print ? 640 : canvas.clientWidth, coordH = print ? 460 : canvas.clientHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const sx = canvas.width / coordW, sy = canvas.height / coordH;
    proto.fillText = function () {};
    try {
      if (print) FluidFilms.repaintPrint(id);
      else FluidFilms.seek(id, FluidFilms.state(id).t);
      const hits = [];
      for (const box of texts) {
        const x0 = Math.max(0, Math.floor((box.l + 1) * sx)), y0 = Math.max(0, Math.floor((box.t + 1) * sy));
        const x1 = Math.min(canvas.width, Math.ceil((box.r - 1) * sx)), y1 = Math.min(canvas.height, Math.ceil((box.b - 1) * sy));
        if (x1 - x0 < 2 || y1 - y0 < 2) continue;
        const data = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data, lum = [];
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 200) continue;
          lum.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
        }
        if (lum.length < 12) continue;
        const sorted = lum.slice().sort((a, b) => a - b), med = sorted[sorted.length >> 1];
        let odd = 0;
        for (const v of lum) if (Math.abs(v - med) >= 26) odd++;
        if (odd >= 4) hits.push(box.s);
      }
      return hits;
    } finally {
      proto.fillText = hooked;
      if (print) FluidFilms.repaintPrint(id);
    }
  };
  // L32 beat 2: the solid plate profile must actually be painted. Four points lie on that curve, between the arrows.
  window.__plateInk = () => {
    const pts = window.__plateCurve;
    if (!pts || pts.length < 4) return false;
    const canvas = document.querySelector('#film-L32 .film-live canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const sx = canvas.width / canvas.clientWidth, sy = canvas.height / canvas.clientHeight;
    const hex = getComputedStyle(canvas).getPropertyValue('--film-dye').trim().replace('#', '');
    const dr = parseInt(hex.slice(0, 2), 16), dg = parseInt(hex.slice(2, 4), 16), db = parseInt(hex.slice(4, 6), 16);
    let hit = 0;
    for (const [px, py] of pts) {
      const x = Math.round(px * sx), y = Math.round(py * sy);
      const data = ctx.getImageData(Math.max(0, x - 2), Math.max(0, y - 2), 5, 5).data;
      for (let i = 0; i < data.length; i += 4) {
        if (Math.abs(data[i] - dr) + Math.abs(data[i + 1] - dg) + Math.abs(data[i + 2] - db) < 50) { hit++; break; }
      }
    }
    return hit >= 3;
  };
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


# Chapter 12 films (L25): number checks.
def _ch12_blasius_topfer(step=2e-3, end=14.0):
    """A different method from the film: Toepfer's scaling with one integration, no shooting.
    Integrate g''' + g g''/2 = 0 with g(0) = g'(0) = 0, g''(0) = 1 by the explicit midpoint (second-order) rule.
    If g'(inf) = lam, then F(eta) = c g(c eta) with c = lam^(-1/2) solves the Blasius problem, and F''(0) = lam^(-3/2)."""
    y, rows = [0.0, 0.0, 1.0], [(0.0, 0.0)]
    rate = lambda v: (v[1], v[2], -0.5 * v[0] * v[2])
    n = round(end / step)
    for i in range(n):
        k1 = rate(y)
        mid = [a + step / 2 * b for a, b in zip(y, k1)]
        y = [a + step * b for a, b in zip(y, rate(mid))]
        rows.append(((i + 1) * step, y[1]))
    lam = y[1]
    return lam, rows


def _ch12_scaled(step):
    lam, rows = _ch12_blasius_topfer(step)
    c = lam ** -0.5
    # F'(eta) = c^2 g'(c eta)
    def fprime(eta):
        z = c * eta / step
        i = int(z)
        return c * c * (rows[i][1] + (rows[i + 1][1] - rows[i][1]) * (z - i))
    lo, hi = 4.0, 6.0
    for _ in range(60):   # bisection for F' = 0.99
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if fprime(mid) < 0.99 else (lo, mid)
    return lam ** -1.5, (lo + hi) / 2, fprime


def numbers_ch12(fid, numbers):
    if fid != 'L25':
        return ['no number check is written for this film']
    bad = []
    # Planned number: layer scale / length = Re^(-1/2), by logarithms instead of a square root.
    for re, scale, stretch in zip(numbers['reynolds'], numbers['scale'], numbers['stretch']):
        mine = math.exp(-0.5 * math.log(re))
        if abs(scale - mine) > 1e-12 or abs(stretch * mine - 1) > 1e-12:
            bad.append(f'scale at Re {re}: film {scale}, check {mine}')
    if numbers['reynolds'] != [1000, 10000, 100000] or round(numbers['scale'][0], 4) != 0.0316:
        bad.append(f'Reynolds numbers {numbers["reynolds"]} or scale {numbers["scale"][0]}, plan 0.0316 at Re = 1000')
    # The profile: Toepfer scaling, midpoint rule at two steps, Richardson extrapolation.
    a1, e1, f1 = _ch12_scaled(2e-3)
    a2, e2, f2 = _ch12_scaled(1e-3)
    a, eta99 = (4 * a2 - a1) / 3, (4 * e2 - e1) / 3
    for key, film, mine, tol in (('wall_slope', numbers['wall_slope'], a, 1e-7), ('eta99', numbers['eta99'], eta99, 1e-4)):
        if abs(film - mine) > tol:
            bad.append(f'{key}: film {film}, check {mine}')
    # Chapter 16 (#similarity) values and the textbook value 0.332.
    if abs(numbers['wall_slope'] - 0.332057336) > 1e-8 or round(numbers['wall_slope'], 3) != 0.332:
        bad.append(f'wall_slope {numbers["wall_slope"]}, chapter 16 0.332057336')
    if abs(numbers['eta99'] - 4.909997) > 1e-4:
        bad.append(f'eta99 {numbers["eta99"]}, chapter 16 4.909997')
    if abs(numbers['displacement'] - 1.7207887) > 1e-5:
        bad.append(f'displacement {numbers["displacement"]}, chapter 16 1.7207887')
    for eta, film in zip(range(1, 6), numbers['fprime_at_1_to_5']):
        mine = (4 * f2(eta) - f1(eta)) / 3
        if abs(film - mine) > 1e-6:
            bad.append(f"F'({eta}): film {film}, check {mine}")
    return bad


# Chapter 10 films (L20): number checks.
def _ch10_taylor_green(U, L, nu, rho=1000.0):
    k = math.pi / L
    F = lambda t: math.exp(-2 * nu * k * k * t)
    u = lambda x, y, t: U * math.sin(k * x) * math.cos(k * y) * F(t)
    v = lambda x, y, t: -U * math.cos(k * x) * math.sin(k * y) * F(t)
    p = lambda x, y, t: rho * U * U / 4 * (math.cos(2 * k * x) + math.cos(2 * k * y)) * F(t) ** 2
    return u, v, p


def _ch10_residuals(U, L, nu, rho=1000.0):
    """Largest finite-difference residual of continuity and x/y momentum, relative to the size of U ∂u/∂x."""
    u, v, p = _ch10_taylor_green(U, L, nu, rho)
    hx, ht, worst = L * 1e-4, (L / U) * 1e-4, 0.0
    d = lambda f, x, y, t, i: ((f(x + hx, y, t) - f(x - hx, y, t)) if i == 0 else (f(x, y + hx, t) - f(x, y - hx, t)) if i == 1 else (f(x, y, t + ht) - f(x, y, t - ht))) / (2 * (ht if i == 2 else hx))
    lap = lambda f, x, y, t: (f(x + hx, y, t) + f(x - hx, y, t) + f(x, y + hx, t) + f(x, y - hx, t) - 4 * f(x, y, t)) / hx ** 2
    scale = U * U / L
    for x, y in ((0.13 * L, 0.71 * L), (0.62 * L, 1.37 * L), (1.81 * L, 0.29 * L)):
        for t in (0.0, 0.7 * L / U, 3.1 * L / U):
            cont = d(u, x, y, t, 0) + d(v, x, y, t, 1)
            mx = d(u, x, y, t, 2) + u(x, y, t) * d(u, x, y, t, 0) + v(x, y, t) * d(u, x, y, t, 1) + d(p, x, y, t, 0) / rho - nu * lap(u, x, y, t)
            my = d(v, x, y, t, 2) + u(x, y, t) * d(v, x, y, t, 0) + v(x, y, t) * d(v, x, y, t, 1) + d(p, x, y, t, 1) / rho - nu * lap(v, x, y, t)
            worst = max(worst, abs(cont) / (U / L), abs(mx) / scale, abs(my) / scale)
    return worst


def _ch10_rk4_steady(start, sigma, steps=6000):
    """Steady cellular flow in eddy widths: u = sin πξ cos πη, v = −cos πξ sin πη."""
    f = lambda x, y: (math.sin(math.pi * x) * math.cos(math.pi * y), -math.cos(math.pi * x) * math.sin(math.pi * y))
    (x, y), h = start, sigma / steps
    for _ in range(steps):
        k1 = f(x, y); k2 = f(x + h / 2 * k1[0], y + h / 2 * k1[1]); k3 = f(x + h / 2 * k2[0], y + h / 2 * k2[1]); k4 = f(x + h * k3[0], y + h * k3[1])
        x += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); y += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
    return x, y


def _ch10_particle(U, L, nu, start, t_end, steps=20000):
    """A dye point in the decaying dimensional flow, by Runge-Kutta steps in real time."""
    u, v, _ = _ch10_taylor_green(U, L, nu)
    (x, y), h, t = start, t_end / steps, 0.0
    f = lambda x, y, t: (u(x, y, t), v(x, y, t))
    for _ in range(steps):
        k1 = f(x, y, t); k2 = f(x + h / 2 * k1[0], y + h / 2 * k1[1], t + h / 2); k3 = f(x + h / 2 * k2[0], y + h / 2 * k2[1], t + h / 2); k4 = f(x + h * k3[0], y + h * k3[1], t + h)
        x += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); y += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); t += h
    return x, y


def numbers_ch10(fid, numbers):
    if fid != 'L20':
        return ['no number check is written for this film']
    bad = []
    nu, Lp, Up = 1.0e-6, 0.10, 1.0e-3
    # Reynolds equality solved for the model speed by bisection (not by the ratio formula).
    Lm = numbers['L_large'] * numbers['lambda_L']
    lo, hi = 0.0, 1.0
    for _ in range(200):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if mid * Lm / nu < Up * Lp / nu else (lo, mid)
    Um = (lo + hi) / 2
    want = {'nu': nu, 'L_large': Lp, 'U_large': Up, 'lambda_L': 0.5, 'L_small': 0.05, 'Re_large': 100, 'Re_small_same_speed': 50,
            'lambda_U': Um / Up, 'U_small': Um, 'Re_small_matched': Um * Lm / nu, 'time_unit_large_s': Lp / Up, 'time_unit_small_s': Lm / Um,
            'decay_time_large_s': 506.6, 'decay_time_small_s': 126.65, 'force_ratio_10_11': 1.0}
    places = {'decay_time_large_s': 0.06, 'decay_time_small_s': 0.006}
    for key, value in want.items():
        if abs(numbers[key] - value) > places.get(key, 1e-9 * max(1, abs(value))):
            bad.append(f'number {key}: film {numbers[key]}, check {value}')
    if abs(numbers['lambda_U'] - 2) > 1e-9:
        bad.append(f'lambda_U {numbers["lambda_U"]}, plan 2')
    # Time ratio by following one dye point in both flows: the small one must reach the same scaled place in 1/4 of the time.
    start = (0.5 + 0.3, 0.5)
    for t_large in (200.0, 700.0):
        xp, yp = _ch10_particle(Up, Lp, nu, (start[0] * Lp, start[1] * Lp), t_large)
        xm, ym = _ch10_particle(Um, Lm, nu, (start[0] * Lm, start[1] * Lm), t_large * numbers['lambda_t'])
        if math.hypot(xp / Lp - xm / Lm, yp / Lp - ym / Lm) > 1e-6:
            bad.append(f'time ratio: positions differ at {t_large} s: {xp / Lp, yp / Lp} and {xm / Lm, ym / Lm}')
    if abs(numbers['lambda_t'] - 0.25) > 1e-12:
        bad.append(f'lambda_t {numbers["lambda_t"]}, plan 1/4')
    # Taylor-Green formula from memory: substitute it into the Navier-Stokes equations.
    for U, L in ((Up, Lp), (Um, Lm), (Up, Lm)):
        r = _ch10_residuals(U, L, nu)
        if r > 1e-5:
            bad.append(f'Navier-Stokes residual {r:.2e} for U = {U}, L = {L}')
    # Closed-form (Jacobi elliptic) dye positions against Runge-Kutta steps in the steady field.
    for case in numbers['orbit_test']:
        x, y = _ch10_rk4_steady(case['start'], case['sigma'])
        if math.hypot(x - case['at'][0], y - case['at'][1]) > 1e-6:
            bad.append(f'orbit from {case["start"]}: film {case["at"]}, Runge-Kutta {(x, y)}')
    # The reduced time: the decaying flow at time t equals the steady flow at (1 - e^(-2 nu k^2 t)) / (2 nu k^2).
    t_end = 300.0
    xd, yd = _ch10_particle(Up, Lp, nu, (start[0] * Lp, start[1] * Lp), t_end)
    a = 2 * nu * (math.pi / Lp) ** 2
    xs, ys = _ch10_rk4_steady(start, (1 - math.exp(-a * t_end)) / a * Up / Lp)
    if math.hypot(xd / Lp - xs, yd / Lp - ys) > 1e-6:
        bad.append('the reduced-time rule fails')
    return bad


# Chapter 14 films (L28, L29): number checks.
def _ch14_loop(L, n=20000):
    """Points of the film's loop: R(s) = r (1 + a3 cos(3s + 0.7) + a2 sin 2s) around (cx, cy)."""
    pts = []
    for i in range(n):
        s = 2 * math.pi * i / n
        R = L['r'] * (1 + L['a3'] * math.cos(3 * s + 0.7) + L['a2'] * math.sin(2 * s))
        pts.append((L['cx'] + R * math.cos(s), L['cy'] + R * math.sin(s)))
    return pts


def _ch14_winding_angle(L):
    """Change of the polar angle of a point that goes once around the loop (a different method from the film's quadrature)."""
    pts = _ch14_loop(L)
    total = 0.0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        total += math.atan2(x0 * y1 - y0 * x1, x0 * x1 + y0 * y1)
    return total


def numbers_ch14(fid, numbers):
    bad = []
    if fid == 'L28':   # outflow of the source = k Δθ (14.7, 14.8); circulation of the vortex = γ Δθ (chapter text below 14.9)
        k = gamma = 1.0
        if numbers['strength'] != 1 or abs(numbers['inside'] - 2 * math.pi) > 1e-12 or numbers['outside'] != 0:
            bad.append(f'strength or planned values: {numbers["strength"]}, {numbers["inside"]}, {numbers["outside"]}')
        items = [(m['loop'], m['value'], k, 2 * math.pi) for m in numbers['source_outflow']]
        items.append((numbers['beside_outflow']['loop'], numbers['beside_outflow']['value'], k, 0.0))
        want = {'large': 2 * math.pi, 'small': 2 * math.pi, 'irregular': 2 * math.pi, 'centred': 2 * math.pi, 'off_centre': 0.0}
        items += [(m['loop'], m['value'], gamma, want[m['name']]) for m in numbers['vortex_circulation']]
        for loop, film, strength, plan in items:
            mine = strength * _ch14_winding_angle(loop)
            if abs(film - mine) > 1e-6 or abs(mine - plan) > 1e-9:
                bad.append(f'loop {loop}: film {film}, check {mine}, plan {plan}')
        b = numbers['beside_outflow']
        L = b['loop']
        subtended = 2 * math.asin(L['r'] / math.hypot(L['cx'], L['cy']))   # inflow of a circle beside the source = k × angle it subtends
        # The film splits the flux by sign; the kink at the two sign changes makes the trapezoidal rule second order there.
        if abs(b['in'] - k * subtended) > 1e-4:
            bad.append(f'inflow beside the source: film {b["in"]}, check {k * subtended}')
        if len(numbers['vortex_circulation']) != 5:
            bad.append('vortex loops missing')
        return bad
    if fid == 'L29':   # central differences of the potentials (14.16) and (14.18), and the closed form (14.22)
        m, (x, y), d = 1.0, (2.0, 1.0), 1e-4
        def phi_pair(q, a, x, y):
            return q / (2 * math.pi) * math.log(math.hypot(x + a, y) / math.hypot(x - a, y))
        def phi_doublet(x, y):
            return m * x / (x * x + y * y)
        def grad(f):   # fourth-order central differences
            gx = (-f(x + 2 * d, y) + 8 * f(x + d, y) - 8 * f(x - d, y) + f(x - 2 * d, y)) / (12 * d)
            gy = (-f(x, y + 2 * d) + 8 * f(x, y + d) - 8 * f(x, y - d) + f(x, y - 2 * d)) / (12 * d)
            return gx, gy
        ud, vd = grad(phi_doublet)
        want = [0.032615, 0.008038, 0.002002, 0.000500]
        if numbers['half_separations'] != [0.4, 0.2, 0.1, 0.05] or numbers['m'] != 1 or numbers['probe'] != [2, 1]:
            bad.append(f'inputs {numbers["half_separations"]}, {numbers["m"]}, {numbers["probe"]}')
        for a, q, film, plan in zip(numbers['half_separations'], numbers['strengths'], numbers['errors'], want):
            if abs(q - math.pi * m / a) > 1e-9:
                bad.append(f'strength at a = {a}: film {q}, check {math.pi * m / a}')
            u, v = grad(lambda x, y: phi_pair(math.pi * m / a, a, x, y))
            mine = math.hypot(u - ud, v - vd) / math.hypot(ud, vd)
            closed = a * a / abs(complex(x, y) ** 2 - a * a)
            if abs(film - mine) > 1e-9 or abs(film - closed) > 1e-12 or round(mine, 6) != plan:
                bad.append(f'error at a = {a}: film {film}, differences {mine}, (14.22) {closed}, plan {plan}')
        return bad
    return ['no number check is written for this film']


# Chapter 13 films (L26, L27, X26): number checks.
def _ch13_rk4(f, p, dt, n):
    x, y = p
    for _ in range(n):
        k1 = f(x, y); k2 = f(x + dt / 2 * k1[0], y + dt / 2 * k1[1]); k3 = f(x + dt / 2 * k2[0], y + dt / 2 * k2[1]); k4 = f(x + dt * k3[0], y + dt * k3[1])
        x, y = x + dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), y + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
    return x, y


def _ch13_arm_rate(f, centre, direction, d=1e-4, dt=1e-3):
    """Turning rate of a short material line: carry its two ends with RK4 for a short time, then measure the angle."""
    (cx, cy), (ex, ey) = centre, direction
    a = _ch13_rk4(f, (cx - d * ex, cy - d * ey), dt / 10, 10)
    b = _ch13_rk4(f, (cx + d * ex, cy + d * ey), dt / 10, 10)
    turned = math.atan2(b[1] - a[1], b[0] - a[0]) - math.atan2(ey, ex)
    return ((turned + math.pi) % (2 * math.pi) - math.pi) / dt


def _ch13_curl(f, x, y, d=1e-5):
    return (f(x + d, y)[1] - f(x - d, y)[1]) / (2 * d) - (f(x, y + d)[0] - f(x, y - d)[0]) / (2 * d)


def _ch13_x26_omega(r, s, c=1.0, nu=0.05, age0=0.5, ideal=False):
    """Angular speed V_theta / r of the X26 flows at radius r and flow time s."""
    return c / (r * r) * (1.0 if ideal else 1 - math.exp(-r * r / (4 * nu * (age0 + s))))


def _ch13_x26_angle(r, s, ideal, n=2000):
    """Angle turned by a particle that stays at radius r, from flow time 0 to s: Simpson's rule in time."""
    if ideal:
        return s / (r * r)
    h = s / n
    return h / 3 * sum((1 if k in (0, n) else 4 if k % 2 else 2) * _ch13_x26_omega(r, k * h, ideal=False) for k in range(n + 1))


def _ch13_x26_velocity(x, y, s, nu=0.05, age0=0.5):
    """The Lamb-Oseen velocity of the film in Cartesian form."""
    r2 = x * x + y * y
    f = (1 - math.exp(-r2 / (4 * nu * (age0 + s)))) / r2
    return -f * y, f * x


def _ch13_x26_gamma(s, ideal, cx=0.5, R=1.5, m=4000):
    """Circulation of the material loop: Γ = ∮ r V_theta dθ in the loop label λ, periodic trapezoid rule.
    Each particle keeps its radius; its angle is θ0(λ) + A(r(λ), s), A from _ch13_x26_angle. dA/dr by central differences."""
    total, d = 0.0, 1e-5
    for k in range(m):
        lam = 2 * math.pi * k / m
        x, y, dx, dy = cx + R * math.cos(lam), R * math.sin(lam), -R * math.sin(lam), R * math.cos(lam)
        r = math.hypot(x, y)
        dr, dtheta0 = (x * dx + y * dy) / r, (x * dy - y * dx) / (r * r)
        dA = (_ch13_x26_angle(r + d, s, ideal, 200) - _ch13_x26_angle(r - d, s, ideal, 200)) / (2 * d)
        rv = 1.0 if ideal else 1 - math.exp(-r * r / (4 * 0.05 * (0.5 + s)))
        total += rv * (dtheta0 + dA * dr) * 2 * math.pi / m
    return total


def numbers_ch13(fid, numbers):
    bad = []

    def near(key, film, mine, want, tol=1e-6):
        film, mine, want = ([v] if not isinstance(v, list) else v for v in (film, mine, want))
        for a, b, c in zip(film, mine, want):
            if abs(a - b) > tol or abs(b - c) > max(tol, 5e-3 * abs(c)):
                bad.append(f'number {key}: film {film}, check {mine}, plan {want}')
                return

    if fid == 'L26':
        om0, c, U, h = 0.25, 1.0, 1.0, 0.5
        rigid = lambda x, y: (-om0 * y, om0 * x)
        vortex = lambda x, y: (-c * y / (x * x + y * y), c * x / (x * x + y * y))
        shear = lambda x, y: (U * (1 + y / h) / 2, 0.0)
        near('rigid_vorticity', numbers['rigid_vorticity'], _ch13_curl(rigid, 1.3, -0.4), 0.5, 1e-5)
        near('rigid_arm_rates', numbers['rigid_arm_rates'], [_ch13_arm_rate(rigid, (2, 0), (1, 0)), _ch13_arm_rate(rigid, (2, 0), (0, 1))], [0.25, 0.25], 1e-4)
        # free vortex: finite-difference curl at r = 1 and r = 2 (two directions), and (13.4) by differences of r F
        polar = lambda F, r, d=1e-5: ((r + d) * F(r + d) - (r - d) * F(r - d)) / (2 * d) / r
        mine = [_ch13_curl(vortex, 1, 0), _ch13_curl(vortex, 0, 2)]
        if max(abs(v) for v in mine + [polar(lambda r: c / r, 1), polar(lambda r: c / r, 2)]) > 1e-5 or max(map(abs, numbers['vortex_vorticity_r1_r2'])) > 1e-12:
            bad.append(f'free vortex vorticity: film {numbers["vortex_vorticity_r1_r2"]}, check {mine}, plan 0 for r > 0')
        near('vortex_speed_r1_r2', numbers['vortex_speed_r1_r2'], [math.hypot(*vortex(1, 0)), math.hypot(*vortex(0, 2))], [1, 0.5])
        near('vortex_arm_rates', numbers['vortex_arm_rates'], [_ch13_arm_rate(vortex, (2, 0), (1, 0)), _ch13_arm_rate(vortex, (2, 0), (0, 1))], [-0.25, 0.25], 1e-4)
        near('rigid polar (13.4)', [numbers['rigid_vorticity']], [polar(lambda r: om0 * r, 1.7)], [0.5], 1e-5)
        near('shear_vorticity', numbers['shear_vorticity'], _ch13_curl(shear, 0.3, 0.1), -1.0, 1e-5)
        near('shear_rotation', numbers['shear_rotation'], _ch13_curl(shear, 0.3, 0.1) / 2, -0.5, 1e-5)
        near('shear_arm_rates', numbers['shear_arm_rates'], [_ch13_arm_rate(shear, (0, 0), (0, 1)), _ch13_arm_rate(shear, (0, 0), (1, 0))], [-1.0, 0.0], 1e-3)
        near('path_speed', numbers['path_speed'], [math.hypot(*rigid(2, 0)), math.hypot(*vortex(2, 0)), shear(0, 0)[0]], [0.5, 0.5, 0.5])
        return bad
    if fid == 'L27':
        a, d = 0.5, 1e-6
        phi = lambda x, y: a * (x * x - y * y) / 2
        psi = lambda x, y: a * x * y
        grad = lambda f, x, y: ((f(x + d, y) - f(x - d, y)) / (2 * d), (f(x, y + d) - f(x, y - d)) / (2 * d))
        vx, vy = grad(phi, 1, 0.5)
        near('velocity', numbers['velocity'], [vx, vy], [0.5, -0.25], 1e-6)
        # slopes of the level curves from implicit differentiation of the finite-difference gradients
        gp, gs = grad(phi, 1, 0.5), grad(psi, 1, 0.5)
        near('slope_equipotential', numbers['slope_equipotential'], -gp[0] / gp[1], 2, 1e-5)
        near('slope_streamline', numbers['slope_streamline'], -gs[0] / gs[1], -0.5, 1e-5)
        near('slope_product', numbers['slope_product'], (-gp[0] / gp[1]) * (-gs[0] / gs[1]), -1, 1e-5)
        # (13.19): grad phi . grad psi = 0 at several points, and grad psi = (-V_y, V_x)
        for x, y in ((0.3, 0.9), (1.7, 0.2), (1, 0.5)):
            p1, p2 = grad(phi, x, y), grad(psi, x, y)
            if abs(p1[0] * p2[0] + p1[1] * p2[1]) > 1e-6 or abs(p2[0] + p1[1]) > 1e-6 or abs(p2[1] - p1[0]) > 1e-6:
                bad.append(f'(13.19) fails at ({x}, {y})')
        # flux: trapezoid quadrature of the inward speed on the top edge and the outward speed on the right edge
        n = 2000
        top = sum((-grad(phi, 2 * i / n, 1)[1] - grad(phi, 2 * (i + 1) / n, 1)[1]) / 2 * 2 / n for i in range(n))
        right = sum((grad(phi, 2, i / n)[0] + grad(phi, 2, (i + 1) / n)[0]) / 2 / n for i in range(n))
        near('flux_top', numbers['flux_top'], top, 1.0, 1e-6)
        near('flux_right', numbers['flux_right'], right, 1.0, 1e-6)
        # (13.20): dW/dzeta along x by finite differences equals V_x - i V_y
        W = lambda x, y: complex(phi(x, y), psi(x, y))
        dW = (W(1 + d, 0.5) - W(1 - d, 0.5)) / (2 * d)
        near('dW_dzeta', numbers['dW_dzeta'], [dW.real, dW.imag], [vx, -vy], 1e-6)
        # corner: the direction of phi = 0 from the walls, by bisection on the angle
        lo, hi = 0.01, 1.5
        for _ in range(60):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if phi(math.cos(mid), math.sin(mid)) > 0 else (lo, mid)
        near('corner_angle_deg', numbers['corner_angle_deg'], math.degrees(lo), 45, 1e-6)
        # the bent grid: angle between the images of small phi and psi steps, with complex arithmetic
        def angle(p, f=0.1875, s=0.25, e=1e-6):
            z = lambda w: 4 ** (1 - p) * w ** p + (2 * p - 1) / 4
            u, v = z(complex(f + e, s)) - z(complex(f, s)), z(complex(f, s + e)) - z(complex(f, s))
            return math.degrees(math.acos((u.real * v.real + u.imag * v.imag) / abs(u) / abs(v)))
        near('grid_angle_deg', numbers['grid_angle_deg'], [angle(p) for p in (1, 0.75, 0.5)], [90, 90, 90], 1e-3)
        z = 4 ** 0.5 * complex(phi(1, 0.5), psi(1, 0.5)) ** 0.5
        if abs(z - complex(1, 0.5)) > 1e-12:
            bad.append(f'p = 1/2 does not give W = a zeta^2 / 2: {z}')
        return bad
    if fid == 'X26':
        c, nu, age0, cx, R = 1.0, 0.05, 0.5, 0.5, 1.5
        if (numbers['c'], numbers['nu'], numbers['age0'], numbers['loop']['cx'], numbers['loop']['r']) != (c, nu, age0, cx, R):
            bad.append(f'X26 constants {numbers["c"]}, {numbers["nu"]}, {numbers["age0"]}, {numbers["loop"]}')
        near('gamma_free_vortex', numbers['gamma_free_vortex'], _ch13_x26_gamma(0, True), 2 * math.pi, 1e-9)
        # markers: each particle keeps its radius; its angle comes from quadrature in time, not from RK4 steps in x and y
        n = numbers['markers']
        for p in numbers['probes']:
            lam = 2 * math.pi * p['i'] / n
            x, y = cx + R * math.cos(lam), R * math.sin(lam)
            r, a0 = math.hypot(x, y), math.atan2(y, x)
            for kind in ('ideal', 'viscous'):
                a = a0 + _ch13_x26_angle(r, numbers['flow_end'], kind == 'ideal')
                if math.hypot(p[kind][0] - r * math.cos(a), p[kind][1] - r * math.sin(a)) > 1e-5:
                    bad.append(f'X26 marker {p["i"]} ({kind}): film {p[kind]}, check {(r * math.cos(a), r * math.sin(a))}')
        # circulation of the material loop by the Lagrangian form, against the film's Simpson sums on the polygon
        for s, gi, gv in zip(numbers['times'], numbers['gamma_ideal'], numbers['gamma_viscous']):
            near(f'gamma_ideal at {s} s', gi, _ch13_x26_gamma(s, True), 2 * math.pi, 1e-5)
            mine = _ch13_x26_gamma(s, False)
            if abs(gv - mine) > 1e-3:
                bad.append(f'number gamma_viscous at {s} s: film {gv}, check {mine}')
        if [round(g, 2) for g in numbers['gamma_viscous']] != [6.28, 5.09, 3.86, 3.07]:
            bad.append(f'gamma_viscous {numbers["gamma_viscous"]}, plan 6.28 falling to 3.07')
        # centred circles: closed form 2πc (1 − exp(−r²/(4ν(t0 + s))))
        for case in numbers['circle_test']:
            want = 2 * math.pi * c * (1 - math.exp(-case['r'] ** 2 / (4 * nu * (age0 + case['s']))))
            if abs(case['value'] - want) > 1e-4:   # the polygon of 900 points is inscribed in the circle
                bad.append(f'X26 circle r = {case["r"]}: film {case["value"]}, closed form {want}')
        near('core_radius', numbers['core_radius'], [math.sqrt(4 * nu * age0), math.sqrt(4 * nu * (age0 + 15))], [0.3162, 1.7607], 1e-9)
        # Lamb-Oseen from memory: substitute it into the equations. Vorticity by finite differences of the velocity,
        # then ω_t + u ω_x + v ω_y − ν ∇²ω = 0, div V = 0, ω = c/(2ν(t0 + s)) exp(−r²/(4ν(t0 + s))), and the azimuthal
        # momentum equation ∂V/∂t = ν (V'' + V'/r − V/r²).
        h = 1e-4
        def omega(x, y, s):
            return ((_ch13_x26_velocity(x + h, y, s)[1] - _ch13_x26_velocity(x - h, y, s)[1]) - (_ch13_x26_velocity(x, y + h, s)[0] - _ch13_x26_velocity(x, y - h, s)[0])) / (2 * h)
        for x, y in ((0.3, 0.1), (0.5, -0.6), (1.1, 0.9)):
            for s in (0.0, 4.0, 14.0):
                age = age0 + s
                k, kt = 0.05 * math.sqrt(4 * nu * age), 0.02 * age
                u, v = _ch13_x26_velocity(x, y, s)
                w = omega(x, y, s)
                # fourth-order central differences: f' = (8(f1 − f−1) − (f2 − f−2)) / 12k, f'' = (16(f1 + f−1) − (f2 + f−2) − 30 f0) / 12k²
                gx = [omega(x + j * k, y, s) for j in (-2, -1, 1, 2)]
                gy = [omega(x, y + j * k, s) for j in (-2, -1, 1, 2)]
                gt = [omega(x, y, s + j * kt) for j in (-2, -1, 1, 2)]
                first = lambda g, step: (8 * (g[2] - g[1]) - (g[3] - g[0])) / (12 * step)
                second = lambda g, step: (16 * (g[2] + g[1]) - (g[3] + g[0]) - 30 * w) / (12 * step * step)
                wt, wx, wy, lap = first(gt, kt), first(gx, k), first(gy, k), second(gx, k) + second(gy, k)
                scale = abs(wt) + math.hypot(u, v) * math.hypot(wx, wy) + nu * abs(lap)
                closed = c / (2 * nu * age) * math.exp(-(x * x + y * y) / (4 * nu * age))
                div = ((_ch13_x26_velocity(x + h, y, s)[0] - _ch13_x26_velocity(x - h, y, s)[0]) + (_ch13_x26_velocity(x, y + h, s)[1] - _ch13_x26_velocity(x, y - h, s)[1])) / (2 * h)
                if abs(wt + u * wx + v * wy - nu * lap) > 1e-4 * scale + 1e-6 or abs(w - closed) > 1e-4 * max(1, closed) or abs(div) > 1e-5:
                    bad.append(f'X26 Lamb-Oseen residual at ({x}, {y}, {s}): {wt + u * wx + v * wy - nu * lap:.2e}, ω {w:.5f} vs {closed:.5f}, div {div:.1e}')
        for r in (0.4, 1.0, 1.7):
            for s in (1.0, 9.0):
                V = lambda r, s: c / r * (1 - math.exp(-r * r / (4 * nu * (age0 + s))))
                d = 1e-3
                res = (V(r, s + d) - V(r, s - d)) / (2 * d) - nu * ((V(r + d, s) - 2 * V(r, s) + V(r - d, s)) / d ** 2 + (V(r + d, s) - V(r - d, s)) / (2 * d * r) - V(r, s) / r ** 2)
                if abs(res) > 1e-5:
                    bad.append(f'X26 azimuthal momentum residual {res:.2e} at r = {r}, s = {s}')
        return bad
    return ['no number check is written for this film']


# Chapter 15 films (L31): number checks.
_ch15_U = 10.0


_ch15_R = 0.1


_ch15_RHO = 1.2


def _ch15_gamma(beta):
    return 4 * math.pi * _ch15_U * _ch15_R * beta


def _ch15_velocity(beta, r, theta):
    """(V_r, V_θ) in m/s from (15.9)."""
    g = _ch15_gamma(beta)
    return (_ch15_U * (1 - _ch15_R ** 2 / r ** 2) * math.cos(theta),
            -_ch15_U * (1 + _ch15_R ** 2 / r ** 2) * math.sin(theta) + g / (2 * math.pi * r))


def _ch15_bisect(f, lo, hi, n=200):
    flo = f(lo)
    for _ in range(n):
        mid = (lo + hi) / 2
        fm = f(mid)
        if (fm > 0) == (flo > 0):
            lo, flo = mid, fm
        else:
            hi = mid
    return (lo + hi) / 2


def _ch15_psi_polar(beta, x, y):
    """ψ/(UR) from (15.8) in polar form: (s − 1/s) sin θ − 2β ln s, s = r/_ch15_R, with x, y in units of _ch15_R."""
    s, th = math.hypot(x, y), math.atan2(y, x)
    return (s - 1 / s) * math.sin(th) - 2 * beta * math.log(s)


def numbers_ch15(fid, numbers):
    if fid != 'L31':
        return ['no number check is written for this film']
    bad = []
    if (numbers['U'], numbers['R'], numbers['rho']) != (10, 0.1, 1.2):
        bad.append(f'inputs {numbers["_ch15_U"]}, {numbers["_ch15_R"]}, {numbers["rho"]}')
    if abs(numbers['gamma_per_beta'] - _ch15_gamma(1)) > 1e-12 or abs(numbers['running']['gamma'] - 6.283185) > 1e-6:
        bad.append(f'circulation: film {numbers["running"]["gamma"]}, chapter 6.283185')

    # (15.10): the zeros of V_θ on the wall by bisection (not by the arcsine of the film), planned 30°, 150° and 90°.
    plan = {0: (0.0, 180.0), 0.5: (30.0, 150.0), 1: (90.0, 90.0)}
    for item in numbers['surface_stagnation']:
        b = item['beta']
        vt = lambda th: _ch15_velocity(b, _ch15_R, th)[1]
        if b < 1:
            mine = (_ch15_bisect(vt, -0.3, math.pi / 2 - 1e-9 if b > 0 else 0.3), _ch15_bisect(lambda th: -vt(th), math.pi / 2 + 1e-9, math.pi + 0.3))
            mine = tuple(math.degrees(v) for v in mine)
        else:   # β = 1: V_θ has a double zero at the shoulder, so find the minimum of |V_θ| on a fine grid instead
            th = min((i * math.pi / 40000 for i in range(40001)), key=lambda t: abs(vt(t)))
            mine = (math.degrees(th), math.degrees(th))
        for film, m, want in zip(item['angles_deg'], mine, plan[b]):
            if abs(film - m) > (2e-3 if b == 1 else 1e-9) or abs(film - want) > 1e-9:
                bad.append(f'surface angle at beta {b}: film {film}, check {m}, plan {want}')
    x, y = numbers['stagnation_point_m']
    vr, vt = _ch15_velocity(0.5, math.hypot(x, y), math.atan2(y, x))
    if abs(x - 0.08660) > 5e-6 or abs(y - 0.05) > 1e-12 or math.hypot(vr, vt) > 1e-9:
        bad.append(f'stagnation point {x}, {y}: speed {math.hypot(vr, vt)}')

    # (15.11): the zero of V_θ(r, π/2) at β = 1.5 by bisection, and ψ at that point by quadrature of −V_θ dr (ψ = 0 on the wall).
    e = numbers['exterior']
    root = _ch15_bisect(lambda r: _ch15_velocity(1.5, r, math.pi / 2)[1], 1.0001 * _ch15_R, 20 * _ch15_R)
    n = 4000
    h = (root - _ch15_R) / n
    simpson = sum((1 if i in (0, n) else 4 if i % 2 else 2) * -_ch15_velocity(1.5, _ch15_R + i * h, math.pi / 2)[1] for i in range(n + 1)) * h / 3 / (_ch15_U * _ch15_R)
    if (abs(e['r_over_R'] - root / _ch15_R) > 1e-9 or round(root / _ch15_R, 6) != 2.618034 or abs(e['r_m'] - 0.261803) > 5e-7
            or abs(e['psi_over_UR'] - simpson) > 1e-9 or round(simpson, 6) != -0.651203):
        bad.append(f'exterior point: film {e}, bisection {root / _ch15_R}, quadrature of psi {simpson}')
    if abs(e['psi_over_UR'] - _ch15_psi_polar(1.5, 0, e['r_over_R'])) > 1e-12:
        bad.append('psi at the exterior point differs from (15.8)')

    # Wall speeds, pressure from Bernoulli (15.4) with the wall speed from (15.9), and the force by midpoint quadrature of (15.6).
    ws, wp, lift = numbers['wall_speeds_mps'], numbers['wall_pressure'], numbers['lift']
    top, bottom = _ch15_velocity(0.5, _ch15_R, math.pi / 2)[1], _ch15_velocity(0.5, _ch15_R, 1.5 * math.pi)[1]
    if abs(ws['top'] - top) > 1e-9 or abs(ws['bottom'] - bottom) > 1e-9 or (round(top, 6), round(bottom, 6)) != (-10, 30):
        bad.append(f'wall speeds: film {ws}, check {top}, {bottom}, chapter -10 and +30')
    dyn = _ch15_RHO * _ch15_U ** 2 / 2
    p_top, p_bottom = (_ch15_U ** 2 - top ** 2) * _ch15_RHO / 2, (_ch15_U ** 2 - bottom ** 2) * _ch15_RHO / 2
    if abs(wp['pa_top'] - p_top) > 1e-9 or abs(wp['pa_bottom'] - p_bottom) > 1e-9 or abs(wp['cp_top'] - p_top / dyn) > 1e-12 or abs(wp['cp_bottom'] - p_bottom / dyn) > 1e-12 \
            or (round(p_top, 6), round(p_bottom, 6)) != (0, -480):
        bad.append(f'pressure at the shoulders: film {wp}, check {p_top}, {p_bottom}, chapter 0 and -480 Pa')
    m = 720
    fx = fy = 0.0
    for i in range(m):
        th = 2 * math.pi * (i + 0.5) / m
        vr, vt = _ch15_velocity(0.5, _ch15_R, th)
        p = _ch15_RHO / 2 * (_ch15_U ** 2 - vr ** 2 - vt ** 2)
        fx += -p * math.cos(th) * _ch15_R * 2 * math.pi / m
        fy += -p * math.sin(th) * _ch15_R * 2 * math.pi / m
    g = _ch15_gamma(0.5)
    if abs(fx) > 1e-9 or abs(fy - lift['force_N_per_m']) > 1e-9 or abs(fy + _ch15_RHO * _ch15_U * g) > 1e-9 or round(fy, 2) != -75.40:
        bad.append(f'lift: film {lift["force_N_per_m"]}, quadrature {fy}, -rho _ch15_U Gamma {-_ch15_RHO * _ch15_U * g}, drag {fx}')
    if abs(lift['cl'] - fy / (_ch15_RHO * _ch15_U ** 2 * _ch15_R)) > 1e-9:
        bad.append(f'lift coefficient {lift["cl"]}')
    # Reversing the circulation reverses the lift, and zero circulation gives zero lift (the two tests of the chapter).
    for beta, want in ((-0.5, -fy), (0.0, 0.0)):
        total = 0.0
        for i in range(m):
            th = 2 * math.pi * (i + 0.5) / m
            vr, vt = _ch15_velocity(beta, _ch15_R, th)
            total += -_ch15_RHO / 2 * (_ch15_U ** 2 - vr ** 2 - vt ** 2) * math.sin(th) * _ch15_R * 2 * math.pi / m
        if abs(total - want) > 1e-9:
            bad.append(f'lift at beta {beta}: {total}, want {want}')

    # The film's velocity against central differences of ψ from the polar form of (15.8): u = ∂ψ/∂y, v = −∂ψ/∂x (15.1).
    d = 1e-5
    for s in numbers['velocity_samples']:
        b, x, y = s['beta'], s['x'], s['y']
        u = (_ch15_psi_polar(b, x, y + d) - _ch15_psi_polar(b, x, y - d)) / (2 * d)
        v = -(_ch15_psi_polar(b, x + d, y) - _ch15_psi_polar(b, x - d, y)) / (2 * d)
        if abs(u - s['uv'][0]) > 1e-8 or abs(v - s['uv'][1]) > 1e-8:
            bad.append(f'velocity at beta {b}, ({x}, {y}): film {s["uv"]}, differences of psi {u}, {v}')

    # Points of the film's separatrix: on the level ψ_s of (15.8), and the saddle point has zero velocity.
    sp = numbers['separatrix_points']
    worst = max(abs(_ch15_psi_polar(1.5, x, y) - sp['level']) for x, y in sp['points'])
    if worst > 1e-8 or abs(sp['level'] - simpson) > 1e-9 or len(sp['points']) < 20:
        bad.append(f'separatrix points: worst level error {worst}, level {sp["level"]}, {len(sp["points"])} points')
    rs = e['r_over_R']
    u = (_ch15_psi_polar(1.5, 0, rs + d) - _ch15_psi_polar(1.5, 0, rs - d)) / (2 * d)
    v = -(_ch15_psi_polar(1.5, d, rs) - _ch15_psi_polar(1.5, -d, rs)) / (2 * d)
    if math.hypot(u, v) > 1e-7:
        bad.append(f'velocity at the exterior stagnation point: {u}, {v}')
    return bad


# Chapter 16 films (L32, X32): number checks.
def _ch16_ch16_topfer(step, end=14.0):
    """Toepfer scaling, one integration and no shooting (a different method from the film).
    Integrate g''' + g g''/2 = 0 with g(0) = g'(0) = 0, g''(0) = 1 by the explicit midpoint (second-order) rule.
    If g'(inf) = lam, then F(eta) = c g(c eta) with c = lam^(-1/2) solves the Blasius problem and F''(0) = lam^(-3/2)."""
    y = [0.0, 0.0, 1.0]
    rows = [(0.0, 0.0, 0.0)]                      # z, g, g'
    rate = lambda v: (v[1], v[2], -0.5 * v[0] * v[2])
    for i in range(round(end / step)):
        k1 = rate(y)
        mid = [a + step / 2 * b for a, b in zip(y, k1)]
        y = [a + step * b for a, b in zip(y, rate(mid))]
        rows.append(((i + 1) * step, y[0], y[1]))
    return y[1], rows


def _ch16_ch16_blasius(step):
    """F''(0), F'(eta), F(eta), from Toepfer scaling at one step size."""
    lam, rows = _ch16_ch16_topfer(step)
    c = lam ** -0.5
    def at(eta, k):                               # k = 1: g, k = 2: g'
        z = c * eta / step
        i = int(z)
        return rows[i][k] + (rows[i + 1][k] - rows[i][k]) * (z - i)
    return lam ** -1.5, (lambda eta: c * c * at(eta, 2)), (lambda eta: c * at(eta, 1))


def _ch16_ch16_fine():
    """Richardson extrapolation of two midpoint runs: all values to about 1e-9."""
    a1, f1, g1 = _ch16_ch16_blasius(2e-3)
    a2, f2, g2 = _ch16_ch16_blasius(1e-3)
    rich = lambda u, v: (4 * v - u) / 3
    a = rich(a1, a2)
    fprime = lambda eta: rich(f1(eta), f2(eta))
    fvalue = lambda eta: rich(g1(eta), g2(eta))
    return a, fprime, fvalue


def numbers_ch16(fid, numbers):
    if fid == 'X32':
        return _ch16_ch16_check_x32(numbers)
    if fid != 'L32':
        return ['no number check is written for this film']
    bad = []
    a, fprime, fvalue = _ch16_ch16_fine()
    # F''(0): Toepfer scaling against the film's shooting. Chapter 16 (#similarity) gives 0.332057336; the plan gives 0.332057.
    if abs(numbers['wall_slope'] - a) > 5e-8:
        bad.append(f'wall_slope: film {numbers["wall_slope"]}, check {a}')
    if abs(numbers['wall_slope'] - 0.332057336) > 5e-9 or round(numbers['wall_slope'], 6) != 0.332057:
        bad.append(f'wall_slope {numbers["wall_slope"]}, chapter 16 0.332057336, plan 0.332057')
    # A: the film integrates 1 - F' along the shot. Here: A is the limit of eta - F(eta), which uses F and not F'.
    eta_far = 9.0
    A = eta_far - fvalue(eta_far)
    if abs(numbers['displacement_integral'] - A) > 5e-7 or round(numbers['displacement_integral'], 5) != 1.72079:
        bad.append(f'A: film {numbers["displacement_integral"]}, check {A}, plan 1.72079')
    if abs(numbers['displacement_integral'] - 1.7207887) > 2e-6:
        bad.append(f'A {numbers["displacement_integral"]}, chapter 16 1.7207887 (trapezoid)')
    # B: Simpson quadrature of F'(1 - F') on the scaled solution, and the chapter's identity B = 2 F''(0).
    n, top = 4000, 9.0
    h = top / n
    simpson = sum((1 if i in (0, n) else 4 if i % 2 else 2) * fprime(i * h) * (1 - fprime(i * h)) for i in range(n + 1)) * h / 3
    if abs(numbers['momentum_integral'] - simpson) > 5e-7:
        bad.append(f'B: film {numbers["momentum_integral"]}, Simpson check {simpson}')
    if abs(numbers['momentum_integral'] - 2 * a) > 5e-7 or round(numbers['momentum_integral'], 6) != 0.664115:
        bad.append(f'B: film {numbers["momentum_integral"]}, 2 F\'\'(0) = {2 * a}, plan 0.664115')
    # eta99: bisection on the scaled solution. Chapter 16 gives 4.909997.
    lo, hi = 3.0, 7.0
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if fprime(mid) < 0.99 else (lo, mid)
    eta99 = (lo + hi) / 2
    if abs(numbers['eta99'] - eta99) > 1e-6 or abs(numbers['eta99'] - 4.909997) > 2e-5:
        bad.append(f'eta99: film {numbers["eta99"]}, check {eta99}, chapter 4.909997')
    # Stations, scales and thicknesses of the running plate (U = 10 m/s, nu = mu / rho = 1.8e-5 / 1.2 m^2/s, chapter 16).
    U, mu, rho = 10.0, 1.8e-5, 1.2
    nu = mu / rho
    xs = [0.125, 0.25, 0.5]
    if numbers['stations_m'] != xs:
        bad.append(f'stations {numbers["stations_m"]}')
    for x, scale, delta in zip(xs, numbers['scale_mm'], numbers['delta99_mm']):
        s = 1000 * math.exp(0.5 * math.log(nu * x / U))
        if abs(scale - s) > 1e-9 or abs(delta - eta99 * s) > 5e-5:
            bad.append(f'x = {x}: film scale {scale}, delta99 {delta}; check {s}, {eta99 * s}')
    if abs(numbers['delta99_mm'][2] - 4.2522) > 5e-4:
        bad.append(f'delta99 at 0.5 m {numbers["delta99_mm"][2]}, chapter 16 4.2522 mm')
    # Four times the distance, two times the thickness: invert F' on the scaled solution for four speed fractions.
    def invert(f):
        lo, hi = 0.0, 8.0
        for _ in range(60):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if fprime(mid) < f else (lo, mid)
        return (lo + hi) / 2
    if numbers['distance_ratio'] != 4:
        bad.append(f'distance ratio {numbers["distance_ratio"]}')
    for f, ratio in zip((0.25, 0.5, 0.75, 0.99), numbers['thickness_ratio']):
        mine = invert(f) * math.sqrt(nu * xs[2] / U) / (invert(f) * math.sqrt(nu * xs[0] / U))
        if abs(ratio - 2) > 1e-9 or abs(mine - 2) > 1e-9:
            bad.append(f'thickness ratio at {f} U: film {ratio}, check {mine}, plan 2')
    # Wall stress: the chapter's form (16.8), tau = rho U^2 a / sqrt(Re_x), against the film's mu U a / sqrt(nu x / U).
    for x, tau in zip(xs, numbers['wall_stress_pa']):
        mine = rho * U * U * a / math.sqrt(U * x / nu)
        if abs(tau - mine) > 1e-7:
            bad.append(f'wall stress at {x} m: film {tau}, check {mine}')
    if abs(numbers['wall_stress_pa'][2] - 0.06902) > 5e-6:
        bad.append(f'wall stress at 0.5 m {numbers["wall_stress_pa"][2]}, chapter 16 0.06902 Pa')
    if abs(numbers['thin_ratio_at_re_100'] - eta99 / 10) > 1e-5:
        bad.append(f'thin-layer ratio {numbers["thin_ratio_at_re_100"]}, check {eta99 / 10}')
    return bad


def _ch16_ch16_p(e, lam):
    """The profile as a polynomial (it extends beyond eta = 1, so finite differences at eta = 1 are allowed)."""
    return 2 * e - 2 * e ** 3 + e ** 4 + lam / 6 * e * (1 - e) ** 3


def _ch16_ch16_d1(f, x, h=1e-4):
    return (f(x + h) - f(x - h)) / (2 * h)


def _ch16_ch16_d2(f, x, h=1e-3):
    return (f(x + h) - 2 * f(x) + f(x - h)) / (h * h)


def _ch16_ch16_check_x32(numbers):
    bad = []
    # 1. Wall slope: a finite difference of the profile, not the closed form 2 + lam/6 that the film uses.
    for lam, slope in zip(numbers['lambda'], numbers['wall_slope']):
        mine = _ch16_ch16_d1(lambda e: _ch16_ch16_p(e, lam), 0.0, 1e-4)
        if abs(slope - mine) > 1e-6 or abs(slope - (2 + lam / 6)) > 1e-12:
            bad.append(f'wall slope at lambda {lam}: film {slope}, finite difference {mine}')
    # 2. Where the finite-difference slope is zero: bisection on lambda. The plan says -12.
    lo, hi = -30.0, 0.0
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if _ch16_ch16_d1(lambda e: _ch16_ch16_p(e, mid), 0.0) < 0 else (lo, mid)
    root = (lo + hi) / 2
    if abs(numbers['separation_lambda'] - root) > 1e-6 or abs(root + 12) > 1e-6:
        bad.append(f'separation lambda: film {numbers["separation_lambda"]}, check {root}, plan -12')
    # 3. The profile joins the outer flow smoothly, and its curvature at the wall is -lambda.
    for lam in (0, -6, -12, -24):
        f = lambda e: _ch16_ch16_p(e, lam)
        if abs(f(0)) > 1e-12 or abs(f(1) - 1) > 1e-12 or abs(_ch16_ch16_d1(f, 1.0)) > 1e-6 or abs(_ch16_ch16_d2(f, 1.0)) > 1e-4:
            bad.append(f'profile at lambda {lam}: f(0) {f(0)}, f(1) {f(1)}, f\'(1) {_ch16_ch16_d1(f, 1.0)}, f\'\'(1) {_ch16_ch16_d2(f, 1.0)}')
        if abs(_ch16_ch16_d2(f, 0.0) + lam) > 1e-4:
            bad.append(f'curvature at the wall at lambda {lam}: {_ch16_ch16_d2(f, 0.0)}, expected {-lam}')
    # 4. Chapter 16 (16.15): mu V_x,yy(x, 0) = dp_e/dx = -rho U U'. The chapter's example is U = 10 m/s, U' = -5 1/s (60 Pa/m).
    U, dU, nu, rho, delta = 10.0, -5.0, 1.5e-5, 1.2, 1.0e-3
    lam = delta ** 2 * dU / nu
    u_yy = U / delta ** 2 * _ch16_ch16_d2(lambda e: _ch16_ch16_p(e, lam), 0.0)
    gradient = -rho * U * dU
    if abs(rho * nu * u_yy - gradient) > 1e-3 * abs(gradient) or abs(gradient - 60) > 1e-9:
        bad.append(f'(16.15): mu u_yy = {rho * nu * u_yy}, dp/dx = {gradient} (chapter 60 Pa/m)')
    # 5. The reversed flow at lambda = -24: golden-section search of the minimum, and the zero by bisection.
    f = lambda e: _ch16_ch16_p(e, -24)
    a, b, g = 0.0, 0.2, (math.sqrt(5) - 1) / 2
    for _ in range(100):
        c, d = b - g * (b - a), a + g * (b - a)
        a, b = (a, d) if f(c) < f(d) else (c, b)
    e_min = (a + b) / 2
    lo, hi = 0.05, 1.0
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if f(mid) < 0 else (lo, mid)
    zero = (lo + hi) / 2
    dip = numbers['reverse_dip_at_minus_24']
    if abs(dip['eta'] - e_min) > 1e-5 or abs(dip['u'] - f(e_min)) > 1e-7 or abs(numbers['zero_height_at_minus_24'] - zero) > 1e-7:
        bad.append(f'reverse flow at -24: film {dip}, zero {numbers["zero_height_at_minus_24"]}; check eta {e_min}, u {f(e_min)}, zero {zero}')
    # 6. Parcel speeds along two streamlines. Here the stream function is the Simpson quadrature of the profile
    #    (the film uses the closed-form integral) and eta on the streamline is found by Newton steps (the film bisects).
    def phi(e, lam, n=400):
        top = min(e, 1.0)
        h = top / n
        inside = h / 3 * sum((1 if i in (0, n) else 4 if i % 2 else 2) * _ch16_ch16_p(i * h, lam) for i in range(n + 1))
        return inside + max(0.0, e - 1.0)
    lam_at, outer_at, thick_at = (lambda x: -12 * x), (lambda x: 1 - 0.2 * x), (lambda x: math.sqrt(x))
    def speed(psi, x):
        lam = lam_at(x)
        c = psi / (outer_at(x) * thick_at(x))
        top = phi(1.0, lam)
        if c >= top:
            return outer_at(x)
        e = 0.5
        for _ in range(100):                      # Newton steps on phi(e) = c, where phi' = the profile
            step = (phi(e, lam) - c) / max(_ch16_ch16_p(e, lam), 1e-6)
            e = min(1.0, max(1e-6, e - step))
            if abs(step) < 1e-12:
                break
        if abs(phi(e, lam) - c) > 1e-9:
            raise ValueError(f'Newton did not converge at x = {x}')
        return outer_at(x) * _ch16_ch16_p(e, lam)
    x_a = 0.15
    got = numbers['parcel_speed_start_and_separation']
    for name, eta0 in (('outer', 1.05), ('wall', 0.05)):
        psi = outer_at(x_a) * thick_at(x_a) * phi(eta0, lam_at(x_a))
        mine = [speed(psi, x_a), speed(psi, 1.0)]
        if any(abs(g - m) > 1e-5 for g, m in zip(got[name], mine)):
            bad.append(f'{name} parcel speeds: film {got[name]}, check {mine}')
        if abs(mine[0] - (1.0 if eta0 >= 1 else _ch16_ch16_p(eta0, lam_at(x_a))) * outer_at(x_a)) > 1e-5:
            bad.append(f'{name} parcel speed at the start {mine[0]} differs from U f(eta0)')
    if numbers['parcel_start_eta'] != [1.05, 0.05]:
        bad.append(f'parcel start heights {numbers["parcel_start_eta"]}')
    return bad


def numbers_batch_a(fid, numbers):
    """Phase 3 batch A. Each check uses a different method from the film."""
    bad = []
    if fid == 'L01':
        vals = [46.2, 47.9, 47.0, 46.9, 47.2, 46.6, 47.0, 46.7, 46.9]
        if numbers.get('critical') != vals or round(sum(vals) / 9, 1) != 46.9:
            bad.append(f'critical Reynolds numbers {numbers.get("critical")}')
        if numbers.get('band') != [40, 47] or numbers.get('shows_strouhal'):
            bad.append('the band must be 40 to 47, with no Strouhal number on screen')
        if any(k in numbers for k in ('strouhal', 'st', 'St')):
            bad.append('a Strouhal number is stored')
        for sample in numbers['push']:
            sigma = (sample['re'] - 46.5) / 80
            a, dt = sample['a0'], 1e-3
            for _ in range(int(round((sample['t'] - sample['t0']) / dt))):
                a += dt * sigma * a   # Euler, not the film's exponential
            if abs(a - sample['a']) > 2e-3:
                bad.append(f'push at Re {sample["re"]}: film {sample["a"]}, Euler {a}')
            if sample['re'] < 46.5 and not sample['a'] < sample['a0'] * 0.2:
                bad.append('the push at Re 26 does not die')
            if sample['re'] > 46.5 and not sample['a'] > sample['a0'] * 2:
                bad.append('the push at Re 60 does not grow')
        return bad
    if fid == 'L02':
        def mid(ts, n=80):
            s = 0.5
            for k in range(1, n + 1):
                s += (2 / math.pi) * ((-1) ** k) / k * math.sin(k * math.pi / 2) * math.exp(-k * k * math.pi * math.pi * ts)
            return s
        lo, hi = 0.2, 0.8
        for _ in range(60):
            mid_t = (lo + hi) / 2
            lo, hi = (mid_t, hi) if mid(mid_t) < 0.495 else (lo, mid_t)
        tstar = (lo + hi) / 2
        water, air = tstar * 1e-6 / 8.567e-7, tstar * 1e-6 / 1.5689e-5
        if abs(numbers['tstar'] - tstar) > 2e-4 or round(tstar, 4) != 0.4911:
            bad.append(f't*: film {numbers["tstar"]}, series {tstar}')
        if abs(numbers['water_s'] - water) > 5e-4 or abs(numbers['air_s'] - air) > 5e-5:
            bad.append(f'times: film {numbers["water_s"]}, {numbers["air_s"]}; series {water}, {air}')
        if round(water, 3) != 0.573 or abs(air - 0.0313) > 5e-5:
            bad.append(f'plan rounding {water}, {air}')
        return bad
    if fid == 'L04':
        for height, shown in zip((1, 1e-3, 0), numbers['differences']):
            mine = 1000 * 9.81 * height / 2
            if abs(shown - mine) > 1e-9:
                bad.append(f'pressure difference at {height} m: film {shown}, wedge {mine}')
        if [round(v, 3) for v in numbers['differences'][:2]] != [4905, 4.905]:
            bad.append(f'displayed differences {numbers["differences"]}')
        return bad
    if fid == 'L09':
        mdot = 1000 * math.pi * 0.01 ** 2 / 4 * 10
        fx = mdot * 10 * (math.cos(math.radians(60)) - 1)
        fy = mdot * 10 * math.sin(math.radians(60))
        mag, back = math.hypot(fx, fy), 2 * mdot * 10
        got = numbers['force_60']
        if any(abs(a - b) > 1e-9 for a, b in zip(got, (fx, fy, mag))) or abs(numbers['force_180'] - back) > 1e-9:
            bad.append(f'vane force: film {got}, {numbers["force_180"]}; momentum ({fx}, {fy}, {mag}), {back}')
        if [round(v, 3) for v in (*got, numbers['force_180'])] != [-3.927, 6.802, 7.854, 15.708]:
            bad.append('the plan rounding of the vane force')
        return bad
    if fid == 'L10':
        # Opposing faces of a uniform stress cancel. A constant gradient does not.
        side = 0.02
        uniform = 5000 * side * side - 5000 * side * side
        gradient = 2000 * side * side * side / (1000 * side ** 3)
        if abs(numbers['net_force_uniform'] - uniform) > 1e-12 or abs(numbers['acceleration'] - gradient) > 1e-12:
            bad.append(f'element: film force {numbers["net_force_uniform"]}, acceleration {numbers["acceleration"]}')
        if numbers['gradient'] != 2000 or numbers['rho'] != 1000 or numbers['acceleration'] != 2:
            bad.append('the chapter gradient is 2000 Pa/m and the acceleration is 2 m/s²')
        return bad
    if fid == 'L11':
        omega, radius = 10, 0.1
        speed, inward = omega * radius, -(omega ** 2) * radius
        if abs(numbers['speed'] - speed) > 1e-12 or abs(numbers['acceleration'] - inward) > 1e-12:
            bad.append(f'circle: film {numbers["speed"]}, {numbers["acceleration"]}; check {speed}, {inward}')
        if numbers['omega'] != 10 or numbers['radius'] != 0.1:
            bad.append('the vessel wall is 10 rad/s at 0.1 m')
        return bad
    if fid == 'L12':
        U, H2, H1, mu2, mu1 = 0.06, 0.001, 0.002, 0.02, 0.1
        tau = U / (H2 / mu2 + H1 / mu1)
        interface = tau * H2 / mu2
        if any(abs(a - b) > 1e-9 for a, b in zip(
                (numbers['stress'], numbers['interface'], numbers['slope_lower'], numbers['slope_upper']),
                (tau, interface, tau / mu2, tau / mu1))):
            bad.append(f'interface: film {numbers["stress"]}, {numbers["interface"]}, {numbers["slope_lower"]}, {numbers["slope_upper"]}')
        if [round(v, 6) for v in (tau, interface, tau / mu2, tau / mu1)] != [0.857143, 0.042857, 42.857143, 8.571429]:
            bad.append('the plan rounding of the interface')
        return bad
    if fid == 'L13':
        def speed(eta, pi):
            return (1 + eta) / 2 + pi * (1 - eta * eta)
        # Trapezoid of the profile, against the film's closed integral.
        def flow(pi, n=400):
            step = 2 / n
            total = 0.5 * (speed(-1, pi) + speed(1, pi))
            for i in range(1, n):
                total += speed(-1 + i * step, pi)
            return total * step
        if abs(numbers['max_at_half'] - speed(0.5, 0.5)) > 1e-12 or abs(speed(0.5, 0.5) - 1.125) > 1e-12:
            bad.append(f'maximum {numbers["max_at_half"]}')
        wall = lambda pi: 0.5 + 2 * pi
        if abs(wall(numbers['reversal_pi']) ) > 1e-12 or numbers['reversal_pi'] != -0.25:
            bad.append(f'reversal at {numbers["reversal_pi"]}')
        if abs(numbers['net_flow_zero'] - 0) > 1e-12 or abs(flow(-0.75)) > 1e-3:
            bad.append(f'net flow {numbers["net_flow_zero"]}, trapezoid {flow(-0.75)}')
        return bad
    if fid == 'L14':
        mu, rho, K = 8.537e-4, 996.556, -1000
        def laminar(D):
            R = D / 2
            # Trapezoid of Q = ∫ 2π r V dr, V = Vmax (1 - (r/R)^2), Vmax = -K R^2 / (4 mu).
            n, vmax = 800, -K * R * R / (4 * mu)
            step = R / n
            q = sum(2 * math.pi * (i + 0.5) * step * vmax * (1 - ((i + 0.5) / n) ** 2) * step for i in range(n))
            vavg = q / (math.pi * R * R)
            return q * 60000, vavg, vavg * D / (mu / rho)
        shown = {0.001: 0.0017, 0.002: 0.028, 0.004: 0.44, 0.008: 7.1}
        for D, label in shown.items():
            q, _, re = laminar(D)
            if abs(numbers['laminar_L_per_min'][str(D)] - q) > 0.002 * max(q, 1e-6):
                bad.append(f'laminar {D}: film {numbers["laminar_L_per_min"][str(D)]}, integral {q}')
            if round(q, 4 if D == 0.001 else 3 if D == 0.002 else 2 if D == 0.004 else 1) != label:
                bad.append(f'plan rounding at {D}: {q}')
        if round(laminar(0.004)[2]) != 2735:
            bad.append(f'Re at 4 mm {laminar(0.004)[2]}')
        # Blasius iteration, a fixed-point loop rather than the film's direct substitution.
        D, V = 0.008, 0.5
        for _ in range(40):
            re = V * D / (mu / rho)
            cf = 0.0791 * re ** -0.25
            V = math.sqrt(1000 * D / (2 * cf * rho))
        q = V * math.pi * (D / 2) ** 2 * 60000
        if abs(numbers['turbulent_8mm_L_per_min'] - q) > 0.02 or abs(round(q, 1) - 2.0) > 0.05:
            bad.append(f'turbulent 8 mm: film {numbers["turbulent_8mm_L_per_min"]}, iteration {q}')
        if numbers.get('four_mm_laminar_certain'):
            bad.append('4 mm laminar flow is not certain')
        return bad
    return ['no number check is written for this film']


def check_numbers(fid, numbers):
    """Calculate the planned numbers again, with a different method where that is possible."""
    if fid in BATCH_A:
        return numbers_batch_a(fid, numbers)
    if fid in ('L32', 'X32'):
        return numbers_ch16(fid, numbers)
    if fid in ('L31',):
        return numbers_ch15(fid, numbers)
    if fid in ('L26', 'L27', 'X26'):
        return numbers_ch13(fid, numbers)
    if fid in ('L28', 'L29'):
        return numbers_ch14(fid, numbers)
    if fid in ('L20',):
        return numbers_ch10(fid, numbers)
    if fid in ('L25',):
        return numbers_ch12(fid, numbers)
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
            for label in page.evaluate('i => __lineHits(i)', fid):
                # Every film in the run fails on a crossed label. The only skip is a named label, not a film.
                if (fid, label) in LINE_EXEMPT:
                    continue
                key = (fid, w, bool(large), label)
                if key in LINE_SEEN:
                    continue
                LINE_SEEN.add(key)
                LINE_FLAGS.append({'id': fid, 'width': w, 'large': bool(large), 't': t, 'label': label})
                problems.add(f'a line crosses the label {label!r}')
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
        if fid == 'L32' and not page.evaluate("() => { window.__frame('L32', 20); return window.__plateInk(); }"):
            fail(f'plate profile curves are not drawn (picture {w} px{", large text" if large else ""})')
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


def check_print_lines(page, fid, fail):
    """The same line-on-label test as the live picture, on the print canvas."""
    for label in page.evaluate('i => __lineHits(i, "print")', fid):
        if (fid, label) in LINE_EXEMPT:
            continue
        key = (fid, 'print', label)
        if key not in LINE_SEEN:
            LINE_SEEN.add(key)
            LINE_FLAGS.append({'id': fid, 'width': 640, 'large': False, 't': 'print', 'label': label})
        fail(f'print: a line crosses the label {label!r}')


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
    check_print_lines(page, fid, fail)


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


# A line through a label fails the run for every film the checker covers. There is no film list and no batch list.
# A named label may be exempt, with the reason on that label alone.
LINE_EXEMPT = {
    ('L22', 'ρ'): 'highlight rectangle drawn around the symbol, not a stroke through the letter',
}
LINE_FLAGS = []
LINE_SEEN = set()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--phase', choices=('pilot', '2', '3', 'all'), default='pilot',
                        help='pilot: L05 and L22. 2: the pilot and the 16 films of phase 2. 3: phase 2 plus batch A. all: the 38 films of the map')
    parser.add_argument('--only', help='comma-separated film IDs: check only these films of the phase (a partial run)')
    parser.add_argument('--font', help='use this font on the pictures, to test the layout on other systems')
    parser.add_argument('--skip-flash', action='store_true', help='do not run the flash test (it seek-renders every frame of every film)')
    parser.add_argument('--flash-fps', default='25', help='comma-separated frame rates for the flash test (default 25; the evidence run uses 25,60)')
    parser.add_argument('--flash-log', help='folder: write flash_<ID>_<width>_<theme>_<fps>.txt and flash_summary.txt there')
    args = parser.parse_args()
    flash_rows = []
    LINE_FLAGS.clear()
    LINE_SEEN.clear()
    plans = parse_plan()
    failures = []
    phases = {'pilot': PILOT, '2': PHASE2, '3': PHASE3}
    if len(plans) != 38 or any(not p['beats'] for p in plans.values()):
        failures.append(f'plan: {len(plans)} films were read, expected 38')
    wanted = {k: v for k, v in plans.items() if args.phase == 'all' or k in phases[args.phase]}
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
                try:
                    found = page.evaluate(PAGE_STATE)
                except PlaywrightError as error:
                    failures.append(f'{where}: script error: {error}')
                    page.context.close()
                    continue
                # A film of the map that is outside this run (a later phase, or not in --only) is checked by that run.
                found['films'] = [f for f in found['films'] if f[0] in wanted or f[0] not in plans]
                if sorted(map(tuple, found['films'])) != sorted((k, v['section']) for k, v in films.items()):
                    failures.append(f'{where}: films {found["films"]}, expected {sorted((k, v["section"]) for k, v in films.items())}')
                if found['raw'] or found['overflow']:
                    failures.append(f'{where}: raw TeX {found["raw"]}, horizontal overflow {found["overflow"]}')
                present = {k: v for k, v in films.items() if k in dict(found['films'])}
                for fid, plan in present.items():
                    fail = lambda message, f=fid: failures.append(f'{where}, {f}: {message}')
                    try:
                        check_playback(page, fid, fail)
                        check_controls(page, fid, fail)
                        check_film(page, fid, plan, fail)
                        if not args.font:   # the print picture is drawn at load, before the test font
                            check_print(page, fid, plan, fail)
                        else:
                            check_print_lines(page, fid, fail)
                    except PlaywrightError as error:
                        failures.append(f'{where}, {fid}: script error: {error}')
                page.context.close()
                if not present:
                    continue
                page = open_page(path, width, where + ', reduced motion', reduced_motion='reduce')
                for fid, plan in present.items():
                    try:
                        check_stills(page, fid, plan, lambda message, f=fid: failures.append(f'{where}, {f}: {message}'))
                        if not args.font:
                            check_print(page, fid, plan, lambda message, f=fid: failures.append(f'{where}, {f}, reduced motion: {message}'))
                    except PlaywrightError as error:
                        failures.append(f'{where}, {fid}: script error: {error}')
                page.context.close()
                for theme in () if args.skip_flash or args.font else ('light', 'dark'):
                    page = open_page(path, width, f'{where}, flash, {theme}', "localStorage.setItem('book-light', '%s')" % str(theme == 'light').lower())
                    for fid in present:
                        for fps in map(int, args.flash_fps.split(',')):
                            try:
                                r = page.evaluate(FLASH, [fid, fps])
                            except PlaywrightError as error:
                                failures.append(f'{where}, {fid}: script error: {error}')
                                continue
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
                    try:
                        check_pair(page, fid, lambda message, f=fid: failures.append(f'{where}, {f}: {message}'))
                    except PlaywrightError as error:
                        failures.append(f'{where}, {fid}: script error: {error}')
                    page.context.close()
            # The plan designs for a picture of 278 px. A 312 px window gives that width.
            for fid, plan in films.items():
                where = f'{path.name[:10]} with a 278 px picture'
                page = open_page(path, 312, where)
                try:
                    if page.locator(f'#film-{fid}').count():
                        check_film(page, fid, plan, lambda message, f=fid: failures.append(f'{where}, {f}: {message}'))
                except PlaywrightError as error:
                    failures.append(f'{where}, {fid}: script error: {error}')
                page.context.close()
            print(f'{path.name[:10]}: checked, films {sorted(films) or "none"}')
        browser.close()

    if args.flash_log and flash_rows:
        lines = ['film width theme fps | worst window % | at s | whole picture % | at s']
        lines += [f'{f} {w} {th} {fps} | {100 * r["worst"]:.2f} | {r["at"]:.2f} | {100 * r["whole"]:.2f} | {r["wholeAt"]:.2f}' for f, w, th, fps, r in sorted(flash_rows, key=lambda x: x[:4])]
        (Path(args.flash_log) / 'flash_summary.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    flagged = sorted({item['id'] for item in LINE_FLAGS})
    if LINE_FLAGS:
        print('Line-on-label failures:')
        for item in LINE_FLAGS:
            text = item['label'].encode('ascii', 'backslashreplace').decode()
            if item['t'] == 'print':
                print(f"  {item['id']} print picture: {text}")
            else:
                print(f"  {item['id']} at {item['width']} px{', large text' if item['large'] else ''}, {item['t']} s: {text}")
        print('Flagged films:', ', '.join(flagged))
    else:
        print('Line-on-label check: no label is crossed.')
    failures = list(dict.fromkeys(failures))
    for line in failures:
        print('FAIL', line.encode('ascii', 'backslashreplace').decode())
    print(f'Films ({args.phase}{", only " + args.only if args.only else ""}): {", ".join(wanted)}. ' + (f'FAILED, {len(failures)} problems.' if failures else 'All checks passed.'))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
