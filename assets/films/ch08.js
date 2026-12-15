/* Films of chapter 8. L15 enthalpy, L16 kinetic-energy profiles, L17 a ducted fan.
   Exact: every number is the running case of this chapter. */
(() => {
  'use strict';

  const textOf = (ctx, kit, theme, fs) => (s, x, y, o = {}) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
  // Room left under the evidence badge, and a footer that holds every label.
  function frame(ctx, w, h, fs, label, lines) {
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const badge = ctx.measureText(label).width + fs + 14;
    const top = 8 + fs * 1.7;
    const foot = h - fs * 1.35 * lines - 8;
    return { top, foot, badge, pad: w < 520 ? 8 : 16 };
  }
  function plate(ctx, theme, x, y, rw, rh) {
    ctx.fillStyle = theme.panel;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, rw, rh, 3);
    ctx.fill();
    ctx.stroke();
  }
  // Text on a plate. Returns the plate box so a later line can stop short of it.
  function tag(ctx, kit, theme, fs, s, x, y, o = {}) {
    const px = o.px || fs;
    ctx.font = `${o.bold ? 700 : 400} ${px}px ${ctx.filmFont}`;
    const tw = ctx.measureText(s).width, align = o.align || 'left';
    const left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
    plate(ctx, theme, left - 3, y - px * 0.92, tw + 6, px * 1.28);
    kit.text(ctx, s, x, y, { px, color: o.color || theme.ink, align, bold: o.bold });
    return { l: left - 3, r: left + tw + 3, t: y - px * 0.92, b: y + px * 0.36 };
  }

  /* ---------- L15: flow work is already inside enthalpy (8.6, 8.7) ---------- */
  const M = 10, DP = 1e5, RHO = 1000, VMEAN = 3, G = 9.81, DZ = 20, LOSS = 50, HEAT = 200;
  const pressureW = M * DP / RHO, kineticW = M * VMEAN * VMEAN / 2, potentialW = M * G * DZ;
  const mechanicalW = pressureW + kineticW + potentialW, shaftW = M * (mechanicalW / M + LOSS), internalW = HEAT + M * LOSS;
  const l15 = {
    pressure_W: pressureW, kinetic_W: kineticW, potential_W: potentialW,
    mechanical_kW: mechanicalW / 1000, shaft_kW: shaftW / 1000, heat_kW: HEAT / 1000, remainder_kW: internalW / 1000,
    double_count_W: pressureW,
    parts_W: [pressureW, kineticW, potentialW, internalW],
  };

  function drawL15(ctx, t, size, theme, kit) {
    const { w, h, fs } = size, { smooth, faded, line, arrow } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Exact', 3);
    const mid = (top + foot) / 2, pipe = Math.min(48, (foot - top) * 0.34), y0 = mid - pipe / 2, y1 = mid + pipe / 2;
    const x0 = pad, x1 = w - pad;
    ctx.fillStyle = theme.water;
    ctx.fillRect(x0, y0, x1 - x0, pipe);
    line(ctx, [[x0, y0], [x1, y0]], theme.ink, 2.5);
    line(ctx, [[x0, y1], [x1, y1]], theme.ink, 2.5);
    // A slug of fluid, pushed in from the left. It moves only during the flow-work beat.
    const slug = Math.min(64, (x1 - x0) * 0.22);
    const sx = x0 + 10 + smooth(11, 23, t) * Math.min(90, (x1 - x0) * 0.28);
    ctx.fillStyle = theme.dye;
    ctx.fillRect(sx, y0 + 4, slug, pipe - 8);
    faded(ctx, smooth(2, 5, t) * (1 - smooth(24, 26, t)), () => {
      arrow(ctx, sx - 28, mid, sx - 4, mid, theme.ink, 2, 7);
    });
    // Joined blocks: flow work and internal energy become one enthalpy block.
    const join = smooth(26, 34, t);
    const bw = Math.min(78, (x1 - x0) * 0.28), bh = Math.min(fs * 2.4, (foot - y1) * 0.7);
    const by = y1 + Math.max(8, (foot - y1 - bh) / 2);
    const gap = (1 - join) * Math.min(36, bw * 0.45);
    const cx = (x0 + x1) / 2;
    faded(ctx, smooth(25, 28, t) * (1 - smooth(37, 39, t)), () => {
      const xL = cx - bw - gap / 2, xR = cx + gap / 2;
      ctx.fillStyle = theme.eddy;
      ctx.fillRect(xL, by, bw, bh);
      ctx.fillStyle = theme.dye;
      ctx.fillRect(xR, by, bw, bh);
      ctx.save();
      ctx.beginPath();
      ctx.rect(xR, by, bw, bh);
      ctx.clip();
      for (let i = -2; i < 6; i++) line(ctx, [[xR + i * 14, by + bh], [xR + i * 14 + bh, by]], theme.ink, 1.5);
      ctx.restore();
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(xL, by, bw, bh);
      ctx.strokeRect(xR, by, bw, bh);
    });
    // Beat 2: a work counter fills up to the pressure work, 1000 W.
    faded(ctx, smooth(11.4, 13, t) * (1 - smooth(23, 24.4, t)), () => {
      const y = y1 + 16, maxW = Math.min(168, (x1 - x0) * 0.62), bh2 = 16;
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0, y, maxW, bh2);
      ctx.fillStyle = theme.eddy;
      ctx.fillRect(x0, y, maxW * smooth(12, 22, t), bh2);
    });
    // Beat 4: four named bars. Each value sits under its own name, beside its bar.
    const showBars = smooth(39, 42, t) * (1 - smooth(50.4, 51.6, t));
    faded(ctx, showBars, () => {
      const items = [
        ['shaft work', '3.507 kW', shaftW, theme.eddy],
        ['heat', '0.200 kW', HEAT, theme.dye],
        ['mechanical', '3.007 kW', mechanicalW, theme.eddy],
        ['remainder', '0.700 kW', internalW, theme.dye],
      ];
      const colW = (x1 - x0) / 2, rowH = (foot - y1 - 12) / 2;
      items.forEach((it, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const x = x0 + col * colW, y = y1 + 10 + row * rowH;
        const maxH = Math.max(14, rowH - fs * 3.1), bh2 = Math.max(3, maxH * it[2] / shaftW);
        ctx.fillStyle = it[3];
        ctx.fillRect(x, y + maxH - bh2, 12, bh2);
        text(it[0], x + 18, y + fs);
        text(it[1], x + 18, y + fs + fs * 1.4, { bold: true });
      });
    });
    const extra = smooth(54, 58, t);
    faded(ctx, extra, () => {
      const bx = x0, by2 = y0 + 6, bw2 = Math.min(70, (x1 - x0) * 0.24), bh2 = pipe - 12;
      ctx.fillStyle = theme.panel;
      ctx.fillRect(bx, by2, bw2, bh2);
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by2, bw2, bh2);
      line(ctx, [[bx + 4, by2 + 4], [bx + bw2 - 4, by2 + bh2 - 4]], theme.accent, 2.5);
      line(ctx, [[bx + 4, by2 + bh2 - 4], [bx + bw2 - 4, by2 + 4]], theme.accent, 2.5);
    });

    const base = foot + fs * 1.15;
    faded(ctx, smooth(1, 3, t) * (1 - smooth(10, 11.2, t)), () => text('push', x0, base));
    faded(ctx, smooth(13.5, 15, t) * (1 - smooth(23, 24.4, t)), () => {
      text('flow work', x0, base);
      text('1000 W', x0, base + fs * 1.35, { bold: true });
    });
    faded(ctx, smooth(30, 33, t) * (1 - smooth(37, 38.2, t)), () => text('enthalpy', x0, base, { bold: true }));
    faded(ctx, smooth(56, 59, t), () => {
      text('1000 W', x0, base, { bold: true });
      text('already in enthalpy', x0, base + fs * 1.35, { color: theme.muted });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L15', section: 'enthalpy', title: 'The hidden work of pushing fluid in',
    question: 'Why does the energy equation for a flow use enthalpy?',
    label: 'Exact', seconds: 64, numbers: l15, draw: drawL15,
    beats: [
      { from: 0, to: 11, still: 9, caption: 'Fluid does not enter a machine by itself. The fluid behind must push it in.' },
      { from: 11, to: 25, still: 22, caption: 'That push does work: pressure times the volume that enters. It is called flow work.' },
      { from: 25, to: 38, still: 35, caption: 'The slug also carries internal energy. Put the two together and call the sum enthalpy.' },
      { from: 38, to: 52, still: 49, caption: 'Now the balance is short: shaft work and heat equal the change in what the flow carries.' },
      { from: 52, to: 64, still: 62, caption: 'Do not add flow work again. Enthalpy already contains it.' },
    ],
    notes: [
      'The running liquid line of this chapter: 0.010 m³/s, density 1000 kg/m³, so 10 kg/s. Delivery is 20 m higher, at 100 kPa gauge and 3 m/s. Shaft input is 3.507 kW and heat input is 0.200 kW.',
      'Pressure-flow increase Q Δp = 1000 W, potential increase 1962 W and kinetic increase 45 W. Their sum is the mechanical increase 3.007 kW. Internal energy increases by 0.700 kW, which already includes the 500 W of prescribed mechanical degradation. Shaft plus heat equals mechanical plus internal: 3.707 kW.',
      'Equation (8.6) is the pressure work at the ports. Equation (8.7) folds p/ρ into enthalpy. Counting that 1000 W again, on top of enthalpy, would ask the shaft for an extra 1000 W. The cross on the last block is that rejected second count.',
      'The blocks and the bars are a ledger, not a scale drawing of the machine. g = 9.81 m/s².',
    ],
  });

  /* ---------- L16: kinetic flux uses v³, so α ≥ 1 (8.11, 8.12) ---------- */
  // v/Vavg = (1 − (r/R)^n) (n+2)/n. n = 2 is the parabola and α = 2. Large n is nearly flat.
  const alphaN = n => {
    const integ = 0.5 - 3 / (n + 2) + 3 / (2 * n + 2) - 1 / (3 * n + 2);
    const mean = n / (n + 2);
    return 2 * integ / mean ** 3;
  };
  const speedN = (n, s) => (1 - s ** n) * (n + 2) / n;
  const l16 = {
    mass_flow: M, mean_speed: VMEAN, flat_W: kineticW, parabola_W: 2 * kineticW, alpha_parabola: alphaN(2),
    alpha_n7: alphaN(7), alpha_n50: alphaN(50),
  };

  function drawL16(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, faded, line } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Exact', 3);
    const gap = narrow ? 10 : 24, colW = (w - 2 * pad - gap) / 2;
    const power = t < 12 ? 1 : t < 22 ? 1 + 2 * smooth(12, 21, t) : 3;
    let n = 2;
    if (t >= 36 && t < 40) n = 2 + 5 * smooth(36.4, 39.6, t);
    else if (t >= 40 && t < 42) n = 7;
    else if (t >= 42 && t < 44.2) n = 7 + 43 * smooth(42.2, 44, t);
    else if (t >= 44.2) n = 50;
    // Two pipes. During the middle beat the marks show v, then v², then v³.
    const pipes = [['flat', 0], ['parabola', 1]];
    pipes.forEach(([mode, k]) => {
      const x = pad + k * (colW + gap);
      const lane = Math.min(fs * 7, (foot - top) * 0.34);
      const yTop = top + fs + 2, yBot = foot - lane, yc = (yTop + yBot) / 2, R = (yBot - yTop) / 2;
      ctx.fillStyle = theme.water;
      ctx.fillRect(x, yTop, colW, yBot - yTop);
      line(ctx, [[x, yTop], [x + colW, yTop]], theme.ink, 2);
      line(ctx, [[x, yBot], [x + colW, yBot]], theme.ink, 2);
      const nn = mode === 'flat' ? 0 : (t < 36 ? 2 : n);
      const reach = (colW - 12) / 2.05;
      const pts = [];
      for (let i = 0; i <= 28; i++) {
        const s = Math.abs(i / 14 - 1);
        const v = nn === 0 ? 1 : speedN(nn, s);
        pts.push([x + 4 + reach * v / 2, yc + (i / 14 - 1) * R * 0.92]);
      }
      line(ctx, pts, theme.ink, 2);
      // Four rings, as bars from the profile toward the right, only in the second beat.
      if (t >= 10 && t < 24) {
        const rings = [0.15, 0.4, 0.65, 0.88];
        rings.forEach(s => {
          const v = nn === 0 ? 1 : speedN(nn, s);
          const mag = v ** power / 2 ** power;
          const yy = yc - s * R * 0.92;
          const len = Math.max(2, (colW - 16) * Math.min(1, mag));
          line(ctx, [[x + 4, yy], [x + 4 + len, yy]], mode === 'flat' ? theme.eddy : theme.dye, narrow ? 3 : 4);
          line(ctx, [[x + 4, yc + s * R * 0.92], [x + 4 + len, yc + s * R * 0.92]], mode === 'flat' ? theme.eddy : theme.dye, narrow ? 3 : 4);
        });
      }
      // Beat 3: two energy bars fill, 45 W under the flat pipe and 90 W under the parabola.
      if (t >= 24 && t < 36.4) {
        const fill = smooth(24.4, 33, t);
        const frac = mode === 'flat' ? 0.5 : 1;
        const bh2 = Math.max(2, (lane - fs * 0.4) * frac * fill);
        ctx.fillStyle = mode === 'flat' ? theme.eddy : theme.dye;
        ctx.fillRect(x + colW / 2 - 16, foot - 4 - bh2, 32, bh2);
      }
    });
    const base = foot + fs * 1.15;
    faded(ctx, smooth(1, 3, t) * (1 - smooth(9, 10.2, t)), () => {
      text('flat', pad + colW / 2, base, { align: 'center' });
      text('parabola', pad + colW + gap + colW / 2, base, { align: 'center' });
    });
    faded(ctx, smooth(11, 13, t) * (1 - smooth(15.2, 16.2, t)), () => text('v', pad, base, { bold: true }));
    faded(ctx, smooth(16.4, 17.6, t) * (1 - smooth(19.2, 20.2, t)), () => text('v²', pad, base, { bold: true }));
    faded(ctx, smooth(20.4, 21.6, t) * (1 - smooth(23, 24, t)), () => text('v³', pad, base, { bold: true }));
    faded(ctx, smooth(25, 27, t) * (1 - smooth(35, 36, t)), () => {
      text('45 W', pad + colW / 2, base, { align: 'center', bold: true });
      text('90 W', pad + colW + gap + colW / 2, base, { align: 'center', bold: true });
    });
    faded(ctx, smooth(36.2, 37, t) * (1 - smooth(39.2, 39.8, t)), () => text('α = 2', pad, base, { bold: true }));
    faded(ctx, smooth(40, 40.5, t) * (1 - smooth(41.6, 42, t)), () => {
      text('n = 7', pad, base, { bold: true });
      text('α = 1.3207', pad, base + fs * 1.35, { bold: true });
    });
    faded(ctx, smooth(44.2, 44.7, t), () => {
      text('n = 50', pad, base, { bold: true });
      text('α = 1.0464', pad, base + fs * 1.35, { bold: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L16', section: 'profiles', title: 'Why the mean speed hides energy',
    question: 'Two pipes have the same mean speed. Do they carry the same kinetic energy?',
    label: 'Exact', seconds: 46, numbers: l16, draw: drawL16,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'These two pipes carry the same flow rate. Their mean speeds are equal.' },
      { from: 10, to: 24, still: 22, caption: 'Energy flow depends on speed cubed. Fast fluid at the centre counts much more.' },
      { from: 24, to: 36, still: 33, caption: 'The parabola carries twice the kinetic energy of the flat profile.' },
      { from: 36, to: 46, still: 45, caption: 'The factor alpha corrects for this. It is two for laminar pipe flow and near one for flat profiles.' },
    ],
    notes: [
      'Both pipes carry 10 kg/s at a mean speed of 3 m/s. Kinetic flux is ½ ṁ α V². A flat profile has α = 1 and carries 45 W. The parabola v = 2 V (1 − r²/R²) has α = 2 by equation (8.12) and carries 90 W.',
      'The family drawn here is v/V = (1 − (r/R)^n) (n + 2)/n. At n = 2 it is the parabola. As n grows the profile flattens and α falls toward 1. The same integral that gives α = 2 at n = 2 gives α = 1.3207 at n = 7 and α = 1.0464 at n = 50.',
      'The marks in the second beat are the ring speeds raised to the first, second and third power, scaled so the centre of the parabola at the third power fills the pipe. They are not a second velocity profile. The third beat fills two bars, 45 W and 90 W.',
    ],
  });

  /* ---------- L17: fan power, speed and suction (8.18) ---------- */
  const RHO_A = 1.5, AREA = 0.1, POWER = 500;
  const fanSpeed = P => (2 * P / (RHO_A * AREA)) ** (1 / 3);
  const V500 = fanSpeed(POWER), V4000 = fanSpeed(8 * POWER);
  const suction = -RHO_A * V500 * V500 / 2;
  const l17 = { density: RHO_A, area: AREA, power_W: POWER, speed_500: V500, suction_Pa: suction, speed_4000: V4000, power_4000: 8 * POWER };

  function drawL17(ctx, t, size, theme, kit) {
    const { w, h, fs } = size, { smooth, faded, line, arrow } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Exact', 3);
    const speedUp = smooth(22, 32, t);
    const yD = top + (foot - top) * 0.28, ductH = Math.min(46, (foot - top) * 0.22);
    const fanX = pad + (w - 2 * pad) * 0.62;
    ctx.fillStyle = theme.water;
    ctx.fillRect(fanX, yD - ductH / 2, w - pad - fanX, ductH);
    line(ctx, [[fanX, yD - ductH / 2], [w - pad, yD - ductH / 2]], theme.ink, 2.5);
    line(ctx, [[fanX, yD + ductH / 2], [w - pad, yD + ductH / 2]], theme.ink, 2.5);
    // Bell mouth.
    ctx.beginPath();
    ctx.moveTo(fanX, yD - ductH / 2);
    ctx.quadraticCurveTo(fanX - 18, yD - ductH / 2, fanX - 28, yD - ductH);
    ctx.lineTo(fanX - 28, yD + ductH);
    ctx.quadraticCurveTo(fanX - 18, yD + ductH / 2, fanX, yD + ductH / 2);
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Static fan disk. Blades do not spin: a spinning blade would flash.
    ctx.beginPath();
    ctx.arc(fanX + 16, yD, ductH * 0.42, 0, 2 * Math.PI);
    ctx.fillStyle = theme.panel;
    ctx.fill();
    ctx.stroke();
    for (const a of [0.4, 2.1, 3.8]) line(ctx, [[fanX + 16, yD], [fanX + 16 + Math.cos(a) * ductH * 0.36, yD + Math.sin(a) * ductH * 0.36]], theme.ink, 2);
    // A few slow arrows into the bell, then along the duct. Length grows when the speed doubles.
    const reach = (0.55 + 0.45 * speedUp);
    faded(ctx, smooth(2, 6, t) * (1 - smooth(21, 23, t)), () => {
      const spots = [[0.15, -0.7], [0.28, -0.15], [0.28, 0.55], [0.42, 0.9]];
      spots.forEach(([fx, fy], i) => {
        const x = pad + fx * (fanX - pad), y = yD + fy * ductH * 1.3;
        arrow(ctx, x - 16 * reach, y, x, y + (y > yD ? -4 : 4), theme.eddy, 2, 6);
      });
      arrow(ctx, fanX + 36, yD, fanX + 36 + 40 * reach, yD, theme.dye, 2.5, 7);
    });
    // Pressure along the duct: it falls before the fan and returns at the fan.
    faded(ctx, smooth(10, 14, t) * (1 - smooth(21, 23.2, t)), () => {
      const yb = foot - 8, yt = yD + ductH / 2 + 16, xA = pad, xB = w - pad;
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40, x = xA + u * (xB - xA);
        let p = 0;
        if (u < 0.62) p = -smooth(0.15, 0.55, u);
        else p = -1 + smooth(0.62, 0.78, u);
        // Low pressure is a dip. p is 0 at atmosphere and -1 at the fan inlet.
        pts.push([x, yt + (yb - yt) * (0.28 - 0.45 * p)]);
      }
      line(ctx, pts, theme.ink, 2);
      line(ctx, [[xA, yt + (yb - yt) * 0.28], [xB, yt + (yb - yt) * 0.28]], theme.muted, 1, [4, 3]);
    });
    // Beat 3: twice the mass, and four times the energy in each kilogram.
    faded(ctx, smooth(22.4, 24.5, t) * (1 - smooth(34.2, 35.6, t)), () => {
      // Keep both groups on the open side of the bell mouth, so neither block meets the fan.
      const y = yD + ductH / 2 + 18;
      const room = Math.max(64, foot - y - fs * 4.2);
      const bw = Math.min(16, room / 6), gap = 5;
      const mass2 = smooth(24, 28, t), four = smooth(26, 32, t);
      const yE = y + bw + fs * 2.5;
      ctx.fillStyle = theme.eddy;
      ctx.fillRect(pad, y, bw, bw);
      ctx.save();
      ctx.globalAlpha *= mass2;
      ctx.fillRect(pad + bw + gap, y, bw, bw);
      ctx.restore();
      ctx.fillStyle = theme.dye;
      ctx.fillRect(pad, yE, bw, bw);
      const tall = bw * (1 + 3 * four);
      ctx.fillRect(pad + bw + gap, yE, bw, tall);
      text('mass ×2', pad + bw * 2 + gap + 8, y + bw * 0.8);
      text('energy ×4', pad + bw * 2 + gap + 8, yE + bw * 0.8);
    });
    // Beat 4: the power bar grows to eight times a 500 W reference that stays put.
    faded(ctx, smooth(36.2, 37.6, t), () => {
      const grow = smooth(36.8, 43, t);
      const ref = Math.min(28, (foot - top) * 0.07);
      const hBig = ref * (1 + 7 * grow);
      ctx.fillStyle = theme.eddy;
      ctx.fillRect(pad, foot - 4 - ref, 16, ref);
      ctx.fillStyle = theme.dye;
      ctx.fillRect(pad + 100, foot - 4 - hBig, 16, hBig);
    });
    const base = foot + fs * 1.15;
    faded(ctx, smooth(3, 6, t) * (1 - smooth(9, 10, t)), () => {
      text('shaft 500 W', pad, base, { bold: true });
      text('speed 18.8207 m/s', pad, base + fs * 1.35);
    });
    faded(ctx, smooth(14, 17, t) * (1 - smooth(21, 22, t)), () => text('suction −265.665 Pa', pad, base, { bold: true }));
    faded(ctx, smooth(27, 29, t) * (1 - smooth(34.4, 35.4, t)), () => text('power 4000 W', pad, base, { bold: true }));
    faded(ctx, smooth(37.2, 39, t), () => {
      text('shaft 500 W', pad, base, { bold: true });
      text('8×', pad + 130, base, { bold: true });
      text('power 4000 W', pad, base + fs * 1.35, { bold: true });
      text('speed 37.641 m/s', pad, base + fs * 2.7, { bold: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L17', section: 'fan', title: 'What a fan gives to the air',
    question: 'Why does twice the air speed need eight times the power?',
    label: 'Exact', seconds: 45, numbers: l17, draw: drawL17,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'The fan takes still air and gives it speed. Its power becomes kinetic energy.' },
      { from: 10, to: 22, still: 19, caption: 'In front of the fan, the pressure is below atmospheric. The room air moves in.' },
      { from: 22, to: 36, still: 33, caption: 'Double the speed. Twice the mass passes each second, and each kilogram carries four times the energy.' },
      { from: 36, to: 45, still: 44, caption: 'Two times four is eight. The power grows with speed cubed.' },
    ],
    notes: [
      'Equation (8.18): V = (2 P / (ρ A))^(1/3), with the lecture values ρ = 1.5 kg/m³, A = 0.1 m² and P = 500 W. That speed is 18.8207 m/s. The inlet gauge pressure with no loss is −ρ V²/2 = −265.665 Pa.',
      'Power is mass flow times V²/2, and mass flow is proportional to V, so power grows as V³. Twice the speed is twice the mass each second and four times the energy in each kilogram. Eight times the power, 4000 W, doubles the speed to 37.641 m/s. The last bars keep a 500 W reference beside the 4000 W bar. The fan disk is a symbol. Its blades do not move.',
      'The pressure curve is a sketch of the ideal horizontal fan: total head is flat, pressure head falls in the inlet and is restored at the fan. It is not a measured traverse. The dashed line is the atmospheric gauge.',
    ],
  });
})();
