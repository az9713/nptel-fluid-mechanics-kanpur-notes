/* Films of chapter 13. Each film is its own block: L26 (#rotation), L27 (#orthogonality). */

/* Film L26, chapter 13: going around is not the same as spinning (13.3, 13.4). */
(() => {
  'use strict';
  const OMEGA0 = 0.25;                 // rigid rotation, 1/s: chosen for the picture
  const C = 1;                         // free vortex V_theta = c/r, m^2/s (chapter 13)
  const U = 1, H = 0.5;                // Couette flow between y = -h and y = h, m/s and m (chapter 13)
  const R0 = 2, ARM = 0.4, EDGE = 2.6, HOLE = 0.5;   // path radius, half arm, edge of the view, excluded centre (m)
  const PERIOD = 2, SLOW = 0.25;       // film seconds between new crosses; flow seconds per film second in the shear flow
  const START = -Math.PI / 2;          // the cross starts below the centre

  // Velocity gradients G_ij = dV_i/dx_j of the three fields at (x, y), written out from the velocity.
  const GRAD = {
    rigid: () => [[0, -OMEGA0], [OMEGA0, 0]],                              // V = Omega0 (-y, x)
    vortex: (x, y) => { const r4 = (x * x + y * y) ** 2;                   // V = c (-y, x) / r^2
      return [[2 * C * x * y / r4, C * (y * y - x * x) / r4], [C * (y * y - x * x) / r4, -2 * C * x * y / r4]]; },
    shear: () => [[0, U / (2 * H)], [0, 0]],                               // V_x = U (1 + y/h) / 2
  };
  // (13.3): omega_z = dV_y/dx - dV_x/dy. A line along x turns at dV_y/dx, a line along y at -dV_x/dy.
  const vorticity = G => G[1][0] - G[0][1];
  const arms = G => ({ alongX: G[1][0], alongY: -G[0][1] });
  // At (R0, 0) the radial arm lies along x and the arm along the path along y. In the shear flow the path is along x.
  const rigidArms = arms(GRAD.rigid()), vortexArms = arms(GRAD.vortex(R0, 0)), shearArms = arms(GRAD.shear());
  const numbers = {
    rigid_vorticity: vorticity(GRAD.rigid()), rigid_arm_rates: [rigidArms.alongX, rigidArms.alongY],
    vortex_speed_r1_r2: [C / 1, C / 2], vortex_vorticity_r1_r2: [vorticity(GRAD.vortex(1, 0)), vorticity(GRAD.vortex(0, 2))],
    vortex_arm_rates: [vortexArms.alongX, vortexArms.alongY],                 // across the path, along the path
    shear_vorticity: vorticity(GRAD.shear()), shear_rotation: vorticity(GRAD.shear()) / 2, shear_arm_rates: [shearArms.alongY, shearArms.alongX],
    path_speed: [OMEGA0 * R0, C / R0, U / 2],
  };
  const signed = (v, places = 2) => Math.abs(v) < 1e-12 ? '0' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(places);
  const plain = (v, places = 2) => (v < -1e-12 ? '−' : '') + Math.abs(v).toFixed(places);

  // Angular speed of a material point at radius r in the circular flows.
  const spin = (kind, r) => kind === 'rigid' ? OMEGA0 : C / (r * r);
  // A cross made at time t0 at the centre angle a0, carried to time t: two straight material lines, each of 9 points.
  function circleCross(kind, a0, t0, t) {
    const along = s => [Math.hypot(R0, s), a0 + Math.atan2(s, R0)], across = s => [R0 + s, a0];
    const move = ([r, a]) => { const b = a + spin(kind, r) * (t - t0); return [r * Math.cos(b), r * Math.sin(b)]; };
    const line = f => Array.from({ length: 9 }, (_, i) => move(f((i - 4) / 4 * ARM)));
    return { across: line(across), along: line(along), start: [a0, a0 + Math.PI / 2] };
  }
  function shearCross(x0, t0, t) {
    const tau = SLOW * (t - t0), move = ([x, y]) => [x + U * (1 + y / H) / 2 * tau, y];
    const line = f => Array.from({ length: 9 }, (_, i) => move(f((i - 4) / 4 * ARM)));
    return { across: line(s => [x0, s]), along: line(s => [x0 + s, 0]), start: [Math.PI / 2, 0] };
  }

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, faded, line, arrow, clamp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16;
    const dot = (x, y, r, color) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = color; ctx.fill(); };
    const ring = (x, y, r, color, width, dash = []) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.setLineDash([]); };

    /* the scenes: rigid 0-12 s, free vortex 12-27 s, shear 27-41 s, all three 41-52 s */
    const fadeA = 1 - smooth(11.4, 12.2, t), fadeB = smooth(12, 12.8, t) * (1 - smooth(26.4, 27.2, t));
    const fadeC = smooth(27, 27.8, t) * (1 - smooth(40.4, 41.2, t)), fadeD = smooth(41, 41.8, t);
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const tall = ctx.measureText('Mg²');
    const ascent = tall.actualBoundingBoxAscent || fs * 0.92, descent = tall.actualBoundingBoxDescent || fs * 0.28;
    const step = Math.max(fs * (narrow ? 1.55 : 1.75), ascent + descent + 5);
    const maxR = narrow ? Math.min(0.44 * w, 0.3 * h) : Math.min(0.45 * h, 0.23 * w);
    const fitR = (h - 12 - fs * 1.15 - 8 * step - descent) / 2;
    const R = narrow ? Math.max(56, Math.min(maxR, fitR)) : maxR;
    const big = narrow ? { cx: w / 2, cy: 6 + R, R } : { cx: 0.25 * w, cy: 0.5 * h, R };
    const col = narrow ? { x: pad, y: big.cy + big.R + fs * 1.15 + step } : { x: 0.52 * w, y: 0.2 * h };

    // A circular flow in a view: water disc, path, tracers, and the excluded centre of the free vortex.
    const circleFlow = (v, kind, time, tracers) => {
      const k = v.R / EDGE;
      ctx.beginPath(); ctx.arc(v.cx, v.cy, v.R, 0, 2 * Math.PI); ctx.fillStyle = theme.water; ctx.fill();
      ring(v.cx, v.cy, v.R, kind === 'rigid' ? theme.ink : theme.muted, kind === 'rigid' ? 2.5 : 1.2, kind === 'rigid' ? [] : [6, 5]);
      ring(v.cx, v.cy, R0 * k, theme.muted, 1, [3, 5]);
      if (tracers) for (const [r, n] of [[1.25, 6], [1.6, 7], [2.4, 9]]) for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * (i + 0.37 * r) / n + spin(kind, r) * time;
        dot(v.cx + r * k * Math.cos(a), v.cy - r * k * Math.sin(a), narrow ? 2 : 2.5, theme.muted);
      }
      if (kind === 'vortex') {
        ctx.beginPath(); ctx.arc(v.cx, v.cy, HOLE * k, 0, 2 * Math.PI); ctx.fillStyle = theme.panel; ctx.fill();
        ring(v.cx, v.cy, HOLE * k, theme.ink, 1.5, [3, 3]);
      } else dot(v.cx, v.cy, 3, theme.ink);
      return k;
    };
    // The cross: the arm across the path is solid, the arm along the path is dashed. Dotted lines: directions at the start of this cross.
    const drawCross = (cross, toScreen, alpha, marks) => faded(ctx, alpha, () => {
      const across = cross.across.map(toScreen), along = cross.along.map(toScreen), c = across[4];
      if (marks) {
        const L = Math.hypot(across[8][0] - c[0], across[8][1] - c[1]) * 1.25;
        for (const a of cross.start) line(ctx, [[c[0] - L * Math.cos(a), c[1] + L * Math.sin(a)], [c[0] + L * Math.cos(a), c[1] - L * Math.sin(a)]], theme.muted, 1, [2, 4]);
        // Arcs from the start direction to the present direction: the turn of each arm since this cross was made.
        [[across, theme.dye, []], [along, theme.eddy, [4, 3]]].forEach(([arm, color, dash], i) => {
          const d = [arm[5][0] - arm[3][0], -(arm[5][1] - arm[3][1])], a0 = cross.start[i];
          const turn = Math.atan2(Math.cos(a0) * d[1] - Math.sin(a0) * d[0], Math.cos(a0) * d[0] + Math.sin(a0) * d[1]);
          if (Math.abs(turn) < 0.03) return;
          const pts = Array.from({ length: 13 }, (_, j) => { const a = a0 + turn * j / 12; return [c[0] + L * 0.9 * Math.cos(a), c[1] - L * 0.9 * Math.sin(a)]; });
          line(ctx, pts.slice(0, 12), color, 2, dash);
          arrow(ctx, ...pts[10], ...pts[12], color, 2, 7);
        });
      }
      line(ctx, along, theme.eddy, 3.5, [6, 4]);
      line(ctx, across, theme.dye, 3.5);
      dot(...c, 3.5, theme.ink);
    });
    // New crosses every PERIOD seconds from `from`; each one fades in and the one before fades out.
    const crosses = (from, make, toScreen, scene) => {
      const k = Math.floor((t - from) / PERIOD);
      for (const j of [k - 1, k]) {
        if (j < 0) continue;
        const t0 = from + j * PERIOD, alpha = smooth(t0, t0 + 0.4, t) * (1 - smooth(t0 + PERIOD, t0 + PERIOD + 0.4, t));
        drawCross(make(t0), toScreen, scene * alpha, j === k);
      }
    };
    const rows = (lines, alpha) => faded(ctx, alpha, () => lines.forEach(([s, o], i) => text(s, col.x, col.y + i * step, o)));
    const muted = { color: theme.muted }, bold = { bold: true };

    /* beats 1 and 2: the tank */
    faded(ctx, 1 - smooth(26.4, 27.2, t), () => {
      const k = big.R / EDGE, screen = ([x, y]) => [big.cx + x * k, big.cy - y * k];
      ctx.beginPath(); ctx.arc(big.cx, big.cy, big.R, 0, 2 * Math.PI); ctx.fillStyle = theme.water; ctx.fill();
      faded(ctx, fadeA, () => circleFlow(big, 'rigid', t, true));
      faded(ctx, smooth(12, 12.8, t), () => {
        circleFlow(big, 'vortex', t - 12, true);
        text('centre excluded', big.cx, narrow ? big.cy + big.R + fs * 1.15 : big.cy - big.R - fs * 0.15, { align: 'center', bold: true });
      });
      crosses(0, t0 => circleCross('rigid', START + OMEGA0 * t0, t0, t), screen, fadeA);
      crosses(12, t0 => circleCross('vortex', START + C / R0 ** 2 * (t0 - 12), t0, t), screen, smooth(12, 12.8, t));
    });
    const arm = ['dashed arm (along): ', 'solid arm (across): '], rate = v => `${signed(v)} rad/s`;
    rows([['rigid rotation, like a solid disk', bold], [`Ω₀ = ${OMEGA0.toFixed(2)} s⁻¹ (chosen)`], [`path: circle r = 2 m, ${numbers.path_speed[0].toFixed(2)} m/s`],
      [arm[0] + rate(numbers.rigid_arm_rates[1])], [arm[1] + rate(numbers.rigid_arm_rates[0])],
      [`mean spin ${rate((numbers.rigid_arm_rates[0] + numbers.rigid_arm_rates[1]) / 2)}`, bold], [`vorticity ω = ${plain(numbers.rigid_vorticity)} s⁻¹`], ['counter-clockwise is +', muted]], fadeA);
    rows([['free vortex, c = 1 m²/s', bold], [`speed c/r: ${numbers.path_speed[1].toFixed(2)} m/s at r = 2 m`], ['a new cross every 2 s'],
      [arm[0] + rate(numbers.vortex_arm_rates[1])], [arm[1] + rate(numbers.vortex_arm_rates[0])],
      [`mean spin ${plain((numbers.vortex_arm_rates[0] + numbers.vortex_arm_rates[1]) / 2, 0)}`, bold], [`vorticity ${plain(numbers.vortex_vorticity_r1_r2[1], 0)} for r > 0`], ['counter-clockwise is +', muted]], fadeB);

    /* beat 3: the shear flow between two plates */
    const plates = (v, time, tracers) => {   // v: left, right, middle y, px per m
      const top = v.cy - H * v.k, bottom = v.cy + H * v.k;
      ctx.fillStyle = theme.water; ctx.fillRect(v.l, top, v.r - v.l, bottom - top);
      line(ctx, [[v.l, bottom], [v.r, bottom]], theme.ink, 3); line(ctx, [[v.l, top], [v.r, top]], theme.ink, 3);
      for (let x = v.l + 6; x < v.r; x += 12) line(ctx, [[x, bottom + 2], [x - 6, bottom + 8]], theme.ink, 1);   // fixed plate
      const shift = ((U * SLOW * time * v.k) % 24 + 24) % 24;   // marks on the moving plate
      for (let x = v.l + shift; x < v.r; x += 24) line(ctx, [[x, top - 2], [x + 8, top - 2]], theme.ink, 3);
      const x0 = v.l + 8, gain = v.prof;   // the velocity profile
      line(ctx, [[x0, top], [x0, bottom]], theme.ink, 1.5);
      for (const y of [-0.5, -0.25, 0, 0.25, 0.5]) { const u = U * (1 + y / H) / 2; if (u > 0) arrow(ctx, x0, v.cy - y * v.k, x0 + u * gain, v.cy - y * v.k, theme.ink, 1.5, 6); }
      if (tracers) for (const y of [-0.375, -0.125, 0.125, 0.375]) {
        const L = v.r - v.l - gain - 20, u = U * (1 + y / H) / 2;
        for (let i = 0; i < 6; i++) {
          const x = v.l + gain + 16 + (((i / 6 + 0.13 * y) * L + u * SLOW * time * v.k) % L + L) % L;
          dot(x, v.cy - y * v.k, narrow ? 2 : 2.5, theme.muted);
        }
      }
    };
    const shearView = narrow ? { l: pad, r: w - pad, cy: big.cy, k: Math.min(100, 0.33 * w), prof: 36 } : { l: pad, r: 0.48 * w, cy: 0.5 * h, k: 150, prof: 60 };
    faded(ctx, fadeC, () => {
      const v = shearView, xs = v.l + v.prof + (narrow ? 20 : 50);
      ctx.save();
      if (!narrow) { ctx.beginPath(); ctx.rect(0, 0, col.x - 12, h); ctx.clip(); }
      plates(v, t - 27, true);
      text('top plate moves at U', v.r, v.cy - H * v.k - 10, { align: 'right' });
      const screen = ([x, y]) => [xs + (x - 0) * v.k, v.cy - y * v.k];
      crosses(27, t0 => shearCross(U / 2 * SLOW * (t0 - 27), t0, t), screen, 1);
      ctx.restore();
    });
    rows([['shear flow, U = 1 m/s, h = 0.50 m', bold], [`path: straight, ${numbers.path_speed[2].toFixed(2)} m/s`], ['slow motion ×¼, a new cross every 2 s'],
      [arm[0] + rate(numbers.shear_arm_rates[1])], [arm[1] + rate(numbers.shear_arm_rates[0])],
      [`mean spin ${rate(numbers.shear_rotation)}`, bold], [`vorticity ω = ${plain(numbers.shear_vorticity)} s⁻¹`], ['counter-clockwise is +', muted]], fadeC);

    /* beat 4: the three flows with vorticity meters (small paddle wheels that turn at the mean arm rate, omega/2) */
    faded(ctx, fadeD, () => {
      const tau = t - 41, top = narrow ? fs * 2.6 : fs * 2.4;
      text('each meter turns at ω/2', pad, fs * 1.4, muted);
      const panels = [['rigid rotation', 'path: circle', numbers.rigid_vorticity], ['free vortex', 'path: circle', numbers.vortex_vorticity_r1_r2[1]],
        ['shear flow', 'path: straight', numbers.shear_vorticity]];
      const part = narrow ? (h - top - 6) / 3 : (w - 2 * pad) / 3;
      panels.forEach(([name, path, omega], i) => {
        const side = narrow ? Math.min(part - 10, 0.42 * w) : Math.min(0.9 * part, 0.54 * h);
        const box = narrow ? { x: pad, y: top + i * part + 4 } : { x: pad + i * part + (part - side) / 2, y: top + 6 };
        const tx = narrow ? pad + side + 12 : pad + i * part + 0.06 * part, ty = narrow ? box.y + fs * 1.2 : box.y + side + fs * 1.5;
        const ls = narrow ? fs * 1.35 : fs * 1.5, wheel = side * 0.11;
        const paddle = (x, y, a) => {
          for (let j = 0; j < 4; j++) line(ctx, [[x, y], [x + wheel * Math.cos(a + j * Math.PI / 2), y - wheel * Math.sin(a + j * Math.PI / 2)]], theme.ink, 3);
          dot(x + wheel * Math.cos(a), y - wheel * Math.sin(a), 3.5, theme.dye);
          ring(x, y, 3.5, theme.ink, 1.5);
        };
        if (i < 2) {
          const v = { cx: box.x + side / 2, cy: box.y + side / 2, R: side / 2 }, kind = i ? 'vortex' : 'rigid', k = circleFlow(v, kind, tau, false);
          const a = START + 0.25 * tau;
          paddle(v.cx + R0 * k * Math.cos(a), v.cy - R0 * k * Math.sin(a), 0.4 + (i ? 0 : OMEGA0 * tau));
        } else {
          const v = { l: box.x, r: box.x + side, cy: box.y + side / 2, k: Math.min(side * 0.4, (side - 40) / 1.9), prof: side * 0.14 };
          plates(v, tau, false);
          paddle(v.l + v.prof + 24 + U / 2 * SLOW * tau * v.k, v.cy, 0.4 + numbers.shear_rotation * SLOW * tau);
        }
        text(name, tx, ty, bold); text(path, tx, ty + ls); text(`vorticity ${plain(omega, omega ? 2 : 0)} s⁻¹`, tx, ty + 2 * ls);
        if (i === 2) text('slow motion ×¼', tx, ty + 3 * ls, muted);
        // meter: a bar from −1 to +1 per second, filled from 0 to the vorticity
        const bw = narrow ? Math.min(110, w - tx - pad) : 0.7 * part, by = ty + (i === 2 ? 3.5 : 2.6) * ls, bh = 10, mid = tx + bw / 2;
        ctx.fillStyle = theme.dye; ctx.fillRect(Math.min(mid, mid + omega * bw / 2), by, Math.abs(omega) * bw / 2, bh);
        ctx.strokeStyle = theme.muted; ctx.lineWidth = 1.2; ctx.strokeRect(tx, by, bw, bh);
        line(ctx, [[mid, by - 4], [mid, by + bh + 4]], theme.ink, 2);
      });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L26', section: 'rotation', title: 'Going around is not the same as spinning',
    question: 'Does fluid that moves in a circle always rotate?',
    label: 'Exact', seconds: 52, numbers, draw,
    beats: [
      { from: 0, to: 12, still: 11, caption: 'In this tank the water turns like a solid wheel. The small cross goes around and also spins.' },
      { from: 12, to: 27, still: 25.5, caption: 'In a free vortex, the cross also goes around. But its two arms turn opposite ways. The mean spin is zero.' },
      { from: 27, to: 41, still: 39.5, caption: 'Now the path is straight. But the top moves faster than the bottom, so the cross spins.' },
      { from: 41, to: 52, still: 52, caption: 'Vorticity measures local spin. It does not measure the shape of the path.' },
    ],
    notes: [
      'Each cross is two short material lines that start perpendicular. Every point of each line moves exactly with the stated velocity field, so the motion evaluates closed formulas. The solid arm starts across the path, the dashed arm along it. The dotted lines show the directions at the start of the present cross, and the small arcs show how far each arm has turned since then.',
      'The arm rates come from (13.3): a line along x turns counter-clockwise at ∂V_y/∂x, a line along y at −∂V_x/∂y, and the mean of the two is the local rotation rate Ω_z = ω_z/2. Counter-clockwise is positive.',
      'Rigid rotation: the angular speed Ω₀ = 0.25 s⁻¹ is chosen for the picture; the chapter gives no value. Both arms turn at +0.25 rad/s, and (13.4) gives ω_z = 2Ω₀ = 0.50 s⁻¹.',
      'Free vortex V_θ = c/r with c = 1 m²/s, from the chapter: 1 m/s at r = 1 m and 0.50 m/s at r = 2 m, and ω_z = 0 for r > 0 by (13.4). At the path radius of 2 m the two arms start at +0.25 and −0.25 rad/s. The zero mean holds for perpendicular arms. The arms do not stay perpendicular, so the film makes a new cross every 2 s. The centre is not part of the field and has no cross.',
      'Shear flow: the chapter\'s Couette field V_x = U(1 + y/h)/2 with U = 1 m/s and h = 0.50 m gives ω_z = −1.00 s⁻¹ and Ω_z = −0.50 s⁻¹. This part runs in slow motion at a quarter of the flow speed, and a new cross starts every 2 s of film (0.5 s of flow).',
      'The rigid rotation and the free vortex run at true speed, and the cross moves at 0.50 m/s in all three flows. The meters in the last part are drawn paddle wheels that turn at the mean arm rate ω/2; their size is not to scale.',
    ],
    sources: ['Chapter 13 of these notes, section "Local rotation is different from streamline curvature", equations (13.3) and (13.4) and the Couette example.'],
  });
})();

