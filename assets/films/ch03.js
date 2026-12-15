/* Film L05, chapter 3: steady flow that accelerates.
   Model: the nozzle of case (C). One-dimensional flow, V = 4Q/(pi D^2), D falls linearly. */
(() => {
  'use strict';
  const Q = 2e-4, D1 = 0.016, D2 = 0.004, L = 0.030;        // m^3/s, m, m, m
  const taper = (D1 - D2) / L;                               // -dD/dx
  const diameter = x => x <= 0 ? D1 : x >= L ? D2 : D1 - taper * x;
  const speed = x => 4 * Q / (Math.PI * diameter(x) ** 2);
  const slope = x => x < 0 || x > L ? 0 : 2 * taper * speed(x) / diameter(x);   // dV/dx
  const acceleration = x => speed(x) * slope(x);             // (3.5) with zero local change
  const TRANSIT = Math.PI * (D1 ** 3 - D2 ** 3) / (12 * Q * taper);   // integral of dx/V, s
  const position = tau => tau <= 0 ? speed(0) * tau          // closed solution of dX/dt = V(X)
    : tau >= TRANSIT ? L + speed(L) * (tau - TRANSIT)
      : (D1 - Math.cbrt(D1 ** 3 - 12 * Q * taper * tau / Math.PI)) / taper;

  const SLOW = 1000;                  // one second of film is one millisecond of flow
  const GAUGE = 0.015;                // m, the fixed gauge is at the middle of the nozzle
  const PASSES = [13, 28.4, 46.2];    // film times at which a drop enters, s
  const X0 = -0.004, X1 = 0.036;      // m, the part of the axis on the picture
  const numbers = { inlet: speed(0), exit: speed(L), transit_ms: TRANSIT * 1e3, exit_acceleration: acceleration(L) };

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, hash, clamp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16;
    const px = x => pad + (x - X0) / (X1 - X0) * (w - 2 * pad);
    const row = fs * 1.45;
    const yBox = row * 1.75, boxH = row * 2.6;                                     // gauge readings
    const yc = h * (narrow ? 0.425 : 0.42), half = h * (narrow ? 0.085 : 0.095);   // nozzle axis, inlet half height
    const top = h * 0.64, bottom = h * 0.79;                                       // graph
    const wall = x => half * diameter(x) / D1;

    // The drop. tau is the time since it entered the nozzle, in seconds of flow.
    const pass = PASSES.reduce((k, start, i) => t >= start - 1 ? i : k, -1);
    const tau = pass < 0 ? 0 : (t - PASSES[pass]) / SLOW;
    const inside = clamp(tau, 0, TRANSIT);
    const X = position(Math.max(0, tau)), Xread = Math.min(X, L);
    const dropAlpha = pass < 0 ? 0 : smooth(-0.9e-3, 0, tau) * (1 - smooth(X1 - 0.003, X1, X));

    text('slow motion: 1000× slower', pad, row, { color: theme.muted });

    /* nozzle and flow */
    const xs = Array.from({ length: 41 }, (_, i) => X0 + (X1 - X0) * i / 40);
    ctx.beginPath();
    xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](px(x), yc - wall(x)));
    xs.slice().reverse().forEach(x => ctx.lineTo(px(x), yc + wall(x)));
    ctx.closePath(); ctx.fillStyle = theme.water; ctx.fill();
    // Each tracer carries an equal volume. The length of a streak shows 0.12 ms of motion.
    const before = X0 / speed(0), span = TRANSIT - before + (X1 - L) / speed(L);
    const count = narrow ? 70 : 130;
    for (let i = 0; i < count; i++) {
      const lane = (hash(i) * 2 - 1) * 0.86;
      const time = before + (((i + hash(i + 500)) / count * span + t / SLOW) % span);
      const b = Math.min(position(time), X1), a = Math.max(position(time - 1.2e-4), X0);
      if (b > a) line(ctx, [[px(a), yc + lane * wall(a)], [px(b) + 1, yc + lane * wall(b)]], theme.muted, 1.4);
    }
    for (const side of [-1, 1]) line(ctx, xs.map(x => [px(x), yc + side * wall(x)]), theme.ink, 2.5);
    text('4 mm', px(X1), yc + wall(L) + fs * 1.4, { align: 'right', color: theme.muted });

    /* gauges: a dial in the flow and a reading above */
    const radius = narrow ? 10 : 14;
    const dial = (x, y, value, color, square) => {
      ctx.fillStyle = theme.bg; ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath();
      if (square) ctx.rect(x - radius, y - radius, 2 * radius, 2 * radius); else ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fill(); ctx.stroke();
      const angle = Math.PI * (0.8 + 1.4 * clamp(value / 16));
      line(ctx, [[x, y], [x + 0.8 * radius * Math.cos(angle), y + 0.8 * radius * Math.sin(angle)]], color, 2);
    };
    const gap = narrow ? 8 : 20, boxW = (w - 2 * pad - gap) / 2;
    const reading = (x, name, value, color, dash) => {
      ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.setLineDash(dash);
      ctx.beginPath(); ctx.roundRect(x, yBox, boxW, boxH, 4); ctx.stroke(); ctx.setLineDash([]);
      text(name, x + 7, yBox + row, { color: theme.muted });
      text(`${value.toFixed(3)} m/s`, x + 7, yBox + row * 2.15, { px: fs * 1.3, bold: true });
    };
    const yFixed = yc + half + radius + (narrow ? 2 : 4), yMoving = yc - half - radius - 4;
    line(ctx, [[px(GAUGE), yFixed - radius], [px(GAUGE), yc]], theme.accent, 1.5, [4, 3]);
    ctx.fillStyle = theme.accent; ctx.fillRect(px(GAUGE) - 3, yc - 3, 6, 6);
    dial(px(GAUGE), yFixed, speed(GAUGE), theme.accent, true);
    reading(pad, 'fixed gauge', speed(GAUGE), theme.accent, [4, 3]);
    faded(ctx, smooth(12, 12.8, t), () => reading(pad + boxW + gap, 'gauge on the drop', speed(Xread), theme.dye, []));
    faded(ctx, dropAlpha, () => {
      line(ctx, [[px(X), yMoving + radius], [px(X), yc]], theme.dye, 1.5);
      dial(px(X), yMoving, speed(X), theme.dye, false);
      ctx.beginPath(); ctx.arc(px(X), yc, narrow ? 5 : 7, 0, 2 * Math.PI);
      ctx.fillStyle = theme.dye; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.5; ctx.stroke();
    });

    /* graph: first speed against time, then speed against position */
    const py = v => bottom - v / 17 * (bottom - top);
    line(ctx, [[px(0), top], [px(0), bottom], [px(L), bottom]], theme.muted, 1);
    text('16', px(0) - 4, py(16) + fs * 0.5, { align: 'right', color: theme.muted });
    text('0', px(0) - 8, bottom + fs * 1.2, { align: 'right', color: theme.muted });
    faded(ctx, 1 - smooth(27.4, 28, t), () => {
      const tx = s => px(0) + s / TRANSIT * (px(L) - px(0)), v = speed(GAUGE);
      text('time', px(L), bottom + fs * 1.2, { align: 'right', color: theme.muted });
      faded(ctx, 1 - smooth(12, 12.6, t), () => line(ctx, [[tx(0), py(v)], [tx(Math.min(t / SLOW, TRANSIT)), py(v)]], theme.accent, 2.5, [6, 4]));
      if (t > 13) {
        line(ctx, [[tx(0), py(v)], [tx(inside), py(v)]], theme.accent, 2.5, [6, 4]);
        line(ctx, Array.from({ length: 81 }, (_, i) => inside * i / 80).map(s => [tx(s), py(speed(position(s)))]), theme.dye, 2.5);
      }
      text('speed on each gauge (m/s)', px(0) + 8, top + fs * 1.15, { color: theme.muted, plate: true });
    });
    faded(ctx, smooth(28, 28.6, t), () => {
      text('position', px(L), bottom + fs * 1.2, { align: 'right', color: theme.muted });
      line(ctx, Array.from({ length: 61 }, (_, i) => L * i / 60).map(x => [px(x), py(speed(x))]), theme.ink, 2);
      faded(ctx, X > L ? dropAlpha : 1, () => {
        const x = Xread, y = py(speed(x));
        // Tangent: its slope on the picture is dV/dx in the units of the two axes.
        const rise = slope(x) * (bottom - top) / 17 / ((px(L) - px(0)) / L), run = (narrow ? 26 : 45) / Math.hypot(1, rise);
        line(ctx, [[px(x) - run, y + run * rise], [px(x) + run, y - run * rise]], theme.dye, 2.5);
        // The connecting line leaves a gap for the title of the graph.
        line(ctx, [[px(x), yc + wall(x)], [px(x), top - fs * 1.7]], theme.dye, 1, [2, 4]);
        line(ctx, [[px(x), top], [px(x), y]], theme.dye, 1, [2, 4]);
        ctx.beginPath(); ctx.arc(px(x), y, 4, 0, 2 * Math.PI); ctx.fillStyle = theme.dye; ctx.fill();
      });
      text('speed at each position (m/s)', px(0) + 8, top - fs * 0.72, { color: theme.muted, plate: true });
    });

    /* bottom panel */
    const y1 = bottom + fs * 2.7, y2 = y1 + fs * 1.35, y3 = y2 + fs * 1.5;
    const columns = (items, signs) => {
      const part = (w - 2 * pad) / 3;
      items.forEach(([head, name, value, alpha = 1], i) => faded(ctx, alpha, () => {
        const x = pad + part * (i + 0.5);
        text(head, x, y1, { align: 'center', bold: true, px: fs * 1.05 });
        text(name, x, y2, { align: 'center', color: theme.muted });
        text(value, x, y3, { align: 'center', bold: true });
        if (i) text(signs[i - 1], x - part / 2, y3, { align: 'center', bold: true, px: fs * 1.05 });
      }));
    };
    const a = acceleration(Xread).toFixed(0);
    faded(ctx, 1 - smooth(27.4, 28, t), () => {
      text(t < 12.5 ? 'clock' : 'clock since the drop entered', w / 2, y2, { align: 'center', color: theme.muted });
      text(`${(t < 12.5 ? t : inside * 1e3).toFixed(2)} ms`, w / 2, y3, { align: 'center', bold: true, px: fs * 1.2 });
    });
    faded(ctx, during(28, 42, t), () => columns([
      ['speed', 'in m/s', speed(Xread).toFixed(2)],
      ['slope', 'per second', slope(Xread).toFixed(0)],
      ['acceleration', 'in m/s²', a]], ['×', '=']));
    faded(ctx, during(42, 59.4, t), () => columns([
      ['∂V/∂t', 'local change', '0'],
      ['V ∂V/∂x', 'by motion', a, smooth(44, 44.6, t)],
      ['DV/Dt', 'total, m/s²', a, smooth(45, 45.6, t)]], ['+', '=']));
    faded(ctx, smooth(59.4, 60.2, t), () => {
      text(`speed: ${numbers.inlet.toFixed(3)} to ${numbers.exit.toFixed(3)} m/s`, w / 2, y1, { align: 'center', bold: true });
      text(`time in the nozzle: ${numbers.transit_ms.toFixed(2)} ms`, w / 2, y2 + fs * 0.1, { align: 'center', bold: true });
      text(`exit acceleration: ${numbers.exit_acceleration.toFixed(0)} m/s²`, w / 2, y3, { align: 'center', bold: true });
    });
    text('16 mm', px(0) + fs * 0.4, yc + wall(0) - fs * 0.25, { plate: true });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L05', section: 'material-derivative', title: 'Steady flow that accelerates',
    question: 'How can fluid accelerate when nothing changes with time?',
    label: 'Exact', seconds: 68, numbers, draw,
    beats: [
      { from: 0, to: 12, still: 11, caption: 'The flow is steady. A gauge at a fixed point always reads the same speed.' },
      { from: 12, to: 28, still: 25.5, caption: 'Now move with one drop. It goes to places where the water is faster.' },
      { from: 28, to: 42, still: 40.5, caption: 'Its acceleration is its speed times the slope of the speed along its path.' },
      { from: 42, to: 58, still: 57.5, caption: 'The material derivative adds the local change and the change by motion. Here only the second part acts.' },
      { from: 58, to: 68, still: 68, caption: 'In 13 milliseconds the drop goes from 1 to 16 metres per second, in a steady flow.' },
    ],
    notes: [
      'The film is in slow motion. One second of film shows one millisecond of flow.',
      'The picture evaluates the nozzle of case (C). The diameter falls from 16 mm to 4 mm in 30 mm, and the flow rate is 0.0002 m³/s. The speed is taken as uniform across each section. It goes from 0.995 to 15.915 m/s in 13.19 ms. The acceleration at the exit is 50661 m/s².',
      'The drop is a marker. The picture does not show how the drop stretches. The height and the length of the nozzle have different scales.',
    ],
  });
})();

