/* Film L28, chapter 14: what a loop measures around a source and around a free vortex (14.7 to 14.9). */
(() => {
  'use strict';
  const TAU = 2 * Math.PI;
  const K = 1, GAMMA = 1;                    // m^2/s: unit strength, the running values of the chapter (q = Γ = 2π)
  // (14.8) and (14.9): velocity (u, v) of the source and of the vortex at (x, y), in m/s.
  const source = (x, y) => { const r2 = x * x + y * y; return [K * x / r2, K * y / r2]; };
  const vortex = (x, y) => { const r2 = x * x + y * y; return [-GAMMA * y / r2, GAMMA * x / r2]; };

  // A loop: centre (cx, cy), radius R(s) = r (1 + a3 cos(3s + 0.7) + a2 sin 2s), s from 0 to 2π (counterclockwise).
  const point = (L, s) => {
    const R = L.r * (1 + L.a3 * Math.cos(3 * s + 0.7) + L.a2 * Math.sin(2 * s));
    const dR = L.r * (-3 * L.a3 * Math.sin(3 * s + 0.7) + 2 * L.a2 * Math.cos(2 * s));
    const c = Math.cos(s), n = Math.sin(s);
    return { x: L.cx + R * c, y: L.cy + R * n, dx: dR * c - R * n, dy: dR * n + R * c };   // position and dz/ds
  };
  // Quadrature along the drawn loop (trapezoidal rule in s, exact to rounding for a smooth closed loop away from the centre):
  // outflow = ∮ (u dy − v dx), circulation = ∮ (u dx + v dy), loop length = ∮ |dz|.
  const N = 512;
  function measure(L, field) {
    let out = 0, inflow = 0, circulation = 0, length = 0, nearest = Infinity;
    for (let i = 0; i < N; i++) {
      const p = point(L, TAU * i / N), [u, v] = field(p.x, p.y), ds = TAU / N, flux = (u * p.dy - v * p.dx) * ds;
      out += Math.max(0, flux); inflow += Math.max(0, -flux); circulation += (u * p.dx + v * p.dy) * ds;
      length += Math.hypot(p.dx, p.dy) * ds; nearest = Math.min(nearest, Math.hypot(p.x, p.y));
    }
    return { outflow: out - inflow, out, in: inflow, circulation, length, nearest };
  }
  const circle = (cx, cy, r) => ({ cx, cy, r, a3: 0, a2: 0 });
  const LOOPS = {
    small_source: circle(0, 0, 0.5), large_source: circle(0, 0, 1.25), beside: circle(1.0, 0.75, 0.42),
    large: circle(0, 0, 1.3), small: circle(0, 0, 0.35), irregular: { cx: 0.1, cy: -0.05, r: 0.9, a3: 0.25, a2: 0.12 },
    centred: circle(0, 0, 0.55), off_centre: circle(1.2, 0, 0.55),
  };
  const mix = (A, B, u) => Object.fromEntries(Object.keys(A).map(k => [k, A[k] + (B[k] - A[k]) * u]));
  const at = (L, f) => ({ loop: L, ...measure(L, f) });
  const numbers = {
    strength: K, inside: TAU, outside: 0,
    source_outflow: [at(LOOPS.small_source, source), at(LOOPS.large_source, source)].map(m => ({ loop: m.loop, value: m.outflow })),
    beside_outflow: { loop: LOOPS.beside, value: measure(LOOPS.beside, source).outflow, in: measure(LOOPS.beside, source).in },
    vortex_circulation: ['large', 'small', 'irregular', 'centred', 'off_centre'].map(k => ({ name: k, loop: LOOPS[k], value: measure(LOOPS[k], vortex).circulation })),
  };

  const SLOW = 0.3;            // the dots move at 0.3 of the true speed; the speed ratio between radii is exact
  const R0 = 0.12, RMAX = 1.85, EXCLUDED = 0.08;   // m: dots start at R0; the centre disc of radius 0.08 m is excluded
  const fmt = (v, d = 3) => { const s = (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d); return s.replace('-', '−'); };

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow, hash, lerp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16, EXT = 1.85;
    const S = narrow ? Math.min((w - 2 * pad) / (2 * EXT), 0.6 * h / (2 * EXT)) : Math.min(h - 40, 0.5 * w - 40) / (2 * EXT);   // px per m
    const fx = narrow ? w / 2 : pad + 8 + EXT * S, fy = narrow ? fs * 1.9 + EXT * S : h / 2 + 6;
    const X = x => fx + x * S, Y = y => fy - y * S;
    const isSource = t < 27, kind = isSource ? 1 - smooth(25.6, 26.6, t) : smooth(27, 28, t);
    const field = isSource ? source : vortex;

    /* streamlines: rays for the source, circles for the vortex */
    faded(ctx, 0.5 * kind, () => {
      if (isSource) for (let j = 0; j < 16; j++) { const a = TAU * j / 16; line(ctx, [[X(EXCLUDED * Math.cos(a)), Y(EXCLUDED * Math.sin(a))], [X(EXT * Math.cos(a)), Y(EXT * Math.sin(a))]], theme.line, 1); }
      else for (const r of [0.3, 0.6, 0.9, 1.2, 1.5, 1.8]) { ctx.beginPath(); ctx.arc(fx, fy, r * S, 0, TAU); ctx.strokeStyle = theme.line; ctx.lineWidth = 1; ctx.stroke(); }
    });

    /* dots that move with the flow: closed forms, r² = R0² + 2 k SLOW τ (source) and θ = θ0 + SLOW γ τ / r² (vortex) */
    faded(ctx, 0.85 * kind, () => {
      ctx.fillStyle = theme.dye;
      const dot = (x, y, a) => faded(ctx, a, () => { ctx.beginPath(); ctx.arc(X(x), Y(y), narrow ? 2.2 : 2.8, 0, TAU); ctx.fill(); });
      if (isSource) {
        const rays = narrow ? 10 : 14, per = 3, T = (RMAX * RMAX - R0 * R0) / (2 * K * SLOW);
        for (let j = 0; j < rays; j++) for (let i = 0; i < per; i++) {
          const a = TAU * (j + 0.5) / rays, tau = ((t + T * (i + hash(j)) / per) % T + T) % T, r = Math.sqrt(R0 * R0 + 2 * K * SLOW * tau);
          dot(r * Math.cos(a), r * Math.sin(a), smooth(R0, R0 + 0.1, r) * (1 - smooth(RMAX - 0.15, RMAX, r)));
        }
      } else {
        for (const [r, n] of [[0.35, 3], [0.6, 4], [0.9, 6], [1.2, 7], [1.55, 9], [1.8, 10]]) for (let i = 0; i < n; i++) {
          const a = TAU * (i + hash(r * 10)) / n + SLOW * GAMMA * (t - 27) / (r * r);
          dot(r * Math.cos(a), r * Math.sin(a), 1);
        }
      }
    });

    /* the excluded centre */
    ctx.beginPath(); ctx.arc(fx, fy, EXCLUDED * S, 0, TAU); ctx.fillStyle = theme.panel; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.stroke();
    faded(ctx, kind, () => {
      if (isSource) { line(ctx, [[fx - 4, fy], [fx + 4, fy]], theme.ink, 2); line(ctx, [[fx, fy - 4], [fx, fy + 4]], theme.ink, 2); }
      else { ctx.beginPath(); ctx.arc(fx, fy, 2.5, 0, TAU); ctx.fillStyle = theme.ink; ctx.fill(); }
    });

    /* the loop of each moment */
    let L, show;
    if (t < 12.6) { L = circle(0, 0, lerp(0.5, 1.25, smooth(5, 10, t))); show = smooth(1.5, 2.5, t) * (1 - smooth(12, 12.6, t)); }
    else if (t < 27) { L = LOOPS.beside; show = smooth(13.4, 14.4, t) * (1 - smooth(25.4, 26.2, t)); }
    else if (t < 42) {
      L = mix(LOOPS.large, LOOPS.small, smooth(31.5, 33.5, t));
      if (t > 35) L = mix(LOOPS.small, LOOPS.irregular, smooth(35.5, 37.5, t));
      show = smooth(28.2, 29.2, t);
    } else { L = mix(mix(LOOPS.irregular, LOOPS.centred, smooth(42, 43.5, t)), LOOPS.off_centre, smooth(44.5, 50, t)); show = 1; }
    const m = measure(L, field), cuts = m.nearest < EXCLUDED;
    faded(ctx, show, () => {
      const pts = Array.from({ length: 181 }, (_, i) => { const p = point(L, TAU * i / 180); return [X(p.x), Y(p.y)]; });
      line(ctx, pts, theme.ink, 2.5);
      // arrows: the normal part of the velocity (source) or the tangential part (vortex), 0.2 m per m/s, at most 0.4 m
      const count = narrow ? 12 : 16;
      for (let i = 0; i < count; i++) {
        const p = point(L, TAU * (i + 0.5) / count), [u, v] = field(p.x, p.y), d = Math.hypot(p.dx, p.dy), tx = p.dx / d, ty = p.dy / d;
        const along = isSource ? u * ty - v * tx : u * tx + v * ty, dir = isSource ? [ty, -tx] : [tx, ty];
        const len = Math.sign(along) * Math.min(0.4, 0.2 * Math.abs(along));
        if (Math.abs(len) * S < 3) continue;
        const x0 = isSource && len < 0 ? p.x - dir[0] * len : p.x, y0 = isSource && len < 0 ? p.y - dir[1] * len : p.y;
        arrow(ctx, X(x0), Y(y0), X(x0 + dir[0] * len), Y(y0 + dir[1] * len), isSource ? theme.dye : theme.eddy, 2, narrow ? 6 : 8);
      }
    });
    // beat 2: where the fluid enters and leaves the loop beside the source
    faded(ctx, during(14.6, 25.8, t), () => {
      const c = Math.hypot(L.cx, L.cy), ux = L.cx / c, uy = L.cy / c, gap = L.r + 0.55, side = 0.32;
      text('in', X(L.cx - ux * gap - uy * side), Y(L.cy - uy * gap + ux * side), { align: 'center', bold: true, plate: true });
      text('out', X(L.cx + ux * gap - uy * side), Y(L.cy + uy * gap + ux * side), { align: 'center', bold: true });
    });

    /* readings */
    const step = narrow ? fs * 1.45 : fs * 1.9, x0 = narrow ? pad : Math.max(0.55 * w, fx + EXT * S + 24);
    const y0 = narrow ? fy + EXT * S + fs * 1.2 : 0.17 * h;
    const title = isSource ? 'Source at the centre' : 'Vortex at the centre';
    faded(ctx, kind, () => {
      text(title, narrow ? pad : x0, narrow ? fs * 1.3 : y0 - step, { bold: true });
      text(isSource ? 'Unit strength: k = 1 m²/s' : 'Unit strength: γ = 1 m²/s, Γ = 2π', x0, y0, { color: theme.muted });
    });
    const rows = [];
    if (t < 12.6) rows.push([`speed on the loop ${fmt(K / L.r, 2)} m/s`, show], [`loop length ${fmt(m.length, 2)} m`, show]);
    else if (t < 27) rows.push([`flow in ${fmt(m.in)} m²/s`, show], [`flow out ${fmt(m.out)} m²/s`, show]);
    else if (t < 42) rows.push([`loop length ${fmt(m.length, 2)} m`, show], ['curl = 0 at every point r > 0', show]);
    else rows.push([`loop centre ${fmt(Math.hypot(L.cx, L.cy), 2)} m from the vortex`, 1], [t < 50.6 ? 'curl = 0 at every point r > 0' : 'all the vorticity is at the centre', 1 - during(50.2, 51, t, 0.4)]);
    rows.forEach(([s, a], i) => faded(ctx, a, () => text(s, x0, y0 + step * (1 + i))));
    const value = isSource ? m.outflow : m.circulation;
    faded(ctx, show * kind, () => {
      text(isSource ? 'outflow through the loop' : 'circulation around the loop', x0, y0 + step * 3.2, { color: theme.muted });
      const agrees = Math.abs(value - TAU) < 5e-4 ? ' = 2π' : Math.abs(value) < 5e-4 ? ': zero' : '';
      text(cuts ? '— (the loop cuts the centre)' : `${fmt(value)} m²/s${agrees}`, x0, y0 + step * 3.2 + fs * 1.9, { px: cuts ? fs : fs * 1.5, bold: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L28', section: 'vortex', title: 'What a loop measures around a point',
    question: 'How can a flow have circulation but no rotation at the points around its centre?',
    label: 'Exact', seconds: 54, numbers, draw,
    beats: [
      { from: 0, to: 12, still: 11, caption: 'A source sends fluid out. Each loop around it measures the same outflow.' },
      { from: 12, to: 26, still: 22, caption: 'A loop beside the source measures zero. What enters on one side leaves on the other.' },
      { from: 26, to: 42, still: 40, caption: 'A vortex does the same for circulation. Every loop around the centre gives one value, at any size.' },
      { from: 42, to: 54, still: 54, caption: 'Move the loop off the centre. The value jumps to zero. All the vorticity is at that one point.' },
    ],
    notes: [
      'The velocities are exact: the source of (14.8) with k = 1 m²/s, so q = 2π m²/s by (14.7), and the free vortex of (14.9) with γ = 1 m²/s, so Γ = 2π m²/s. Both have unit strength.',
      'The meter is computed in the film: it integrates the outflow (u dy − v dx) or the circulation (u dx + v dy) along the drawn loop, counterclockwise, by the trapezoidal rule at 512 points. It shows 2π for every loop that encloses the centre and 0 for every loop that does not, as the chapter states (the circulation is γ times the change of angle around the loop).',
      'The centre is excluded from the flow: there the velocity is infinite. While the moving loop cuts the small disc of radius 0.08 m around the centre, the meter shows a dash, because the integral is not defined for a loop through the centre.',
      'The arrows on the loop show the normal part of the velocity (source) or the tangential part (vortex), 0.2 m of picture per m/s, cut at 0.4 m near the centre. The dots move at 0.3 of the true speed; their speeds at different radii keep the exact ratio 1/r. The loop shapes are chosen for the picture.',
    ],
  });
})();

/* Film L29, chapter 14: a source and a sink at fixed moment become a doublet (14.16 to 14.22). */
(() => {
  'use strict';
  const TAU = 2 * Math.PI, M = 1;              // m^3/s: the running doublet of the chapter, m = qa/π
  const PROBE = [2, 1];                        // m: the point of the chapter's error test
  // Superposition of a source +q at (−a, 0) and a sink −q at (+a, 0), each from (14.8): velocity (u, v) in m/s.
  const pair = (q, a, x, y) => {
    const k = q / TAU, r1 = (x + a) ** 2 + y * y, r2 = (x - a) ** 2 + y * y;
    return [k * ((x + a) / r1 - (x - a) / r2), k * (y / r1 - y / r2)];
  };
  // The doublet (14.19): V_x = m (y² − x²)/r⁴, V_y = −2 m x y / r⁴.
  const doublet = (x, y) => { const r4 = (x * x + y * y) ** 2; return [M * (y * y - x * x) / r4, -2 * M * x * y / r4]; };
  const error = a => {   // relative velocity error of the pair at fixed moment, at the probe point
    const [u, v] = pair(Math.PI * M / a, a, ...PROBE), [ud, vd] = doublet(...PROBE);
    return Math.hypot(u - ud, v - vd) / Math.hypot(ud, vd);
  };
  const HALF = [0.4, 0.2, 0.1, 0.05];          // m: the half-separations of the chapter
  const numbers = { m: M, probe: PROBE, half_separations: HALF, strengths: HALF.map(a => Math.PI * M / a), errors: HALF.map(error) };
  const Q1 = Math.PI * M / 0.4;                // beats 1 and 2: q = 7.854 m²/s
  const RADII = [0.2, 0.35, 0.6, 1, 1.6, 2.6]; // m: the doublet circles of (14.20) whose ψ levels are drawn
  const ROWS = [39, 41.5, 44, 46.5];           // film times at which the rows of beat 4 appear
  const fmt = (v, d) => v.toFixed(d).replace('-', '−');

  // Half-separation a and source strength q at film time t.
  function state(t, smooth) {
    if (t < 22.6) { const a = 0.4 * (1 - smooth(11, 19, t)); return { a, q: Q1 }; }
    if (t < 38) { const a = 0.8 * (0.05 / 0.8) ** smooth(24.5, 35, t); return { a, q: Math.PI * M / a }; }
    const n = smooth(40.5, 41.3, t) + smooth(43, 43.8, t) + smooth(45.5, 46.3, t), a = 0.4 / 2 ** n;
    return { a, q: Math.PI * M / a };
  }

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16, EX = 2.6, EY = 1.6;
    const S = narrow ? Math.min((w - 2 * pad) / (2 * EX), 0.42 * h / (2 * EY)) : Math.min((0.58 * w - 2 * pad) / (2 * EX), (h - 40) / (2 * EY));
    const fx = narrow ? w / 2 : pad + EX * S, fy = narrow ? fs * 2.2 + EY * S : h / 2 + 4;
    const X = x => fx + x * S, Y = y => fy - y * S;
    const { a, q } = state(t, smooth);
    const scene = (1 - during(22.2, 23.2, t, 0.4)) * (1 - during(37.6, 38.4, t, 0.3));   // fades at the two resets
    const strength = t < 22.6 ? smooth(0.002, 0.08, a) : 1;                          // beat 2: the flow fades to nothing

    faded(ctx, scene, () => {
      ctx.save(); ctx.beginPath(); ctx.rect(X(-EX), Y(EY), 2 * EX * S, 2 * EY * S); ctx.clip();
      // Beats 3 and 4: the doublet circles of (14.20), dashed
      faded(ctx, t > 23 ? smooth(29, 31, t) : 0, () => {
        for (const R of RADII) for (const side of [1, -1]) { ctx.beginPath(); ctx.arc(X(0), Y(side * R), R * S, 0, TAU); ctx.setLineDash([5, 5]); ctx.strokeStyle = theme.muted; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]); }
      });
      // Streamlines of the pair: the levels ψ = m/(2R) of the doublet circles. The pair's ψ = (q/2π)(θ₋ − θ₊) is constant
      // where the angle that the source and the sink subtend is α = 2πψ/q: a circle arc through both points (inscribed angle).
      faded(ctx, strength, () => {
        line(ctx, [[X(-EX), Y(0)], [X(EX), Y(0)]], theme.dye, 2);
        if (a > 1e-4) for (const R of RADII) {
          const alpha = TAU * (M / (2 * R)) / (t < 22.6 ? Q1 : q);
          if (alpha >= Math.PI) continue;
          const yc = a / Math.tan(alpha), rad = a / Math.sin(alpha);
          for (const side of [1, -1]) {
            const pts = [];
            for (let i = 0; i <= 240; i++) {
              const s = TAU * i / 240, x = rad * Math.cos(s), y = yc + rad * Math.sin(s);
              if (y >= 0) pts.push([X(x), Y(side * y)]); else if (pts.length) { line(ctx, pts, theme.dye, 2); pts.length = 0; }
            }
            if (pts.length) line(ctx, pts, theme.dye, 2);
          }
        }
      });
      // velocity arrows on a grid: 0.25 m of picture per m/s, at most 0.35 m
      const step = narrow ? 0.8 : 0.55;
      for (let gx = -4; gx <= 4; gx++) for (let gy = -2; gy <= 2; gy++) {
        const x = gx * step, y = gy * step * (narrow ? 0.75 : 1.1);
        if (Math.abs(x) > EX - 0.2 || Math.abs(y) > EY - 0.15 || Math.hypot(Math.abs(x) - a, y) < 0.3 || Math.hypot(x, y) < 0.3) continue;
        const [u, v] = pair(t < 22.6 ? Q1 : q, a, x, y), sp = Math.hypot(u, v);
        if (sp * 0.25 * S < 2) continue;
        const len = Math.min(0.35, 0.25 * sp) / sp;
        arrow(ctx, X(x), Y(y), X(x + u * len), Y(y + v * len), theme.eddy, 1.5, narrow ? 5 : 7);
      }
      ctx.restore();
      // the source and the sink
      for (const [sx, plus] of [[-a, true], [a, false]]) {
        ctx.beginPath(); ctx.arc(X(sx), Y(0), 6, 0, TAU); ctx.fillStyle = theme.panel; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.stroke();
        line(ctx, [[X(sx) - 3.5, Y(0)], [X(sx) + 3.5, Y(0)]], theme.ink, 2);
        if (plus) line(ctx, [[X(sx), Y(0) - 3.5], [X(sx), Y(0) + 3.5]], theme.ink, 2);
      }
      faded(ctx, 1 - smooth(10.5, 11.5, t), () => {
        text('source +q', X(-a) - 12, Y(0) + fs * 0.35, { align: 'right', bold: true, plate: true });
        text('sink −q', X(a) + 12, Y(0) + fs * 0.35, { align: 'left', bold: true, plate: true });
      });
      // the probe point (2, 1): the name sits off the streamline, with a leader that stops short of the words
      faded(ctx, smooth(23.5, 24.5, t), () => {
        ctx.fillStyle = theme.ink; ctx.fillRect(X(PROBE[0]) - 4, Y(PROBE[1]) - 4, 8, 8);
        const lx = X(PROBE[0]) - fs * 1.2, ly = Y(PROBE[1]) + fs * 1.7;
        line(ctx, [[X(PROBE[0]) - 6, Y(PROBE[1]) + 6], [lx + fs * 0.4, ly - fs * 0.85]], theme.muted, 1);
        text('(2, 1)', lx, ly, { align: 'right', bold: true, plate: true });
      });
    });

    /* readings */
    const x0 = narrow ? pad : X(EX) + 24, rs = narrow ? fs * 1.45 : fs * 1.7;
    let y = narrow ? fy + EY * S + fs * 1.3 : 0.1 * h;
    const fixed = t >= 22.6;
    const longHead = 'Fixed moment: m = qa/π = 1 m³/s';
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const headRoom = (narrow ? w - pad : w - pad) - x0;
    const splitHead = fixed && ctx.measureText(longHead).width > headRoom - 4;
    const extra = splitHead ? rs * 0.95 : 0;
    faded(ctx, 1 - during(22.2, 23.2, t, 0.4), () => {
      if (splitHead) {
        text('Fixed moment', x0, y, { bold: true });
        text('m = qa/π = 1 m³/s', x0, y + extra, { bold: true });
      } else text(fixed ? longHead : t < 10.5 ? 'A source and a sink' : 'Fixed strength q', x0, y, { bold: true });
      text(`a = ${fmt(a, 3)} m (half the distance)`, x0, y + rs + extra);
      text(`q = ${fmt(fixed ? q : Q1, 3)} m²/s`, x0, y + 2 * rs + extra);
      text(`moment 2aq = ${fmt(2 * a * (fixed ? q : Q1), 3)} m³/s`, x0, y + 3 * rs + extra);
      const [u, v] = pair(fixed ? q : Q1, a, ...PROBE);
      faded(ctx, smooth(11, 12, t), () => text(`speed at (2, 1): ${fmt(Math.hypot(u, v), 3)} m/s`, x0, y + 4 * rs + extra));
    });
    faded(ctx, during(30.5, 37.8, t, 0.4), () => text('dashed: doublet circles (14.20)', x0, y + 5.2 * rs + extra, { color: theme.muted }));
    faded(ctx, during(19.5, 22.2, t, 0.4), () => text('the flow has gone', x0, y + 5.2 * rs + extra, { bold: true }));
    // Beat 4: the error meter, |V_pair − V_doublet| / |V_doublet| at (2, 1)
    faded(ctx, smooth(38.4, 39, t), () => {
      const top = y + 5.2 * rs + extra, width = narrow ? w - 2 * pad : w - pad - x0;
      text(`error at (2, 1) now: ${fmt(error(a), 6)}`, x0, top, { bold: true });
      ROWS.forEach((at, i) => faded(ctx, smooth(at - 0.4, at, t), () => {
        const yy = top + rs * (1.15 + i), e = numbers.errors[i];
        text(`a = ${fmt(HALF[i], 2)} m: ${fmt(e, 6)}`, x0, yy);
        if (i) text(`÷ ${fmt(numbers.errors[i - 1] / e, 2)}`, x0 + width, yy, { align: 'right', color: theme.muted });
      }));
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L29', section: 'doublet-limit', title: 'How a source and a sink make a doublet',
    question: 'What remains when a source and a sink meet?',
    label: 'Exact', seconds: 48, numbers, draw,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'Fluid leaves the source and goes into the sink.' },
      { from: 10, to: 22, still: 17, caption: 'Move them together with fixed strength. They cancel, and the flow disappears.' },
      { from: 22, to: 38, still: 36, caption: 'Now increase the strength as the distance falls. The product stays fixed, and a flow remains.' },
      { from: 38, to: 48, still: 48, caption: 'This limit is the doublet. Each time the distance halves, the error falls by about four times.' },
    ],
    notes: [
      'The velocities are exact: the sum of a source +q at (−a, 0) and a sink −q at (+a, 0), each from (14.8), whose potential is (14.16), and the doublet (14.18) and (14.19) with m = 1 m³/s.',
      'In the second part q stays 7.854 m²/s while a falls to zero, so the moment 2aq falls to zero and the flow vanishes. In the third part q = π m / a, so the moment stays 2π m³/s (m = qa/π = 1 m³/s), as in the chapter.',
      'The error is the relative velocity error |V_pair − V_doublet| / |V_doublet| at the point (2, 1) m, computed in the film for a = 0.4, 0.2, 0.1 and 0.05 m: 0.032615, 0.008038, 0.002002 and 0.000500 (section "Finite separation", equation 14.22: a² / |z² − a²|).',
      'The solid lines are streamlines of the pair at the stream-function levels of the dashed doublet circles (14.20). A level of the pair is the set of points where the source and the sink subtend one fixed angle, which is a circle arc through both points. The arrows show the velocity, 0.25 m of picture per m/s, cut at 0.35 m. The grid of arrows and the drawn levels are chosen for the picture.',
    ],
  });
})();
