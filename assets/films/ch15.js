/* Film L31, chapter 15: how circulation makes lift (15.8 to 15.13).
   Lengths are in units of R and speeds in units of U inside the field functions (R = 0.10 m, U = 10 m/s). */
(() => {
  'use strict';
  const TAU = 2 * Math.PI;
  const U = 10, R = 0.1, RHO = 1.2;                 // m/s, m, kg/m³: the running case of the chapter
  const GAMMA_PER_BETA = 4 * Math.PI * U * R;       // Γ = 4πURβ, from the definition of β below (15.10)
  const FORCE_SCALE = RHO * U * U * R / 2;          // N/m: the force normalisation ρU²R/2 of (15.6)

  // ψ/(UR) of (15.8) at (x, y) in units of R: (r − 1/r) sin θ − 2β ln r, written with y = r sin θ.
  const psi = (b, x, y) => { const q = x * x + y * y; return y * (1 - 1 / q) - b * Math.log(q); };
  // Velocity (u, v) / U from (15.1): u = ∂ψ/∂y, v = −∂ψ/∂x. The guard keeps a step that enters the solid finite.
  const vel = (b, x, y) => {
    const q = Math.max(x * x + y * y, 0.04), q2 = q * q;
    return [1 - 1 / q + 2 * y * y / q2 - 2 * b * y / q, -2 * x * y / q2 + 2 * b * x / q];
  };
  const cp = (b, theta) => 1 - (2 * b - 2 * Math.sin(theta)) ** 2;                  // (15.12) with a = 2β
  const wallV = (b, theta) => 2 * U * (b - Math.sin(theta));                          // Vθ on the wall, m/s (15.9)
  const exterior = b => b + Math.sqrt(b * b - 1);                                     // r_s / R, (15.11)
  // ∫₀^θ C_p sin φ dφ in closed form, a = 2β: the vertical force on the arc from 0 to θ is −(ρU²R/2) times this.
  const arcSum = (a, th) => (1 - a * a) * (1 - Math.cos(th))
    - 4 * ((1 - Math.cos(th)) - (1 - Math.cos(th) ** 3) / 3) + 2 * a * th - a * Math.sin(2 * th);

  // Follow the level curve ψ = c from (x0, y0): Runge–Kutta steps along the velocity direction (sgn −1 goes against
  // the flow), each corrected onto ψ = c by Newton steps, so that every point is on the closed-form level curve.
  // ts is the time of flight (in R/U) summed from ds/|V|.
  function trace(b, c, x0, y0, sgn, o) {
    const H = 0.07, xs = [], ys = [], ts = [0];
    const dir = (px, py) => { const [u, v] = vel(b, px, py), s = Math.hypot(u, v) || 1e-12; return [sgn * u / s, sgn * v / s]; };
    const project = (px, py) => {
      for (let k = 0; k < 3; k++) {
        const [u, v] = vel(b, px, py), g2 = u * u + v * v || 1e-12, f = psi(b, px, py) - c;
        px -= f * (-v) / g2; py -= f * u / g2;
      }
      return [px, py];
    };
    let [x, y] = project(x0, y0), time = 0, turn = 0;
    xs.push(x); ys.push(y);
    for (let i = 0; i < (o.steps || 400); i++) {
      const k1 = dir(x, y), k2 = dir(x + H / 2 * k1[0], y + H / 2 * k1[1]);
      const k3 = dir(x + H / 2 * k2[0], y + H / 2 * k2[1]), k4 = dir(x + H * k3[0], y + H * k3[1]);
      const [nx, ny] = project(x + H / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), y + H / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]));
      const s0 = Math.hypot(...vel(b, x, y)), s1 = Math.hypot(...vel(b, nx, ny));
      if (s1 < (o.minSpeed ?? 0.03)) break;
      time += H * (1 / Math.max(s0, 1e-3) + 1 / s1) / 2;
      turn += Math.atan2(x * ny - y * nx, x * nx + y * ny);
      x = nx; y = ny; xs.push(x); ys.push(y); ts.push(time);
      if (o.loop && Math.abs(turn) >= TAU) { xs[xs.length - 1] = xs[0]; ys[ys.length - 1] = ys[0]; break; }
      if (o.near && i > 30 && Math.hypot(x - o.near[0], y - o.near[1]) < o.near[2]) { xs.push(o.near[0]); ys.push(o.near[1]); ts.push(time); break; }
      if (x > (o.xmax ?? 1e9) || x < (o.xmin ?? -1e9) || Math.abs(y) > (o.ymax ?? 1e9) || x * x + y * y < 1.0004) break;
    }
    return { xs, ys, ts };
  }
  // y at which the level c crosses the vertical line x = xs (ψ is monotonic in y on that line), or null.
  function seedY(b, c, xs, ymax) {
    let lo = -ymax, hi = ymax;
    const f = y => psi(b, xs, y) - c;
    if (f(lo) * f(hi) > 0) return null;
    for (let i = 0; i < 48; i++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }
  // y on the axis x = 0 between the wall (ψ = 0) and the exterior stagnation point where ψ(0, y) = c (c between ψ_s and 0).
  function axisY(b, c, rs) {
    let lo = 1, hi = rs;
    const f = y => psi(b, 0, y) - c;
    for (let i = 0; i < 48; i++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }
  const EXX_WIDE = 4.2, EXX_NARROW = 3.6, EXY = 3.1;   // the drawn window in units of R
  // The separatrix at β > 1: the level through the exterior stagnation point. A and B are the two branches that
  // go to the stream, C is the closed loop around the cylinder (it starts and ends at the stagnation point).
  function separatrix(b, ex) {
    const rs = exterior(b), cs = psi(b, 0, rs), k = 0.05 * Math.SQRT1_2;
    const far = { xmax: ex + 0.1, xmin: -ex - 0.1, ymax: EXY + 3.5, minSpeed: 1e-4, steps: 300 };
    return {
      level: cs, rs,
      A: trace(b, cs, k, rs + k, 1, far),
      B: trace(b, cs, -k, rs + k, -1, far),
      C: trace(b, cs, -k, rs - k, 1, { minSpeed: 1e-4, steps: 400, near: [0, rs, 0.07] }),
    };
  }

  /* ---------- planned numbers, from the equations of the chapter ---------- */
  const sepAt15 = separatrix(1.5, EXX_WIDE);
  const numbers = {
    U, R, rho: RHO,
    gamma_per_beta: GAMMA_PER_BETA,
    running: { beta: 0.5, gamma: GAMMA_PER_BETA * 0.5 },
    surface_stagnation: [0, 0.5, 1].map(b => ({ beta: b, angles_deg: [Math.asin(b) * 180 / Math.PI, 180 - Math.asin(b) * 180 / Math.PI] })),
    stagnation_point_m: [Math.cos(Math.asin(0.5)) * R, Math.sin(Math.asin(0.5)) * R],
    exterior: { beta: 1.5, r_over_R: exterior(1.5), r_m: exterior(1.5) * R, psi_over_UR: psi(1.5, 0, exterior(1.5)) },
    wall_speeds_mps: { beta: 0.5, top: wallV(0.5, Math.PI / 2), bottom: wallV(0.5, 1.5 * Math.PI), rear: wallV(0.5, 0) },
    wall_pressure: { beta: 0.5, cp_top: cp(0.5, Math.PI / 2), cp_bottom: cp(0.5, 1.5 * Math.PI), pa_top: cp(0.5, Math.PI / 2) * RHO * U * U / 2, pa_bottom: cp(0.5, 1.5 * Math.PI) * RHO * U * U / 2 },
    lift: { beta: 0.5, force_N_per_m: -FORCE_SCALE * arcSum(1, TAU), cl: -4 * Math.PI * 0.5 },
    // The film's velocity at a few points, for the check against finite differences of ψ (15.1).
    velocity_samples: [[0.5, 1.3, 0.4], [1.5, -0.7, 2], [0, 2, 1], [1.5, 0.3, -1.8], [1, 0.5, 1.4]].map(([b, x, y]) => ({ beta: b, x, y, uv: vel(b, x, y) })),
    // Points of the film's own separatrix loop and branches at β = 1.5, for the independent check of ψ.
    separatrix_points: { level: sepAt15.level, points: ['A', 'B', 'C'].flatMap(n => sepAt15[n].xs.filter((_, i) => i % 9 === 0).map((x, j) => [x, sepAt15[n].ys[j * 9]])) },
  };

  const RATE = 100 / 60;            // time of flight (R/U) per film second: the dots move at 1/60 of the true speed
  const PER = 2.4, CYCLE = 30, REACH = 18;   // spacing of the dots in time of flight, repeat length, longest path that gets dots
  const num = (v, d) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−');
  const signed = v => (Math.abs(v) < 0.05 ? '0' : (v > 0 ? '+' : '') + num(v, 1).replace(/\.0$/, ''));

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow, hash } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    // Side-by-side layout (picture left, readings right) when the readings fit beside a picture at least 40 px per R;
    // otherwise the readings go under the picture.
    ctx.font = `400 ${fs}px ${ctx.filmFont}`;
    const panel = Math.max(...['Vθ: top −10.5, bottom +29.5 m/s', 'separatrix ψ/(UR) = −0.651203', 'Γ = 4πURβ = 18.850 m²/s'].map(s => ctx.measureText(s).width)) + 8;
    const sideS = (w - 32 - panel - 22) / (2 * EXX_WIDE);
    const stacked = w < 600 || sideS < 40, pad = stacked ? 8 : 16, EXX = stacked ? EXX_NARROW : EXX_WIDE, step = stacked ? fs * 1.45 : fs * 1.9;
    let S, fx, fy, x0, y0;
    if (stacked) { S = Math.min((w - 2 * pad) / (2 * EXX), (h - 32 - 7 * step - 12) / (2 * EXY)); fx = w / 2; fy = 32 + EXY * S; x0 = pad; y0 = fy + EXY * S + step; }
    else { S = Math.min(sideS, (h - 50) / (2 * EXY)); fx = pad + EXX * S; fy = h / 2 + 12; x0 = fx + EXX * S + 22; y0 = 0.13 * h + fs; }
    const X = x => fx + x * S, Y = y => fy - y * S;

    // The circulation parameter β: 0 until 11 s, 0.5 from 21 s to 40 s, 1 from 45 s to 47 s, 1.5 from 52 s on.
    const beta = 0.5 * smooth(11, 21, t) + 0.5 * smooth(40, 45, t) + 0.5 * smooth(47, 52, t);
    const gamma = GAMMA_PER_BETA * beta, rs = beta > 1 ? exterior(beta) : 1;
    const thetaS = Math.asin(Math.min(1, beta));
    const pressure = smooth(26.5, 28.5, t) * (1 - smooth(39, 40, t));          // pressure arrows, beat 3
    const closed = smooth(54, 56, t);                                              // closed region, beat 5
    const trail = (pts, color, width, dash) => line(ctx, pts.xs.map((x, i) => [X(x), Y(pts.ys[i])]), color, width, dash);
    const at = (ln, tau) => {
      let lo = 0, hi = ln.ts.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ln.ts[mid] <= tau) lo = mid; else hi = mid; }
      const u = (tau - ln.ts[lo]) / Math.max(1e-9, ln.ts[hi] - ln.ts[lo]);
      return [ln.xs[lo] + (ln.xs[hi] - ln.xs[lo]) * u, ln.ys[lo] + (ln.ys[hi] - ln.ys[lo]) * u];
    };
    const dotR = stacked ? 2.3 : 3;
    // A text on a panel-coloured backing, for labels that sit among the streamlines.
    const tag = (s, x, y, o = {}) => {
      ctx.font = `${o.bold ? 700 : 400} ${fs}px ${ctx.filmFont}`;
      const width = ctx.measureText(s).width, left = o.align === 'right' ? x - width : o.align === 'center' ? x - width / 2 : x;
      ctx.fillStyle = theme.panel; ctx.fillRect(left - 3, y - fs * 0.85, width + 6, fs * 1.15);
      text(s, x, y, o);
    };

    ctx.save();
    ctx.beginPath(); ctx.rect(X(-EXX), Y(EXY), 2 * EXX * S, 2 * EXY * S); ctx.clip();

    /* the closed region (beat 5) under the lines */
    let sep = null;
    if (closed > 0.003 && beta > 1) {
      sep = separatrix(beta, EXX);
      faded(ctx, closed * 0.2, () => {
        ctx.beginPath(); sep.C.xs.forEach((x, i) => i ? ctx.lineTo(X(x), Y(sep.C.ys[i])) : ctx.moveTo(X(x), Y(sep.C.ys[i])));
        ctx.closePath(); ctx.fillStyle = theme.accent; ctx.fill();
      });
    }

    /* streamlines of ψ/(UR) = 0, ±0.5, ±1, ... through the left edge of the window */
    const lines = [];
    for (let j = -16; j <= 16; j++) {
      const c = 0.5 * j, y = seedY(beta, c, -EXX, EXY + 2.5);
      if (y !== null) lines.push({ j, ...trace(beta, c, -EXX, y, 1, { xmax: EXX + 0.1, ymax: EXY + 3.5, steps: 420 }) });
    }
    // Below β = 1 the dividing streamline ψ = 0 leaves the wall at the rear stagnation point.
    if (beta < 0.97) lines.push({ j: 99, ...trace(beta, 0, 1.04 * Math.cos(thetaS), 1.04 * Math.sin(thetaS), 1, { xmax: EXX + 0.1, ymax: EXY + 3.5, steps: 300, minSpeed: 0.004 }) });
    faded(ctx, 0.62, () => lines.forEach(ln => trail(ln, theme.muted, stacked ? 1.2 : 1.4)));

    /* closed streamlines and the separatrix (beat 5) */
    if (sep) {
      const cs = sep.level;
      faded(ctx, closed, () => {
        for (const f of [0.3, 0.6]) {
          const y = axisY(beta, f * cs, rs);
          const ring = trace(beta, f * cs, 0, y, 1, { loop: true, minSpeed: 1e-3, steps: 500 });
          trail(ring, theme.accent, 1.6);
          const T = ring.ts[ring.ts.length - 1];
          ctx.fillStyle = theme.dye;
          for (let k = 0; k < 3; k++) {
            const [dx, dy] = at(ring, (((RATE * (t - 54) + k * T / 3 + f * T) % T) + T) % T);
            ctx.beginPath(); ctx.arc(X(dx), Y(dy), dotR, 0, TAU); ctx.fill();
          }
        }
        trail(sep.A, theme.accent, stacked ? 2.6 : 3); trail(sep.B, theme.accent, stacked ? 2.6 : 3); trail(sep.C, theme.accent, stacked ? 2.6 : 3);
      });
    }

    /* dots: placed by time of flight along each streamline (a quadrature of ds/|V|), 1/60 of the true speed */
    faded(ctx, 0.9 * smooth(0, 1, t), () => {
      ctx.fillStyle = theme.dye;
      for (const ln of lines) {
        const total = Math.min(ln.ts[ln.ts.length - 1], REACH), off = hash(ln.j + 5) * CYCLE;
        for (let k = 0; k < CYCLE / PER; k++) {
          const tau = (((RATE * t + off + k * PER) % CYCLE) + CYCLE) % CYCLE;
          if (tau > total) continue;
          const a = smooth(0, 0.4, tau) * (1 - smooth(total - 0.4, total, tau)), [dx, dy] = at(ln, tau);
          if (Math.abs(dx) > EXX - 0.1 || Math.abs(dy) > EXY - 0.1) continue;   // a dot is not cut by the window edge
          faded(ctx, a, () => { ctx.beginPath(); ctx.arc(X(dx), Y(dy), dotR, 0, TAU); ctx.fill(); });
        }
      }
    });
    ctx.restore();

    /* the cylinder */
    ctx.beginPath(); ctx.arc(X(0), Y(0), S, 0, TAU); ctx.fillStyle = theme.panel; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2.5; ctx.stroke();
    // wall speed Vθ at the two shoulders: the number inside the cylinder, the arrow outside (0.5 R per U)
    const wall = 1 - smooth(26, 26.8, t) + smooth(40, 41, t);
    faded(ctx, Math.min(1, wall), () => {
      for (const [side, v] of [[1, wallV(beta, Math.PI / 2)], [-1, wallV(beta, 1.5 * Math.PI)]]) {
        const ux = -side * v / U * 0.25;                  // half the arrow in R: Vθ < 0 at the top points toward +x
        if (Math.abs(ux) * S > 3) arrow(ctx, X(-ux), Y(side * 1.2), X(ux), Y(side * 1.2), theme.eddy, 2.2, stacked ? 7 : 9);
        const speedText = `${num(Math.abs(v), 0)} m/s`;
        ctx.font = `400 ${fs}px ${ctx.filmFont}`;
        const outside = ctx.measureText(speedText).width > S * 1.15;
        const yLabel = outside ? (side > 0 ? Y(1.45) - fs * 0.2 : Y(-1.45) + fs * 1.2) : Y(side * 0.6) + fs * 0.35;
        text(speedText, X(0), yLabel, { align: 'center', color: theme.ink, plate: outside });
      }
    });
    // the circulation Γ, counterclockwise, as a ring with an arrowhead in the middle of the cylinder
    faded(ctx, smooth(0, 0.12, beta) * (1 - pressure), () => {
      const pts = [];
      for (let i = 0; i <= 30; i++) { const a = (50 + 290 * i / 30) * Math.PI / 180; pts.push([X(0.34 * Math.cos(a)), Y(0.34 * Math.sin(a))]); }
      line(ctx, pts.slice(0, -1), theme.accent, 2);
      arrow(ctx, ...pts[pts.length - 2], ...pts[pts.length - 1], theme.accent, 2, stacked ? 6 : 8);
      text('Γ', X(0), Y(0) + fs * 0.35, { align: 'center', bold: true });
    });

    /* pressure arrows on the wall (beat 3), and the force as the sum of the pressure around the wall */
    if (pressure > 0.003) {
      const a = 2 * beta, count = stacked ? 18 : 24, sweepTo = TAU * smooth(30.5, 37, t);
      faded(ctx, pressure, () => {
        for (let k = 0; k < count; k++) {
          const th = TAU * (k + 0.5) / count, p = cp(beta, th), len = 0.15 * Math.abs(p);
          if (len * S < 3) continue;
          const c = Math.cos(th), s = Math.sin(th), r0 = p > 0 ? 1 + len : 1, r1 = p > 0 ? 1 : 1 + len;
          arrow(ctx, X(r0 * c), Y(r0 * s), X(r1 * c), Y(r1 * s), p > 0 ? theme.dye : theme.eddy, th < sweepTo ? 2.6 : 1.6, stacked ? 6 : 8);
        }
      });
      const force = -FORCE_SCALE * arcSum(a, sweepTo), length = 1.9 * -force / (RHO * U * GAMMA_PER_BETA * 0.5);
      faded(ctx, smooth(30, 31, t) * (1 - smooth(39, 40, t)), () => {
        faded(ctx, during(30.3, 37.4, t, 0.4) * 0.8, () => line(ctx, [[X(1.05 * Math.cos(sweepTo)), Y(1.05 * Math.sin(sweepTo))], [X(2.5 * Math.cos(sweepTo)), Y(2.5 * Math.sin(sweepTo))]], theme.muted, 1.5, [4, 4]));
        arrow(ctx, X(0), Y(0), X(0), Y(-length), theme.accent, stacked ? 3.2 : 4, stacked ? 10 : 12);
        faded(ctx, smooth(0.3, 0.8, length), () => text('F′', X(0) + 10, Y(-0.55) + fs * 0.35, { bold: true }));
      });
    }

    /* stagnation points */
    const marks = beta < 1 ? [[Math.cos(thetaS), Math.sin(thetaS)], [-Math.cos(thetaS), Math.sin(thetaS)]] : [[0, rs]];
    for (const [mx, my] of marks) { ctx.beginPath(); ctx.arc(X(mx), Y(my), stacked ? 4 : 5, 0, TAU); ctx.fillStyle = theme.accent; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.5; ctx.stroke(); }
    faded(ctx, (1 - smooth(0.7, 0.8, beta)) * (1 - pressure), () => {   // the angle beside each point, while the two points are apart
      const deg = Math.round(thetaS * 180 / Math.PI);
      tag(`${deg}°`, X(2.15 * Math.cos(thetaS)), Y(2.15 * Math.sin(thetaS)) + fs * 0.35, { align: 'center', bold: true });
      tag(`${180 - deg}°`, X(-2.15 * Math.cos(thetaS)), Y(2.15 * Math.sin(thetaS)) + fs * 0.35, { align: 'center', bold: true });
    });
    faded(ctx, smooth(1.05, 1.15, beta), () => tag(`${num(rs, 3)}R`, X(0) + fs * 1.4, Y(rs) - fs * 1.2, { bold: true }));
    faded(ctx, smooth(0.3, 1, t) * (1 - smooth(9.5, 10.5, t)), () => text('mirror line', X(-EXX) + 4, Y(0) + fs * 1.55, { color: theme.muted, plate: true }));
    faded(ctx, smooth(55.5, 56.5, t), () => tag('separatrix', X(0) - fs * 1.5, Y(rs) - fs * 1.2, { align: 'right', color: theme.accent, bold: true }));

    /* readings */
    const rows = [], row = (slot, s, a = 1, o = {}) => rows.push([slot, s, a, o]);
    row(0, `β = ${num(beta, 2)}`, 1, { bold: true });
    row(1, `Γ = 4πURβ = ${num(gamma, 3)} m²/s`);
    if (beta < 1 - 1e-9) row(2, `stagnation: ${Math.round(thetaS * 180 / Math.PI)}° and ${180 - Math.round(thetaS * 180 / Math.PI)}°`);
    else if (beta <= 1 + 1e-9) row(2, 'both points meet at 90°');
    else row(2, `outer point: r = ${num(rs, 3)}R`);
    row(3, `Vθ: top ${signed(wallV(beta, Math.PI / 2))}, bottom ${signed(wallV(beta, 1.5 * Math.PI))} m/s`);
    row(4, 'F′ = 0 N/m: no lift', smooth(0.3, 0.8, t) * (1 - smooth(10.3, 10.8, t)));
    row(4, `Cp: top ${num(cp(beta, Math.PI / 2), 0)}, bottom ${num(cp(beta, 1.5 * Math.PI), 0)}`, smooth(27, 27.6, t) * (1 - smooth(39.7, 40.3, t)));
    row(4, 'closed streamlines inside', smooth(54.5, 55.5, t));
    const sweepTo = TAU * smooth(30.5, 37, t), lift = -FORCE_SCALE * arcSum(2 * beta, sweepTo);
    row(5, `F′${t < 37.2 ? ' so far' : ''} = ${num(lift, 2)} N/m`, smooth(30, 30.6, t) * (1 - smooth(39.7, 40.3, t)));
    row(5, `separatrix ψ/(UR) = ${num(psi(beta, 0, rs), 6)}`, smooth(54.5, 55.5, t));
    row(6, 'dots: 1/60 of true speed', 1, { color: theme.muted });
    for (const [slot, s, a, o] of rows) faded(ctx, a, () => text(s, x0, y0 + slot * step, o));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L31', section: 'stagnation', title: 'How circulation makes lift',
    question: 'How does circulation turn a flow without force into a flow with lift?',
    label: 'Exact', seconds: 62, numbers, draw,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'Without circulation, the flow above mirrors the flow below. There is no lift.' },
      { from: 10, to: 26, still: 22, caption: 'Add circulation. It helps the stream on one side and opposes it on the other.' },
      { from: 26, to: 40, still: 38.5, caption: 'The fast side has lower pressure. The difference gives a force across the stream.' },
      { from: 40, to: 54, still: 52.5, caption: 'With more circulation, the two stagnation points meet. Then one moves out into the fluid.' },
      { from: 54, to: 62, still: 62, caption: 'Some fluid now goes around the cylinder and does not join the stream.' },
    ],
    notes: [
      'The streamlines, speeds, pressures and forces are closed formulas of chapter 15, with U = 10 m/s, R = 0.10 m and ρ = 1.2 kg/m³ and β = Γ/(4πUR): the stream function ψ/(UR) = (r/R − R/r) sin θ − 2β ln(r/R) of (15.8), the velocity of (15.9), the wall speed Vθ = 2U(β − sin θ), the surface stagnation points sin θ = β of (15.10), the exterior stagnation radius r/R = β + √(β² − 1) of (15.11), the pressure coefficient Cp = 1 − (2β − 2 sin θ)² of (15.12), and the force F′ = −ρUΓ of (15.13).',
      'Convention of the chapter: the stream goes toward +x, the angle θ counts counterclockwise from +x, Γ is positive counterclockwise, and the force is the force on the solid, positive along +y. For Γ > 0 the upper side is slower (Vθ = −10 m/s and Cp = 0 at β = 0.5) and the lower side is faster (Vθ = +30 m/s and Cp = −8). The lower pressure is on the fast side, so F′ = −75.40 N/m points down. The two surface stagnation points move up, to 30° and 150° at β = 0.5, and meet at the upper shoulder (90°) at β = 1. For β = 1.5 the exterior stagnation point is above the cylinder, at θ = π/2 and r = 2.618R = 0.2618 m. Reversing Γ reverses all of this across the x-axis.',
      'The drawn curves are computed in the film. Each streamline is the level curve of (15.8) at ψ/(UR) = 0, ±0.5, ±1, ... that crosses the left edge of the window. The film follows the velocity direction in small Runge–Kutta steps and corrects every step onto the level with Newton steps, so each point lies on the closed-form level. The dividing curve that leaves the wall, the separatrix and the closed curves are traced the same way. Each picture is the steady flow at the value of β of that moment; there is no time-dependent term.',
      'The growth of β is chosen for the picture: β = 0.5 smooth(11 s, 21 s) + 0.5 smooth(40 s, 45 s) + 0.5 smooth(47 s, 52 s). It stops at β = 0.5, 1 and 1.5 so that the numbers can be read. The window is 8.4 R wide (7.2 R on a narrow picture) and 6.2 R high; the curves that leave it are cut off.',
      'The dots are placed by time of flight along each streamline at 1/60 of the true speed. The time of flight is a trapezoid sum of ds/|V| along the traced curve with steps of 0.07 R; it is not the closed formula of the chapter, and it is not checked independently. The ratios of the dot speeds follow the flow speed |V| of (15.9). For a fixed β a dot is a fluid particle on its path. While β grows, a dot shows where a particle would be if β stopped growing at that moment. The spacing of the dots, the factor 1/60 and the choice of levels are chosen for the picture.',
      'Pressure arrows: 24 arrows (18 on a narrow picture) on the wall, 0.15 R long for each unit of Cp. They point into the wall where Cp > 0 (a push) and away from the wall where Cp < 0 (a pull). In the third part the force arrow adds up the vertical pressure force of (15.6) from θ = 0 counterclockwise to the dashed marker: the sum is the closed integral of Cp sin θ, and at 2π it is F′ = −ρUΓ = −75.40 N/m (Γ = 6.283 m²/s). The sweep is a way to show the integral, not a change in time. The force arrow is drawn 1.9 R long for 75.40 N/m.',
      'At β = 1.5 the separatrix is the level ψ/(UR) = −0.651203 through the exterior stagnation point, not the level 0 of the wall, as the chapter warns. The curves inside it are closed (the levels 0.3 and 0.6 of the separatrix value are drawn; chosen for the picture), and the fluid on them goes around the cylinder. The two branches of the separatrix that go to the stream climb out of the window above the point. This is an irrotational flow with circulation, not a viscous separated wake.',
    ],
    sources: [
      'Chapter 15 of these notes, section "Stagnation points merge and then move off the surface", equations (15.8) to (15.13), Figures 15.1 and 15.2, and the pressure-force program with its printed values (lift −75.398224 N/m).',
      'NPTEL Fluid Mechanics, Prof. Sanjay Mittal, IIT Kanpur, Lecture 31, which the chapter section cites.',
    ],
  });
})();

