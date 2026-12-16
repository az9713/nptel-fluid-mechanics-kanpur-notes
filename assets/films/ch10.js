/* Film L20, chapter 10: when a small model agrees with the large flow.
   Exact: the flow is the decaying Taylor–Green vortex array, and each dye point moves on its closed-form orbit. */
(() => {
  'use strict';

  /* Text with subscripts. A part that starts with '_' is a subscript. Returns the width. (As in ch02.js, with a gap after a subscript too.) */
  const GAP = 2;
  function writer(ctx, kit, theme, fs) {
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const rich = (parts, x, y, o = {}) => {
      const px = o.px || fs, small = Math.max(12, px * 0.72), size = p => p[0] === '_' ? small : px;
      let width = 0;
      for (const p of parts) { ctx.font = `${o.bold ? 700 : 400} ${size(p)}px ${ctx.filmFont}`; width += ctx.measureText(p.replace(/^_/, '')).width + (p[0] === '_' ? 2 * GAP : 0); }
      let left = o.align === 'center' ? x - width / 2 : o.align === 'right' ? x - width : x;
      for (const p of parts) {
        const s = p.replace(/^_/, '');
        if (p[0] === '_') left += GAP;   // the box of a capital can reach past its advance
        text(s, left, y + (p[0] === '_' ? px * 0.3 : 0), { ...o, px: size(p), align: 'left' });
        left += ctx.measureText(s).width + (p[0] === '_' ? GAP : 0);   // and a gap after it, before the next symbol
      }
      return width;
    };
    return { text, rich };
  }

  /* ---------- numbers (chapter 10, #similarity and #vessel) ---------- */
  const NU = 1.0e-6;                                   // m^2/s, water (the same fluid in both flows)
  const LARGE = { L: 0.10, U: 1.0e-3 };                // eddy width m, peak speed m/s
  const lambdaL = 0.5;                                 // length ratio, model / large flow
  const reynolds = (U, L) => U * L / NU;
  const lambdaU = (NU / NU) / lambdaL;                 // Reynolds branch of (10.12): λ_U = (ν_m/ν_p)/λ_L
  const lambdaT = lambdaL / lambdaU;                   // kinematic similarity: λ_t = λ_L/λ_U
  const SMALL = { L: LARGE.L * lambdaL, U: LARGE.U * lambdaU };
  const decayTime = L => L * L / (2 * Math.PI ** 2 * NU);   // e-folding time of the eddy speed, 1/(2νk²) with k = π/L
  const RE_LARGE = reynolds(LARGE.U, LARGE.L), RE_SAME = reynolds(LARGE.U, SMALL.L);

  /* ---------- Jacobi elliptic functions by the AGM (Abramowitz and Stegun 16.4) ---------- */
  function jacobi(u, kappa) {
    const a = [1], c = [kappa];
    let b = Math.sqrt(1 - kappa * kappa);
    while (Math.abs(c[c.length - 1]) > 1e-15 && a.length < 30) {
      const n = a.length - 1;
      a.push((a[n] + b) / 2); c.push((a[n] - b) / 2); b = Math.sqrt(a[n] * b);
    }
    const N = a.length - 1;
    let phi = 2 ** N * a[N] * u, after = phi;
    for (let n = N; n > 0; n--) { after = phi; phi = (phi + Math.asin(c[n] / a[n] * Math.sin(phi))) / 2; }
    const sn = Math.sin(phi), cn = Math.cos(phi), dn = N ? cn / Math.cos(after - phi) : 1;
    return { sn, cn, dn, K: Math.PI / (2 * a[N]) };
  }

  /* Steady cellular flow in units of the eddy width L and the speed U (k L = π):
     u = sin(πξ) cos(πη), v = −cos(πξ) sin(πη). With X = cos πξ and Y = cos πη, an orbit is
     X = a sn(s), Y = ε a cd(s), a = √(1 − c²), c = |sin πξ₀ sin πη₀|, and s = s₀ − ε π σ.
     The decaying flow multiplies the velocity by e^(−2νk²t), so a dye point is at the steady position for
     σ = (1 − e^(−a τ)) / a, with τ = tU/L and a = 2π²/Re. */
  function orbit(xi, eta) {
    const c = Math.abs(Math.sin(Math.PI * xi) * Math.sin(Math.PI * eta)), a = Math.sqrt(Math.max(0, 1 - c * c));
    const X0 = Math.cos(Math.PI * xi), Y0 = Math.cos(Math.PI * eta), K = jacobi(0, a).K;
    let lo = -K, hi = K;                               // sn is increasing on [−K, K]
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (a * jacobi(m, a).sn < X0) lo = m; else hi = m; }
    return { a, s0: (lo + hi) / 2, eps: Y0 < 0 ? -1 : 1, i: Math.floor(xi), j: Math.floor(eta) };
  }
  const back = (C, cell) => { const q = Math.acos(Math.max(-1, Math.min(1, C))) / Math.PI; return cell % 2 ? 2 * Math.floor(cell / 2) + 2 - q : 2 * Math.floor(cell / 2) + q; };
  function position(o, sigma) {
    if (o.a < 1e-9) return [o.i + 0.5, o.j + 0.5];
    const { sn, cn, dn } = jacobi(o.s0 - o.eps * Math.PI * sigma, o.a);
    return [back(o.a * sn, o.i), back(o.eps * o.a * cn / dn, o.j)];
  }
  const sigmaOf = (tau, Re) => { const a = 2 * Math.PI ** 2 / Re; return (1 - Math.exp(-a * tau)) / a; };

  // Dye: in each of the 2 × 2 eddies, a straight line from near the centre to 0.42 of the eddy width.
  const POINTS = 26, DYE = [];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++)
    DYE.push(Array.from({ length: POINTS }, (_, n) => orbit(i + 0.5 + 0.02 + 0.40 * n / (POINTS - 1), j + 0.5)));
  // Streamlines: |sin πξ sin πη| = level, in one eddy, by bisection along rays from its centre.
  const RINGS = [0.3, 0.62, 0.9].map(level => Array.from({ length: 61 }, (_, n) => {
    const th = 2 * Math.PI * n / 60, cs = Math.cos(th), sn = Math.sin(th), edge = 0.5 / Math.max(Math.abs(cs), Math.abs(sn));
    let lo = 0, hi = edge;
    for (let i = 0; i < 40; i++) { const r = (lo + hi) / 2; if (Math.cos(Math.PI * r * cs) * Math.cos(Math.PI * r * sn) > level) lo = r; else hi = r; }
    return [lo * cs, lo * sn];
  }));

  const numbers = {
    nu: NU, L_large: LARGE.L, U_large: LARGE.U, lambda_L: lambdaL, L_small: SMALL.L,
    Re_large: RE_LARGE, Re_small_same_speed: RE_SAME, lambda_U: lambdaU, U_small: SMALL.U, Re_small_matched: reynolds(SMALL.U, SMALL.L),
    lambda_t: lambdaT, time_unit_large_s: LARGE.L / LARGE.U, time_unit_small_s: SMALL.L / SMALL.U,
    decay_time_large_s: decayTime(LARGE.L), decay_time_small_s: decayTime(SMALL.L),
    force_ratio_10_11: 1 * lambdaU ** 2 * lambdaL ** 2,
    // Closed-form dye positions (eddy widths) at σ = 3 for three points, for the check by Runge–Kutta steps.
    orbit_test: [[0, 5], [1, 15], [3, 25]].map(([cell, n]) => ({ start: [DYE[cell][n].i + 0.5 + 0.02 + 0.40 * n / (POINTS - 1), DYE[cell][n].j + 0.5], sigma: 3, at: position(DYE[cell][n], 3) })),
  };

  /* ---------- timeline ---------- */
  const RUN1 = [11.5, 24.5], RESET = 27, RUN2 = 40.5;   // scaled time runs at 1 per film second, with 1 s ramps
  const tauAt = (t, ismooth) => t < RESET ? ismooth(RUN1[0], RUN1[0] + 1, t) - ismooth(RUN1[1], RUN1[1] + 1, t) : ismooth(RUN2, RUN2 + 1, t);

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow } = kit;
    const { text, rich } = writer(ctx, kit, theme, fs);
    const pad = narrow ? 8 : 16, row = fs * 1.45;

    /* state */
    const tau = tauAt(t, kit.ismooth), speedUp = smooth(29.5, 33, t);
    const Um = LARGE.U * (1 + (lambdaU - 1) * speedUp);        // small flow speed, m/s
    const flows = [
      { name: 'large', L: LARGE.L, U: LARGE.U, Re: RE_LARGE },
      { name: 'small, half size', L: SMALL.L, U: Um, Re: reynolds(Um, SMALL.L) },
    ];
    for (const f of flows) { f.sigma = sigmaOf(tau, f.Re); f.F = Math.exp(-2 * Math.PI ** 2 / f.Re * tau); f.time = tau * f.L / f.U; }

    /* layout */
    const y0 = row * 2.9, SL = narrow ? Math.min(0.48 * w, 0.33 * h) : Math.min(0.34 * w, h - y0 - 6.4 * row), SS = SL * lambdaL, base = y0 + SL;
    const colL = pad, colS = narrow ? Math.max(pad + SL + 16, 0.55 * w) : pad + SL + 0.05 * w;
    flows[0].box = [colL, y0, SL]; flows[1].box = [colS, base - SS, SS];
    const panelX = narrow ? pad : colS + SL * 0.62 + 0.04 * w;
    const rowsTop = base + fs * 1.5, panelTop = narrow ? rowsTop + 5.2 * row : y0 + fs;

    const shown = [smooth(0.3, 1.5, t), smooth(2, 3.2, t)];
    const dyeAlpha = t < RESET ? smooth(5.5, 6.3, t) * (1 - smooth(26, 26.9, t)) : smooth(27.5, 28.5, t);
    const grown = t < RESET ? smooth(5.5, 8, t) : 1;
    const ghostAlpha = (t < RESET ? smooth(11, 12, t) * (1 - smooth(26, 26.9, t)) : smooth(27.5, 28.5, t)) * 0.9;

    const toScreen = ([x0, y, S], [xi, eta]) => [x0 + xi / 2 * S, y + eta / 2 * S];
    const dyeLine = (box, sigma, cell) => DYE[cell].slice(0, Math.max(2, Math.round(grown * POINTS))).map(o => toScreen(box, position(o, sigma)));

    flows.forEach((f, k) => faded(ctx, shown[k], () => {
      const [x0, top, S] = f.box;
      ctx.fillStyle = theme.water; ctx.fillRect(x0, top, S, S);
      // streamlines fade with the eddy speed
      faded(ctx, 0.35 + 0.65 * f.F, () => {
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
          const cx = x0 + (i + 0.5) / 2 * S, cy = top + (j + 0.5) / 2 * S;
          RINGS.forEach(ring => line(ctx, ring.map(([a, b]) => [cx + a * S / 2, cy + b * S / 2]), theme.muted, 1.2));
          // direction of turning: an arrowhead on the middle ring, at the top of the eddy
          const r = 0.22, dir = (i + j) % 2 ? 1 : -1, ax = cx, ay = cy - r * S / 2 * 1.08;
          arrow(ctx, ax + dir * 0.06 * S, ay, ax - dir * 0.06 * S, ay, theme.eddy, 2, narrow ? 6 : 8);
        }
      });
      ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.strokeRect(x0, top, S, S);
      text(f.name, x0, top - fs * 0.55, { bold: true });
      // dye lines and their outer points
      faded(ctx, dyeAlpha, () => {
        for (let cell = 0; cell < 4; cell++) {
          const points = dyeLine(f.box, f.sigma, cell);
          line(ctx, points, theme.dye, narrow ? 2.2 : 2.8);
          const [px, py] = points[points.length - 1];
          ctx.beginPath(); ctx.arc(px, py, narrow ? 3.5 : 4.5, 0, 2 * Math.PI); ctx.fillStyle = theme.dye; ctx.fill();
          ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.2; ctx.stroke();
        }
      });
    }));
    // The large flow's dye, scaled into the small square: dashed.
    faded(ctx, ghostAlpha, () => {
      for (let cell = 0; cell < 4; cell++) line(ctx, dyeLine(flows[1].box, flows[0].sigma, cell), theme.ink, 1.3, [4, 3]);
    });

    /* readings under each square */
    flows.forEach((f, k) => faded(ctx, shown[k], () => {
      const x = f.box[0], y = rowsTop;
      text(`L = ${(f.L * 100).toFixed(0)} cm`, x, y);
      text(`U = ${(f.U * 1000).toFixed(1)} mm/s`, x, y + row, { bold: k === 1 && during(29, 34.5, t) > 0.5 });
      text(`Re = ${f.Re.toFixed(0)}`, x, y + 2 * row, { bold: k === 1 && t > 11 && t < 40 });
      // eddy speed left: a bar and a percentage
      const bar = narrow ? 30 : 60, by = y + 3 * row - fs * 0.75;
      ctx.strokeStyle = theme.muted; ctx.lineWidth = 1.2; ctx.strokeRect(x, by, bar, fs * 0.7);
      ctx.fillStyle = theme.eddy; ctx.fillRect(x, by, bar * f.F, fs * 0.7);
      text(`speed ${Math.round(100 * f.F)}%`, x + bar + 5, y + 3 * row);
      faded(ctx, smooth(RUN2, RUN2 + 0.7, t), () => text(`t = ${Math.round(f.time)} s`, x, y + 4 * row, { bold: true }));
    }));

    /* top line: the shared scaled time */
    faded(ctx, smooth(10.5, 11.3, t), () => text(`scaled time tU/L = ${tau.toFixed(1)}`, pad, row, { bold: true }));

    /* panel: ratios and the message of the beat */
    const P = (k, o) => [panelX, panelTop + k * row * (narrow ? 1 : 1.25), o];
    const message = (from, to, s) => faded(ctx, during(from, to, t), () => text(s, panelX, panelTop, { bold: true, px: fs * 1.15 }));
    message(4, 11.2, 'same shape');
    message(13, 26.2, 'same speed and fluid');
    message(34, 40.2, 'Reynolds numbers equal');
    message(44, 57, 'small flow: faster clock');
    const [lx, ly] = P(1.2);
    faded(ctx, smooth(3.5, 4.3, t), () => { const width = text_w(ctx, 'length ratio ', fs); text('length ratio ', lx, ly); rich(['λ', '_L', ' = 1/2'], lx + width, ly); });
    const [sx, sy] = P(2.2);
    faded(ctx, smooth(12, 12.8, t), () => {
      const width = text_w(ctx, 'speed ratio ', fs);
      text('speed ratio ', sx, sy); rich(['λ', '_U', ` = ${(1 + speedUp).toFixed(speedUp > 0 && speedUp < 1 ? 2 : 0)}`], sx + width, sy, { bold: during(29, 40, t) > 0.5 });
    });
    const [qx, qy] = P(3.2);
    faded(ctx, during(30.5, 40, t), () => { text('same water: ', qx, qy, { color: theme.muted }); rich(['λ', '_U', ' = 1/λ', '_L', ' (10.12)'], qx + text_w(ctx, 'same water: ', fs), qy, { color: theme.muted }); });
    faded(ctx, smooth(41, 41.8, t), () => { const width = text_w(ctx, 'time ratio ', fs); text('time ratio ', qx, qy); rich(['λ', '_t', ' = λ', '_L', '/λ', '_U', ' = 1/4'], qx + width, qy, { bold: true }); });
    const [gx, gy] = P(4.4);
    faded(ctx, during(13, 57, t), () => { text('dashed: large flow,', gx, gy, { color: theme.muted }); text('drawn at the small size', gx, gy + row, { color: theme.muted }); });
  }
  function text_w(ctx, s, fs) { ctx.font = `400 ${Math.max(12, fs)}px ${ctx.filmFont}`; return ctx.measureText(s).width; }

  (window.FluidFilmData ||= []).push({
    id: 'L20', section: 'similarity', title: 'When a small model agrees with the large flow',
    question: 'When does a small model move like the large flow?',
    label: 'Exact', seconds: 56, numbers, draw,
    beats: [
      { from: 0, to: 11, still: 9, caption: 'These two flows have the same shape. The same shape is not enough.' },
      { from: 11, to: 26, still: 24, caption: 'With the same speed and fluid, the small eddies decay sooner. Viscosity is stronger at small size.' },
      { from: 26, to: 40, still: 38, caption: 'Now raise the speed of the small flow until the Reynolds numbers are equal.' },
      { from: 40, to: 56, still: 50, caption: 'The patterns match at every step, but the small flow runs on a faster clock.' },
    ],
    notes: [
      'Exact. Both flows are the decaying Taylor–Green vortex array in two dimensions: u = U sin(kx) cos(ky) e^(−2νk²t), v = −U cos(kx) sin(ky) e^(−2νk²t), with k = π/L and L the width of one eddy. The pressure is p = (ρU²/4)(cos 2kx + cos 2ky) e^(−4νk²t). These fields satisfy the Navier–Stokes equations exactly. This formula is not in these notes; its source is below.',
      'The dye points are not stepped numerically. The streamlines do not move, so a point is at its steady-flow position for the reduced time (1 − e^(−2νk²t))/(2νk²). That position is a closed formula in Jacobi elliptic functions (cos kx = a sn, cos ky = ±a cd), evaluated by the arithmetic–geometric mean. A check compares it with Runge–Kutta steps.',
      'Numbers: water, ν = 1.0×10⁻⁶ m²/s, in both flows. Large flow: L = 10 cm, U = 1.0 mm/s, Re = UL/ν = 100. Small flow: L = 5 cm, so the length ratio is 1/2. At the same speed its Re is 50. The Reynolds branch of equation (10.12) with the same fluid gives the speed ratio U(small)/U(large) = L(large)/L(small) = 2, so U = 2.0 mm/s and Re = 100 again. The time ratio, length ratio / speed ratio = 1/4, is the kinematic-similarity relation of this section.',
      'Both flows are drawn at the same scaled time tU/L, so the two pictures can be compared. Each clock shows its own real time; time is compressed (one second of film is 100 s of the large flow). The eddy speed e-folds in L²/(2π²ν): 507 s for the large flow and 127 s for the small one. The values of L, U and ν are chosen for the picture.',
      'With equal Reynolds numbers, equation (10.11) with equal densities gives a drag ratio (speed ratio)² × (length ratio)² = 1: the small model feels the same force.',
    ],
    sources: [
      'G. I. Taylor (1923), “On the decay of vortices in a viscous fluid”, Philosophical Magazine 46, 671–674: the decaying two-dimensional vortex array.',
      ['G. I. Taylor and A. E. Green (1937), “Mechanism of the production of small eddies from large ones”, Proc. R. Soc. Lond. A 158, 499–521,', 'https://doi.org/10.1098/rspa.1937.0036', 'doi:10.1098/rspa.1937.0036'],
      'M. Abramowitz and I. A. Stegun (1964), Handbook of Mathematical Functions, section 16.4: Jacobi elliptic functions by the arithmetic–geometric mean.',
    ],
  });
})();

