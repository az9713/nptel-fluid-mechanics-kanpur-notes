/* Films L07 and L08, chapter 4: control volumes and the continuity equation. */
(() => {
  'use strict';
  const sup = s => String(s).split('').map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
  const sci = (x, d = 2) => { const e = Math.floor(Math.log10(Math.abs(x))); return `${(x / 10 ** e).toFixed(d)}×10${sup(e)}`; };
  const minus = s => String(s).replace(/^-/, '−');

  /* ---------- L07: follow the fluid or watch the box ---------- */
  // The water tank of the chapter's lead: inlet 3 m/s through 10 cm, outlet 2 m/s through 6 cm, tank 5 m across.
  const QIN = 3 * Math.PI * 0.05 ** 2, QOUT = 2 * Math.PI * 0.03 ** 2, AREA = Math.PI * 2.5 ** 2;   // m^3/s, m^3/s, m^2
  const RISE = (QIN - QOUT) / AREA;                                                                  // m/s
  const l07 = { inflow: QIN, outflow: QOUT, area: AREA, rise: RISE };
  const FAST = 100;   // beat 5: one second of film is 100 s of filling

  function drawL07(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, lerp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16, step = fs * 1.55;
    /* geometry */
    const R0 = pad, R1 = narrow ? w - pad : 0.55 * w, TW = (R1 - R0) * 0.5, x0 = (R0 + R1 - TW) / 2, x1 = x0 + TW;
    const yT = narrow ? fs * 3.3 : 0.2 * h, TH = narrow ? 0.34 * h : 0.5 * h, yB = yT + TH, perM = TH / 3;   // the tank is drawn 3 m high
    const hi = narrow ? 16 : 24, ho = hi * 0.6, yP = yB - hi * 0.9;                                           // pipes drawn larger
    const portI = R0 + (x0 - R0) * 0.55, portE = x1 + (R1 - x1) * 0.45, k = narrow ? 90 : 160;                // px per m of slab
    const flow = Math.max(0, Math.min(t, 69.5) - 58.5) * FAST;                                                // s of filling
    const level = yB - perM * (1 + RISE * flow);
    const dt = 0.1 * 10 ** -(smooth(46.5, 48.5, t) + smooth(50.5, 52.5, t));
    const u = smooth(14, 20, t), si = 3 * dt * k, se = 2 * dt * k;

    // water
    ctx.fillStyle = theme.water;
    ctx.fillRect(x0, level, TW, yB - level); ctx.fillRect(R0, yP - hi / 2, x0 - R0, hi); ctx.fillRect(x1, yP - ho / 2, R1 - x1, ho);
    // the matter that was in the box when it was coloured
    faded(ctx, 0.55 * smooth(3, 5, t) * (1 - smooth(57, 59, t)), () => {
      ctx.fillStyle = theme.dye;
      ctx.fillRect(x0, level, TW, yB - level);
      ctx.fillRect(portI + si * u, yP - hi / 2, x0 - portI - si * u, hi);
      ctx.fillRect(x1, yP - ho / 2, portE + se * u - x1, ho);
    });
    // walls
    ctx.strokeStyle = theme.ink; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x0, yT); ctx.lineTo(x0, yP - hi / 2); ctx.lineTo(R0, yP - hi / 2); ctx.moveTo(R0, yP + hi / 2); ctx.lineTo(x0, yP + hi / 2); ctx.lineTo(x0, yB);
    ctx.lineTo(x1, yB); ctx.lineTo(x1, yP + ho / 2); ctx.lineTo(R1, yP + ho / 2); ctx.moveTo(R1, yP - ho / 2); ctx.lineTo(x1, yP - ho / 2); ctx.lineTo(x1, yT);
    ctx.stroke();
    line(ctx, [[x0, level], [x1, level]], theme.ink, 1.5);
    // control volume
    line(ctx, [[portI, yT - 10], [portE, yT - 10], [portE, yB + 8], [portI, yB + 8], [portI, yT - 10]], theme.accent, 2, [7, 5]);
    text('control volume (fixed box)', (portI + portE) / 2, yT - 16, { align: 'center', color: theme.muted, plate: true });
    // slabs: one time step of flow at each port
    faded(ctx, during(13.5, 58, t), () => {
      ctx.strokeStyle = theme.ink; ctx.lineWidth = 2;
      ctx.strokeRect(portI - si * (1 - u), yP - hi / 2, Math.max(1, si), hi);
      ctx.strokeRect(portE - se * (1 - u), yP - ho / 2, Math.max(1, se), ho);
    });
    const below = yB + fs * 1.6;
    faded(ctx, 1 - smooth(27.4, 28, t), () => {
      text('in: 3 m/s, 10 cm', R0, below); text('out: 2 m/s, 6 cm', R1, below, { align: 'right' });
    });
    faded(ctx, during(28, 58, t), () => {
      text('3 m/s × Δt', R0, below, { bold: true }); text('2 m/s × Δt', R1, below, { align: 'right', bold: true });
    });
    faded(ctx, 1 - smooth(57, 58, t), () => text('tank 5 m across', (x0 + x1) / 2, yT + fs * 1.4, { align: 'center', color: theme.muted }));
    faded(ctx, during(4, 13.5, t), () => text('coloured: all matter in the box now', (x0 + x1) / 2, yB + fs * 1.75, { align: 'center' }));

    /* the balance */
    const ix = narrow ? pad : 0.6 * w, iw = narrow ? w - 2 * pad : w - pad - ix;
    let y = narrow ? below + fs * 2 : 0.2 * h;
    const amounts = t < 44.6, per = amounts ? dt * 1000 : 1000;   // litres in one step, or litres per second
    faded(ctx, during(14.5, 28, t), () => {
      text('coloured matter has left the box', ix, y);
      text('new, uncoloured matter is inside', ix, y + step);
    });
    faded(ctx, during(28, 58, t), () => {
      text('change for the matter = 0', ix, y, { bold: true });
      text('= change in box + outflow − inflow', ix, y + step, { bold: true });
      text(amounts ? `amounts in Δt = ${dt.toFixed(1)} s (litres)` : `per second, Δt = ${dt < 0.0095 ? dt.toFixed(3) : dt.toFixed(2)} s (L/s)`, ix, y + 2.2 * step, { color: theme.muted });
      const bars = [['box', QIN - QOUT, theme.accent], ['outflow', QOUT, theme.eddy], ['inflow', QIN, theme.dye]];
      const part = iw / 3, top = y + 2.6 * step + fs * 1.2, tall = narrow ? 0.13 * h : 0.32 * h, bottom = top + tall, bw = narrow ? 26 : 40;
      bars.forEach(([name, q, color], i) => {
        const cx = ix + part * (i + 0.5), height = tall * q / QIN * (amounts ? dt / 0.1 : 1);
        ctx.fillStyle = color; ctx.fillRect(cx - bw / 2, bottom - height, bw, height);
        ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.5; ctx.strokeRect(cx - bw / 2, bottom - height, bw, height);
        text((q * per).toFixed(amounts ? (dt < 0.05 ? 3 : 2) : 2), cx, bottom - height - 5, { align: 'center', bold: true });
        text(name, cx, bottom + fs * 1.3, { align: 'center' });
        if (i) text(i === 1 ? '+' : '−', ix + part * i, bottom - tall / 2, { align: 'center', bold: true, px: fs * 1.4 });
      });
      line(ctx, [[ix, bottom], [ix + iw, bottom]], theme.muted, 1);
    });
    // beat 5: watch the box only
    faded(ctx, smooth(58.5, 59.3, t), () => {
      text(`time compressed: 1 s = ${FAST} s`, pad, narrow ? below : fs * 1.4, { color: theme.muted });
      text(`filling for ${flow.toFixed(0)} s`, ix, y, { bold: true });
      text(`inflow ${(QIN * 1000).toFixed(2)} L/s > outflow ${(QOUT * 1000).toFixed(2)} L/s`, ix, y + step);
      text(`rise = ${((QIN - QOUT) * 1000).toFixed(2)} L/s ÷ ${AREA.toFixed(2)} m²`, ix, y + 2 * step);
      text(`${sci(RISE)} m/s`, ix, y + 3.4 * step, { px: fs * 1.5, bold: true });
      text(`level up ${(RISE * flow).toFixed(2)} m since the start`, ix, y + 4.6 * step, { color: theme.muted });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L07', section: 'ports', title: 'Follow the fluid or watch the box',
    question: 'How can a law for moving matter become a law for a fixed box?',
    label: 'Exact', seconds: 70, numbers: l07, draw: drawL07,
    beats: [
      { from: 0, to: 12, still: 10, caption: 'Physical laws follow matter. Colour all the matter that is in the box now.' },
      { from: 12, to: 28, still: 26, caption: 'A moment later, some coloured matter is outside. New matter has entered behind it.' },
      { from: 28, to: 44, still: 42, caption: 'So the change for the matter is the change in the box, plus outflow, minus inflow.' },
      { from: 44, to: 58, still: 56, caption: 'Make the time step very small. The slabs become flow rates through the surface.' },
      { from: 58, to: 70, still: 70, caption: 'Now we can watch the box only. Inflow is larger than outflow, so the level rises.' },
    ],
    notes: [
      'The tank of the chapter: 5 m across, fed at 3 m/s through a pipe 10 cm across and drained at 2 m/s through a pipe 6 cm across. Inflow 23.56 L/s, outflow 5.65 L/s, so the level rises at 9.12×10⁻⁴ m/s (equations 4.3 to 4.5 with the mass of the water as the property).',
      'The pipes and the slabs are drawn larger than the tank scale. The chapter gives no tank height and no starting level: the picture draws the tank 3 m high with the water 1 m deep at the start, and the film reports only the rise. The slab at each port is as long as the speed times the time step. In the last part, time is compressed: one second of film shows 100 s of filling.',
    ],
  });

  /* ---------- L08: steady is not the same as incompressible ---------- */
  // Panel 1 (chapter): V = U0 (1 + x/L), rho = rho0 / (1 + x/L). Panel 2: a smooth front, 850 and 998 kg/m^3.
  // Panel 3: the air tank of the chapter's lead, filled isothermally from 1.013e5 Pa to the line pressure 3e5 Pa.
  const U0 = 2, LEN = 5, RHO0 = 1.2;
  const speed = x => U0 * (1 + x / LEN), density = x => RHO0 / (1 + x / LEN);
  const R = 287, TK = 300, VOLUME = Math.PI / 6, INLET = Math.PI * 0.01 ** 2;
  const RHO1 = 1.013e5 / (R * TK), RHO2 = 3e5 / (R * TK), FILL_RATE = RHO2 * 2 * INLET / VOLUME, FILL = (RHO2 - RHO1) / FILL_RATE;
  const l08 = { divergence: U0 / LEN, material_rate_x3: speed(3) * (-RHO0 / LEN / (1 + 3 / LEN) ** 2), light: 850, dense: 998,
    rho1: RHO1, rho2: RHO2, ratio: RHO2 / RHO1, fill_s: FILL };
  const front = (x, xf) => 924 - 74 * Math.tanh((x - xf) / 0.35);   // dense (998) behind, light (850) ahead; x in m
  const parcel = (x0, s) => LEN * ((1 + x0 / LEN) * Math.exp(U0 * s / LEN) - 1);   // closed solution of dX/dt = V(X)

  function drawL08(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, clamp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16, step = fs * 1.5, top = fs * 2;
    const active = t < 10 ? -1 : t < 26 ? 0 : t < 42 ? 1 : t < 56 ? 2 : 3;
    const LAMPS = [[true, false, false], [false, false, true], [false, true, false]];   // steady, uniform, incompressible
    const box = i => narrow ? { x: pad, y: top + i * (h - top - 4) / 3, w: w - 2 * pad, h: (h - top - 4) / 3 - 6 }
      : { x: pad + i * (w - 2 * pad) / 3, y: top, w: (w - 2 * pad) / 3 - 10, h: h - top - 8 };
    const shade = (rho, lo, hi) => 0.15 + 0.75 * clamp((rho - lo) / (hi - lo));   // opacity of the dye for a density

    for (let i = 0; i < 3; i++) {
      const b = box(i), lit = active === i || active === 3, shown = t >= [10, 26, 42][i] - 0.6;
      ctx.strokeStyle = lit ? theme.accent : theme.line; ctx.lineWidth = lit ? 2 : 1;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      const panelTitle = ['1: gas in a channel', '2: two liquids, one front', '3: air fills a closed tank'][i];
      ctx.font = `700 ${fs}px ${ctx.filmFont}`;
      const titleCut = panelTitle.indexOf(': ');
      const titleWrap = titleCut > 0 && ctx.measureText(panelTitle).width > b.w - 18;
      const titleLines = titleWrap ? [panelTitle.slice(0, titleCut + 1), panelTitle.slice(titleCut + 2)] : [panelTitle];
      titleLines.forEach((line, k) => text(line, b.x + 8, b.y + fs * (1.15 + k * 1.15), { bold: true }));
      // picture band. A wide font needs a taller caption band so the lamps and the parcel line stay inside the panel.
      ctx.font = `700 ${fs}px ${ctx.filmFont}`;
      const lampNames = ['steady', 'uniform', 'incompressible'];
      const lampWidths = lampNames.map(name => ctx.measureText(name).width);
      const parcelSentence = ['parcel: 1.20 → 0.60 kg/m³, changes', 'parcel: keeps its density',
        `parcel: ${RHO1.toFixed(2)} → ${RHO2.toFixed(2)} kg/m³, changes`][i];
      const parcelWide = narrow && ctx.measureText(parcelSentence).width > b.w - 16;
      const lampRow = lampWidths.reduce((sum, width) => sum + width, 0) + 60 <= b.w - 8;
      const band = narrow && (parcelWide || !lampRow) ? fs * 4.9 : fs * 3.3;
      const px0 = b.x + 8, px1 = b.x + b.w - 8, py0 = b.y + fs * (i === 2 ? 3.15 : 1.8) + (titleWrap ? fs * 1.15 : 0), py1 = narrow ? b.y + b.h - band : b.y + b.h * 0.52;
      const local = i === 0 ? clamp(t - 10, 0, 16) : i === 1 ? clamp(t - 26, 0, 16) : clamp(t - 42, 0, 14);
      faded(ctx, smooth([10, 26, 42][i] - 0.6, [10, 26, 42][i], t), () => {
        const X = x => px0 + x / LEN * (px1 - px0), mid = (py0 + py1) / 2, half = (py1 - py0) * (i === 2 ? 0.5 : 0.32);
        if (i < 2) { ctx.fillStyle = theme.water; ctx.fillRect(px0, mid - half, px1 - px0, 2 * half); }
        if (i === 0) {
          // parcels of equal mass: each one gets longer and lighter as it moves to the faster, thinner gas
          const s = (active === 3 ? 16 + (t - 56) : local) * 0.12;   // s of flow
          for (let n = -6; n < 6; n++) {
            const a = parcel(0, s + n * 0.45), c = parcel(0, s + n * 0.45 + 0.2);
            if (c <= 0 || a >= LEN) continue;
            const l = Math.max(0, a), r = Math.min(LEN, c), rho = density((l + r) / 2);
            faded(ctx, shade(rho, 0.6, 1.2), () => { ctx.fillStyle = theme.dye; ctx.fillRect(X(l), mid - half, X(r) - X(l), 2 * half); });
            ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.2; ctx.strokeRect(X(l), mid - half, X(r) - X(l), 2 * half);
          }
          line(ctx, [[X(3), mid - half - 6], [X(3), mid + half + 6]], theme.ink, 2, [3, 3]);
          text('x = 3 m', X(3), mid - half - Math.max(10, fs * 1.15), { align: 'center', color: theme.muted, plate: true });
        } else if (i === 1) {
          const U = 0.4, xf = -0.6 + U * (active === 3 ? 16 : local) * 0.8, cols = 48;
          for (let c = 0; c < cols; c++) {
            const x = LEN * (c + 0.5) / cols;
            faded(ctx, shade(front(x, xf), 850, 998), () => { ctx.fillStyle = theme.dye; ctx.fillRect(X(LEN * c / cols), mid - half, (px1 - px0) / cols + 0.5, 2 * half); });
          }
          for (let n = 0; n < 3; n++) {   // parcels move with the liquid and keep their density
            const x = ((n * 1.8 + U * (active === 3 ? 16 : local) * 0.8) % (LEN + 0.6)) - 0.3;   // same clock as the front
            if (x > 0 && x < LEN - 0.4) { ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.2; ctx.strokeRect(X(x), mid - half + 3, X(x + 0.4) - X(x), 2 * half - 6); }
          }
          ctx.beginPath(); ctx.arc(X(3.5), mid, 6, 0, 2 * Math.PI); ctx.fillStyle = theme.bg; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.stroke();
          text('gauge', X(3.5), mid - half - Math.max(10, fs * 1.15), { align: 'center', color: theme.muted, plate: true });
        } else {
          const tau = active === 3 ? FILL : FILL * smooth(43, 55, t), rho = RHO1 + FILL_RATE * tau;
          const side = Math.min(2 * half, 0.5 * (px1 - px0)), tx = (px0 + px1) / 2 - side / 2;
          faded(ctx, shade(rho, RHO1 - 0.6, RHO2), () => { ctx.fillStyle = theme.dye; ctx.fillRect(tx, py0, side, side); });
          ctx.strokeStyle = theme.ink; ctx.lineWidth = 2.5; ctx.strokeRect(tx, py0, side, side);
          line(ctx, [[tx - 22, py0 + side / 2], [tx, py0 + side / 2]], theme.ink, 4);
          faded(ctx, during(42.5, 56, t), () => text('time compressed', b.x + 6, b.y + fs * 2.35, { color: theme.muted }));
        }
      });
      // lamps: filled and bold when on, hollow and plain when off
      const names = lampNames, r = narrow ? 5 : 6;
      let lampX = b.x + 4;
      names.forEach((name, j) => {
        const on = shown && LAMPS[i][j];
        const lx = !narrow ? b.x + 10 : lampRow ? b.x + 8 + [0, 0.27, 0.54][j] * b.w : lampX;
        if (narrow && !lampRow) lampX += 2 * r + 6 + lampWidths[j] + 4;
        const ly = !narrow ? b.y + b.h * 0.56 + fs * 1.2 + j * step : band > fs * 4 ? b.y + b.h - band + fs * 1.25 : b.y + b.h - fs * 1.75;
        ctx.beginPath(); ctx.arc(lx + r, ly - fs * 0.35, r, 0, 2 * Math.PI);
        if (on) { ctx.fillStyle = theme.accent; ctx.fill(); }
        ctx.strokeStyle = on ? theme.ink : theme.muted; ctx.lineWidth = 1.5; ctx.stroke();
        text(name, lx + 2 * r + 4, ly, { bold: on, color: on ? theme.ink : theme.muted, plate: narrow && j === 2 });
      });
      // readings
      const ry = narrow ? b.y + b.h - fs * 0.35 : b.y + b.h * 0.56 + fs * 1.2 + 3.4 * step, rx = b.x + 8;
      const reading = (from, to, s, row = 0) => faded(ctx, during(from, to, t), () => text(s, rx, ry + row * step));
      if (i === 0) {
        reading(12, 19.4, 'nothing changes at x = 3 m', 0);
        reading(19.6, narrow ? 22.6 : 56, `∇·V = ${(U0 / LEN).toFixed(1)} s⁻¹`, 0);
        if (!narrow) reading(19.6, 56, `Dρ/Dt = ${minus(l08.material_rate_x3.toFixed(3))} kg/(m³·s)`, 1), reading(19.6, 56, 'at x = 3 m', 2);
        else reading(22.6, 56, `Dρ/Dt = ${minus(l08.material_rate_x3.toFixed(3))} kg/(m³·s) at 3 m`, 0);
      }
      if (i === 1) {
        const xf = -0.6 + 0.4 * (active === 3 ? 16 : clamp(t - 26, 0, 16)) * 0.8, n = front(3.5, xf).toFixed(0);
        const gauge = `gauge ${n} kg/m³ (850 to 998)`;
        ctx.font = `400 ${fs}px ${ctx.filmFont}`;
        const splitGauge = ctx.measureText(gauge).width > b.w - 24;
        reading(27, 56, splitGauge ? `gauge ${n} kg/m³` : gauge, 0);
        if (splitGauge) reading(27, 56, '(850 to 998)', 1);
        if (!narrow) reading(31, 56, 'each parcel keeps its density', splitGauge ? 2 : 1);
      }
      if (i === 2) {
        const tau = active === 3 ? FILL : FILL * smooth(43, 55, t);
        reading(43, narrow ? 51.6 : 56, `ρ = ${(RHO1 + FILL_RATE * tau).toFixed(2)} kg/m³ at ${tau.toFixed(0)} s`, 0);
        reading(narrow ? 51.6 : 48, 56, `ratio ${(RHO2 / RHO1).toFixed(2)} in ${FILL.toFixed(0)} s`, narrow ? 0 : 1);
      }
      // beat 5: the density meter of one parcel in each panel
      faded(ctx, smooth(56.2, 57, t), () => {
        const rows = [['parcel:', '1.20 → 0.60 kg/m³', 'changes'], ['parcel:', 'keeps its density'], ['parcel:', `${RHO1.toFixed(2)} → ${RHO2.toFixed(2)} kg/m³`, 'changes']][i];
        if (narrow && parcelWide) {
          const cut = parcelSentence.lastIndexOf(',');
          text(cut > 0 ? parcelSentence.slice(0, cut) : parcelSentence, rx, ry - fs * 1.35, { bold: true });
          if (cut > 0) text(parcelSentence.slice(cut + 1).trim(), rx, ry, { bold: true });
        } else if (narrow) text(parcelSentence, rx, ry, { bold: true });
        else rows.forEach((s, j) => text(s, rx, ry + j * step, { bold: true }));                     // a panel is about 193 px wide in print
      });
    }
    text('lamp on: true for that flow', pad, fs * 1.3, { color: theme.muted });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L08', section: 'special', title: 'Steady is not the same as incompressible',
    question: 'Do steady, uniform and incompressible mean the same thing?',
    label: 'Exact', seconds: 66, numbers: l08, draw: drawL08,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'These three words sound alike. Three flows show that they are different.' },
      { from: 10, to: 26, still: 25, caption: 'Here nothing changes at a fixed point. But each parcel expands as it moves. Steady, not incompressible.' },
      { from: 26, to: 42, still: 41, caption: 'Here the gauge changes when the front passes. But no parcel changes density. Incompressible, not steady.' },
      { from: 42, to: 56, still: 55, caption: 'Here density is the same everywhere, but it grows with time. Uniform, not steady and not incompressible.' },
      { from: 56, to: 66, still: 66, caption: 'Incompressible asks one question only: does the density of each moving parcel change?' },
    ],
    notes: [
      'Panel 1 is the steady field of the chapter: V = 2 (1 + x/5) m/s and ρ = 1.2 / (1 + x/5) kg/m³. The divergence of V is 0.4 s⁻¹, and at x = 3 m Dρ/Dt = −0.300 kg/(m³·s). The parcels carry equal mass.',
      'Panel 2 moves a smooth front between liquids of 850 and 998 kg/m³ at a constant speed. The speed and the width of the front are chosen for the picture.',
      'Panel 3 is the air tank of the chapter: 1 m sphere, air at 300 K, filled from 1.013×10⁵ Pa to the line pressure 3×10⁵ Pa at a constant rate. The density rises by a factor of 2.96 in 552 s. Time is compressed in this panel.',
    ],
  });
})();
