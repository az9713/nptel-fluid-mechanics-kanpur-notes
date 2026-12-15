/* Films L13 and L14, chapter 7: combined plate flow and pipe flow rate. */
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

  /* ---------- L13 ---------- */
  const speed = (eta, pi) => (1 + eta) / 2 + pi * (1 - eta * eta);
  const net = pi => 1 + (4 / 3) * pi;
  const l13 = { max_at_half: speed(0.5, 0.5), reversal_pi: -0.25, net_flow_zero: net(-0.75) };

  function piAt(t, smooth) {
    if (t < 10) return 0;
    if (t < 16) return 0.5 * smooth(10, 16, t);
    if (t < 22) return 0.5;
    if (t < 30) return 0.5 + (-0.25 - 0.5) * smooth(22, 30, t);
    if (t < 36) return -0.25;
    if (t < 50) return -0.25 + (-0.55 + 0.25) * smooth(36, 48, t);
    return -0.55 + (-0.75 + 0.55) * smooth(50, 58, t);
  }

  function drawL13(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, line, arrow } = kit;
    const g = stage(w, h, narrow, fs);
    const pi = piAt(t, smooth);
    const x0 = g.x0 + 8, x1 = g.x1 - 8, yTop = g.y0 + fs * 2.3, yBot = g.y1 - fs * 1.7;
    line(ctx, [[x0, yTop], [x1, yTop]], theme.ink, 3);
    line(ctx, [[x0, yBot], [x1, yBot]], theme.ink, 3);
    // Zero sits in from the left edge, so a backward speed stays on the picture.
    const xOf = v => {
      const lo = -0.55, hi = 1.35, u = (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo);
      return x0 + 6 + u * (x1 - x0 - 12);
    };
    const yOf = eta => yBot - (eta + 1) / 2 * (yBot - yTop);
    line(ctx, [[xOf(0), yTop], [xOf(0), yBot]], theme.line, 1);
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const eta = -1 + 2 * i / 28;
      pts.push([xOf(speed(eta, pi)), yOf(eta)]);
    }
    line(ctx, pts, theme.accent, 2);
    kit.text(ctx, 'height, η', x0, yTop - fs * 1.15, { px: fs, plate: true, color: theme.ink });
    kit.text(ctx, 'speed, V/U', x1, yBot + fs * 1.55, { px: fs, plate: true, align: 'right', color: theme.ink });
    if (t >= 36 && pi < -0.25) {
      for (let i = 0; i < 5; i++) {
        const eta = -0.92 + i * 0.14;
        const v = speed(eta, pi);
        if (v >= -0.015) continue;
        const y = yOf(eta), x = xOf(v);
        arrow(ctx, x + fs * 0.2, y, Math.max(x0 + 2, x - fs * 2.4), y, theme.dye, 2.5, 8);
      }
      kit.text(ctx, 'reversed', xOf(-0.42), yOf(-0.15), { px: fs, plate: true, align: 'center', color: theme.ink });
    }
    const label = t < 10 ? 'no pressure gradient' : t < 16 ? 'pressure helps the plate' : t < 22 ? 'Π = 0.5' : t < 30 ? 'pressure opposes' : t < 36 ? 'Π = −1/4' : t < 50 ? 'flow near the wall turns' : 'Π = −0.75';
    column(ctx, kit, theme, fs, g.tx, g.ty, [
      label,
      t >= 16 && t < 22 ? 'maximum 1.125U' : '',
      t >= 50 ? 'forward area equals back' : '',
      'upper plate moves',
    ]);
  }

  /* ---------- L14 ---------- */
  const MU = 8.537e-4, RHO = 996.556, K = -1000, NU = MU / RHO;
  function laminarQ(D) {
    const R = D / 2;
    return Math.PI * (-K) * R ** 4 / (8 * MU) * 60000;
  }
  function turbulent(D) {
    const nu = NU;
    const V = (-K * D ** 1.25 / (2 * 0.0791 * RHO * nu ** 0.25)) ** (4 / 7);
    return { V, Q: V * Math.PI * (D / 2) ** 2 * 60000, Re: V * D / nu };
  }
  const diameters = [0.001, 0.002, 0.004, 0.008];
  const laminar = {};
  diameters.forEach(D => { laminar[String(D)] = laminarQ(D); });
  const turb8 = turbulent(0.008);
  const l14 = {
    laminar_L_per_min: laminar,
    turbulent_8mm_L_per_min: turb8.Q,
    re_4mm: laminarQ(0.004) / 60000 / (Math.PI * 0.002 ** 2) * 0.004 / NU,
    four_mm_laminar_certain: false,
  };

  // Log scale for the three small pipes. The 8 mm pair uses its own linear scale.
  const logLevel = q => {
    const lo = Math.log10(0.0005), hi = Math.log10(0.44);
    return Math.max(0.08, Math.min(1, (Math.log10(q) - lo) / (hi - lo)));
  };
  function rgbOf(color) {
    const s = String(color).trim();
    if (s[0] === '#') {
      const h = s.length === 4 ? s.slice(1).split('').map(ch => ch + ch).join('') : s.slice(1);
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    const m = s.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    return m ? [+m[1], +m[2], +m[3]] : [24, 34, 41];
  }
  // Fills chosen so each is at least 3:1 against its panel. The stroke is the ink.
  function pipeColors(theme) {
    return rgbOf(theme.panel)[0] > 140
      ? { fill: '#14697c', stroke: theme.ink }
      : { fill: '#7ec8d4', stroke: theme.ink };
  }

  function drawL14(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, line } = kit;
    const g = stage(w, h, narrow, fs);
    const paint = pipeColors(theme);
    if (t < 12) {
      const x0 = g.x0 + 16, x1 = g.x1 - 16, yc = (g.y0 + g.y1) / 2, rad = (g.y1 - g.y0) * 0.28;
      ctx.beginPath(); ctx.ellipse(x0, yc, fs * 0.4, rad, 0, 0, 2 * Math.PI); ctx.strokeStyle = paint.stroke; ctx.lineWidth = 2.5; ctx.stroke();
      const grow = smooth(1, 10, t);
      const pts = [];
      for (let i = -12; i <= 12; i++) {
        const y = yc + rad * i / 12, v = 1 - (i / 12) ** 2;
        pts.push([x0 + v * grow * (x1 - x0) * 0.7, y]);
      }
      line(ctx, pts, theme.dye, 2);
      line(ctx, [[x1, yc - rad], [x1, yc + rad]], paint.stroke, 2.5);
    } else {
      const compare = t >= 37;
      const logBox = narrow
        ? { x0: 8, y0: fs * 2.15, x1: w - 8, y1: compare ? h * 0.295 : h * 0.54 }
        : { x0: 14, y0: fs * 2.5, x1: w * 0.52, y1: h - fs };
      const linTop = narrow ? h * 0.40 : fs * 2.5 + fs * 5.2;
      const linBox = narrow
        ? { x0: 8, y0: linTop, x1: w - 8, y1: h * 0.56 }
        : { x0: w * 0.55, y0: linTop, x1: w - 12, y1: h - fs };
      if (narrow && compare) {
        const rule = h * 0.348;
        kit.line(ctx, [[8, rule], [w - 8, rule]], theme.ink, 1.5);
      }
      drawFlowBars(ctx, kit, theme, fs, logBox, paint, [
        ['1 mm', 0.0017, logLevel(0.0017) * smooth(12, 22, t), false],
        ['2 mm', 0.028, logLevel(0.028) * smooth(12, 22, t), false],
        ['4 mm', 0.44, logLevel(0.44) * smooth(12, 22, t), false],
      ], 'log scale, L/min');
      if (compare) {
        const lam = smooth(37.4, 41, t), cross = smooth(41.2, 44.5, t), turb = smooth(44.6, 49, t);
        drawFlowBars(ctx, kit, theme, fs, linBox, paint, [
          ['laminar', 7.1, lam, cross],
          ['turbulent', 2.0, (2 / 7.1) * turb, 0],
        ], '8 mm, linear scale, L/min');
      }
    }
    const rows = t < 11
      ? ['a flat disk of dye', 'centre moves fastest']
      : t < 25
        ? ['1 mm: 0.0017 L/min', '2 mm: 0.028 L/min', '4 mm: 0.44 L/min']
        : t < 37
          ? ['flow ratio 4 × 4 = 16', '4 mm: Re = 2735', 'laminar not certain']
          : ['8 mm pipe', 'laminar bar 7.1 L/min', 'turbulent bar 2.0 L/min'];
    if (t >= 37 && !narrow) {
      kit.text(ctx, rows[0], w * 0.55, fs * 2.5, { px: fs, plate: true, color: theme.ink });
      kit.text(ctx, rows[1], w * 0.55, fs * 2.5 + fs * 1.7, { px: fs, plate: true, color: theme.ink });
      kit.text(ctx, rows[2], w * 0.55, fs * 2.5 + fs * 3.4, { px: fs, plate: true, color: theme.ink });
    } else {
      column(ctx, kit, theme, fs, g.tx, g.ty, rows);
    }
  }

  // Each row is a named bar. The value, with its unit, sits past the track, never on the stroke.
  function drawFlowBars(ctx, kit, theme, fs, box, paint, rows, title) {
    const titleY = box.y0 + fs * 0.2;
    kit.text(ctx, title, box.x0, titleY, { px: fs, plate: true, color: theme.ink });
    const inner = box.x1 - box.x0;
    const longest = rows.reduce((n, row) => Math.max(n, String(row[0]).length), 0);
    const nameW = Math.min(fs * (0.62 * longest + 1.1), inner * 0.4);
    const valueW = Math.min(fs * 8.6, inner * 0.48);
    const track0 = box.x0 + nameW;
    const track1 = box.x1 - valueW;
    const top = titleY + fs * 1.15;
    const rowH = (box.y1 - top) / rows.length;
    const thick = Math.max(8, Math.min(fs * 0.95, rowH * 0.42));
    rows.forEach(([name, q, level, cross], i) => {
      const mid = top + rowH * (i + 0.55);
      const y = mid - thick / 2;
      const span = Math.max(8, track1 - track0);
      kit.text(ctx, name, box.x0, mid + fs * 0.35, { px: fs, plate: true, color: theme.ink });
      ctx.strokeStyle = paint.stroke; ctx.lineWidth = 2.5;
      ctx.strokeRect(track0, y, span, thick);
      const shown = Math.max(0, Math.min(1, level));
      if (shown > 0.01) {
        ctx.fillStyle = paint.fill;
        ctx.fillRect(track0 + 2, y + 2, Math.max(1, (span - 4) * shown), thick - 4);
      }
      if (cross > 0.02 && shown > 0.2) {
        const xR = track0 + 2 + (span - 4) * shown, yT = y + 2, yB = y + thick - 2;
        ctx.save(); ctx.globalAlpha *= cross;
        kit.line(ctx, [[track0 + 3, yB], [xR, yT]], theme.dye, 2);
        kit.line(ctx, [[track0 + 3, yT], [xR, yB]], theme.dye, 2);
        ctx.restore();
      }
      const flow = q >= 1 ? `${q.toFixed(1)} L/min` : `${q} L/min`;
      kit.text(ctx, flow, track1 + 6, mid + fs * 0.35, { px: fs, plate: true, color: theme.ink });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L13', section: 'combined', title: 'When the flow near the wall goes backward',
    question: 'How can a moving plate pull fluid forward while some fluid goes back?',
    label: 'Exact', seconds: 60, numbers: l13, draw: drawL13,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'With no pressure gradient, the plate pulls the fluid into a straight profile.' },
      { from: 10, to: 22, still: 18, caption: 'Add a pressure that helps. Some fluid now moves faster than the plate.' },
      { from: 22, to: 36, still: 32, caption: 'Now the pressure opposes the motion. Slow fluid near the fixed wall is the first to stop.' },
      { from: 36, to: 50, still: 44, caption: 'Past a limit, the plate cannot pull the wall fluid forward. That fluid reverses.' },
      { from: 50, to: 60, still: 58, caption: 'With a stronger opposing pressure, the net flow is zero, but the fluid still moves.' },
    ],
    notes: [
      'The profile is the chapter\'s: V_x/U = (1+η)/2 + Π (1−η²), with Π = −K h² / (2 μ U). η = −1 is the fixed plate and η = +1 is the plate at speed U. At Π = 0.5 the maximum is 1.125U at η = 0.5. The slope at the fixed wall is zero at Π = −1/4, and the net flow, the integral of the profile, is zero at Π = −0.75.',
    ],
  });

  (window.FluidFilmData ||= []).push({
    id: 'L14', section: 'pipe-flow-rate', title: 'The power of a wider pipe',
    question: 'Why does a pipe with twice the diameter carry sixteen times the flow?',
    label: 'Exact', seconds: 52, numbers: l14, draw: drawL14,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'Wall fluid sticks. Centre fluid moves fastest. A flat dye disk becomes a paraboloid.' },
      { from: 11, to: 25, still: 20, caption: 'Double the diameter. The area is four times larger, and the mean speed is four times larger.' },
      { from: 25, to: 37, still: 32, caption: 'Four times four is sixteen. This is the fourth-power law.' },
      { from: 37, to: 52, still: 48, caption: 'But the law needs laminar flow. In the 8 mm pipe, ordinary disturbances make the flow turbulent.' },
    ],
    notes: [
      'Water at 300 K, μ = 8.537×10⁻⁴ Pa·s and ρ = 996.556 kg/m³, with K = −1000 Pa/m. The laminar flow is Q = −π K R⁴ / (8 μ). The picture rounds it to 0.0017, 0.028, 0.44 and 7.1 L/min at 1, 2, 4 and 8 mm.',
      'At 4 mm, Re is 2735, so laminar flow is possible but not certain. Applying the turbulent law there gives a Reynolds number below the range of that law, so it is not used as the answer.',
      'At 8 mm the laminar formula gives about 7.1 L/min, but the flow is turbulent. The Blasius law C_f = 0.0791 Re^(−1/4), with the wall stress balancing the pressure gradient, gives 2.0 L/min. The 1, 2 and 4 mm bars are labelled as a log scale, with each flow written in L/min, so the bar lengths are not the flow ratio. The 8 mm comparison is a separate linear scale: a bar at 7.1 L/min is crossed out, and a lower bar at 2.0 L/min is the turbulent value. The cross stays inside that bar. The fill and the outline are each at least 3:1 against the panel.',
    ],
  });
})();
