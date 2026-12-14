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
    text('16 mm', px(X0) + 2, yc + half + fs * 1.25, { color: theme.muted });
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
    text('0', px(0) - 4, bottom, { align: 'right', color: theme.muted });
    faded(ctx, 1 - smooth(27.4, 28, t), () => {
      const tx = s => px(0) + s / TRANSIT * (px(L) - px(0)), v = speed(GAUGE);
      text('speed on each gauge (m/s)', px(0) + 6, top - 4, { color: theme.muted });
      text('time', px(L), bottom + fs * 1.2, { align: 'right', color: theme.muted });
      faded(ctx, 1 - smooth(12, 12.6, t), () => line(ctx, [[tx(0), py(v)], [tx(Math.min(t / SLOW, TRANSIT)), py(v)]], theme.accent, 2.5, [6, 4]));
      if (t > 13) {
        line(ctx, [[tx(0), py(v)], [tx(inside), py(v)]], theme.accent, 2.5, [6, 4]);
        line(ctx, Array.from({ length: 81 }, (_, i) => inside * i / 80).map(s => [tx(s), py(speed(position(s)))]), theme.dye, 2.5);
      }
    });
    faded(ctx, smooth(28, 28.6, t), () => {
      text('speed at each position (m/s)', px(0) + 6, top - 4, { color: theme.muted });
      text('position', px(L), bottom + fs * 1.2, { align: 'right', color: theme.muted });
      line(ctx, Array.from({ length: 61 }, (_, i) => L * i / 60).map(x => [px(x), py(speed(x))]), theme.ink, 2);
      faded(ctx, X > L ? dropAlpha : 1, () => {
        const x = Xread, y = py(speed(x));
        // Tangent: its slope on the picture is dV/dx in the units of the two axes.
        const rise = slope(x) * (bottom - top) / 17 / ((px(L) - px(0)) / L), run = (narrow ? 26 : 45) / Math.hypot(1, rise);
        line(ctx, [[px(x) - run, y + run * rise], [px(x) + run, y - run * rise]], theme.dye, 2.5);
        // The connecting line leaves a gap for the title of the graph.
        line(ctx, [[px(x), yc + wall(x)], [px(x), top - fs * 1.3]], theme.dye, 1, [2, 4]);
        line(ctx, [[px(x), top], [px(x), y]], theme.dye, 1, [2, 4]);
        ctx.beginPath(); ctx.arc(px(x), y, 4, 0, 2 * Math.PI); ctx.fillStyle = theme.dye; ctx.fill();
      });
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
