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

  // 60° until 38 s, then ease through a straight jet to a full reverse. Never a jump.
  function turnOf(t, smooth, lerp) {
    if (t < 38) return TH;
    if (t < 41.2) return lerp(TH, 0, smooth(38, 41.2, t));
    return lerp(0, Math.PI, smooth(41.2, 46.4, t));
  }

  function drawL09(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, lerp, arrow } = kit;
    const g = stage(w, h, narrow, fs);
    const turn = turnOf(t, smooth, lerp);
    const span = Math.min(g.x1 - g.x0, g.y1 - g.y0);
    const vaneR = span * 0.2;
    const cx = g.x0 + (g.x1 - g.x0) * 0.46;
    const cy = g.y1 - fs * 0.8;
    const lead = vaneR * 0.34;
    ctx.beginPath();
    ctx.moveTo(cx - lead, cy);
    ctx.lineTo(cx, cy);
    const steps = 32;
    for (let i = 1; i <= steps; i++) {
      const phi = turn * i / steps;
      ctx.lineTo(cx + vaneR * Math.sin(phi), cy - vaneR * (1 - Math.cos(phi)));
    }
    ctx.strokeStyle = theme.ink; ctx.lineWidth = 2.5; ctx.stroke();
    const ox = cx + vaneR * Math.sin(turn);
    const oy = cy - vaneR * (1 - Math.cos(turn));
    const tx = Math.cos(turn), ty = -Math.sin(turn);
    const vlen = vaneR * 0.62;
    arrow(ctx, g.x0 + 6, cy, cx - lead, cy, theme.accent, 2, 8);
    arrow(ctx, ox, oy, ox + tx * vlen, oy + ty * vlen, theme.accent, 2, 8);
    if (t >= 10 && t < 24) {
      const bx = g.x0 + fs, by = g.y0 + fs * 2.2, sc = vaneR * 0.7 / U;
      arrow(ctx, bx, by, bx + U * sc, by, theme.ink, 1.5, 6);
      arrow(ctx, bx, by, bx + U * Math.cos(TH) * sc, by - U * Math.sin(TH) * sc, theme.ink, 1.5, 6);
      const dx = U * (Math.cos(TH) - 1) * sc, dy = -U * Math.sin(TH) * sc;
      arrow(ctx, bx + U * sc, by, bx + U * sc + dx, by + dy, theme.dye, 2, 7);
    }
    // Force on the water is ṁ(V2 − V1): up-left at 60°, straight left at 180°. Length tracks |sin(θ/2)|.
    const full = 2 * MDOT * U;
    const mag = full * Math.sin(turn / 2);
    const fl = (t < 24 ? 0 : smooth(24, 26.5, t)) * vaneR * 1.15 * (mag / full);
    const fx = Math.cos(turn) - 1, fy = Math.sin(turn), nrm = Math.hypot(fx, fy) || 1;
    const ux = fx / nrm, uy = -fy / nrm;
    if (fl > 3) {
      const wx = ox + ty * fs * 1.3, wy = oy - tx * fs * 1.3;
      arrow(ctx, wx, wy, wx + ux * fl, wy + uy * fl, theme.dye, 2.5, 8);
      const mx = cx + vaneR * Math.sin(turn / 2), my = cy - vaneR * (1 - Math.cos(turn / 2));
      arrow(ctx, mx, my, mx - ux * fl, my - uy * fl, theme.ink, 2.5, 8);
    }
    const deg = Math.round(turn * 180 / Math.PI);
    const rows = t < 10 ? ['1 cm jet', 'speed 10 m/s', 'turn 60°']
      : t < 24 ? ['force x −3.927 N', 'force y +6.802 N', 'speed 10 m/s']
        : t < 38 ? ['force 7.854 N at 60°', 'on the water', 'on the vane']
          : t < 46.6 ? [`turn ${deg}°`, 'on the water', 'on the vane']
            : ['force 15.708 N at 180°', 'on the water', 'on the vane'];
    // From 24 s the two force labels carry a swatch in the arrow colour, so the column is a key.
    if (t < 24) column(ctx, kit, theme, fs, g.tx, g.ty, rows);
    else rows.forEach((label, i) => {
      const yy = g.ty + i * fs * 1.95;
      const swatch = i === 1 ? theme.dye : i === 2 ? theme.ink : null;
      if (!swatch) {
        kit.text(ctx, label, g.tx, yy, { px: fs, plate: true, color: theme.ink });
        return;
      }
      const s = Math.max(8, fs * 0.62);
      ctx.fillStyle = swatch;
      ctx.fillRect(g.tx, yy - s * 0.95, s, s);
      kit.text(ctx, label, g.tx + s + fs * 0.55, yy, { px: fs, plate: true, color: theme.ink });
    });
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
      'The magnitude is also 2 ṁ U |sin(θ/2)|. The force arrow uses that length: 7.854 N at 60° and 15.708 N at 180°, and it is zero only for a straight jet. Its direction is the vector (−3.927, +6.802) N at 60°, up and to the left, and straight left at 180°. An equal arrow in the opposite direction is drawn on the vane. From 38 s the turn eases from 60° through 0° to 180°, with no jump.',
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