/* L19 and L21. Added after L20; the film above is unchanged. */
(() => {
  'use strict';
  const textOf = (ctx, kit, theme, fs) => (s, x, y, o = {}) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
  function frame(ctx, w, h, fs, label, lines) {
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const top = 8 + fs * 1.7, foot = h - fs * 1.35 * lines - 8;
    return { top, foot, pad: w < 520 ? 8 : 16 };
  }
  function plate(ctx, theme, x, y, rw, rh) {
    ctx.fillStyle = theme.bg;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, rw, rh, 3);
    ctx.fill();
    ctx.stroke();
  }

  /* Drag group: F /(ρ U² L²) has exponents (−1, −2, −2) on ρ, U, L.
     Viscosity group: μ /(ρ U L) has (−1, −1, −1). */
  const l19 = { drag_exponents: [-1, -2, -2], viscosity_exponents: [-1, -1, -1], synthetic: true };

  function drawL19(ctx, t, size, theme, kit) {
    const { w, h, fs } = size, { smooth, faded, line, hash } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Constructed', 2);
    const plotL = pad + 14, plotR = w - pad, plotT = top + fs * 1.6, plotB = foot - 8;
    plate(ctx, theme, pad, top, fs * 8.4, fs * 1.45);
    text('synthetic', pad + 6, top + fs * 1.05, { bold: true });
    const X = u => plotL + (plotR - plotL) * u;
    const Y = v => plotB - (plotB - plotT) * v;
    line(ctx, [[plotL, plotB], [plotR, plotB]], theme.ink, 1.5);
    line(ctx, [[plotL, plotB], [plotL, plotT]], theme.ink, 1.5);

    const gather = smooth(41, 50, t);
    const hidePoints = smooth(11.5, 13, t) * (1 - smooth(27.2, 29, t));
    const curve = s => 0.15 + 0.7 / (1 + 4 * s);
    faded(ctx, 1 - hidePoints, () => { for (let i = 0; i < 9; i++) {
      const s = 0.08 + hash(i + 3) * 0.84;
      const on = curve(s);
      const scatterX = hash(i + 11), scatterY = 0.08 + hash(i + 19) * 0.84;
      const x = X(scatterX + (s - scatterX) * gather);
      const y = Y(scatterY + (on - scatterY) * gather);
      if (x < plotL + 4 || x > plotR - 4 || y < plotT + 4 || y > plotB - 2) continue;
      ctx.fillStyle = theme.dye;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } });
    faded(ctx, smooth(48, 52, t), () => {
      const pts = [];
      for (let i = 0; i <= 24; i++) pts.push([X(i / 24), Y(curve(i / 24))]);
      line(ctx, pts, theme.ink, 2);
    });

    // Unit blocks. Dimensions use superscripts: drag M L T⁻², density M L⁻³, speed L T⁻¹, length L.
    const blocks = [['drag', 'M L T⁻²'], ['density', 'M L⁻³'], ['speed', 'L T⁻¹'], ['diameter', 'L']];
    const showBlocks = smooth(12, 15, t) * (1 - smooth(26, 27.5, t));
    faded(ctx, showBlocks, () => {
      const bw = (plotR - plotL - 28) / 2, bh = fs * 3.3;
      blocks.forEach((b, i) => {
        const x = plotL + 12 + (i % 2) * (bw + 8), y = plotT + 6 + Math.floor(i / 2) * (bh + 8);
        const arrive = smooth(12 + i * 1.6, 14.5 + i * 1.6, t);
        if (arrive < 0.05) return;
        ctx.save();
        ctx.globalAlpha *= arrive;
        ctx.fillStyle = theme.panel;
        ctx.fillRect(x, y, bw, bh);
        ctx.strokeStyle = theme.ink;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, bw, bh);
        text(b[0], x + 6, y + fs * 1.15);
        text(b[1], x + 6, y + fs * 2.6, { color: theme.muted });
        ctx.restore();
      });
    });
    // Viscosity has dimensions M L⁻¹ T⁻¹. Shown while that group is built.
    faded(ctx, smooth(28, 30, t) * (1 - smooth(37.2, 38.4, t)), () => {
      const bw = Math.min(168, plotR - plotL - 16), bh = fs * 3.3, x = plotL + 12, y = plotT + 8;
      ctx.fillStyle = theme.panel;
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, bw, bh);
      text('viscosity', x + 6, y + fs * 1.15);
      text('M L⁻¹ T⁻¹', x + 6, y + fs * 2.6, { color: theme.muted });
    });
    const base = foot + fs * 1.15;
    text('Cd, unit 1', pad, base);
    text('Re, unit 1', w * 0.55, base);
    faded(ctx, smooth(20, 23, t) * (1 - smooth(26, 27.2, t)), () => text('(−1, −2, −2)', pad, base + fs * 1.35, { bold: true }));
    faded(ctx, smooth(30, 33, t) * (1 - smooth(38.5, 39.6, t)), () => text('(−1, −1, −1)', pad, base + fs * 1.35, { bold: true }));
    faded(ctx, smooth(42, 45, t), () => text('one curve', pad, base + fs * 1.35));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L19', section: 'repeating', title: 'How units choose the groups',
    question: 'How can many experiments fall on one curve?',
    label: 'Constructed', seconds: 54, numbers: l19, draw: drawL19,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'Change the size, speed, density or viscosity. Each change gives a new drag value.' },
      { from: 11, to: 27, still: 22, caption: 'Drag has units. Combine it with density, speed and diameter until every unit cancels.' },
      { from: 27, to: 40, still: 35, caption: 'Do the same for viscosity. Only two pure numbers are left.' },
      { from: 40, to: 54, still: 50, caption: 'Plot one number against the other. The scattered points fall on one curve.' },
    ],
    notes: [
      'Constructed. The exponent vectors are the solution of equation (10.5) for the drag and for the viscosity. For force, density, speed and length the only combination with no units is F/(ρ U² L²), so the exponents of density, speed and length are (−1, −2, −2). For viscosity they are (−1, −1, −1), which is μ/(ρ U L).',
      'The nine points are not measurements. They are placed on a made-up falling curve and then given fixed offsets, so the first picture scatters and the last picture is one curve. The word synthetic stays on the picture.',
    ],
    sources: ['Chapter 10, the repeating-variables construction around equation (10.5).'],
  });

  /* Two fits that agree on the model range and differ at full scale. */
  const CA = s => 0.020 + 0.0008 / s;
  const CB = s => CA(s) + 0.02 * (s - 0.06) * (s - 0.07) * (s - 0.08);
  const l21 = { c_a: CA(1), c_b: CB(1), ratio: CB(1) / CA(1), agree: [0.06, 0.07, 0.08].map(s => CA(s)), synthetic: true };

  function drawL21(ctx, t, size, theme, kit) {
    const { w, h, fs } = size, { smooth, faded, line } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Constructed', 3);
    const plotT = top + fs * 1.6, plotB = foot - 6, plotL = pad + 14, plotR = w - pad;
    plate(ctx, theme, pad, top, fs * 8.4, fs * 1.45);
    text('synthetic', pad + 6, top + fs * 1.05, { bold: true });
    const zoom = smooth(12, 22, t);
    const sMin = 0.045, sMax = 0.13 + (1.35 - 0.13) * zoom;
    const cMin = 0.018, cMax = 0.042;
    const X = s => plotL + (plotR - plotL) * (Math.log(s) - Math.log(sMin)) / (Math.log(sMax) - Math.log(sMin));
    const Y = c => plotB - (plotB - plotT) * (c - cMin) / (cMax - cMin);
    line(ctx, [[plotL, plotB], [plotR, plotB]], theme.ink, 1.5);
    line(ctx, [[plotL, plotB], [plotL, plotT]], theme.ink, 1.5);
    const curve = (fn, color) => {
      const pts = [];
      for (let i = 0; i <= 60; i++) {
        const s = Math.exp(Math.log(sMin) + (Math.log(Math.min(sMax, 1.2)) - Math.log(sMin)) * i / 60);
        const y = Y(fn(s));
        if (y < plotT || y > plotB) continue;
        pts.push([X(s), y]);
      }
      if (pts.length > 1) line(ctx, pts, color, 2);
    };
    curve(CA, theme.ink);
    curve(CB, theme.dye);
    [0.06, 0.07, 0.08].forEach(s => {
      if (s < sMin || s > sMax) return;
      ctx.fillStyle = theme.ink;
      ctx.beginPath();
      ctx.arc(X(s), Y(CA(s)), 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    faded(ctx, smooth(38, 41, t), () => {
      const s = 0.25;
      if (s > sMin && s < sMax) {
        ctx.fillStyle = theme.eddy;
        ctx.beginPath();
        ctx.arc(X(s), Y(CA(s)), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    const base = foot + fs * 1.15;
    text('C, unit 1', pad, base);
    text('s = Re/Re_p', w - pad, base, { align: 'right' });
    faded(ctx, smooth(25, 28, t) * (1 - smooth(35, 36, t)), () => {
      text('A 0.020800', pad, base + fs * 1.35, { bold: true });
      text('B 0.036885', pad, base + fs * 2.7, { bold: true });
      text('ratio 1.77', w * 0.55, base + fs * 1.35, { bold: true });
    });
    faded(ctx, smooth(39, 42, t), () => text('new point', pad, base + fs * 1.35));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L21', section: 'incomplete', title: 'The danger beyond the test range',
    question: 'Two formulas fit the model test. Which one is correct for the full-size machine?',
    label: 'Constructed', seconds: 46, numbers: l21, draw: drawL21,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'Both curves fit every test point. The test cannot choose between them.' },
      { from: 11, to: 24, still: 20, caption: 'But the real machine runs far outside the tested range. There the curves separate.' },
      { from: 24, to: 36, still: 32, caption: 'The predictions now differ by a factor of 1.77. More decimals in the fit do not help.' },
      { from: 36, to: 46, still: 43, caption: 'Only new evidence nearer the real conditions can decide.' },
    ],
    notes: [
      'Constructed. Both curves are the pair in the incomplete-similarity section. C_A = 0.020 + 0.0008/s and C_B = C_A + 0.02(s − 0.06)(s − 0.07)(s − 0.08), with s = Re/Re_p. They are equal at s = 0.06, 0.07 and 0.08. At s = 1 they are 0.020800 and 0.036885, and the ratio is 1.77.',
      'Equation (10.19) turns a coefficient ratio into a drag ratio. The film shows the coefficient split, which is what the storyboard numbers state. Every point, including the extra one at s = 0.25, is synthetic.',
    ],
    sources: ['Chapter 10, the two-curve example and equation (10.19).'],
  });
})();