/* Film X05, chapter 3: three lines from one smoke source. The wind-shift field (3.17) and its pathlines (3.18). */
(() => {
  'use strict';
  const TURN = 5, S2 = Math.SQRT1_2;                                  // s; 1/sqrt(2)
  const wind = s => s <= TURN ? [1, 0] : [S2, S2];                    // (3.17), m/s
  const puff = (t0, s) => s <= TURN ? [s - t0, 0]                     // (3.18): the puff released at t0, at flow time s >= t0
    : t0 <= TURN ? [TURN - t0 + (s - TURN) * S2, (s - TURN) * S2] : [(s - t0) * S2, (s - t0) * S2];
  const flow = t => Math.min(10, t / 2);                              // film time to flow time: half speed, then held at 10 s
  const numbers = { first_puff_10: puff(0, 10), path_bend: puff(0, TURN), streak_bend: puff(TURN, 10) };
  const at = p => `(${p.map(v => +v.toFixed(2)).join(', ')})`;

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow, clamp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16, step = fs * 1.55, s = flow(t);
    const m = narrow ? (w - 2 * pad) / 10.8 : Math.min(0.66 * w / 10.8, 0.6 * h / 5.2);
    const X = x => pad + (x + 0.6) * m, top = fs * 4.2, Y = y => top + (4.6 - y) * m;
    const P = p => [X(p[0]), Y(p[1])];

    text(`flow time ${s.toFixed(1)} s${t >= 20 ? ', held' : ''}`, pad, fs * 1.4, { bold: true });
    text('shown at half speed', pad, fs * 2.8, { color: theme.muted });
    // the wind now: short arrows on a grid
    faded(ctx, 0.35 + 0.65 * smooth(48, 49, t), () => {
      const v = wind(s), L = m * 0.7, here = P(puff(0, s));
      const keep = [here, [here[0], here[1] - fs * 2.2], [X(5), Y(0) - fs], [X(3.54), Y(3.54) - fs], [X(8.54) - fs, Y(3.54) - fs]];
      for (let gx = 1; gx <= 9; gx += 2) for (let gy = 0.6; gy <= 4.2; gy += 1.8) {
        const [x, y] = P([gx, gy]);
        if (keep.some(([lx, ly]) => Math.hypot(x - lx, y - ly) < fs * 2.6)) continue;
        arrow(ctx, x - v[0] * L / 2, y + v[1] * L / 2, x + v[0] * L / 2, y - v[1] * L / 2, theme.muted, 1.5, 6);
      }
    });
    // scale and chimney
    line(ctx, [P([9, -0.35]), P([10, -0.35])], theme.ink, 2);
    text('1 m', X(9.5), Y(-0.35) - 5, { align: 'center', color: theme.muted });
    ctx.fillStyle = theme.ink; ctx.fillRect(X(0) - 4, Y(0) - 2, 8, 12);
    text('chimney', X(0) - 2, Y(0) + fs * 1.3 + 8, { color: theme.muted });

    // pathline of the first puff: its history, drawn after the wind has turned
    const pathEnd = 10 * smooth(21, 30, t);
    faded(ctx, smooth(20.5, 21, t), () => {
      const pts = [0, Math.min(pathEnd, TURN), pathEnd].map(u => P(puff(0, u)));
      line(ctx, pts, theme.dye, 4);
      faded(ctx, smooth(25, 25.6, t), () => {
        ctx.beginPath(); ctx.arc(...P(numbers.path_bend), 5, 0, 2 * Math.PI); ctx.fillStyle = theme.dye; ctx.fill();
        text(at(numbers.path_bend), X(5) - fs * 1.1, Y(0) - fs * 1.7, { align: 'right', bold: true, plate: true });
      });
    });
    // streakline: all released puffs, joined at one instant
    faded(ctx, smooth(34.5, 35, t), () => {
      const reach = 10 * smooth(35, 42, t), pts = [];
      for (let t0 = 0; t0 <= reach + 1e-9; t0 += 0.25) pts.push(P(puff(Math.min(t0, reach), 10)));
      line(ctx, pts, theme.ink, 2.5, [8, 5]);
      faded(ctx, smooth(38.5, 39.1, t), () => {
        ctx.beginPath(); ctx.arc(...P(numbers.streak_bend), 5, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill();
        text(at(numbers.streak_bend), X(3.54) - fs * 1.8, Y(3.54) - fs * 2.8, { align: 'right', bold: true, plate: true });
      });
    });
    // streamline through the first puff, at this instant: y = x - 5
    faded(ctx, smooth(49, 50, t), () => line(ctx, [P([5.2, 0.2]), P([9.6, 4.6])], theme.accent, 2.5, [10, 4, 2, 4]));
    // puffs
    for (let t0 = 0; t0 <= Math.floor(s + 1e-9); t0++) {
      const p = P(puff(t0, s));
      ctx.beginPath(); ctx.arc(...p, t0 ? 4 : 6, 0, 2 * Math.PI);
      ctx.fillStyle = t0 ? theme.muted : theme.dye; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.2; ctx.stroke();
    }
    faded(ctx, smooth(2, 3, t) * (1 - smooth(19.5, 20, t)), () => text('first puff', P(puff(0, s))[0], P(puff(0, s))[1] - fs * 2.6, { align: 'center', plate: true }));
    faded(ctx, smooth(48.6, 49.4, t), () => text(at(numbers.first_puff_10), X(8.54) - fs * 3.4, Y(3.54) - fs * 3.4, { align: 'right', bold: true, plate: true }));   // clear of the 45° streamline, including the label's corners

    // words and key: each line has its own style
    const KEYS = ['pathline: one puff, all times', 'streakline: all puffs, now', 'streamline: the wind, now'];
    ctx.font = `400 ${fs}px ${ctx.filmFont}`;
    const side = !narrow && X(10.2) + 20 + fs * 2.6 + Math.max(...KEYS.map(k => ctx.measureText(k).width)) <= w - pad;   // print (640 px) has no room at the side
    const kx = side ? X(10.2) + 20 : pad, ky = side ? top + fs : Y(-0.6) + fs * 2.6;
    const key = (row, from, dash, color, width, words) => faded(ctx, smooth(from, from + 0.6, t), () => {
      const y = ky + row * step;
      line(ctx, [[kx, y - fs * 0.35], [kx + fs * 2, y - fs * 0.35]], color, width, dash);
      text(words, kx + fs * 2.6, y);
    });
    faded(ctx, during(0.5, 20, t), () => {
      text(s < TURN ? 'steady wind along x' : 'the wind is at 45° now', kx, ky);
      faded(ctx, smooth(10.5, 11.2, t), () => text('every puff turns at once', kx, ky + step));
    });
    key(0, 20, [], theme.dye, 4, KEYS[0]);
    key(1, 34, [8, 5], theme.ink, 2.5, KEYS[1]);
    key(2, 48, [10, 4, 2, 4], theme.accent, 2.5, KEYS[2]);
  }

  (window.FluidFilmData ||= []).push({
    id: 'X05', section: 'wind-shift', title: 'Three lines from one smoke source',
    question: 'Why do a streamline, a pathline and a streakline differ?',
    label: 'Exact', seconds: 62, numbers, draw,
    beats: [
      { from: 0, to: 10, still: 9, caption: 'The wind is steady. All three lines lie on top of each other.' },
      { from: 10, to: 20, still: 19.5, caption: 'After five seconds the wind turns. Every puff already in the air turns with it.' },
      { from: 20, to: 34, still: 33, caption: 'The pathline is the history of one puff. It bends where that puff was when the wind turned.' },
      { from: 34, to: 48, still: 47, caption: 'The streakline joins all puffs that left the chimney. Smoke photographs show this line.' },
      { from: 48, to: 62, still: 62, caption: 'The streamline follows the wind at this instant only. Three questions give three different lines.' },
    ],
    notes: [
      'The wind of case (A), equation (3.17): 1 m/s along x until 5 s, then 1 m/s at 45°. A puff leaves the chimney each second, and each puff moves with the wind, equation (3.18).',
      'Two seconds of film show one second of flow. From 20 s of film, the flow is held at 10 s. Then the first puff is at (8.54, 3.54) m, its path bends at (5, 0) m, and the streakline bends at (3.54, 3.54) m.',
    ],
  });
})();

