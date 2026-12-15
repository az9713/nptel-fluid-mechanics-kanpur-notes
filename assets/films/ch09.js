/* Film of chapter 9. L18 is the ideal Venturi of equation (9.9).
   Exact: the speeds and the head follow from the stated diameters and the 15000 Pa difference. */
(() => {
  'use strict';

  const textOf = (ctx, kit, theme, fs) => (s, x, y, o = {}) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
  function frame(ctx, w, h, fs, label, lines) {
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const top = 8 + fs * 1.7;
    const foot = h - fs * 1.35 * lines - 8;
    return { top, foot, pad: w < 520 ? 8 : 16 };
  }

  const D1 = 0.1, D2 = 0.05, DP = 15000, RHO = 1000, G = 9.81;
  const ratio = (D1 / D2) ** 2;
  const V1 = Math.sqrt(2 * DP / (RHO * (ratio * ratio - 1)));
  const V2 = ratio * V1;
  const head = DP / (RHO * G);
  const numbers = { diameter_wide: D1, diameter_throat: D2, delta_p: DP, head_m: head, speed_wide: V1, speed_throat: V2 };

  // Half-height of the pipe, 1 in the wide sections and 0.5 in the throat.
  const open = u => (u < 0.22 || u > 0.78) ? 1 : (u < 0.38) ? 0.5 + 0.5 * (0.38 - u) / 0.16 : (u > 0.62) ? 0.5 + 0.5 * (u - 0.62) / 0.16 : 0.5;

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, faded, line, arrow } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Exact', 3);
    const span = w - 2 * pad;
    const pipeTop = top + 4, pipeBot = top + (foot - top) * 0.46, mid = (pipeTop + pipeBot) / 2, half = (pipeBot - pipeTop) / 2;
    const X = u => pad + span * u;
    const upper = [], lower = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40, a = open(u);
      upper.push([X(u), mid - half * a]);
      lower.push([X(u), mid + half * a]);
    }
    ctx.fillStyle = theme.water;
    ctx.beginPath();
    upper.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    for (let i = lower.length - 1; i >= 0; i--) ctx.lineTo(lower[i][0], lower[i][1]);
    ctx.closePath();
    ctx.fill();
    line(ctx, upper, theme.ink, 2);
    line(ctx, lower, theme.ink, 2);

    // Parcels pass once and lengthen in the throat. They stop before the arrow beat.
    const travel = smooth(1, 9, t);
    faded(ctx, (1 - smooth(9.2, 10, t)), () => {
      for (let k = 0; k < 3; k++) {
        const u = 0.08 + k * 0.18 + travel * 0.55;
        const a = open(u), tall = half * a * 0.5;
        const wide = (14 + (1 - a) * 28) * (narrow ? 0.75 : 1);
        ctx.fillStyle = k === 1 ? theme.dye : theme.eddy;
        ctx.fillRect(X(u) - wide / 2, mid - tall, wide, tall * 2);
      }
    });

    // One parcel in the contraction, with a larger push from behind.
    faded(ctx, smooth(10.5, 13, t) * (1 - smooth(22.5, 24, t)), () => {
      const u = 0.30, a = open(u), tall = half * a * 0.45, wide = narrow ? 16 : 22;
      const x = X(u);
      ctx.fillStyle = theme.dye;
      ctx.fillRect(x - wide / 2, mid - tall, wide, tall * 2);
      arrow(ctx, x - wide / 2 - 28, mid, x - wide / 2 - 4, mid, theme.ink, 3, 9);
      arrow(ctx, x + wide / 2 + 16, mid, x + wide / 2 + 4, mid, theme.muted, 1.5, 6);
    });

    // Manometer tubes. The throat level falls, then the outlet level returns. A dashed line stays low.
    const drop = smooth(25, 32, t);
    const back = smooth(39, 46, t);
    const y0 = pipeBot + 6, yFloor = foot - 6;
    const high = y0 + 4, low = y0 + (yFloor - y0) * 0.55;
    [[0.14, 1], [0.50, 1 - drop], [0.86, 1 - drop * (1 - back)]].forEach(([u, level], i) => {
      const x = X(u), c = narrow ? 5 : 7, y = high + (low - high) * (1 - level);
      line(ctx, [[x, lower.find(p => p[0] >= x)?.[1] || pipeBot], [x, y0]], theme.line, 1);
      ctx.strokeStyle = theme.ink;
      ctx.strokeRect(x - c, y0, c * 2, yFloor - y0);
      ctx.fillStyle = theme.eddy;
      ctx.fillRect(x - c + 1, y, c * 2 - 2, yFloor - y);
      if (i === 2) faded(ctx, smooth(40, 43, t), () => line(ctx, [[x - c, low], [x + c, low]], theme.accent, 2, [3, 3]));
    });
    faded(ctx, smooth(26, 30, t), () => {
      // Total head is the flat orange line. It is broken around the tubes so it never crosses them.
      const totalY = y0 + (yFloor - y0) * 0.18;
      [[0.02, 0.10], [0.20, 0.44], [0.56, 0.80], [0.92, 0.98]].forEach(([a, b]) => {
        line(ctx, [[X(a), totalY], [X(b), totalY]], theme.dye, 2.5);
      });
      // Velocity head rises in the throat, in the gaps, and stays clear of the tubes and the total line.
      const baseY = Math.min(yFloor - 14, totalY + 28);
      const peakY = totalY + 10;
      [[0.20, 0.44], [0.56, 0.80]].forEach(([a, b]) => {
        const pts = [];
        for (let i = 0; i <= 8; i++) {
          const u = a + (b - a) * (i / 8);
          const bump = Math.exp(-((u - 0.5) ** 2) / 0.018) * (baseY - peakY) * drop;
          pts.push([X(u), baseY - bump]);
        }
        line(ctx, pts, theme.accent, 1.5);
      });
    });

    const base = foot + fs * 1.15;
    faded(ctx, smooth(1.5, 3, t) * (1 - smooth(8.5, 9.6, t)), () => {
      text('0.100 m', pad, base, { bold: true });
      text('0.050 m', w / 2, base, { bold: true });
    });
    faded(ctx, smooth(26, 28, t) * (1 - smooth(36.5, 37.6, t)), () => {
      ctx.fillStyle = theme.dye;
      ctx.fillRect(pad, base - fs * 0.75, 16, 3);
      text('total head', pad + 22, base, { bold: true });
      ctx.fillStyle = theme.accent;
      ctx.fillRect(w * 0.52, base - fs * 0.72, 16, 3);
      text('velocity head', w * 0.52 + 22, base, { bold: true });
      text('pressure drop 15000 Pa', pad, base + fs * 1.35, { bold: true });
      text('pressure head 1.52905 m', pad, base + fs * 2.7, { bold: true });
    });
    faded(ctx, smooth(39, 41, t), () => {
      text('inlet speed 1.414 m/s', pad, base, { bold: true });
      text('throat speed 5.657 m/s', pad, base + fs * 1.35, { bold: true });
      text('not to scale', pad, base + fs * 2.7, { bold: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L18', section: 'venturi', title: 'Where the pressure goes in a Venturi',
    question: 'Why is the pressure lowest where the flow is fastest?',
    label: 'Exact', seconds: 50, numbers, draw,
    beats: [
      { from: 0, to: 10, still: 7, caption: 'The same flow must pass the narrow throat. So the water there must be faster.' },
      { from: 10, to: 24, still: 18, caption: 'To gain speed, a parcel needs a push from behind. The pressure must fall along its path.' },
      { from: 24, to: 38, still: 33, caption: 'Pressure head falls. Velocity head rises by the same amount. The total stays constant.' },
      { from: 38, to: 50, still: 47, caption: 'After the throat, pressure returns. In a real pipe, some of it does not return.' },
    ],
    notes: [
      'Exact. Equation (9.9) with the ideal discharge coefficient of 1. Diameters 0.100 and 0.050 m, so the area ratio is 4 and the speed ratio is 4. The pressure difference is 15000 Pa and the density is 1000 kg/m³.',
      'Continuity and Bernoulli give V₁² = 2 Δp / (ρ (16 − 1)) = 2, so V₁ = √2 = 1.414 m/s and V₂ = 4√2 = 5.657 m/s. The head Δp/(ρg) with g = 9.81 m/s² is 1.52905 m. The chapter also quotes a discharge coefficient of 0.98; this film keeps the ideal exchange named in the storyboard.',
      'The pipe drawing uses the diameter ratio. The manometer is a level diagram. Its water is drawn in the eddy colour so the column stays visible on both the light and the dark page. The orange line is the total head and stays flat. The teal curve is the velocity head. The dashed line on the outlet tube is marked not to scale.',
    ],
    sources: ['Chapter 9, equation (9.9), and the worked Venturi in that section.'],
  });
})();
