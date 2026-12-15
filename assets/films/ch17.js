/* Film of chapter 17. L33 compares two side-force histories, equations (17.6) and (17.7).
   Constructed: the forces are prescribed. They are not a measured delivery. */
(() => {
  'use strict';
  const textOf = (ctx, kit, theme, fs) => (s, x, y, o = {}) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
  function frame(ctx, w, h, fs, label, lines) {
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const top = 8 + fs * 1.7, foot = h - fs * 1.35 * lines - 8;
    return { top, foot, pad: w < 520 ? 8 : 16 };
  }

  const M = 0.156, L = 18, U = 30, Y = 0.30;
  const force = 2 * M * Y * U * U / (L * L);
  const flight = L / U;
  const cosine = Y * 4 / (Math.PI * Math.PI);
  const numbers = { mass_kg: M, length_m: L, speed: U, side_force_N: force, flight_s: flight, constant_m: Y, cosine_m: cosine };

  function draw(ctx, t, size, theme, kit) {
    const { w, h, fs } = size, { smooth, faded, line, arrow } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Constructed', 2);
    const x0 = pad + 8, x1 = w - pad - 4;
    const y0 = foot - 36;
    const rise = (y0 - top - 8) * 0.92;
    const X = s => x0 + (x1 - x0) * s;
    const pathA = s => y0 - rise * s * s;
    // Same scale as the 0.30 m path, so the cosine path ends at 0.12159/0.30 of that rise.
    const yB = s => y0 - rise * (cosine / Y) * (1 - Math.cos(Math.PI * s)) / 2;
    line(ctx, [[x0, y0], [x1, y0]], theme.ink, 1.5);
    const aPts = [], bPts = [];
    const showB = smooth(23, 26, t);
    const alongA = smooth(2, 21, t);
    const alongB = smooth(24, 36, t);
    for (let i = 0; i <= 24; i++) {
      const s = i / 24;
      if (s <= alongA + 0.001) aPts.push([X(s), pathA(s)]);
      if (showB > 0.05 && s <= alongB + 0.001) bPts.push([X(s), yB(s)]);
    }
    if (aPts.length > 1) line(ctx, aPts, theme.ink, 2);
    faded(ctx, showB, () => { if (bPts.length > 1) line(ctx, bPts, theme.dye, 2); });
    const ball = (s, y, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(X(s), y(s), 5, 0, Math.PI * 2);
      ctx.fill();
    };
    faded(ctx, smooth(1, 2, t), () => ball(alongA, pathA, theme.ink));
    faded(ctx, showB, () => ball(alongB, yB, theme.dye));
    // Side force on the second ball. It falls through zero at half the pitch and points the other way.
    faded(ctx, smooth(24, 27, t) * (1 - smooth(36, 37, t)), () => {
      const s = alongB;
      const push = Math.cos(Math.PI * s);
      const x = X(s), y = yB(s);
      const len = 12 + 14 * Math.abs(push);
      const dir = push >= 0 ? -1 : 1;
      const y1 = Math.min(y0 - 6, Math.max(top + 8, y + dir * (10 + len)));
      arrow(ctx, x, y + dir * 8, x, y1, theme.accent, 2, 6);
    });
    const base = foot + fs * 1.15;
    faded(ctx, smooth(2, 4, t) * (1 - smooth(8.5, 9.5, t)), () => text('force 0.260 N', pad, base, { bold: true }));
    faded(ctx, smooth(12, 14, t) * (1 - smooth(21, 22, t)), () => {
      text('flight 0.600 s', pad, base, { bold: true });
      text('swing 0.30 m', pad, base + fs * 1.35, { bold: true });
    });
    faded(ctx, smooth(28, 30, t) * (1 - smooth(35.5, 36.5, t)), () => text('cosine 0.12159 m', pad, base, { bold: true }));
    faded(ctx, smooth(39, 42, t), () => {
      text('steady 30 cm', pad, base, { bold: true });
      text('cosine 12 cm', w * 0.52, base, { bold: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L33', section: 'trajectory', title: 'Why an early push moves the ball more',
    question: 'Two balls feel side forces. Why is the timing of the force important?',
    label: 'Constructed', seconds: 49, numbers, draw,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'Air pushes the ball to one side. The push is small, but it acts during the whole flight.' },
      { from: 10, to: 23, still: 18, caption: 'The push adds sideways speed. The speed adds distance. So most of the swing comes late.' },
      { from: 23, to: 37, still: 32, caption: 'Now the push fades and reverses at half distance. The ball does not turn back. It only loses sideways speed.' },
      { from: 37, to: 49, still: 46, caption: 'The second ball still moves 12 centimetres. An early force has more time to act.' },
    ],
    notes: [
      'Constructed. The side force is prescribed, not measured. Mass 0.156 kg, pitch 18 m, speed 30 m/s, so the flight lasts 18/30 = 0.600 s. A constant force that ends 0.30 m to the side is F = 2 m Y U²/L² = 0.260 N.',
      'The second history uses the same starting force and multiplies it by cos(πx/L). The sideways displacement is then (4/π²) × 0.30 = 0.12159 m, and the sideways speed is zero at the end. The path does not turn back when the force reverses, because the ball already has sideways speed.',
      'Gravity is left out of the picture. The chapter quotes a drop of about 1.77 m, which is not one of the numbers in this film. The paths are a top view.',
    ],
    sources: ['Chapter 17, equations (17.6) and (17.7), and the worked swing in that section.'],
  });
})();