/* Film L06, chapter 3: shear is strain plus rotation (3.33 to 3.35). */
(() => {
  'use strict';
  const G = 0.1, T = 10;                                   // shear rate 1/s, flow time s
  const E = G / 2, OMEGA = -G / 2;                         // strain rate, rotation rate (clockwise is negative)
  // Deformation of a unit square after flow time s, for each velocity pattern: x' = F x.
  const shear = s => [[1, G * s], [0, 1]];
  const strain = s => [[Math.cosh(E * s), Math.sinh(E * s)], [Math.sinh(E * s), Math.cosh(E * s)]];
  const turn = s => [[Math.cos(OMEGA * s), -Math.sin(OMEGA * s)], [Math.sin(OMEGA * s), Math.cos(OMEGA * s)]];
  const numbers = { edge: shear(T)[0][1], rotation_rate: OMEGA, vorticity: 2 * OMEGA, turn_deg: -OMEGA * T * 180 / Math.PI, stretch: Math.exp(E * T),
    area_shear: 1, edge_length: Math.hypot(1, G * T) };
  // velocity of each pattern at (x, y)
  const PATTERNS = [['strain', (x, y) => [E * y, E * x]], ['rotation', (x, y) => [-OMEGA * y, OMEGA * x]], ['shear', (x, y) => [G * y, 0]]];

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow, clamp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16, step = fs * 1.45, part = (w - 2 * pad) / 3, a = narrow ? Math.min(32, 0.11 * w) : Math.min(64, 0.1 * h);
    // rows from the top: squares, two rows of numbers, the summary row, the label of the patterns, the patterns
    const cx = i => pad + part * (i + 0.5), cy = narrow ? 0.29 * h : 0.27 * h;
    const rows = narrow ? 3 : 2, yU = cy + a * 1.2 + fs, yR = yU + (rows + 0.2) * step, yV = yR + 1.7 * step, py = yV + fs * 0.6 + a + 8;
    // flow time of each square: shear (column 2) first, then strain (0), then rotation (1)
    const times = [clamp((t - 13) / 12) * T, clamp((t - 27) / 10) * T, clamp((t - 1) / 10) * T];
    const shown = [smooth(12, 12.8, t), smooth(26, 26.8, t), 1];
    const maps = [strain, turn, shear];
    const live = t < 12 ? 2 : t < 26 ? 0 : t < 38 ? 1 : -1;
    text(live >= 0 ? `flow time ${times[live].toFixed(1)} s` : 'after 10 s of flow', pad, fs * 1.4, { bold: true });
    text('shear rate 0.1 s⁻¹', pad, fs * 2.8, { color: theme.muted });

    // squares
    [0, 1, 2].forEach(i => faded(ctx, shown[i], () => {
      const F = maps[i](times[i]), q = ([x, y]) => [cx(i) + a * (F[0][0] * x + F[0][1] * y), cy - a * (F[1][0] * x + F[1][1] * y)];
      const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(q);
      line(ctx, [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]].map(([x, y]) => [cx(i) + a * x, cy - a * y]), theme.muted, 1, [3, 3]);
      ctx.beginPath(); corners.forEach((p, j) => ctx[j ? 'lineTo' : 'moveTo'](...p)); ctx.closePath();
      ctx.fillStyle = theme.water; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.stroke();
      line(ctx, [corners[0], corners[3]], theme.dye, 4);                       // the left edge of the chapter, to see turning
      line(ctx, [corners[0], corners[2]], theme.ink, 1, [2, 3]); line(ctx, [corners[1], corners[3]], theme.ink, 1, [2, 3]);
      text(PATTERNS[i][0], cx(i), cy - a * 1.25 - 4, { align: 'center', bold: true });
    }));
    // numbers under each square
    const under = (i, from, rows) => faded(ctx, smooth(from, from + 0.6, t), () => rows.forEach((s, j) => text(s, cx(i), yU + j * step, { align: 'center' })));
    const stretch = numbers.stretch.toFixed(2), turned = `${numbers.turn_deg.toFixed(1)}°`;   // three short rows on a narrow picture
    under(2, 10.4, narrow ? ['left edge', '(1, 1), √2', 'area 1'] : ['left edge = (1, 1)', 'length √2, area 1']);
    under(0, 24.4, narrow ? ['stretch', `×${stretch}`, 'no turn'] : [`stretch ×${stretch}`, 'no turn']);
    under(1, 36.4, narrow ? [turned, 'clockwise', 'same shape'] : [`${turned} clockwise`, 'same shape']);

    // velocity patterns at one instant: strain + rotation = shear
    faded(ctx, smooth(38.4, 39.2, t), () => {
      text('velocity at one instant', pad, yV, { color: theme.muted });
      PATTERNS.forEach(([name, v], i) => faded(ctx, smooth(39 + 2 * i, 39.8 + 2 * i, t), () => {
        const g = a * 0.55, k = a * 4.5;
        ctx.strokeStyle = theme.line; ctx.lineWidth = 1; ctx.strokeRect(cx(i) - a, py - a, 2 * a, 2 * a);
        for (const gx of [-1, 0, 1]) for (const gy of [-1, 0, 1]) {
          const [u, wv] = v(gx, gy), x = cx(i) + gx * g, y = py - gy * g;
          if (Math.hypot(u, wv) > 1e-9) arrow(ctx, x, y, x + k * u, y - k * wv, i === 2 ? theme.dye : theme.ink, 2, 6);
          else { ctx.beginPath(); ctx.arc(x, y, 2, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill(); }
        }
        text(name, cx(i), py + a + fs * 1.3, { align: 'center', bold: true });
        if (i) text(i === 1 ? '+' : '=', pad + part * i, py + fs * 0.4, { align: 'center', bold: true, px: fs * 1.6 });
      }));
      faded(ctx, smooth(45, 45.6, t), () => {
        text(`rotation rate ${numbers.rotation_rate.toFixed(2).replace('-', '−')} s⁻¹`, pad, py + a + fs * 1.3 + step);
        text(`vorticity ${numbers.vorticity.toFixed(2).replace('-', '−')} s⁻¹`, pad, py + a + fs * 1.3 + 2 * step);
      });
    });
    faded(ctx, smooth(54.4, 55, t), () => text('the rates add; the shapes after 10 s do not', w / 2, yR, { align: 'center', bold: true }));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L06', section: 'split', title: 'Shear is strain plus rotation',
    question: 'What does a simple shear flow do to a small piece of fluid?',
    label: 'Exact', seconds: 66, numbers, draw,
    beats: [
      { from: 0, to: 12, still: 11.5, caption: 'A shear flow moves the top of the square faster than the bottom. The square leans.' },
      { from: 12, to: 26, still: 25.5, caption: 'One part of this motion is pure strain. It stretches one diagonal and shortens the other.' },
      { from: 26, to: 38, still: 37.5, caption: 'The other part is pure rotation. It turns the square and does not change its shape.' },
      { from: 38, to: 54, still: 53, caption: 'At each instant, the two velocity patterns add up exactly to the shear.' },
      { from: 54, to: 66, still: 66, caption: 'The rates add. The finished shapes do not, because the order of finite turns and stretches matters.' },
    ],
    notes: [
      'The shear flow has V_x = 0.1 y (1/s) and V_y = 0. After 10 s the left edge of the unit square, (0, 1) at the start, is the vector (1, 1): its length is √2 and the area stays 1. The film marks this edge in colour.',
      'Its velocity gradient splits, by (3.33) to (3.35), into a strain rate with ε_xy = 0.05 s⁻¹ and a rotation rate Ω_z = −0.05 s⁻¹ (vorticity −0.10 s⁻¹). The strain copy flows with the strain part alone for 10 s and stretches by e^0.5 = 1.65 along one diagonal. The rotation copy turns by 0.5 rad = 28.6° clockwise.',
      'Each copy has the same flow time of 10 s. The film runs the three squares one after another. The dotted square is the start shape.',
    ],
  });
})();
