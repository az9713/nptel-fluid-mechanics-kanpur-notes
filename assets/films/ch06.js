/* Films L11 and L12, chapter 6: cylindrical acceleration and a flat interface. */
(() => {
  'use strict';

  function stage(w, h, narrow, fs) {
    const pad = narrow ? 8 : 16;
    if (narrow) return { pad, x0: pad, y0: fs * 2.2, x1: w - pad, y1: h * 0.56, tx: pad, ty: h * 0.64 };
    return { pad, x0: pad, y0: fs * 2.6, x1: w * 0.58, y1: h - fs * 1.4, tx: w * 0.62, ty: fs * 3.6 };
  }
  function column(ctx, kit, theme, fs, x, y, rows) {
    rows.forEach((row, i) => {
      if (!row) return;
      kit.text(ctx, row, x, y + i * fs * 1.95, { px: fs, color: theme.ink, plate: true });
    });
  }

  /* ---------- L11 ---------- */
  // Physical values at the wall. The picture turns once in about 30 s so the basis can be watched.
  const l11 = { omega: 10, radius: 0.1, speed: 10 * 0.1, acceleration: -(10 ** 2) * 0.1 };

  function drawL11(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, line, arrow } = kit;
    const g = stage(w, h, narrow, fs);
    const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2;
    const R = Math.min(g.x1 - g.x0, g.y1 - g.y0) * 0.32;
    const ang = smooth(0, 52, t) * Math.PI * 2 * 0.85;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.5; ctx.stroke();
    const px = cx + R * Math.cos(ang), py = cy + R * Math.sin(ang);
    ctx.beginPath(); ctx.arc(px, py, fs * 0.45, 0, 2 * Math.PI); ctx.fillStyle = theme.dye; ctx.fill();
    const showBasis = smooth(11, 13, t);
    if (showBasis > 0.02) {
      ctx.save(); ctx.globalAlpha *= showBasis;
      arrow(ctx, px, py, px + Math.cos(ang) * R * 0.45, py + Math.sin(ang) * R * 0.45, theme.accent, 2, 7);
      arrow(ctx, px, py, px - Math.sin(ang) * R * 0.45, py + Math.cos(ang) * R * 0.45, theme.ink, 2, 7);
      ctx.restore();
    }
    if (t >= 26 && t < 40) {
      const a0 = ang - 0.35, a1 = ang + 0.05;
      const v = a => [-Math.sin(a), Math.cos(a)];
      const ox = g.x0 + fs * 1.1, oy = g.y1 - fs * 6.4;
      const sc = Math.min(R * 0.72, fs * 5.6);
      const p0 = [ox + v(a0)[0] * sc, oy + v(a0)[1] * sc];
      const p1 = [ox + v(a1)[0] * sc, oy + v(a1)[1] * sc];
      arrow(ctx, ox, oy, p0[0], p0[1], theme.ink, 1.5, 6);
      arrow(ctx, ox, oy, p1[0], p1[1], theme.ink, 1.5, 6);
      line(ctx, [p0, p1], theme.dye, 2);
      kit.text(ctx, 'velocity', ox, oy + fs * 1.45, { px: fs, plate: true, color: theme.ink });
      kit.text(ctx, 'difference', ox, oy + fs * 3.05, { px: fs, plate: true, color: theme.ink });
    }
    if (t >= 40) arrow(ctx, px, py, cx + (px - cx) * 0.45, cy + (py - cy) * 0.45, theme.dye, 2, 7);
    column(ctx, kit, theme, fs, g.tx, g.ty, [
      'speed 1 m/s',
      t >= 40 ? 'acceleration −10 m/s²' : 'speed does not change',
      t >= 40 ? 'rate 10 rad/s' : '',
      t >= 40 ? 'radius 0.1 m' : '',
    ]);
  }

  /* ---------- L12 ---------- */
  // Two linear profiles, no slip, one stress. Solved from the two slopes, not from the closed quotient.
  const U = 0.06, H2 = 0.001, H1 = 0.002, MU2 = 0.02, MU1 = 0.1;
  const UI = (MU1 * U / H1) / (MU2 / H2 + MU1 / H1);
  const TAU = MU2 * UI / H2;
  const l12 = { stress: TAU, interface: UI, slope_lower: TAU / MU2, slope_upper: TAU / MU1 };

  function drawL12(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, line } = kit;
    const g = stage(w, h, narrow, fs);
    const x0 = g.x0 + 8, x1 = g.x1 - 8;
    const yTop = g.y0 + fs * 2.2, yBot = g.y1 - fs * 1.6;
    const yI = yBot - (yBot - yTop) * (H2 / (H1 + H2));
    const lean = smooth(2, 10, t);
    ctx.fillStyle = theme.water; ctx.globalAlpha = 0.55; ctx.fillRect(x0, yI, x1 - x0, yBot - yI); ctx.globalAlpha = 1;
    ctx.fillStyle = theme.eddy; ctx.globalAlpha = 0.4; ctx.fillRect(x0, yTop, x1 - x0, yI - yTop); ctx.globalAlpha = 1;
    line(ctx, [[x0, yTop], [x1, yTop]], theme.ink, 3);
    line(ctx, [[x0, yBot], [x1, yBot]], theme.ink, 3);
    line(ctx, [[x0, yI], [x1, yI]], theme.accent, 1.5);
    const X = (y, speed) => x0 + 10 + speed / U * (x1 - x0 - 20);
    const yOf = s => yBot - s * (yBot - yTop);
    const lower = s => (UI / H2) * (s * (H1 + H2));
    const upper = s => UI + ((U - UI) / H1) * (s * (H1 + H2) - H2);
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const s = i / 16 * (H2 / (H1 + H2));
      pts.push([X(0, lower(s) * lean), yOf(s)]);
    }
    for (let i = 0; i <= 16; i++) {
      const s = H2 / (H1 + H2) + i / 16 * (H1 / (H1 + H2));
      pts.push([X(0, upper(s) * lean), yOf(s)]);
    }
    line(ctx, pts, theme.dye, 2);
    kit.text(ctx, 'height, mm', x0 + 4, yTop - fs * 1.15, { px: fs, plate: true, color: theme.ink });
    kit.text(ctx, 'speed, m/s', x1 - 4, yBot + fs * 1.55, { px: fs, plate: true, align: 'right', color: theme.ink });
    if (t >= 11 && t < 24) {
      ctx.beginPath(); ctx.arc(X(0, UI), yI, 4, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill();
    }
    if (t >= 24) {
      const y1 = yI + (yBot - yI) * 0.45, y2 = yI - (yI - yTop) * 0.45;
      const len = fs * 2.3;
      kit.arrow(ctx, x0 + 16, y1, x0 + 16 + len, y1, theme.ink, 2, 7);
      kit.arrow(ctx, x0 + 16, y2, x0 + 16 + len, y2, theme.ink, 2, 7);
      kit.text(ctx, 'stress', x0 + 16 + len * 0.45, y1 - fs * 0.35, { px: fs, plate: true, align: 'center', color: theme.ink });
      kit.text(ctx, 'stress', x0 + 16 + len * 0.45, y2 - fs * 0.35, { px: fs, plate: true, align: 'center', color: theme.ink });
    }
    const rows = t < 24 ? ['five times more viscous', t >= 11 ? 'one shared speed' : 'lower liquid is thinner']
      : t < 38 ? ['stress 0.857143 Pa', 'five times faster below']
        : ['slope 42.857 /s', 'slope 8.571 /s', 'interface 0.042857 m/s'];
    column(ctx, kit, theme, fs, g.tx, g.ty, rows);
  }

  (window.FluidFilmData ||= []).push({
    id: 'L11', section: 'cylindrical-momentum', title: 'The extra terms in round coordinates',
    question: 'Why does fluid that moves at constant speed still accelerate?',
    label: 'Exact', seconds: 52, numbers: l11, draw: drawL11,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'This parcel moves in a circle. Its speed never changes.' },
      { from: 11, to: 26, still: 20, caption: 'In round coordinates, the direction arrows travel with the parcel. They turn as it moves.' },
      { from: 26, to: 40, still: 34, caption: 'The velocity components stay the same, but the directions change. The difference points to the centre.' },
      { from: 40, to: 52, still: 48, caption: 'This extra term is not a new force. It is acceleration that comes from the turning directions.' },
    ],
    notes: [
      'The chapter\'s vessel turns at 10 rad/s and has radius 0.1 m. The speed at the wall is 1 m/s. Equation (6.13) gives the radial acceleration −Ω²R = −10 m/s². The picture turns much more slowly than 10 rad/s, so the basis arrows can be followed; the numbers are the physical ones.',
    ],
  });

  (window.FluidFilmData ||= []).push({
    id: 'L12', section: 'flat-interface', title: 'Two liquids that share one stress',
    question: 'What is the same on both sides of a liquid interface, and what is different?',
    label: 'Exact', seconds: 48, numbers: l12, draw: drawL12,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'A plate pulls two layers of liquid. One is five times more viscous than the other.' },
      { from: 11, to: 24, still: 18, caption: 'At the interface the liquids do not slip. They have one common speed.' },
      { from: 24, to: 38, still: 32, caption: 'They also share one stress. So the less viscous liquid must shear five times faster.' },
      { from: 38, to: 48, still: 46, caption: 'The stress is continuous. The velocity slope is not.' },
    ],
    notes: [
      'The chapter\'s check: lower layer H2 = 1 mm, μ2 = 0.020 Pa·s; upper layer H1 = 2 mm, μ1 = 0.10 Pa·s; upper plate speed U = 0.060 m/s; no pressure gradient. The two slopes follow from one interface speed, no slip at the walls, and one shear stress. That stress is 0.857143 Pa and the interface speed is 0.042857 m/s. The slopes are 42.857 and 8.571 per second. The two stress arrows are the same length and both are labelled, because the stress is the shared quantity. The slopes are the dye line, not the arrows.',
    ],
  });
})();