/* Film L27, chapter 13: two sets of curves that cross squarely (13.19, 13.20). */
(() => {
  'use strict';
  const A = 0.5, XMAX = 2, YMAX = 1, P = [1, 0.5];          // a in 1/s; the rectangle of Figure 13.2 in m; the marked point
  const phi = (x, y) => A * (x * x - y * y) / 2, psi = (x, y) => A * x * y;   // m^2/s
  const velocity = (x, y) => [A * x, -A * y];               // grad phi (13.19)
  const V = velocity(...P);
  // Conformal bend of the (phi, psi) grid: zeta = 4^(1-p) W^p + (2p - 1)/4. p = 1: a square grid; p = 1/2: zeta^2 = 4 W, that is W = a zeta^2 / 2.
  const bend = (f, s, p) => {
    const r = Math.hypot(f, s) ** p, q = p * Math.atan2(s, f), g = 4 ** (1 - p);
    return [g * r * Math.cos(q) + (2 * p - 1) / 4, g * r * Math.sin(q)];
  };
  const cornerAngle = (f, s, p, d = 1e-6) => {   // angle between the images of a phi step and a psi step, degrees
    const o = bend(f, s, p), u = bend(f + d, s, p), v = bend(f, s + d, p);
    const a = [u[0] - o[0], u[1] - o[1]], b = [v[0] - o[0], v[1] - o[1]];
    return Math.acos((a[0] * b[0] + a[1] * b[1]) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI;
  };
  const CELL = [phi(...P), psi(...P)], STEP = 0.125;   // the small cell starts at the marked point; grid step m^2/s
  const numbers = {
    a: A, point: P, velocity: V, slope_streamline: V[1] / V[0], slope_equipotential: -V[0] / V[1], slope_product: (V[1] / V[0]) * (-V[0] / V[1]),
    flux_top: psi(XMAX, YMAX) - psi(0, YMAX), flux_right: psi(XMAX, YMAX) - psi(XMAX, 0),
    dW_dzeta: [A * P[0], A * P[1]], corner_angle_deg: Math.atan2(1, 1) * 180 / Math.PI,   // phi = 0 is the line y = x
    grid_angle_deg: [1, 0.75, 0.5].map(p => cornerAngle(...CELL, p)),
  };
  const fmt = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);

  // Level curves inside the window [0, X] x [0, Y], as lists of points in m.
  const level = (value, X, Y) => {
    const out = [], c = 2 * value / A;
    for (let i = 0; i <= 80; i++) {
      const pt = c >= 0 ? (y => [Math.sqrt(c + y * y), y])(Y * i / 80) : (x => [x, Math.sqrt(x * x - c)])(X * i / 80);
      if (pt[0] <= X + 1e-9 && pt[1] <= Y + 1e-9) out.push(pt);
    }
    return out;
  };
  const stream = (value, X, Y) => {
    const out = [], c = value / A, x0 = c / Y;
    for (let i = 0; i <= 80; i++) { const x = x0 + (X - x0) * i / 80; if (x > 0) out.push([x, c / x]); }
    return out;
  };

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow } = kit;
    const pad = narrow ? 8 : 16, GAP = 2;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const rich = (parts, x, y, o = {}) => {   // a part that starts with '_' is a subscript
      const px = o.px || fs, small = Math.max(12, px * 0.72);
      let left = x;
      for (const p of [].concat(parts)) {
        const sub = p[0] === '_', s = sub ? p.slice(1) : p;
        if (sub) left += GAP;
        text(s, left, y + (sub ? px * 0.3 : 0), { ...o, px: sub ? small : px });
        left += ctx.measureText(s).width + (sub ? GAP : 0);
      }
    };
    const dot = (x, y, r, color) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = color; ctx.fill(); };

    /* the plot: equal scales in x and y */
    const left = narrow ? pad + 26 : pad + 34, plotW = narrow ? w - left - pad - 26 : 0.55 * w - left;
    const top = narrow ? fs * 2.6 : Math.max(fs * 4, 0.5 * h - plotW / 4 - fs), bottom = top + plotW / 2;
    const zoom = 4 ** smooth(42.6, 45.8, t), SX = XMAX / zoom, SY = YMAX / zoom, k = plotW / SX;
    const S = ([x, y]) => [left + x * k, bottom - y * k];
    const tilt = 0.95 * (1 - smooth(3.5, 7.5, t));       // beat 1: the hill turns down to a map
    const H3 = (x, y) => [left + x * k, bottom - k * (y * Math.cos(tilt) + 0.55 * phi(x, y) * Math.sin(tilt))];
    const col = narrow ? { x: pad, y: bottom + fs * 3.3 } : { x: 0.62 * w, y: Math.max(fs * 4, 0.13 * h) };
    const step = narrow ? fs * 1.45 : fs * 1.75;
    const rows = (list, from, alpha) => faded(ctx, alpha, () => list.forEach(([parts, start, o], i) =>
      faded(ctx, smooth(start, start + 0.5, t), () => rich(parts, col.x, col.y + (from + i) * step, o || {}))));
    const curve = (pts, map, color, width, dash) => line(ctx, pts.map(p => map(...p)), color, width, dash);
    const SOLID = [], DASH = [7, 5];

    /* water, walls and open edges */
    const flat = tilt < 0.002;
    ctx.save();
    if (flat) {
      ctx.fillStyle = theme.water; ctx.fillRect(left, top, plotW, plotW / 2);
    } else {
      const edge = [];
      for (let i = 0; i <= 20; i++) edge.push(H3(XMAX * i / 20, 0));
      for (let i = 0; i <= 20; i++) edge.push(H3(XMAX, YMAX * i / 20));
      for (let i = 20; i >= 0; i--) edge.push(H3(XMAX * i / 20, YMAX));
      for (let i = 20; i >= 0; i--) edge.push(H3(0, YMAX * i / 20));
      ctx.beginPath(); edge.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); ctx.closePath(); ctx.fillStyle = theme.water; ctx.fill();
      line(ctx, edge, theme.ink, 1.5);
      faded(ctx, Math.sin(tilt), () => {   // the base of the hill and posts to the surface
        const base = (x, y) => [left + x * k, bottom - k * y * Math.cos(tilt)];
        line(ctx, [base(0, 0), base(XMAX, 0), base(XMAX, YMAX), base(0, YMAX), base(0, 0)], theme.muted, 1, [2, 4]);
        for (const [x, y] of [[XMAX, 0], [XMAX, YMAX], [1, 0]]) line(ctx, [base(x, y), H3(x, y)], theme.muted, 1, [2, 4]);
      });
    }
    ctx.beginPath(); ctx.rect(left - 1, top - 1, plotW + 2, plotW / 2 + 2);
    if (flat) ctx.clip();
    const map = flat ? (x, y) => S([x, y]) : H3;

    /* beats 1 and 2: level lines of phi, the velocity at P, streamlines */
    const early = 1 - smooth(23.6, 24.4, t);
    if (t < 24.5) faded(ctx, early, () => {
      for (let j = -2; j <= 8; j++) {
        const coarse = j % 2 === 0;
        faded(ctx, coarse ? smooth(0, 0.6, t) : smooth(7.6, 8.6, t), () => curve(level(j * STEP, XMAX, YMAX), map, theme.dye, 1.6, DASH));
      }
      faded(ctx, smooth(16.2, 17.4, t), () => { for (let j = 1; j <= 8; j++) if (j !== 2) curve(stream(j * STEP, XMAX, YMAX), map, theme.eddy, 1.6, SOLID); });
      curve(level(phi(...P), XMAX, YMAX), map, theme.dye, 3, DASH);   // the level line through P
      // the streamline through P, drawn along the flow
      const path = stream(psi(...P), XMAX, YMAX), n = Math.round((path.length - 1) * smooth(12.5, 16, t));
      if (n > 0) curve(path.slice(0, n + 1), map, theme.eddy, 3, SOLID);
      for (const x of [0.65, 1.45]) faded(ctx, smooth(12.5 + 3.5 * (x - 0.5) / 1.5, 13 + 3.5 * (x - 0.5) / 1.5, t), () => {
        const y = psi(...P) / A / x, v = velocity(x, y), m = 0.16 / Math.hypot(...v), a = S([x, y]), b = S([x + v[0] * m, y + v[1] * m]);
        arrow(ctx, ...a, ...b, theme.eddy, 2.5, 9);
      });
      // the velocity at P and the right angle
      faded(ctx, smooth(7.6, 8.4, t), () => {
        const a = map(...P), b = S([P[0] + V[0], P[1] + V[1]]);
        arrow(ctx, ...a, ...b, theme.ink, 3, 11);
        const u = [V[0], V[1]].map(c => c / Math.hypot(...V)), q = [-u[1], u[0]], s = 0.07;
        line(ctx, [S([P[0] + s * u[0], P[1] + s * u[1]]), S([P[0] + s * (u[0] + q[0]), P[1] + s * (u[1] + q[1])]), S([P[0] + s * q[0], P[1] + s * q[1]])], theme.ink, 1.5);
        const vlen = Math.hypot(V[0], V[1]) || 1;
        text('V', b[0] - V[1] / vlen * fs * 1.5, b[1] - V[0] / vlen * fs * 1.5, { bold: true, plate: true });
      });
      dot(...map(...P), 4, theme.ink);
    });

    /* beat 3: the square grid bends into the corner flow */
    const p = 1 - 0.5 * smooth(27, 38.5, t);   // the square grid fades in at p = 1, then bends slowly
    if (t >= 24 && t < 42.6) faded(ctx, smooth(24.2, 25, t) * (1 - smooth(42, 42.6, t)), () => {
      for (let j = -2; j <= 8; j++) line(ctx, Array.from({ length: 81 }, (_, i) => S(bend(j * STEP, i / 80, p))), theme.dye, 1.6, DASH);
      for (let j = 0; j <= 8; j++) line(ctx, Array.from({ length: 81 }, (_, i) => S(bend(-0.25 + 1.25 * i / 80, j * STEP, p))), theme.eddy, 1.6, SOLID);
      faded(ctx, smooth(25, 25.6, t), () => { ctx.beginPath(); ctx.arc(...S(bend(...CELL, p)), 9, 0, 2 * Math.PI); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.stroke(); });
    });

    /* beat 4: the corner */
    if (t >= 42) faded(ctx, smooth(42, 42.6, t), () => {
      const faint = 1 - 0.94 * during(42.4, 46.2, t, 0.4);   // moving lines stay faint while the view moves
      faded(ctx, faint, () => {
        for (let j = -2; j <= 8; j++) if (j) curve(level(j * STEP, SX, SY), (x, y) => S([x, y]), theme.dye, 1.6, DASH);
        for (let j = 1; j <= 8; j++) curve(stream(j * STEP, SX, SY), (x, y) => S([x, y]), theme.eddy, 1.6, SOLID);
      });
      line(ctx, [S([0, 0]), S([SY, SY])], theme.dye, 3, DASH);   // phi = 0: the line y = x
      faded(ctx, smooth(46.4, 47, t), () => {   // velocity arrows at fixed places in the window
        const cols = narrow ? 5 : 7;
        for (let i = 1; i <= cols; i++) for (let j = 1; j <= 3; j++) {
          const x = SX * (i - 0.5) / cols, y = SY * (j - 0.5) / 3.2, v = velocity(x, y), g = 0.55 * (SX / cols) / (A * SX);
          arrow(ctx, ...S([x, y]), ...S([x + v[0] * g, y + v[1] * g]), theme.ink, 1.8, 7);
        }
        const r = 0.32 * plotW / 2, o = S([0, 0]);
        line(ctx, Array.from({ length: 13 }, (_, i) => { const a = Math.PI / 4 * i / 12; return [o[0] + r * Math.cos(a), o[1] - r * Math.sin(a)]; }), theme.ink, 2);
        // Outside the arc, on its bisector, by a fixed gap so the print picture (a smaller plot) stays clear.
        const mark = Math.PI / 8, gap = r + fs * 1.2;
        text(`${numbers.corner_angle_deg.toFixed(0)}°`, o[0] + gap * Math.cos(mark), o[1] - gap * Math.sin(mark), { bold: true, align: 'center' });
        dot(...o, 6, theme.ink);
      });
    });
    ctx.restore();
    // walls (psi = 0) and the open edges of the window
    line(ctx, [[left, top], [left, bottom], [left + plotW, bottom]], theme.ink, 3.5);
    line(ctx, [[left, top], [left + plotW, top], [left + plotW, bottom]], theme.muted, 1, [2, 4]);
    // flow in at the top and out at the right
    faded(ctx, during(19, 23.6, t, 0.5), () => {
      const g = narrow ? 24 : 28;
      for (const x of [0.25, 0.75, 1.25, 1.75]) { const a = S([x, YMAX]); arrow(ctx, a[0], a[1] - g * 0.5 - 2, a[0], a[1] - 2, theme.ink, 2, 7); }
      for (const y of [0.25, 0.5, 0.75]) { const a = S([XMAX, y]); arrow(ctx, a[0] + 2, a[1], a[0] + 2 + g, a[1], theme.ink, 2, 7); }
    });
    // ticks
    faded(ctx, (1 - during(42.3, 46.2, t, 0.4)) * (flat ? 1 : smooth(6.5, 7.5, t)), () => {
      const label = v => String(+v.toFixed(3));
      for (const f of narrow ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]) {
        const x = left + f * plotW;
        line(ctx, [[x, bottom + 2], [x, bottom + 6]], theme.ink, 1.5);
        text(label(f * SX), x, bottom + 6 + fs, { align: f === 1 ? 'right' : f ? 'center' : 'left' });
      }
      text(label(SY), left - 6, top + fs * 0.7, { align: 'right' });
      text('m', left - 6, bottom - 2, { align: 'right', color: theme.muted });
    });

    /* text */
    rows([[['potential φ = a(x² − y²)/2'], 0.3, { bold: true }], [['a = 0.50 s⁻¹'], 0.6]], 0, early);
    faded(ctx, early * (1 - smooth(7, 7.5, t)), () => rich(['drawn as a hill: height = φ'], col.x, col.y + 2 * step, { color: theme.muted }));
    faded(ctx, early * smooth(7.5, 8, t), () => rich(['dashed: level lines of φ'], col.x, col.y + 2 * step, { color: theme.muted }));
    rows([[[`at (1, 0.50): V = (${fmt(V[0])}, ${fmt(V[1])}) m/s`], 8.4], [['level line slope −V', '_x', '/V', '_y', ` = ${numbers.slope_equipotential.toFixed(0)}`], 9.4],
      [['V = ∇φ: the steepest rise of φ'], 10.4],
      [['streamline slope V', '_y', '/V', '_x', ` = ${fmt(numbers.slope_streamline)}`], 14], [[`2 × (−0.50) = ${numbers.slope_product.toFixed(0).replace('-', '−')}: a right angle`], 17, { bold: true }],
      [['solid: streamlines, ψ = axy'], 17.6, { color: theme.muted }],
      [[`top: 0.50 m/s × 2 m = ${numbers.flux_top.toFixed(2)} m²/s in`], 19.4], [[`right: 1.00 m/s × 1 m = ${numbers.flux_right.toFixed(2)} m²/s out`], 20.4]], 3, early);
    const late = smooth(24.4, 25, t) * (1 - smooth(41.4, 42, t));
    rows([[['a square grid of φ and ψ lines'], 24.4, { bold: true }], [['equal steps of 0.125 m²/s'], 24.4], [['mapped by (φ + iψ) to the power p'], 25]], 0, late);
    faded(ctx, late * smooth(25, 25.5, t), () => rich([`p = ${p.toFixed(2)}`], col.x, col.y + 3 * step, { bold: true }));
    rows([[['every p keeps the right angles'], 28], [['p = ½: W = aζ²/2, ζ = x + iy'], 38.6], [['dW/dζ = aζ = V', '_x', ' − iV', '_y', '  (13.20)'], 39]], 4, late);
    faded(ctx, late * smooth(25.6, 26.2, t), () => {   // the small cell, enlarged
      const y0 = col.y + 6.6 * step, side = narrow ? 64 : 84, d = 0.02, edge = [];
      const c = bend(CELL[0] + d / 2, CELL[1] + d / 2, p);
      const pts = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => bend(CELL[0] + i * d, CELL[1] + j * d, p));
      const span = Math.max(...pts.map(q => Math.max(Math.abs(q[0] - c[0]), Math.abs(q[1] - c[1])))) * 2.3, g = side / span;
      const at = q => [col.x + side / 2 + (q[0] - c[0]) * g, y0 + side / 2 - (q[1] - c[1]) * g];
      ctx.strokeStyle = theme.line; ctx.lineWidth = 1; ctx.strokeRect(col.x, y0, side, side);
      for (let s = 0; s <= 1; s++) {
        edge.push(Array.from({ length: 9 }, (_, i) => at(bend(CELL[0] + s * d, CELL[1] + d * i / 8, p))));
        edge.push(Array.from({ length: 9 }, (_, i) => at(bend(CELL[0] + d * i / 8, CELL[1] + s * d, p))));
      }
      edge.forEach((e, i) => line(ctx, e, i % 2 ? theme.eddy : theme.dye, 2.5, i % 2 ? SOLID : DASH));
      text('small cell, enlarged', col.x + side + 10, y0 + side / 2 - fs * 0.2, { color: theme.muted });
      text(`corner ${cornerAngle(...CELL, p).toFixed(1)}°`, col.x + side + 10, y0 + side / 2 + fs * 1.2, { bold: true });
    });
    rows([[['the corner (0, 0): V = 0'], 42, { bold: true }], [['view: the corner, enlarged ×4'], 46], [['φ = 0 (dashed) meets the walls'], 47],
      [[`ψ = 0 at ${numbers.corner_angle_deg.toFixed(0)}°, not 90°`], 47.6], [['V has no direction there,'], 49], [['so the rule stops'], 49, { bold: true }]], 0, smooth(42, 42.6, t));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L27', section: 'orthogonality', title: 'Two sets of curves that cross squarely',
    question: 'Why do streamlines and potential lines cross at right angles?',
    label: 'Exact', seconds: 54, numbers, draw,
    beats: [
      { from: 0, to: 12, still: 11, caption: 'Velocity points along the steepest change of potential. So it crosses each potential line squarely.' },
      { from: 12, to: 24, still: 23, caption: 'A streamline follows the velocity. So the two sets of curves meet at right angles.' },
      { from: 24, to: 42, still: 41, caption: 'A complex function can bend a square grid into this corner flow. The right angles survive.' },
      { from: 42, to: 54, still: 54, caption: 'At the corner the velocity is zero. It has no direction there, and the rule stops.' },
    ],
    notes: [
      'The flow is the chapter\'s corner flow in the rectangle of Figure 13.2, 2 m by 1 m: φ = a(x² − y²)/2 and ψ = axy with a = 0.50 s⁻¹. The left and bottom edges are walls. Level lines of φ are dashed, streamlines are solid, and the x and y scales are equal, so the drawn angles are true.',
      'At (1, 0.50) m the velocity is ∇φ = (0.50, −0.25) m/s. The level line of φ has the slope 2 and the streamline the slope −0.50; the product is −1 (13.19). The flow in at the top is 0.50 m/s × 2 m and the flow out at the right is 1.00 m/s × 1 m, both 1.00 m²/s per metre of depth, the value of ψ at (2, 1).',
      'In the first beat the height of the drawn hill is φ. The hill is drawn for the picture, and its height scale is chosen.',
      'The grid has equal steps of 0.125 m²/s in φ and ψ. Its points move with x + iy = 4^(1−p) (φ + iψ)^p + (2p − 1)/4, with p from 1 (a square grid) to ½, where (x + iy)² = 4(φ + iψ), that is W = aζ²/2 of the chapter. Every power, scale and shift of this kind is conformal away from φ + iψ = 0, so each frame keeps its right angles. The frames between p = 1 and p = ½ are chosen for the picture; they are not in the chapter. The enlarged cell starts at the point (1, 0.50) and has a side of 0.02 m²/s; its corner angle is computed in each frame.',
      'The last beat enlarges the corner four times. There both gradients are zero, φ = 0 is the line y = x, and the walls are ψ = 0, so these level curves meet at 45°. The arrows show that the speed aR goes to zero at the corner.',
    ],
    sources: ['Chapter 13 of these notes, section "Orthogonal level curves and a consistent complex convention", equations (13.19) and (13.20) and Figure 13.2.'],
  });
})();

