/* Films of chapter 12. L25: the thin layer that viscosity keeps.
   Computed: the Blasius problem F''' + F F''/2 = 0, F(0) = F'(0) = 0, F'(inf) = 1 (chapter 16, equation 16.7)
   is solved at load by shooting with fourth-order Runge-Kutta steps. The film draws the profile F' from that solution. */
(() => {
  'use strict';

  /* ---------- L25: the Blasius profile, computed at load ---------- */
  const STEP = 0.01, END = 10, N = Math.round(END / STEP);
  function shoot(a, keep) {   // RK4 from eta = 0 to END with F''(0) = a. Returns F'(END) and, if asked, the F' samples.
    let y = [0, 0, a];
    const rate = ([f, g, s]) => [g, s, -0.5 * f * s], slope = keep ? new Float64Array(N + 1) : null;
    if (keep) slope[0] = 0;
    for (let i = 1; i <= N; i++) {
      const k1 = rate(y), k2 = rate(y.map((v, j) => v + STEP / 2 * k1[j]));
      const k3 = rate(y.map((v, j) => v + STEP / 2 * k2[j])), k4 = rate(y.map((v, j) => v + STEP * k3[j]));
      y = y.map((v, j) => v + STEP / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
      if (keep) slope[i] = y[1];
    }
    return keep ? slope : y[1];
  }
  // Secant iteration on the missing wall value a = F''(0), until F'(END) = 1.
  let a0 = 0.3, a1 = 0.36, e0 = shoot(a0) - 1, e1 = shoot(a1) - 1;
  for (let i = 0; i < 40 && Math.abs(a1 - a0) > 1e-14; i++) {
    const a2 = a1 - e1 * (a1 - a0) / (e1 - e0);
    [a0, e0, a1, e1] = [a1, e1, a2, shoot(a2) - 1];
  }
  const WALL = a1, FP = shoot(WALL, true);
  const fprime = eta => { if (eta >= END) return 1; if (eta <= 0) return 0; const u = eta / STEP, i = Math.floor(u); return FP[i] + (FP[i + 1] - FP[i]) * (u - i); };
  const i99 = FP.findIndex(v => v >= 0.99), ETA99 = STEP * (i99 - 1 + (0.99 - FP[i99 - 1]) / (FP[i99] - FP[i99 - 1]));
  const DSTAR = FP.reduce((s, v, i) => s + (i && i < N ? 1 - v : (1 - v) / 2), 0) * STEP;   // trapezoidal integral of 1 - F' to END

  const RES = [1000, 10000, 100000];
  const l25 = {
    reynolds: RES, scale: RES.map(r => 1 / Math.sqrt(r)), stretch: RES.map(r => Math.sqrt(r)),
    wall_slope: WALL, eta99: ETA99, displacement: DSTAR, fprime_at_1_to_5: [1, 2, 3, 4, 5].map(fprime),
  };

  // The Reynolds number at x = L: 1000, then 10,000 (13 to 16 s), then 100,000 (19 to 22 s).
  const kitClamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const kitSmooth = (a, b, x) => { const u = kitClamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const reAt = t => 10 ** (3 + kitSmooth(13, 16, t) + kitSmooth(19, 22, t));

  // Marker dots that move along x with Vx = U F'(eta), eta = (y/L) sqrt(Re / (x/L)). Positions in units of L, stepped at load.
  const U = 0.24, LO = -0.08, SPAN = 1.16, DT = 0.05, STEPS = Math.round(50 / DT);   // U: plate lengths per film second (drawn speed)
  const LANES = [0.012, 0.03, 0.055, 0.09, 0.14, 0.2, 0.28, 0.38];
  const hashed = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const speed = (x, y, t) => x <= 0 ? U : U * fprime(y * Math.sqrt(reAt(t) / x));
  const DOTS = LANES.flatMap((y, j) => [0, 1, 2].map(i => {
    const path = new Float32Array(STEPS + 1);
    let x = LO + SPAN * (i + 0.15 + 0.7 * hashed(7 * j + i)) / 3;
    path[0] = x;
    for (let n = 1; n <= STEPS; n++) {   // midpoint steps
      const t = (n - 1) * DT, wrap = v => LO + ((v - LO) % SPAN + SPAN) % SPAN;
      const half = speed(wrap(x), y, t), mid = speed(wrap(x + DT / 2 * half), y, t + DT / 2);
      x += DT * mid; path[n] = x;
    }
    return { y, path };
  }));
  const dotAt = (dot, t) => {
    const u = kitClamp(t, 0, 50) / DT, n = Math.min(STEPS - 1, Math.floor(u)), x = dot.path[n] + (dot.path[n + 1] - dot.path[n]) * (u - n);
    return LO + ((x - LO) % SPAN + SPAN) % SPAN;
  };

  const count = v => v >= 10000 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v));
  const sig3 = v => v.toPrecision(3);

  function drawL25(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow, lerp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16;
    const Re = reAt(t);

    /* ---------- geometry ---------- */
    const y1 = fs * 1.7, y2 = y1 + fs * (narrow ? 2.2 : 1.55);       // the second row sits below the evidence badge on a narrow picture
    const x0 = pad + (narrow ? 6 : 14);                              // leading edge of the plate
    const L = narrow ? w - 2 * pad - 18 : 0.47 * w - pad;            // px for one plate length; the same scale across and up
    const plateY = narrow ? 0.41 * h : 0.64 * h, viewTop = y2 + fs * 0.9;
    const X = x => x0 + x * L, Y = y => plateY - y * L, station = X(1);
    const under = plateY + 7 + fs * 1.15;                            // text row under the plate
    const gx0 = narrow ? pad + fs * 2.4 : 0.6 * w + fs * 2.4, gx1 = w - pad - 6;
    const gy0 = narrow ? under + fs * 2.6 : 0.2 * h + fs * 0.8, gy1 = narrow ? h - fs * 2.7 : 0.8 * h;

    /* ---------- plate view, at true scale ---------- */
    ctx.save(); ctx.beginPath(); ctx.rect(0, viewTop, w, plateY - viewTop + 1); ctx.clip();
    const edge = [];
    for (let i = 0; i <= 60; i++) { const x = 1.08 * i / 60; edge.push([X(x), Y(ETA99 * Math.sqrt(x / Re))]); }
    ctx.beginPath(); ctx.moveTo(X(0), plateY); edge.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(X(1.08), plateY); ctx.closePath();
    ctx.fillStyle = theme.water; ctx.fill();
    line(ctx, edge, theme.muted, 1.5, [5, 4]);
    for (const dot of DOTS) {
      const x = dotAt(dot, t), y = Y(dot.y);
      if (y < viewTop + fs * 1.6) continue;
      faded(ctx, smooth(LO, LO + 0.05, x) * (1 - smooth(1.02, 1.07, x)), () => {
        ctx.beginPath(); ctx.arc(X(x), y, narrow ? 2.5 : 3.2, 0, 2 * Math.PI); ctx.fillStyle = theme.dye; ctx.fill();
      });
    }
    ctx.restore();
    // The plate: a heavy line with hatching below it.
    line(ctx, [[X(0), plateY], [Math.min(w - 2, X(1.08)), plateY]], theme.ink, 3);
    for (let x = X(0) + 4; x < Math.min(w - 4, X(1.08)); x += narrow ? 9 : 12) line(ctx, [[x, plateY + 1], [x - 5, plateY + 6]], theme.ink, 1.2);
    line(ctx, [[station, plateY + 1], [station, plateY + 8]], theme.ink, 2);
    text('wall: Vₓ = 0', pad, under, { bold: true });
    text('x = L', station - fs * 0.9, under, { align: 'right', color: theme.muted });
    // Labels in the plate view
    const viewLabel = viewTop + fs * 1.1;
    faded(ctx, 1 - smooth(40, 40.5, t), () => {
      text('outer flow, speed U', pad, viewLabel);
      const tx = pad + ctx.measureText('outer flow, speed U').width + 8;
      arrow(ctx, tx, viewLabel - fs * 0.35, tx + (narrow ? 22 : 34), viewLabel - fs * 0.35, theme.ink, 1.5, 6);
    });
    faded(ctx, smooth(40.7, 41.2, t), () => text('outer picture', pad, viewLabel, { bold: true }));
    // 'slow layer' is drawn after the magnifier, so its plate is not covered by that circle.

    /* ---------- magnifier and the stretched view ---------- */
    const r = narrow ? 12 : 18, mx = station - r * 0.2, my = plateY - r * 0.55;
    faded(ctx, smooth(25.5, 26.5, t), () => {
      const corners = narrow ? [[gx0, gy0], [gx1, gy0]] : [[gx0, gy0], [gx0, gy1]];
      for (const [cx, cy] of corners) {
        const d = Math.hypot(cx - mx, cy - my);
        line(ctx, [[mx + (cx - mx) / d * r, my + (cy - my) / d * r], [cx, cy]], theme.muted, 1, [3, 4]);
      }
      ctx.beginPath(); ctx.arc(mx, my, r, 0, 2 * Math.PI); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2.5; ctx.stroke();
      line(ctx, [[mx - r * 0.72, my - r * 0.72], [mx - r * 1.35, my - r * 1.35]], theme.ink, 4);
    });
    faded(ctx, 1 - smooth(24.5, 25.2, t), () => {
      const x = 0.42, yEdge = ETA99 * Math.sqrt(x / Re);
      text('slow layer', X(x), Y(yEdge) - fs * 1.15, { align: 'center', bold: true, plate: true });
    });

    /* ---------- profile graph at x = L ---------- */
    const s = smooth(27, 35, t);                                     // 0: y/L, 1: y/δ with δ = L/√Re
    const top = 0.25 ** (1 - s) * 9 ** s;                            // top of the vertical axis
    const GX = u => lerp(gx0, gx1, u), GY = v => lerp(gy1, gy0, v / top);
    line(ctx, [[gx0, gy0], [gx0, gy1], [gx1, gy1]], theme.ink, 1.5);
    line(ctx, [[GX(1), gy0], [GX(1), gy1]], t > 40.5 ? theme.ink : theme.muted, t > 40.5 ? 1.5 : 1, [4, 4]);
    text('0', gx0, gy1 + fs * 1.25, { align: 'center' });
    text('1', GX(1), gy1 + fs * 1.25, { align: 'center' });
    text('Vₓ / U', (gx0 + gx1) / 2, gy1 + fs * 1.25, { align: 'center', color: theme.muted });
    const ticks = (values, alpha, format) => faded(ctx, alpha, () => values.forEach(v => {
      line(ctx, [[gx0 - 4, GY(v)], [gx0, GY(v)]], theme.ink, 1.5);
      text(format(v), gx0 - 6, GY(v) + fs * 0.35, { align: 'right' });
    }));
    ticks([0.1, 0.2], 1 - smooth(26, 26.6, t), v => v.toFixed(1));
    ticks([2, 4, 6, 8], smooth(35.5, 36.1, t), v => String(v));
    text('0', gx0 - fs * 0.85, gy1 + fs * 1.15, { align: 'right', plate: true });
    const head = gy0 - fs * 0.7;
    faded(ctx, 1 - smooth(26, 26.6, t), () => text('y / L', gx0 - fs * 2.2, head, { bold: true, plate: true }));
    faded(ctx, smooth(26.8, 27.4, t), () => text('y / δ,  δ = L/√Re', gx0 - fs * 2.2, head, { bold: true, plate: true }));
    faded(ctx, 1 - smooth(40, 40.5, t), () => text('profile at x = L', gx1, head, { align: 'right', color: theme.muted, plate: true }));
    faded(ctx, smooth(40.7, 41.2, t), () => text('inner picture', gx1 - 8, head - fs * 0.45, { align: 'right', bold: true, plate: true }));

    // One curve: the computed F'(η) at Reynolds number re, height (y/L) times the stretch re^(s/2).
    const STYLES = [[theme.eddy, 2.5, [8, 6]], [theme.ink, 2, [2, 5]], [theme.dye, 4, []]];
    const curve = (re, [color, width, dash]) => {
      const points = [];
      for (let i = 0; i <= 200; i++) {
        const eta = END * (i / 200) ** 1.5, v = eta / Math.sqrt(re) * re ** (s / 2);
        if (v > top) { points.push([GX(fprime(eta)), gy0]); break; }
        points.push([GX(fprime(eta)), GY(v)]);
      }
      line(ctx, points, color, width, dash);
    };
    ctx.save(); ctx.beginPath(); ctx.rect(gx0 - 2, gy0 - 2, gx1 - gx0 + 6, gy1 - gy0 + 4); ctx.clip();
    faded(ctx, smooth(36, 37, t), () => {   // the 99% height of the stretched profile
      line(ctx, [[gx0, GY(ETA99)], [gx1, GY(ETA99)]], theme.muted, 1, [2, 3]);
    });
    // The solid curve first, so that the dashed and dotted curves stay visible on top of it when they coincide.
    faded(ctx, smooth(0.5, 1.5, t), () => curve(Re, STYLES[2]));
    faded(ctx, smooth(19, 19.6, t), () => curve(10000, STYLES[1]));
    faded(ctx, smooth(13, 13.6, t), () => curve(1000, STYLES[0]));
    ctx.restore();
    faded(ctx, smooth(36, 37, t), () => text(`99% of U at ${ETA99.toFixed(2)} δ`, gx0 + 6, GY(ETA99) + fs * 1.2, { color: theme.muted }));
    faded(ctx, smooth(41, 41.6, t), () => text('Vₓ → U', GX(1) - 6, GY(8.3) + fs * 0.35, { align: 'right', bold: true }));
    // Legend, top left of the graph
    const legend = [[1000, 13], [10000, 19], [100000, 22]];
    legend.forEach(([re, from], i) => faded(ctx, smooth(from, from + 0.6, t), () => {
      const ly = gy0 + fs * (1.15 + 1.35 * i), [color, width, dash] = STYLES[i];
      line(ctx, [[gx0 + 6, ly - fs * 0.35], [gx0 + 6 + fs * 1.8, ly - fs * 0.35]], color, width, dash);
      text(`Re = ${count(re)}`, gx0 + 10 + fs * 1.8, ly);
    }));

    /* ---------- header ---------- */
    faded(ctx, 1 - smooth(25, 25.5, t), () => {
      const near = RES.find(v => Math.abs(Re - v) < 1e-6 * v);
      const unit = 10 ** (Math.floor(Math.log10(Re)) - 2);
      text(`Re = ${count(near || Math.round(Re / unit) * unit)}`, pad, y1, { px: fs * 1.4, bold: true });
      text(`layer scale / L = 1/√Re = ${sig3(1 / Math.sqrt(Re))}`, pad, y2);
    });
    faded(ctx, during(25.7, 40, t), () => {
      text('stretch the height by √Re', pad, y1, { bold: true });
      text(RES.map(v => `× ${sig3(Math.sqrt(v))}`).join(',   '), pad, y2);
    });
    faded(ctx, smooth(40.7, 41.2, t), () => {
      text('outer flow: no viscosity', pad, y1, { bold: true });
      text('thin layer: viscosity kept', pad, y2, { bold: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L25', section: 'inner-outer', title: 'The thin layer that viscosity keeps',
    question: 'If viscosity is very small, why can we not ignore it?',
    label: 'Computed', seconds: 50, numbers: l25, draw: drawL25,
    beats: [
      { from: 0, to: 11, still: 9, caption: 'Far from the wall, viscosity has almost no effect. But the fluid at the wall still does not move.' },
      { from: 11, to: 25, still: 24, caption: 'Raise the Reynolds number. The slow layer becomes thinner, but the wall speed stays zero.' },
      { from: 25, to: 40, still: 38, caption: 'Stretch the distance from the wall by the right amount. The same profile returns each time.' },
      { from: 40, to: 50, still: 50, caption: 'So we need two pictures: an outer flow without viscosity, and a thin layer with it.' },
    ],
    notes: [
      'Computed: the profile is the Blasius solution of chapter 16, F‴ + ½ F F″ = 0 with F(0) = F′(0) = 0 and F′(∞) = 1 (equation 16.7), where Vₓ/U = F′(η) and η = y √(U/(νx)). The film solves it when the page loads: fourth-order Runge–Kutta steps of 0.01 up to η = 10, and a secant search for the wall value F″(0). It finds F″(0) = 0.33206 and the 99% height η = 4.910. Chapter 16 gives 0.332057336 and 4.909997 from its own calculation (it has no table); the textbook value is 0.332.',
      'Re = UL/ν is the Reynolds number at the station x = L where the profile is drawn. The layer scale is δ = L/√Re (equation 12.16): 0.0316 L at Re = 1000, 0.0100 L at 10,000 and 0.00316 L at 100,000. Scaling gives this scale only; the factor 4.91 between it and the 99% height comes from the computed profile.',
      'The plate view uses the same scale along and across the plate, so the layer is drawn at its true thinness. The dashed line is the 99% height, 4.91 √(νx/U). The dots move along x at the computed speed Vₓ; their small normal velocity (12.14) is left out, and their speed on the picture is chosen for the picture.',
      'In the stretched graph each profile is drawn against y/δ. The three curves are the same computed function F′, so they fall on one curve. This is what the magnifier means; the chapter calls it the stretched inner coordinate.',
      'The layer is assumed laminar and attached at all three Reynolds numbers. Chapter 16 notes that a high Reynolds number permits but does not guarantee a laminar layer. The steps of the Reynolds number are compressed in time.',
    ],
    sources: [
      'L. Prandtl, Motion of fluids with very little viscosity, NACA TM 452 (1928 translation of the 1904 paper), as used in chapter 12 of these notes.',
      'H. Blasius, The boundary layers in fluids with little friction, NACA TM 1256 (1950 translation of the 1908 paper), as used in chapter 16 of these notes.',
      'H. Schlichting and K. Gersten, Boundary-Layer Theory, 9th edition, Springer, 2017: the Blasius wall value F″(0) = 0.332 in this normalization.',
    ],
  });
})();

/* L24. Added after L25; the film above is unchanged.
   Stokes flow past a sphere, equation (12.6), drawn in the sphere frame. */
(() => {
  'use strict';
  const textOf = (ctx, kit, theme, fs) => (s, x, y, o = {}) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
  function frame(ctx, w, h, fs, label, lines) {
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const top = 8 + fs * 1.7, foot = h - fs * 1.35 * lines - 8;
    return { top, foot, pad: w < 520 ? 8 : 16 };
  }

  const R = 50e-6, RHO_S = 2500, RHO = 1000, MU = 0.1, G = 9.81;
  const speed = (2 / 9) * (RHO_S - RHO) * G * R * R / MU;
  const l24 = { settling_m_s: speed, settling_mm_s: speed * 1000, pressure_share: 1 / 3, shear_share: 2 / 3, radius_m: R, viscosity: MU };

  function field(x, y) {
    const r = Math.hypot(x, y);
    if (r < 1.04) return [0, 0];
    const ct = x / r, st = y / r, ri = 1 / r;
    const A = 1 - 1.5 * ri + 0.5 * ri ** 3;
    const B = 1 - 0.75 * ri - 0.25 * ri ** 3;
    const vr = ct * A, vt = -st * B;
    return [vr * ct - vt * st, vr * st + vt * ct];
  }
  function trace(y0) {
    const pts = [];
    let x = -3.1, y = y0;
    for (let n = 0; n < 90 && x < 3.2; n++) {
      pts.push([x, y]);
      const [vx, vy] = field(x, y);
      const sp = Math.hypot(vx, vy) || 1;
      x += 0.09 * vx / sp;
      y += 0.09 * vy / sp;
    }
    return pts;
  }
  const lines = [0.45, 1.05, 1.8].flatMap(y => [trace(y), trace(-y)]);

  // Laboratory streamlines of the Stokes streamfunction
  // ψ/(U R²) = (3/4) sin²θ (ρ − 1/(3ρ)), θ from the direction of motion, ρ = r/R.
  // The velocity below is that streamfunction. Steps are short, so the curves stay smooth.
  function labVel(x, y) {
    const r = Math.hypot(x, y);
    if (r < 1.04) return null;
    const rx = x / r, ry = y / r, a = 0.75 / r, b = 0.25 / (r * r * r), ur = ry;
    return [a * ur * rx + b * (-3 * ur * rx), a * (1 + ur * ry) + b * (1 - 3 * ur * ry)];
  }
  function labWalk(x, y) {
    const pts = [];
    const ds = 0.03;
    for (let n = 0; n < 520; n++) {
      const v = labVel(x, y);
      if (!v) break;
      const sp = Math.hypot(v[0], v[1]);
      if (sp < 1e-4) break;
      const hx = x + ds * 0.5 * v[0] / sp, hy = y + ds * 0.5 * v[1] / sp;
      const v2 = labVel(hx, hy);
      if (!v2) break;
      const sp2 = Math.hypot(v2[0], v2[1]) || 1e-6;
      x += ds * v2[0] / sp2;
      y += ds * v2[1] / sp2;
      if (Math.abs(x) > 6.4 || Math.abs(y) > 6.4) break;
      pts.push([x, y]);
    }
    return pts;
  }
  const labLines = [0.62, 1.15, 1.75, 2.45, 3.3].flatMap(x0 => [labWalk(x0, -4.4), labWalk(-x0, -4.4)]);

  function drawL24(ctx, t, size, theme, kit) {
    const { w, h, fs } = size, { smooth, faded, line, arrow } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Exact', 2);
    const bandT = top + 4, bandB = foot - 8;
    const cx = pad + (w - 2 * pad) * 0.5, cy = (bandT + bandB) / 2;
    const scale = Math.min((w - 2 * pad) / 7.2, (bandB - bandT) / 5.2);
    const map = (x, y) => [cx + x * scale, cy - y * scale];
    const sphere = smooth(0, 2, t);
    // The laboratory picture starts only after the sphere-frame picture is gone.
    // The sphere-frame picture returns after that and stays through the last beat.
    const lab = smooth(13.0, 14.0, t) * (1 - smooth(23.6, 24.6, t));
    const back = smooth(25.4, 26.6, t);
    const sphereFrame = sphere * (1 - smooth(11.6, 12.6, t)) + back;
    faded(ctx, sphereFrame, () => {
      lines.forEach(pts => line(ctx, pts.map(p => map(p[0], p[1])), theme.ink, 1.5));
      ctx.fillStyle = theme.eddy;
      ctx.beginPath();
      ctx.arc(cx, cy, scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    // Laboratory: one sphere, and the Stokes streamlines that travel with it. The bend dies out with distance.
    const fall = smooth(14.2, 23.2, t);
    faded(ctx, lab, () => {
      const Rpx = Math.max(12, Math.min(scale * 0.55, (bandB - bandT) / 9));
      const yA = bandT + Rpx * 3.2;
      const yB = bandB - Rpx * 3.2;
      const sy = yA + fall * (yB - yA);
      ctx.strokeStyle = theme.dye;
      ctx.lineWidth = 1.5;
      labLines.forEach(row => {
        ctx.beginPath();
        let pen = false;
        row.forEach(([x, y]) => {
          if (Math.hypot(x, y) < 1.12) { pen = false; return; }
          const px = cx + x * Rpx, py = sy + y * Rpx;
          if (py < bandT || py > bandB || px < pad || px > w - pad) { pen = false; return; }
          if (!pen) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          pen = true;
        });
        ctx.stroke();
      });
      ctx.fillStyle = theme.eddy;
      ctx.beginPath();
      ctx.arc(cx, sy, Rpx, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    faded(ctx, smooth(26, 29, t) * (1 - smooth(37, 38.5, t)), () => {
      arrow(ctx, cx - scale - 28, cy, cx - scale - 4, cy, theme.ink, 3, 8);
      arrow(ctx, cx + scale + 16, cy, cx + scale + 4, cy, theme.ink, 2, 7);
      arrow(ctx, cx, cy - scale - 4, cx + 18, cy - scale - 4, theme.dye, 2, 6);
      arrow(ctx, cx, cy + scale + 4, cx + 18, cy + scale + 4, theme.dye, 2, 6);
    });
    // One dot goes out along the upper streamline, then comes back to the same start.
    faded(ctx, smooth(38.2, 39.4, t), () => {
      const path = lines[0];
      const out = smooth(38.6, 43.4, t);
      const back = smooth(44.2, 49.4, t);
      const u = out * (1 - back);
      const i = Math.min(path.length - 1, Math.floor(u * (path.length - 1)));
      const [x0, y0] = map(path[0][0], path[0][1]);
      const [x, y] = map(path[i][0], path[i][1]);
      ctx.strokeStyle = theme.dye;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x0, y0, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = theme.dye;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
    const base = foot + fs * 1.15;
    faded(ctx, smooth(2, 4, t) * (1 - smooth(10, 11, t)), () => text('settling 0.08175 mm/s', pad, base, { bold: true }));
    faded(ctx, smooth(27, 29, t) * (1 - smooth(36.5, 37.6, t)), () => {
      text('pressure 1/3', pad, base, { bold: true });
      text('shear 2/3', w * 0.52, base, { bold: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L24', section: 'sphere-field', title: 'A small sphere moves the fluid far away',
    question: 'What does flow look like when inertia does not matter?',
    label: 'Exact', seconds: 50, numbers: l24, draw: drawL24,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'When a tiny sphere settles, viscosity controls everything. The flow in front mirrors the flow behind.' },
      { from: 11, to: 25, still: 20, caption: 'Now stand still and watch. The sphere drags fluid with it, even far away.' },
      { from: 25, to: 38, still: 33, caption: 'Two forces hold it back: pressure gives one third of the drag, and shear gives two thirds.' },
      { from: 38, to: 50, still: 47, caption: 'Without inertia, the flow has no memory. Reverse the motion, and each particle returns.' },
    ],
    notes: [
      'Exact. Equation (12.6) in the sphere frame, drawn for flow from left to right: the radial and tangential speeds of Stokes flow. The streamlines are traced from that velocity. They are symmetric in front and behind because the equation is linear and has no inertia.',
      'Settling speed of the chapter example: radius 50 µm, sphere density 2500 kg/m³, fluid density 1000 kg/m³, viscosity 0.10 Pa·s, g = 9.81 m/s². U = (2/9)(ρs − ρ)gR²/μ = 0.08175 mm/s. The Reynolds number is far below one.',
      'Of the drag 6πμRU, the pressure part 2πμRU is one third and the shear part 4πμRU is two thirds. In the laboratory picture the sphere moves down through still fluid. The curves are level curves of the Stokes streamfunction ψ/(UR²) = (3/4) sin²θ (r/R − R/(3r)), traced in short steps. The deflection is stronger near the sphere and dies out with distance. The sphere-frame picture is fully gone before these curves are drawn. The last beat sends one particle out along a streamline and back to its start. That return is a property of the linear Stokes equation; the storyboard asks for it to be confirmed in review.',
    ],
    sources: ['Chapter 12, equation (12.6) and the Stokes drag split in that section.'],
  });
})();
