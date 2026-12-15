/* Films L09 and L10, chapter 5: the vane and the fluid element. */
(() => {
  'use strict';
  const minus = s => String(s).replace(/^-/, '−');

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

  /* ---------- L09 ---------- */
  const RHO = 1000, D = 0.01, U = 10;
  const MDOT = RHO * Math.PI * D * D / 4 * U;
  const TH = 60 * Math.PI / 180;
  const FX = MDOT * (U * Math.cos(TH) - U), FY = MDOT * (U * Math.sin(TH) - 0);
  const MAG = 2 * MDOT * U * Math.sin(TH / 2);
  const l09 = { force_60: [FX, FY, MAG], force_180: 2 * MDOT * U };

  function drawL09(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, lerp, line, arrow } = kit;
    const g = stage(w, h, narrow, fs);
    const turn = t < 38 ? TH : lerp(0, Math.PI, smooth(38.4, 49.2, t));
    const cx = (g.x0 + g.x1) * 0.48, cy = (g.y0 + g.y1) * 0.5;
    const reach = Math.min(g.x1 - g.x0, g.y1 - g.y0) * 0.28;
    const xIn = g.x0 + 10, yIn = cy;
    const xOut = cx + reach * Math.cos(turn), yOut = cy - reach * Math.sin(turn);
    ctx.strokeStyle = theme.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - reach * 0.2, cy - reach * 0.85); ctx.quadraticCurveTo(cx + reach * 0.15, cy, xOut, yOut); ctx.stroke();
    arrow(ctx, xIn, yIn, cx - 4, yIn, theme.accent, 2, 8);
    arrow(ctx, cx, cy, xOut, yOut, theme.accent, 2, 8);
    const showTri = smooth(10.4, 12, t);
    if (showTri > 0.02 && t < 38) {
      ctx.save(); ctx.globalAlpha *= showTri;
      const ox = g.x0 + 16, oy = g.y1 - fs * 1.6, sc = reach * 0.55 / U;
      arrow(ctx, ox, oy, ox + U * sc, oy, theme.ink, 1.5, 6);
      arrow(ctx, ox, oy, ox + U * Math.cos(TH) * sc, oy - U * Math.sin(TH) * sc, theme.ink, 1.5, 6);
      line(ctx, [[ox + U * sc, oy], [ox + U * Math.cos(TH) * sc, oy - U * Math.sin(TH) * sc]], theme.dye, 2);
      ctx.restore();
    }
    if (t >= 24) {
      const grow = t < 38 ? smooth(24, 28, t) : Math.sin(turn / 2);
      const fl = reach * 0.9 * grow;
      arrow(ctx, cx, cy + fs, cx - fl * 0.5, cy + fs + fl * 0.86, theme.dye, 2, 8);
    }
    const ang = Math.round(turn * 180 / Math.PI);
    const rows = t < 10 ? ['1 cm jet', 'speed 10 m/s', 'turn 60°']
      : t < 24 ? ['−3.927 N', '+6.802 N', 'speed 10 m/s']
        : t < 38 ? ['7.854 N at 60°', 'force on the water']
          : t < 46 ? [`turn ${ang}°`, 'the force grows']
            : ['15.708 N at 180°'];
    column(ctx, kit, theme, fs, g.tx, g.ty, rows);
  }

  /* ---------- L10 ---------- */
  const l10 = { rho: 1000, gradient: 2000, acceleration: 2000 / 1000, net_force_uniform: 5000 * 0.02 * 0.02 - 5000 * 0.02 * 0.02 };

  function drawL10(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, lerp, arrow } = kit;
    const g = stage(w, h, narrow, fs);
    const shear = smooth(24, 26, t) * (1 - smooth(37.2, 38.4, t));
    const shrink = smooth(38.4, 48, t);
    const side = lerp(Math.min(g.x1 - g.x0, g.y1 - g.y0) * 0.42, fs * 3.2, shrink);
    const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2;
    const x0 = cx - side / 2, y0 = cy - side / 2;
    ctx.fillStyle = theme.water; ctx.fillRect(x0, y0, side, side);
    ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, side, side);
    const imbalance = t < 11 ? 0 : shear > 0.5 ? 0 : lerp(0, 0.35, smooth(11.4, 18, t));
    const len = side * 0.38;
    if (shear < 0.5) {
      arrow(ctx, x0 - len, cy, x0 - 2, cy, theme.ink, 2, 7);
      arrow(ctx, x0 + side + len * (1 + imbalance), cy, x0 + side + 2, cy, theme.dye, 2, 7);
      arrow(ctx, cx, y0 - len, cx, y0 - 2, theme.ink, 2, 7);
      arrow(ctx, cx, y0 + side + len, cx, y0 + side + 2, theme.ink, 2, 7);
    } else {
      ctx.save(); ctx.globalAlpha *= shear;
      arrow(ctx, x0 + side * 0.25, y0 + 2, x0 + side * 0.25 + len, y0 + 2, theme.ink, 2, 7);
      arrow(ctx, x0 + side * 0.75, y0 + side - 2, x0 + side * 0.75 - len * 1.35, y0 + side - 2, theme.dye, 2, 7);
      ctx.restore();
    }
    const moving = smooth(14, 20, t) * (1 - shear) + shear * smooth(28, 34, t);
    if (moving > 0.05 && shrink < 0.2) {
      arrow(ctx, cx, cy, cx + side * 0.35 * moving, cy - side * 0.1 * shear, theme.accent, 2, 7);
    }
    if (shrink > 0.2) arrow(ctx, cx + side * 0.7, cy, cx + side * 0.7 + fs * 2.2, cy, theme.accent, 2, 7);
    column(ctx, kit, theme, fs, g.tx, g.ty, [
      t < 11 ? 'net force: zero' : t < 24 ? 'a small difference remains' : t < 38 ? 'shear, same rule' : 'gradient 2000 Pa/m',
      t >= 38 ? 'acceleration 2 m/s²' : 'equal faces cancel',
      t >= 38 ? 'force and mass both shrink' : '',
    ]);
  }

  (window.FluidFilmData ||= []).push({
    id: 'L09', section: 'vane', title: 'Where the force on a vane comes from',
    question: 'A jet keeps its speed. Why does it push on the vane?',
    label: 'Exact', seconds: 50, numbers: l09, draw: drawL09,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'The jet leaves as fast as it came. Only its direction changes.' },
      { from: 10, to: 24, still: 18, caption: 'Momentum has a direction. The difference between the two arrows is not zero.' },
      { from: 24, to: 38, still: 32, caption: 'The vane must supply this change each second. The water pushes back with an equal force.' },
      { from: 38, to: 50, still: 48, caption: 'A straight jet gives no force. A jet that turns back gives the largest force.' },
    ],
    notes: [
      'The jet is the chapter\'s: water, diameter 1 cm, speed 10 m/s in and out, turned through 60°. The mass flow is ρ A V. The force on the water is the momentum change (−3.927, +6.802) N. Its magnitude is 7.854 N.',
      'The magnitude is also 2 ṁ U |sin(θ/2)|. At 180° that is 15.708 N, and at 0° it is zero. The last part sweeps the angle once, from 0° to 180°.',
    ],
  });

  (window.FluidFilmData ||= []).push({
    id: 'L10', section: 'element', title: 'Only differences of stress move fluid',
    question: 'Why does a large uniform stress not move a fluid element?',
    label: 'Exact', seconds: 50, numbers: l10, draw: drawL10,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'Very large stresses act on this element. They are equal on opposite faces, so they cancel.' },
      { from: 11, to: 24, still: 18, caption: 'Now the stress changes a little across the element. The small difference does not cancel.' },
      { from: 24, to: 38, still: 32, caption: 'Shear works in the same way. A stronger pull on top than on the bottom moves the element.' },
      { from: 38, to: 50, still: 48, caption: 'Net force and mass both fall with volume. The stress gradient alone sets this part of the acceleration.' },
    ],
    notes: [
      'A uniform stress has equal and opposite face forces, so the net force is exactly zero. The chapter\'s example is a linear gradient of 2000 Pa/m in water of density 1000 kg/m³, which accelerates the element at 2 m/s². The same gradient on a smaller cube gives a smaller force and a smaller mass, and the acceleration does not change.',
    ],
  });
})();