/* Film X26, chapter 13: a loop that keeps its circulation (13.5, 13.7). */
(() => {
  'use strict';
  const TAU = 2 * Math.PI;
  const C = 1;                          // free vortex V_theta = c/r, m^2/s (chapter 13)
  const NU = 0.05, AGE0 = 0.5;          // viscous case: kinematic viscosity m^2/s and age of the vortex at the start, s (chosen for the picture)
  const LOOP = { cx: 0.5, cy: 0, r: 1.5 };   // the material loop at flow time 0: a circle around the centre, m (chosen)
  const N = 900, STEP = 0.05, STORE = 0.25, FLOW_END = 15;   // markers; RK4 step, stored interval and last flow time, s
  const EXT = 2.2, EXCLUDED = 0.1;      // m: edge of the view; drawn disc at the singular centre of the ideal vortex

  // Velocity fields at flow time s. Ideal: V_theta = c/r. Viscous (Lamb–Oseen): V_theta = (c/r)(1 − exp(−r²/(4ν(t0 + s)))).
  const ideal = (x, y) => { const f = C / (x * x + y * y); return [-f * y, f * x]; };
  const viscous = (x, y, s) => {
    const r2 = x * x + y * y, f = r2 < 1e-12 ? 0 : C * (1 - Math.exp(-r2 / (4 * NU * (AGE0 + s)))) / r2;
    return [-f * y, f * x];
  };
  // One RK4 step of every marker: xy holds x0, y0, x1, y1, ...
  function rk4(field, xy, s, dt) {
    const out = new Float64Array(xy.length);
    for (let i = 0; i < xy.length; i += 2) {
      const x = xy[i], y = xy[i + 1];
      const k1 = field(x, y, s), k2 = field(x + dt / 2 * k1[0], y + dt / 2 * k1[1], s + dt / 2);
      const k3 = field(x + dt / 2 * k2[0], y + dt / 2 * k2[1], s + dt / 2), k4 = field(x + dt * k3[0], y + dt * k3[1], s + dt);
      out[i] = x + dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      out[i + 1] = y + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    }
    return out;
  }
  // Advect the loop once at load and keep a copy every STORE seconds of flow time.
  const START = Float64Array.from({ length: 2 * N }, (_, i) => (i % 2 ? LOOP.cy + LOOP.r * Math.sin(TAU * (i >> 1) / N) : LOOP.cx + LOOP.r * Math.cos(TAU * (i >> 1) / N)));
  function advect(field) {
    const kept = [START];
    let xy = START;
    for (let k = 1; k <= Math.round(FLOW_END / STORE); k++) {
      for (let j = 0; j < Math.round(STORE / STEP); j++) xy = rk4(field, xy, (k - 1) * STORE + j * STEP, STEP);
      kept.push(xy);
    }
    return kept;
  }
  const RUNS = { ideal: advect(ideal), viscous: advect(viscous) };
  const FIELDS = { ideal, viscous };
  // Marker positions at flow time s: the stored copy before s, then RK4 steps of at most STEP.
  function markers(kind, s) {
    s = Math.min(FLOW_END, Math.max(0, s));
    const k = Math.min(RUNS[kind].length - 1, Math.floor(s / STORE + 1e-9)), rest = s - k * STORE, n = Math.ceil(rest / STEP - 1e-9);
    let xy = RUNS[kind][k];
    for (let j = 0; j < n; j++) xy = rk4(FIELDS[kind], xy, k * STORE + j * rest / n, rest / n);
    return xy;
  }
  // Circulation (13.5) along the closed polygon: Simpson's rule on each straight segment, V at both ends and the middle.
  function segments(field, xy, s) {
    const out = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, ax = xy[2 * i], ay = xy[2 * i + 1], bx = xy[2 * j], by = xy[2 * j + 1];
      const a = field(ax, ay, s), m = field((ax + bx) / 2, (ay + by) / 2, s), b = field(bx, by, s);
      out[i] = ((a[0] + 4 * m[0] + b[0]) * (bx - ax) + (a[1] + 4 * m[1] + b[1]) * (by - ay)) / 6;
    }
    return out;
  }
  const circulation = (kind, s, xy = markers(kind, s)) => segments(FIELDS[kind], xy, s).reduce((a, b) => a + b, 0);
  const lengthOf = xy => { let L = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; L += Math.hypot(xy[2 * j] - xy[2 * i], xy[2 * j + 1] - xy[2 * i + 1]); } return L; };
  const FIRST = segments(ideal, START, 0), RUNNING = [0];   // beat 1: the sum along the loop, segment by segment
  FIRST.forEach(v => RUNNING.push(RUNNING[RUNNING.length - 1] + v));
  // A circle around the centre, for the closed form of the check: Γ(r) = 2πc (1 − exp(−r²/(4ν(t0 + s)))).
  const centred = (r, s) => segments(viscous, Float64Array.from({ length: 2 * N }, (_, i) => r * (i % 2 ? Math.sin(TAU * (i >> 1) / N) : Math.cos(TAU * (i >> 1) / N))), s).reduce((a, b) => a + b, 0);
  const TIMES = [0, 5, 10, 15], PROBES = [0, 150, 300, 450, 600, 750];
  const numbers = {
    c: C, gamma_free_vortex: TAU * C, nu: NU, age0: AGE0, loop: LOOP, markers: N, flow_end: FLOW_END, times: TIMES,
    gamma_ideal: TIMES.map(s => circulation('ideal', s)), gamma_viscous: TIMES.map(s => circulation('viscous', s)),
    core_radius: [Math.sqrt(4 * NU * AGE0), Math.sqrt(4 * NU * (AGE0 + FLOW_END))],
    circle_test: [1, 1.5, 2].map(r => ({ r, s: FLOW_END, value: centred(r, FLOW_END) })),
    probes: PROBES.map(i => ({ i, ideal: [RUNS.ideal[60][2 * i], RUNS.ideal[60][2 * i + 1]], viscous: [RUNS.viscous[60][2 * i], RUNS.viscous[60][2 * i + 1]] })),
  };
  const fmt = (v, d = 2) => (v < -0.5 * 10 ** -d ? '−' : '') + Math.abs(v).toFixed(d);
  const GMAX = 7;   // m^2/s at the right end of the meter

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow, clamp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16;
    const dot = (x, y, r, color) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = color; ctx.fill(); };
    const ring = (x, y, r, color, width, dash = []) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.setLineDash([]); };

    /* flow times: the ideal loop moves 12.5-27.5 s, the viscous loop 29-44 s */
    const sIdeal = clamp(t - 12.5, 0, FLOW_END), sVisc = clamp(t - 29, 0, FLOW_END);
    const showA = 1 - smooth(27.6, 28.2, t), showC = smooth(28.2, 28.8, t) * (1 - smooth(44, 44.5, t)), showD = smooth(44.5, 45.2, t);

    /* one vortex view, with its water, circles of the flow and the loop */
    const view = (v, kind, s, xy, o = {}) => {
      const X = x => v.cx + x * v.S, Y = y => v.cy - y * v.S;
      ctx.beginPath(); ctx.arc(v.cx, v.cy, EXT * v.S, 0, TAU); ctx.fillStyle = theme.water; ctx.fill();
      if (kind === 'viscous') {   // the vorticity, 2πc/(4πντ) exp(−r²/(4ντ)): shade of the eddy colour, darker where it is larger
        const age = AGE0 + s, rc = Math.sqrt(4 * NU * age), peak = C / (2 * NU * age);
        const g = ctx.createRadialGradient(v.cx, v.cy, 0, v.cx, v.cy, 2.2 * rc * v.S);
        for (let i = 0; i <= 10; i++) {
          const r = 2.2 * rc * i / 10, a = 0.6 * Math.min(1, peak / 2) * Math.exp(-r * r / (4 * NU * age));
          g.addColorStop(i / 10, theme.eddy + Math.round(255 * a).toString(16).padStart(2, '0'));
        }
        ctx.beginPath(); ctx.arc(v.cx, v.cy, Math.min(EXT, 2.2 * rc) * v.S, 0, TAU); ctx.fillStyle = g; ctx.fill();
        ring(v.cx, v.cy, rc * v.S, theme.eddy, 2, [6, 4]);
        if (o.core) text('core', v.cx, Math.max(fs * 1.25, v.cy - EXT * v.S - fs * 0.4), { align: 'center', bold: true });
      }
      for (const r of [0.5, 1, 1.5, 2]) ring(v.cx, v.cy, r * v.S, theme.line, 1);
      ring(v.cx, v.cy, EXT * v.S, theme.muted, 1.2);
      if (kind === 'ideal') { ctx.beginPath(); ctx.arc(v.cx, v.cy, EXCLUDED * v.S, 0, TAU); ctx.fillStyle = theme.panel; ctx.fill(); ring(v.cx, v.cy, EXCLUDED * v.S, theme.ink, 1.5); }
      else dot(v.cx, v.cy, 2.5, theme.ink);
      const pts = [];
      for (let i = 0; i <= N; i++) pts.push([X(xy[2 * (i % N)]), Y(xy[2 * (i % N) + 1])]);
      line(ctx, pts, theme.dye, o.thin ? 2 : 2.8);
      if (o.upTo !== undefined && o.upTo > 0) line(ctx, pts.slice(0, Math.floor(o.upTo) + 2).map((p, i, a) => i === a.length - 1 ? [p[0] + (a[i - 1][0] - p[0]) * (1 - o.upTo % 1), p[1] + (a[i - 1][1] - p[1]) * (1 - o.upTo % 1)] : p), theme.dye, 6);
      for (let i = 0; i < N; i += N / 10) dot(X(xy[2 * i]), Y(xy[2 * i + 1]), narrow ? 3 : 3.5, theme.ink);   // marked fluid particles
      faded(ctx, o.arrows || 0, () => {
        for (let i = 0; i < N; i += N / 10) {
          const x = xy[2 * i], y = xy[2 * i + 1], V = FIELDS[kind](x, y, s), k = 0.45;
          arrow(ctx, X(x), Y(y), X(x + k * V[0]), Y(y + k * V[1]), theme.ink, 2, narrow ? 6 : 8);
        }
      });
      return { X, Y };
    };

    /* geometry of the single view and the text column */
    const S = narrow ? Math.min((w - 2 * pad) / (2 * EXT), 0.55 * h / (2 * EXT)) : Math.min(h - 40, 0.5 * w - 40) / (2 * EXT);
    const big = { cx: narrow ? w / 2 : pad + 8 + EXT * S, cy: narrow ? fs * 1.9 + EXT * S : h / 2 + 6, S };
    const x0 = narrow ? pad : Math.max(0.55 * w, big.cx + EXT * S + 24), y0 = narrow ? big.cy + EXT * S + fs * 1.5 : 0.17 * h;
    const step = narrow ? fs * 1.45 : fs * 1.9, row = i => y0 + i * step;
    const meter = (value, alpha, fill, suffix = '') => faded(ctx, alpha, () => {
      const bw = narrow ? w - 2 * pad : Math.min(280, w - x0 - pad), bh = narrow ? 9 : 12, by = row(2.65), unit = bw / GMAX;
      text(`Γ = ${fmt(value)} m²/s${suffix}`, x0, row(2.15), { px: fs * 1.3, bold: true });
      ctx.fillStyle = fill; ctx.fillRect(x0, by, Math.max(0, value) * unit, bh);
      ctx.strokeStyle = theme.muted; ctx.lineWidth = 1.2; ctx.strokeRect(x0, by, bw, bh);
      line(ctx, [[x0 + TAU * C * unit, by - 4], [x0 + TAU * C * unit, by + bh + 4]], theme.ink, 2, [3, 2]);
      text('0', x0, by + bh + fs * 1.1, { color: theme.muted });
      text('2πc', x0 + TAU * C * unit, by + bh + fs * 1.1, { align: 'center', color: theme.muted });
    });

    /* beats 1 and 2: the ideal vortex */
    if (t < 28.3) faded(ctx, showA, () => {
      const xy = markers('ideal', sIdeal), sum = smooth(3.5, 9.5, t) * N;
      view(big, 'ideal', sIdeal, xy, { upTo: t < 12.5 ? sum : undefined, arrows: smooth(1, 2, t) * (1 - smooth(12.6, 13.4, t)) });
      if (t > 3.4 && t < 12.6) faded(ctx, during(3.4, 12.6, t, 0.4), () => {   // the point that the sum has reached, and its velocity
        const j = Math.min(N - 1, Math.floor(sum)), x = xy[2 * j], y = xy[2 * j + 1];
        dot(big.cx + x * S, big.cy - y * S, 6, theme.ink);
      });
      text('ideal vortex, c = 1 m²/s', x0, row(0), { bold: true });
      const value = t < 12.5 ? RUNNING[Math.floor(sum)] + (sum % 1) * (FIRST[Math.min(N - 1, Math.floor(sum))] || 0) : circulation('ideal', sIdeal, xy);
      if (t < 12.3) {
        faded(ctx, 1 - smooth(3, 3.4, t), () => text('arrows: velocity V = c/r', x0, row(1)));
        faded(ctx, smooth(3.4, 3.8, t) * (1 - smooth(11.9, 12.3, t)), () => text('add V·ds along the loop', x0, row(1)));
        faded(ctx, smooth(9.7, 10.2, t) * (1 - smooth(11.9, 12.3, t)), () => text('same for any loop around the centre', x0, row(4.6), { color: theme.muted }));
      } else {
        faded(ctx, smooth(12.3, 12.7, t), () => text(`flow time ${sIdeal.toFixed(1)} s, length ${lengthOf(xy).toFixed(1)} m`, x0, row(1)));
        faded(ctx, smooth(12.3, 12.7, t), () => {
          text('Kelvin (13.7): dΓ/dt = 0 when', x0, row(4.6), { bold: true });
          text('no viscosity, constant density,', x0, row(5.6), { color: theme.muted });
          text('conservative body force', x0, row(6.6), { color: theme.muted });
        });
      }
      meter(value, smooth(0.5, 1.2, t), theme.dye, t > 9.7 && t < 12.3 ? ' = 2πc' : '');
    });

    /* beat 3: the viscous vortex */
    if (showC > 0) faded(ctx, showC, () => {
      const xy = markers('viscous', sVisc), rc = Math.sqrt(4 * NU * (AGE0 + sVisc));
      view(big, 'viscous', sVisc, xy, { core: true });
      text('viscous vortex (Lamb–Oseen)', x0, row(0), { bold: true });
      text(`flow time ${sVisc.toFixed(1)} s`, x0, row(1));
      meter(circulation('viscous', sVisc, xy), 1, theme.eddy);
      text('ν = 0.05 m²/s (chosen)', x0, row(4.6));
      text(`core √(4ντ) = ${rc.toFixed(2)} m`, x0, row(5.6));
      faded(ctx, smooth(31, 31.6, t), () => text('vorticity spreads past the loop', x0, row(6.6), { color: theme.muted }));
    });

    /* beat 4: the two loops side by side, at the same flow time */
    if (showD > 0) faded(ctx, showD, () => {
      const R = narrow ? (w - 3 * pad) / 4 : Math.min(0.27 * h, 0.19 * w), top = narrow ? 30 : fs * 2.6;
      const pair = [{ cx: narrow ? pad + R : 0.27 * w, cy: top + R, S: R / EXT, kind: 'ideal' }, { cx: narrow ? w - pad - R : 0.73 * w, cy: top + R, S: R / EXT, kind: 'viscous' }];
      text('two loops side by side', pad, fs * 1.3, { bold: true });
      const ls = narrow ? fs * 1.4 : fs * 1.5;
      pair.forEach((v, i) => {
        const xy = markers(v.kind, FLOW_END), G = circulation(v.kind, FLOW_END, xy), tx = v.cx - R, ty = v.cy + R + fs * 1.4;
        view(v, v.kind, FLOW_END, xy, { thin: true });
        text(i ? 'viscous' : 'ideal', tx, ty, { bold: true });
        text(`Γ = ${fmt(G)} m²/s`, tx, ty + ls * 1.1, { bold: true, px: fs * 1.15 });
        text(i ? `fell from ${fmt(numbers.gamma_viscous[0])}` : 'kept 2πc', tx, ty + ls * 2.2, { color: theme.muted });
      });
      const by = top + 2 * R + fs * 1.4 + ls * 3.5;
      text(`same loop, same flow time ${FLOW_END} s`, pad, by);
      text('ideal: Γ = 0 stays 0, so ω = 0 stays 0', pad, by + ls, { bold: true });
      text('viscous: the vorticity diffuses', pad, by + 2 * ls, { color: theme.muted });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'X26', section: 'kelvin', title: 'A loop that keeps its circulation',
    question: 'What can change the circulation around a moving loop of fluid?',
    label: 'Computed', seconds: 54, numbers, draw,
    beats: [
      { from: 0, to: 12, still: 11, caption: 'Mark a closed loop of fluid. Add the velocity along the loop. The sum is the circulation.' },
      { from: 12, to: 28, still: 27.5, caption: 'The flow stretches and twists the loop. In this ideal flow, the sum does not change.' },
      { from: 28, to: 44, still: 43.5, caption: 'Now add viscosity. The vortex spreads out through the loop, and the circulation falls.' },
      { from: 44, to: 54, still: 54, caption: 'So ideal fluid that starts without rotation stays without rotation. Viscosity can break this rule.' },
    ],
    notes: [
      'The loop is computed. It starts as a circle of radius 1.5 m whose centre is 0.5 m from the vortex centre, marked by 900 points. Each point moves with the flow by Runge–Kutta (RK4) steps of 0.05 s, done once when the page loads; between stored times the film takes the remaining steps itself. The meter is the circulation (13.5) along the drawn polygon, by Simpson\'s rule on each segment, computed in every frame. The loop is drawn counter-clockwise, so the circulation is positive.',
      'Ideal vortex: V = c/r with c = 1 m²/s, from the chapter. Every loop around the centre has the circulation 2πc = 6.28 m²/s, so in this flow the constant meter does not depend on the loop being material; the film shows that the computed sum stays at 6.28 while the loop grows from 9.4 m to 31.0 m. The centre is excluded: the velocity is infinite there. Kelvin\'s theorem (13.7) needs an inviscid flow, constant density and a conservative body force, as the chapter states.',
      'Viscous vortex: the Lamb–Oseen vortex, V = (c/r)(1 − exp(−r²/(4ντ))), where τ is the age of the vortex. This formula is not in the chapter; it is taken from the textbooks below. Its vorticity c/(2ντ) exp(−r²/(4ντ)) diffuses outward, so a material loop encloses less of it as time passes, and the circulation around a circle of radius r is 2πc (1 − exp(−r²/(4ντ))).',
      'Chosen for the picture: ν = 0.05 m²/s (about 50 000 times the viscosity of water, so that the core spreads within the film), the age 0.5 s at the start, and the loop. The viscous run starts at 6.28 m²/s to two decimals (6.2831 m²/s, because a small part of the vorticity lies outside the loop). After 15 s of flow it is 3.07 m²/s.',
      'The film runs at true speed: one second of film is one second of flow, for 15 s in each case. The flow is held still during the first beat while the sum is built up. The shading of the core is drawn darker where the vorticity is larger; its scale is chosen.',
    ],
    sources: [
      'Chapter 13 of these notes, sections "Circulation and the surface required by Stokes\' theorem" and "Why initially irrotational fluid can stay irrotational", equations (13.5) to (13.7) and the free vortex.',
      'Lamb–Oseen vortex: G. K. Batchelor, An Introduction to Fluid Dynamics, Cambridge University Press, 1967 (diffusion of a line vortex).',
      'Lamb–Oseen vortex: P. G. Saffman, Vortex Dynamics, Cambridge University Press, 1992.',
    ],
  });
})();