/* L30. Added after L31; the film above is unchanged.
   Ideal flow past a cylinder, equations (15.4) and (15.5). */
(() => {
  'use strict';
  const textOf = (ctx, kit, theme, fs) => (s, x, y, o = {}) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
  function frame(ctx, w, h, fs, label, lines) {
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const top = 8 + fs * 1.7, foot = h - fs * 1.35 * lines - 8;
    return { top, foot, pad: w < 520 ? 8 : 16 };
  }

  function field(x, y) {
    const r = Math.hypot(x, y);
    if (r < 1.03) return [0, 0];
    const ct = x / r, st = y / r, ri = 1 / r;
    const vr = ct * (1 - ri * ri);
    const vt = -st * (1 + ri * ri);
    return [vr * ct - vt * st, vr * st + vt * ct];
  }
  function trace(y0) {
    const parts = [[]];
    let x = -3.4, y = y0;
    for (let n = 0; n < 180 && x < 3.6; n++) {
      const r = Math.hypot(x, y);
      if (r < 1.28) {
        x += 0.05;
        if (parts[parts.length - 1].length) parts.push([]);
        continue;
      }
      parts[parts.length - 1].push([x, y]);
      const [vx, vy] = field(x, y);
      const sp = Math.hypot(vx, vy) || 1;
      x += 0.05 * vx / sp;
      y += 0.05 * vy / sp;
    }
    return parts.filter(p => p.length > 1);
  }
  const flows = [0.15, 0.55, 1.15, 1.9].flatMap(y => [...trace(y), ...trace(-y)]);
  const l30 = { cp_front: 1, cp_shoulder: -3, cp_rear: 1, zero_deg: 30 };

  function drawL30(ctx, t, size, theme, kit) {
    const { w, h, fs } = size, { smooth, faded, line, arrow } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Exact', 2);
    const bandT = top + 2, bandB = foot - 6;
    const cx = pad + (w - 2 * pad) * 0.42, cy = (bandT + bandB) / 2;
    const scale = Math.min((w - 2 * pad) / 8, (bandB - bandT) / 5);
    const map = (x, y) => [cx + x * scale, cy - y * scale];
    const wake = smooth(49, 54, t);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(cx, cy, scale + 1.5, 0, Math.PI * 2, true);
    ctx.clip('evenodd');
    flows.forEach(pts => {
      const drawn = pts.filter(p => wake < 0.5 || p[0] < 0.15).map(p => map(p[0], p[1]));
      if (drawn.length > 1) line(ctx, drawn, theme.ink, 1.5);
    });
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, scale, 0, Math.PI * 2);
    ctx.fillStyle = theme.panel;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.ink;
    ctx.stroke();
    // One parcel along the upper surface, from the front (θ = π) to the rear (θ = 0). One pass.
    const ang = Math.PI * (1 - smooth(2, 36, t));
    faded(ctx, smooth(1, 3, t) * (1 - smooth(36, 37.4, t)), () => {
      ctx.fillStyle = theme.dye;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * scale, cy - Math.sin(ang) * scale, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    faded(ctx, smooth(38, 41, t) * (1 - smooth(47, 48, t)), () => {
      arrow(ctx, cx - scale - 26, cy, cx - scale - 4, cy, theme.ink, 3, 8);
      arrow(ctx, cx + scale + 26, cy, cx + scale + 4, cy, theme.ink, 3, 8);
    });
    faded(ctx, wake, () => {
      // Wake lines start on the surface and are clipped to the outside, so they cannot cross the outline.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.arc(cx, cy, scale, 0, Math.PI * 2, true);
      ctx.clip('evenodd');
      [1, -1].forEach(sign => {
        const ang = sign * 0.95;
        const x0 = Math.cos(ang), y0 = Math.sin(ang);
        line(ctx, [map(x0, y0), map(2.35, sign * 1.45)], theme.eddy, 2, [6, 4]);
      });
      ctx.restore();
    });
    const base = foot + fs * 1.15;
    faded(ctx, smooth(2, 4, t) * (1 - smooth(9.5, 10.5, t)), () => text('Cp = 1', pad, base, { bold: true }));
    faded(ctx, smooth(14, 16, t) * (1 - smooth(22.5, 23.5, t)), () => text('shoulder Cp = −3', pad, base, { bold: true }));
    faded(ctx, smooth(26, 28, t) * (1 - smooth(35, 36, t)), () => text('Cp = 0 at 30°', pad, base, { bold: true }));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L30', section: 'pressure', title: 'The cylinder that feels no drag',
    question: 'How can a stream flow past a cylinder and not push it?',
    label: 'Exact', seconds: 58, numbers: l30, draw: drawL30,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'At the front the stream stops. The pressure there is high, and it pushes the cylinder back.' },
      { from: 11, to: 24, still: 18, caption: 'Then the fluid speeds up to twice the stream speed. The pressure falls far below the stream value.' },
      { from: 24, to: 37, still: 32, caption: 'On the rear, it slows again. The pressure returns to the same high value.' },
      { from: 37, to: 48, still: 44, caption: 'Front and rear pushes cancel exactly. This ideal flow gives no drag.' },
      { from: 48, to: 58, still: 55, caption: 'Real fluid loses energy near the wall and cannot finish this climb. It separates, and drag appears.' },
    ],
    notes: [
      'Exact for the ideal flow. With the chapter angle measured from the rear stagnation, Cp = 1 − 4 sin²θ. That is 1 at the front and the rear, −3 at the shoulders, and 0 at 30° and 150°. The surface speed is 2U sinθ, so the shoulder speed is 2U. The pressure integral (15.5) is exactly zero.',
      'The streamlines are the potential flow ψ = U(r − R²/r) sinθ, traced from the velocity and kept off the cylinder, so the outline is one stroke. The last picture fades the rear streamlines and draws a dashed separation sketch. The evidence label stays Exact on every beat: the pressures, the streamlines and the zero drag are the ideal solution, and the picture does not add a second evidence word.',
    ],
    sources: ['Chapter 15, equations (15.4) and (15.5), and the ideal-flow discussion in that section.'],
  });
})();
