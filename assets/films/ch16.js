/* Films of chapter 16. L32: one curve for the whole boundary layer.
   Computed: the Blasius problem F''' + F F''/2 = 0, F(0) = F'(0) = 0, F'(inf) = 1 (equation 16.7, the chapter's own form)
   is solved at load by shooting on F''(0) with fourth-order Runge-Kutta steps. The same steps also integrate
   A = integral of (1 - F') and B = integral of F' (1 - F') (equation 16.13). */
(() => {
  'use strict';

  /* ---------- L32: the Blasius solution, computed at load ---------- */
  const STEP = 0.01, END = 10, N = Math.round(END / STEP);
  // RK4 from eta = 0 to END with F''(0) = a. State: F, F', F'', A, B. Returns the end state and, if asked, node arrays.
  function shoot(a, keep) {
    let y = [0, 0, a, 0, 0];
    const rate = ([f, g, s]) => [g, s, -0.5 * f * s, 1 - g, g * (1 - g)];
    const nodes = keep ? { F: new Float64Array(N + 1), FP: new Float64Array(N + 1), FPP: new Float64Array(N + 1) } : null;
    if (keep) nodes.FPP[0] = a;
    for (let i = 1; i <= N; i++) {
      const k1 = rate(y), k2 = rate(y.map((v, j) => v + STEP / 2 * k1[j]));
      const k3 = rate(y.map((v, j) => v + STEP / 2 * k2[j])), k4 = rate(y.map((v, j) => v + STEP * k3[j]));
      y = y.map((v, j) => v + STEP / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
      if (keep) { nodes.F[i] = y[0]; nodes.FP[i] = y[1]; nodes.FPP[i] = y[2]; }
    }
    return keep ? [y, nodes] : y;
  }
  // Secant iteration on the missing wall value a = F''(0), until F'(END) = 1.
  let a0 = 0.3, a1 = 0.36, e0 = shoot(a0)[1] - 1, e1 = shoot(a1)[1] - 1;
  for (let i = 0; i < 40 && Math.abs(a1 - a0) > 1e-14; i++) {
    const a2 = a1 - e1 * (a1 - a0) / (e1 - e0);
    [a0, e0, a1, e1] = [a1, e1, a2, shoot(a2)[1] - 1];
  }
  const WALL = a1, [FINAL, NODES] = shoot(WALL, true), { F: FV, FP, FPP } = NODES;
  const A_INT = FINAL[3], B_INT = FINAL[4];

  // Cubic Hermite interpolation between the RK4 nodes: values Y with slopes D.
  const hermite = (Y, D, eta) => {
    const u = eta / STEP, i = Math.min(N - 1, Math.floor(u)), s = u - i, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * Y[i] + (s3 - 2 * s2 + s) * STEP * D[i] + (3 * s2 - 2 * s3) * Y[i + 1] + (s3 - s2) * STEP * D[i + 1];
  };
  const fprime = eta => eta <= 0 ? 0 : eta >= END ? 1 : hermite(FP, FPP, eta);
  const fvalue = eta => eta <= 0 ? 0 : eta >= END ? FV[N] + (eta - END) : hermite(FV, FP, eta);
  const bisect = (f, lo, hi) => { for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (f(mid) < 0) lo = mid; else hi = mid; } return (lo + hi) / 2; };
  const etaAt = fraction => bisect(e => fprime(e) - fraction, 0, END);     // eta where F' = fraction
  const etaOfF = c => c >= FV[N] ? END + (c - FV[N]) : bisect(e => fvalue(e) - c, 0, END);   // inverse of F
  const ETA99 = etaAt(0.99);

  /* ---------- the running plate of chapter 16 and the three stations ---------- */
  const LM = 0.5, UM = 10, NU = 1.5e-5, MU = 1.8e-5;       // m, m/s, m^2/s, Pa s (chapter 16)
  const STATIONS = [0.125, 0.25, 0.5];                      // m; 0.125 and 0.5 are the two positions of Figure 16.1
  const scale = x => Math.sqrt(NU * x / UM);                // sqrt(nu x / U), m
  const STRETCH = 40;                                        // the heights in the plate view are drawn 40 times too large
  const EDGE = 0.08;                                         // drawn width of the front-edge zone, in plate lengths
  const ETA_TOP = 6.4;                                       // top of the vertical axis in eta

  const height = (x, fraction) => etaAt(fraction) * scale(x);   // y where Vx = fraction U, m
  const l32 = {
    wall_slope: WALL, displacement_integral: A_INT, momentum_integral: B_INT, eta99: ETA99,
    stations_m: STATIONS, scale_mm: STATIONS.map(x => 1000 * scale(x)), delta99_mm: STATIONS.map(x => 1000 * ETA99 * scale(x)),
    distance_ratio: STATIONS[2] / STATIONS[0],
    thickness_ratio: [0.25, 0.5, 0.75, 0.99].map(f => height(STATIONS[2], f) / height(STATIONS[0], f)),
    wall_stress_pa: STATIONS.map(x => MU * UM * WALL / scale(x)),
    thin_ratio_at_re_100: ETA99 / Math.sqrt(100), stretch: STRETCH,
  };

  /* ---------- marker dots: they keep their stream function, so they follow the flow of (16.6) ---------- */
  // psi / sqrt(nu U) = sqrt(x) F(eta); x in plate lengths. A lane is named by the eta it has at x = L.
  const UD = 0.12, LO = -0.12, SPAN = 1.2, DT = 0.05, STEPS = Math.round(62 / DT);   // UD: plate lengths per film second
  const LANE_ETA = [0.5, 1.1, 1.8, 2.6, 3.5, 4.6, 5.8];
  const LANES = LANE_ETA.map(fvalue);
  const hashed = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const etaOnLane = (psi, x) => x <= 1e-9 ? Infinity : etaOfF(psi / Math.sqrt(x));
  const speed = (psi, x) => x <= 1e-6 ? UD : UD * fprime(etaOnLane(psi, x));
  const wrap = v => LO + ((v - LO) % SPAN + SPAN) % SPAN;
  const DOTS = LANES.flatMap((psi, j) => [0, 1, 2].map(i => {
    const path = new Float32Array(STEPS + 1);
    let x = LO + SPAN * (i + 0.15 + 0.7 * hashed(7 * j + i)) / 3;
    path[0] = x;
    for (let n = 1; n <= STEPS; n++) {   // midpoint steps
      const half = speed(psi, wrap(x)), mid = speed(psi, wrap(x + DT / 2 * half));
      x += DT * mid; path[n] = x;
    }
    return { psi, path };
  }));
  const dotAt = (dot, t) => {
    const u = Math.min(62, Math.max(0, t)) / DT, n = Math.min(STEPS - 1, Math.floor(u));
    return wrap(dot.path[n] + (dot.path[n + 1] - dot.path[n]) * (u - n));
  };

  /* ---------- drawing ---------- */
  const GAP = 2;
  function writer(ctx, kit, theme, fs) {   // text with subscripts: a part that starts with '_' is a subscript
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const rich = (parts, x, y, o = {}) => {
      const px = o.px || fs, small = Math.max(12, px * 0.72), size = p => p[0] === '_' ? small : px;
      let width = 0;
      for (const p of parts) { ctx.font = `${o.bold ? 700 : 400} ${size(p)}px ${ctx.filmFont}`; width += ctx.measureText(p.replace(/^_/, '')).width + (p[0] === '_' ? GAP : 0); }
      let left = o.align === 'center' ? x - width / 2 : o.align === 'right' ? x - width : x;
      for (const p of parts) {
        const s = p.replace(/^_/, '');
        if (p[0] === '_') left += GAP;
        text(s, left, y + (p[0] === '_' ? px * 0.3 : 0), { ...o, px: size(p), align: 'left' });
        left += ctx.measureText(s).width;
      }
      return width;
    };
    return { text, rich };
  }

  const STYLES = (theme) => [[theme.eddy, 2.5, [8, 6]], [theme.ink, 2, [2, 5]], [theme.dye, 4, []]];   // one for each station
  const MARKS = ['circle', 'square', 'triangle'];

  function drawL32(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow, lerp } = kit;
    const { text, rich } = writer(ctx, kit, theme, fs);
    const pad = narrow ? 8 : 16;
    const styles = STYLES(theme);

    /* ---------- geometry ---------- */
    const y1 = fs * 1.7, y2 = y1 + fs * (narrow ? 2.2 : 1.55);         // the second row sits below the evidence badge on a narrow picture
    const x0 = pad + (narrow ? 6 : 10);                                // leading edge of the plate
    const right = narrow ? w - pad : 0.54 * w;                         // right edge of the plate view
    const Lpx = (right - x0 - 6) / 1.15, uw = 0.15 * Lpx;              // px for one plate length; px for u = U in a profile
    const kappa = STRETCH * Lpx * scale(LM) / LM;                      // px for one unit of eta at x = L, with the 30-fold stretch
    const plateY = (narrow ? 0.40 : 0.80) * h, viewTop = y2 + fs * 0.9;
    const X = xl => x0 + xl * Lpx, ky = xl => kappa * Math.sqrt(xl);
    const u1 = plateY + 7 + fs * 1.15, u2 = u1 + fs * 1.4;             // text rows under the plate
    ctx.font = `400 ${fs}px ${ctx.filmFont}`;
    const legendProbe = ctx.measureText('Mg');
    const legendStep = (legendProbe.actualBoundingBoxAscent || fs * 0.8) + (legendProbe.actualBoundingBoxDescent || fs * 0.25) + 6;
    const legend0 = u1, legendEnd = legend0 + 2 * legendStep + (legendProbe.actualBoundingBoxDescent || fs * 0.25);
    // Beat 4: the equations take the top and the curve uses the width under them, so the left side is not left empty.
    const beat4 = narrow ? 0 : smooth(43, 44.2, t) * (1 - smooth(53.2, 54.6, t));
    const gx0 = narrow ? pad + fs * 2.6 : (0.6 * w + fs * 2.4) * (1 - beat4) + (pad + fs * 2.6) * beat4, gx1 = w - pad - 8;
    const gyWide = 0.2 * h * (1 - beat4) + Math.max(0.56 * h, y1 + fs * 13.4) * beat4;
    // On a narrow picture the legend sits under the plate, clear of the eta title and the η = 6 tick.
    const gy0 = narrow ? Math.max(u2 + fs * 2.3, legendEnd + fs * 2.6) : gyWide, gy1 = narrow ? h - fs * 3.1 : plateY;
    const gw = gx1 - gx0, gk = (gy1 - gy0) / ETA_TOP;
    const GX = u => gx0 + u * gw, GY = eta => gy1 - eta * gk;          // the eta graph
    const head = gy0 - fs * 0.7, headX = gx0 - fs * 2.2;
    const xl = STATIONS.map(x => x / LM);                              // stations in plate lengths

    /* ---------- the times of the storyboard ---------- */
    const plate = Math.max(1 - smooth(36.5, 38.5, t), smooth(53.8, 55.3, t));   // the plate view
    const reveal = smooth(0.8, 8.5, t);                                // the layer edge is drawn from the front edge downstream
    const thick = 1 - smooth(25, 26.5, t), etaGraph = smooth(25.5, 27, t);
    const appear = i => smooth(11.5 + 3 * i, 12.5 + 3 * i, t);         // the three profiles, one after the other
    const mix = smooth(27, 37, t);                                     // 0: profile on the plate, 1: profile in the eta graph
    const gone = 1 - smooth(41, 42, t);                                // the three profiles give way to one drawn curve
    const solved = smooth(42, 51.5, t) * ETA_TOP;                      // the part of the curve drawn from the wall

    /* ---------- plate view ---------- */
    faded(ctx, plate, () => {
      ctx.save(); ctx.beginPath(); ctx.rect(0, viewTop, right + uw, plateY - viewTop + 1); ctx.clip();
      const edge = [], last = Math.max(0.0001, reveal * 1.0);
      for (let i = 0; i <= 80; i++) { const x = last * i / 80; edge.push([X(x), plateY - ETA99 * ky(x)]); }
      ctx.beginPath(); ctx.moveTo(X(0), plateY); edge.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(X(last), plateY); ctx.closePath();
      ctx.fillStyle = theme.water; ctx.fill();
      line(ctx, edge, theme.muted, 1.5, [5, 4]);
      faded(ctx, smooth(0.8, 1.5, t) * (1 - smooth(8.5, 9.5, t)), () => {   // the front of the layer
        ctx.beginPath(); ctx.arc(...edge[edge.length - 1], 3.5, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill();
      });
      faded(ctx, (1 - 0.6 * smooth(11, 12, t)) * (1 - smooth(25, 27, t)), () => {   // the dots, drawn fainter once the profiles are drawn
        for (const dot of DOTS) {
          const x = dotAt(dot, t);
          const eta = etaOnLane(dot.psi, x), y = plateY - (x > 1e-6 ? ky(x) * eta : kappa * dot.psi);
          if (y < viewTop + fs * 1.6) continue;
          faded(ctx, smooth(LO, LO + 0.05, x) * (1 - smooth(1.02, 1.07, x)), () => {
            ctx.beginPath(); ctx.arc(X(x), y, narrow ? 2.5 : 3.2, 0, 2 * Math.PI); ctx.fillStyle = theme.dye; ctx.fill();
          });
        }
      });
      // The front-edge zone: the thin-layer picture does not hold here.
      faded(ctx, smooth(54.4, 55.6, t), () => {
        const zh = narrow ? 26 : 40, zx = X(EDGE);
        ctx.save(); ctx.beginPath(); ctx.rect(X(0), plateY - zh, zx - X(0), zh); ctx.clip();
        for (let k = -zh; k < zx - X(0) + zh; k += narrow ? 6 : 8) line(ctx, [[X(0) + k, plateY], [X(0) + k + zh, plateY - zh]], theme.muted, 1);
        ctx.restore();
        line(ctx, [[zx, plateY], [zx, plateY - zh]], theme.ink, 1.5, [4, 3]);
        line(ctx, [[X(0), plateY - zh], [zx, plateY - zh]], theme.ink, 1.5, [4, 3]);
      });
      ctx.restore();
      line(ctx, [[X(0), plateY], [Math.min(w - 2, X(1.08)), plateY]], theme.ink, 3);
      for (let x = X(0) + 4; x < Math.min(w - 4, X(1.08)); x += narrow ? 9 : 12) line(ctx, [[x, plateY + 1], [x - 5, plateY + 6]], theme.ink, 1.2);
      for (const f of xl) line(ctx, [[X(f), plateY + 1], [X(f), plateY + 8]], theme.ink, 2);
      // labels of the plate view
      faded(ctx, 1 - smooth(11, 12, t), () => text('outer flow, speed U', pad, y1));
      faded(ctx, 1 - smooth(11, 12, t), () => {
        const tx = pad + ctx.measureText('outer flow, speed U').width + 8;
        arrow(ctx, tx, y1 - fs * 0.35, tx + (narrow ? 22 : 34), y1 - fs * 0.35, theme.ink, 1.5, 6);
      });
      faded(ctx, smooth(2, 3, t) * (1 - smooth(10, 11, t)), () => {
        const top = plateY - ETA99 * ky(1) - fs * 2.2;
        text('slow layer', X(0.62), top, { align: 'center', bold: true });
      });
      faded(ctx, narrow ? 1 - smooth(26, 27, t) : 1 - smooth(36.5, 38, t), () => {
        text('wall: Vₓ = 0', pad, u1, { bold: true });
        text(`heights × ${STRETCH}`, X(1) + uw, u1, { align: 'right', color: theme.muted });
      });
      // station numbers: x in m
      xl.forEach((f, i) => faded(ctx, Math.max(appear(i) * (narrow ? 1 - smooth(26, 27, t) : 1 - smooth(36.5, 38, t)), smooth(54.4, 55.6, t)),
        () => text(String(STATIONS[i]), X(f), u2, { align: 'center', color: theme.muted })));
      faded(ctx, smooth(54.4, 55.6, t), () => {
        rich(['τ', '_w', ' in Pa, x in m'], pad, y2, { color: theme.muted });
        xl.forEach((f, i) => text(l32.wall_stress_pa[i].toFixed(3), X(f), u1, { align: 'center', bold: true }));
      });
      faded(ctx, smooth(54.4, 55.6, t), () => {   // the label sits above the layer, with a leader to the zone
        const zh = narrow ? 26 : 40, zm = (X(0) + X(EDGE)) / 2;
        text('front edge:', X(0), viewTop + fs * 1.25, { bold: true });
        text('not valid', X(0), viewTop + fs * 2.5, { bold: true });
        line(ctx, [[zm, viewTop + fs * 2.9], [zm, plateY - zh - 3]], theme.muted, 1, [3, 3]);
      });
    });

    /* ---------- thickness graph (beats 1 and 2) ---------- */
    const TX = x => gx0 + x / LM * gw, TY = mm => gy1 - mm / 5 * (gy1 - gy0);
    faded(ctx, thick, () => {
      line(ctx, [[gx0, gy0], [gx0, gy1], [gx1, gy1]], theme.ink, 1.5);
      for (const mm of [0, 2, 4]) { line(ctx, [[gx0 - 4, TY(mm)], [gx0, TY(mm)]], theme.ink, 1.5); text(String(mm), gx0 - 6, TY(mm) + fs * 0.35, { align: 'right' }); }
      for (const x of STATIONS) line(ctx, [[TX(x), gy1], [TX(x), gy1 + 4]], theme.ink, 1.5);
      STATIONS.forEach((x, i) => faded(ctx, smooth(2, 3, t) * 1, () => text(String(x), TX(x), gy1 + fs * 1.25, { align: 'center', color: theme.muted })));
      text('x (m)', (gx0 + gx1) / 2, gy1 + fs * 2.45, { align: 'center', color: theme.muted });
      text('δ₉₉ (mm)', headX, head, { bold: true });
      const pts = [], upto = reveal * LM;
      for (let i = 0; i <= 80; i++) { const x = upto * i / 80; pts.push([TX(x), TY(1000 * ETA99 * scale(x))]); }
      line(ctx, pts, theme.dye, 3.5);
      faded(ctx, smooth(0.8, 1.5, t) * (1 - smooth(8.5, 9.5, t)), () => { ctx.beginPath(); ctx.arc(...pts[pts.length - 1], 3.5, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill(); });
      // the three stations
      STATIONS.forEach((x, i) => faded(ctx, appear(i), () => {
        const px = TX(x), py = TY(l32.delta99_mm[i]), r = narrow ? 4 : 5;
        ctx.fillStyle = theme.ink; ctx.beginPath();
        if (MARKS[i] === 'circle') ctx.arc(px, py, r, 0, 2 * Math.PI);
        else if (MARKS[i] === 'square') ctx.rect(px - r, py - r, 2 * r, 2 * r);
        else { ctx.moveTo(px, py - r * 1.2); ctx.lineTo(px + r * 1.1, py + r * 0.9); ctx.lineTo(px - r * 1.1, py + r * 0.9); ctx.closePath(); }
        ctx.fill();
        const label = l32.delta99_mm[i].toFixed(2);
        if (i < 2) text(label, px + 8, py + fs * 1.35, { bold: true }); else text(label, px - 8, py - fs * 0.9, { align: 'right', bold: true });
      }));
      // four times the distance: two times the thickness
      faded(ctx, smooth(19.5, 20.5, t), () => {
        const ya = TY(l32.delta99_mm[0]), yb = TY(l32.delta99_mm[2]);
        line(ctx, [[TX(STATIONS[0]), ya], [TX(STATIONS[2]), ya]], theme.ink, 1.5, [5, 4]);
        line(ctx, [[TX(STATIONS[2]), ya], [TX(STATIONS[2]), yb]], theme.ink, 1.5, [5, 4]);
        text('× 4', (TX(STATIONS[0]) + TX(STATIONS[2])) / 2 + fs, ya + fs * 1.25, { align: 'center', bold: true });
        text('× 2', TX(STATIONS[2]) - 8, (ya + yb) / 2 + fs * 0.35, { align: 'right', bold: true });
      });
    });

    /* ---------- the eta graph (from beat 3) ---------- */
    faded(ctx, etaGraph, () => {
      line(ctx, [[gx0, gy0], [gx0, gy1], [gx1, gy1]], theme.ink, 1.5);
      line(ctx, [[GX(1), gy0], [GX(1), gy1]], theme.muted, 1, [4, 4]);
      for (const eta of [0, 2, 4, 6]) line(ctx, [[gx0 - 4, GY(eta)], [gx0, GY(eta)]], theme.ink, 1.5);
      text('0', gx0, gy1 + fs * 1.25, { align: 'center' });
      text('1', GX(1), gy1 + fs * 1.25, { align: 'center' });
      text('Vₓ / U', (gx0 + gx1) / 2, gy1 + fs * 1.25, { align: 'center', color: theme.muted });
    });

    /* ---------- the profiles: on the plate, then compressed onto one curve ---------- */
    const profile = (i, s, alpha, style) => faded(ctx, alpha, () => {
      const bx = lerp(X(xl[i]), gx0, s), by = lerp(plateY, gy1, s), k = lerp(ky(xl[i]), gk, s), width = lerp(uw, gw, s);
      const pts = [];
      for (let n = 0; n <= 64; n++) { const eta = ETA_TOP * n / 64; pts.push([bx + width * fprime(eta), by - k * eta]); }
      line(ctx, pts, style[0], style[1], style[2]);
    });
    // The solid curve first, so that the dashed and dotted curves stay visible on top of it when they coincide.
    // Clip only after the curves have arrived in the eta graph. Before that they are still on the plate.
    const arrived = mix > 0.98;
    if (arrived) {
      ctx.save();
      ctx.beginPath(); ctx.rect(gx0 + 1, gy0, Math.max(0, gx1 - gx0 - 1), Math.max(0, gy1 - gy0)); ctx.clip();
    }
    for (const i of [2, 1, 0]) profile(i, mix, appear(i) * gone, styles[i]);
    if (arrived) ctx.restore();
    // Points on the solid plate profile, between the velocity arrows, for the checker.
    window.__plateCurve = null;
    if (appear(2) > 0.9 && mix < 0.05) {
      const bx = X(xl[2]), by = plateY, k = ky(xl[2]);
      window.__plateCurve = [1.2, 2.25, 3.15, 4.0].map(eta => [bx + uw * fprime(eta), by - k * eta]);
    }
    // Arrows of Vx on the plate profiles, before they move.
    xl.forEach((f, i) => faded(ctx, appear(i) * (1 - smooth(26.5, 27.5, t)) * plate, () => {
      line(ctx, [[X(f), plateY], [X(f), plateY - ky(f) * (ETA99 + 0.5)]], theme.muted, 1);
      for (const eta of [0.9, 1.8, 2.7, 3.6, 4.4]) arrow(ctx, X(f), plateY - ky(f) * eta, X(f) + uw * fprime(eta), plateY - ky(f) * eta, theme.muted, 1.2, 4);
    }));
    // Beat 5: the wall slope of each profile, and the friction it gives.
    faded(ctx, smooth(54.4, 55.6, t), () => {
      xl.forEach((f, i) => {
        profile(i, 0, 1, styles[i]);
        const eta = 1.6;
        line(ctx, [[X(f), plateY], [X(f) + uw * WALL * eta, plateY - ky(f) * eta]], theme.dye, narrow ? 3 : 4);
        const len = (narrow ? 14 : 24) * Math.sqrt(1 / f);
        arrow(ctx, X(f) - len - 3, plateY - 6, X(f) - 3, plateY - 6, theme.ink, 2.5, 6);
      });
    });

    /* ---------- the legend, and the single curve drawn from the wall ---------- */
    faded(ctx, smooth(27, 28, t) * gone, () => {
      STATIONS.forEach((x, i) => {
        const lx = pad, ly = narrow ? legend0 + i * legendStep : gy0 + fs * 0.4 + fs * (0.2 + 1.15 * i), [color, width, dash] = styles[i];
        line(ctx, [[lx, ly - fs * 0.35], [lx + fs * 1.8, ly - fs * 0.35]], color, width, dash);
        text(`x = ${x} m`, lx + fs * 1.8 + 6, ly, { plate: true });
      });
    });
    faded(ctx, smooth(41, 42, t), () => {
      const pts = [];
      for (let n = 0; n <= 80; n++) { const eta = Math.min(solved, ETA_TOP * n / 80); pts.push([GX(fprime(eta)), GY(eta)]); if (eta >= solved) break; }
      // the area A between the curve and F' = 1 (shown at the end of beat 4)
      faded(ctx, smooth(51.8, 53, t) * (1 - smooth(53.8, 55, t)), () => {
        ctx.beginPath(); ctx.moveTo(GX(1), GY(0));
        for (let n = 0; n <= 80; n++) { const eta = ETA_TOP * n / 80; ctx.lineTo(GX(fprime(eta)), GY(eta)); }
        ctx.lineTo(GX(1), GY(ETA_TOP)); ctx.closePath();
        ctx.save(); ctx.fillStyle = theme.eddy; ctx.globalAlpha *= 0.3; ctx.fill(); ctx.restore();
        text('A', GX(0.74), GY(1.5), { bold: true, align: 'center' });
      });
      line(ctx, pts, theme.dye, 4);
      faded(ctx, 1 - smooth(51, 52, t), () => { ctx.beginPath(); ctx.arc(...pts[pts.length - 1], 4, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill(); });
    });
    // Beat 5: the wall slope on the curve.
    faded(ctx, smooth(54, 55.5, t), () => {
      const eta = 2.6;
      line(ctx, [[GX(0), GY(0)], [GX(WALL * eta), GY(eta)]], theme.ink, narrow ? 3 : 4);
      const lx = gx0 + 8, ly = GY(3.6);
      const slopeLabel = `slope F″(0) = ${WALL.toFixed(6)}`;
      ctx.font = `700 ${fs}px ${ctx.filmFont}`;
      const slopeW = ctx.measureText(slopeLabel).width;
      text(slopeLabel, lx, ly - fs * 0.2, { bold: true, plate: true });
      line(ctx, [[lx + slopeW + 10, ly + fs * 0.35], [GX(WALL * 1.5), GY(1.5)]], theme.muted, 1);
    });
    // Axis numbers are drawn after every curve, so a profile crossing the axis stays under the plate.
    faded(ctx, etaGraph, () => {
      for (const eta of [0, 2, 4, 6]) text(String(eta), gx0 - fs * 0.85, GY(eta) - fs * 0.15, { align: 'right', plate: true });
      text('η = y / √(νx/U)', narrow ? gx1 : (gx0 + gx1) / 2, gy0 - fs * 0.85, { align: narrow ? 'right' : 'center', bold: true, plate: true });
    });

    /* ---------- header ---------- */
    // beat 3: the scale of each profile
    faded(ctx, during(25.5, 41, t, 0.6), () => {
      text('η = y √(U / νx)', pad, y1, { bold: true });
    });
    faded(ctx, during(26.5, 37.5, t, 0.6), () => text(`÷ ${l32.scale_mm.map(v => v.toFixed(3)).join(', ')} mm`, pad, y2));
    faded(ctx, during(37.5, 41, t, 0.6), () => text('the same curve at every x', pad, y2, { bold: true }));
    // beat 2: four times the distance
    faded(ctx, during(19.8, 25, t, 0.6), () => {
      text('four times the distance', pad, y1, { bold: true });
      text('gives two times the thickness', pad, y2, { bold: true });
    });
    // beat 4: from the partial differential equation to one equation
    faded(ctx, during(41.2, 53.8, t, 0.6), () => {
      const row = i => y1 + i * fs * (narrow ? 1.6 : 1.9);
      faded(ctx, 1 - 0.5 * smooth(43, 44, t), () => text('two variables, x and y', pad, row(0), { color: theme.muted }));
      faded(ctx, smooth(43, 44, t), () => text('Vₓ = U F′(η),  η = y √(U / νx)', pad, row(1)));
      faded(ctx, smooth(45, 46, t), () => text('F‴ + ½ F F″ = 0', pad, row(2.15), { bold: true, px: fs * 1.35 }));
      faded(ctx, smooth(46.5, 47.5, t), () => text('F(0) = F′(0) = 0,  F′(∞) = 1', pad, row(3.4)));
      faded(ctx, smooth(48, 49, t), () => text('one variable: solved one time', pad, row(4.4), { bold: true }));
      faded(ctx, smooth(51.8, 52.8, t), () => text(`A = ∫(1 − F′) dη = ${A_INT.toFixed(5)}`, pad, row(5.4)));
      faded(ctx, smooth(52.3, 53.3, t), () => text(`B = ${B_INT.toFixed(6)} = 2 F″(0)`, pad, row(6.4)));
    });
    // beat 5
    faded(ctx, smooth(54.4, 55.6, t), () => rich(['wall stress τ', '_w', ' ∝ 1 / √x'], pad, y1, { bold: true }));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L32', section: 'similarity', title: 'One curve for the whole boundary layer',
    question: 'The boundary layer grows along the plate. Why is one profile enough?',
    label: 'Computed', seconds: 62, numbers: l32, draw: drawL32,
    beats: [
      { from: 0, to: 11, still: 9, caption: 'The wall slows the fluid. The slow layer becomes thicker along the plate.' },
      { from: 11, to: 25, still: 24, caption: 'At each position the profile has a different thickness. They look like three different problems.' },
      { from: 25, to: 41, still: 40, caption: 'Divide the wall distance by a thickness that grows with the square root of x. All profiles become one.' },
      { from: 41, to: 54, still: 53, caption: 'So one equation in one variable replaces the full problem. We solve it one time, for every position.' },
      { from: 54, to: 62, still: 62, caption: 'The slope at the wall gives the friction at every position on the plate.' },
    ],
    notes: [
      'Computed: the curve is the Blasius solution of chapter 16 in the chapter\'s own form, F‴ + ½ F F″ = 0 with F(0) = F′(0) = 0 and F′(∞) = 1 (equation 16.7). Here Vₓ/U = F′(η) and η = y √(U/(νx)) (equation 16.6). The film solves the equation when the page loads. It uses fourth-order Runge–Kutta steps of 0.01 up to η = 10 and a secant search on the wall value F″(0) until F′(10) = 1. The same steps also integrate A = ∫(1 − F′)dη and B = ∫F′(1 − F′)dη (equation 16.13).',
      'Results: F″(0) = 0.332057, A = 1.72079 and B = 0.664115. A gives the displacement thickness δ* = A √(νx/U). B gives the momentum thickness θₘ = B √(νx/U). Chapter 16 gives F″(0) = 0.332057336, A ≈ 1.72079, B ≈ 0.664115 and η₉₉ = 4.909997. The chapter shows that B = 2 F″(0); the film finds B from the integral and 2 F″(0) from the wall slope, and they differ by 2 × 10⁻⁸. The chapter\'s own program prints B = 0.6641136, A = 1.7207887 and η₉₉ = 4.909997, because its trapezoid rule and its linear interpolation have step errors of about 1 × 10⁻⁶ to 1 × 10⁻⁵. The film\'s values are 0.6641147, 1.7207876 and 4.909989. A and B round to the numbers on the picture.',
      'The plate is the running plate of chapter 16: U = 10 m/s and ν = 1.50 × 10⁻⁵ m²/s. The three positions are x = 0.125, 0.25 and 0.5 m. The first and the last are the two positions of Figure 16.1. The thickness is δ₉₉ = 4.910 √(νx/U), which gives 2.13, 3.01 and 4.25 mm. Chapter 16 gives 4.2522 mm at x = 0.5 m. Four times the distance gives two times the thickness because the scale is √x. The film finds this ratio from the profile heights at Vₓ = 0.25, 0.5, 0.75 and 0.99 U; it does not type the number.',
      'The plate view stretches every height 40 times, so that the layer is visible: at x = 0.5 m the true layer is 4.25 mm thick on a 500 mm plate. Lengths along the plate are true. In beat 3 the three profiles move to one graph in 10 s. The common graph is larger than the plate view, so that it is easy to read. The move keeps the shape of each profile.',
      'The dots follow the computed flow. Each dot keeps its stream function ψ = √(νUx) F(η) from (16.6), so the normal velocity is included. The dot speed on the picture is chosen for the picture: the free stream moves 0.12 plate lengths in each second of film. The layer edge is drawn from the front edge downstream to show how the layer grows; the flow itself is steady.',
      'The wall stress is τ_w = μ U F″(0)/√(νx/U) with μ = 1.80 × 10⁻⁵ Pa s (equation 16.8). It is 0.138, 0.098 and 0.069 Pa at the three positions. Chapter 16 gives 0.06902 Pa at x = 0.5 m; the other two use the same formula. The short arrows show τ_w; their lengths are in the ratio 2 : 1.41 : 1, which is the ratio of the stresses. The orange marks show the wall slope of each profile and of the one curve.',
      'The similarity solution reduces the boundary-layer equations. It is not an exact solution of the full Navier–Stokes equations. It describes laminar, attached flow at high local Reynolds number. It does not apply very near the front edge. There δ₉₉/x = 4.91/√Reₓ is not small, and the thin-layer assumption fails. For example, δ₉₉/x = 0.49 at Reₓ = 100, which is x = 0.15 mm on this plate (a worked value, not a limit from the chapter). The hatched zone is drawn 40 mm wide so that it is visible; the real zone is much smaller.',
      'The film states the reduction from (16.6) to (16.7); it does not show the derivation. The chapter shows that the terms in η F′ F″ cancel.',
    ],
    sources: [
      'Chapter 16 of these notes: equations 16.6, 16.7, 16.8 and 16.13, and Figure 16.1.',
      'H. Blasius, The boundary layers in fluids with little friction, NACA TM 1256 (1950 translation of the 1908 paper), as used in chapter 16 of these notes.',
      'H. Schlichting and K. Gersten, Boundary-Layer Theory, 9th edition, Springer, 2017: a general reference for the flat-plate (Blasius) solution. The values on the picture come from chapter 16 and from the film\'s own calculation.',
    ],
  });

  /* ---------- X32: how a boundary layer leaves the wall ----------
     Constructed. The profile is the Pohlhausen quartic (NOT in the notes), with the parameter L = Λ:
       u/U = f(η) = 2η − 2η³ + η⁴ + (Λ/6) η (1 − η)³ for η = y/δ < 1, and u = U for η ≥ 1.
     Wall slope f′(0) = 2 + Λ/6, zero at Λ = −12. The field along the wall is chosen for the picture. */
  const poly = (e, lam) => 2 * e - 2 * e ** 3 + e ** 4 + lam / 6 * e * (1 - e) ** 3;
  const profileX = (e, lam) => e >= 1 ? 1 : e <= 0 ? 0 : poly(e, lam);
  const PHI1 = lam => 0.7 + lam / 120;                                       // ∫0..1 f dη
  const phiX = (e, lam) => e >= 1 ? PHI1(lam) + e - 1 : e * e - e ** 4 / 2 + e ** 5 / 5 + lam / 6 * (e * e / 2 - e ** 3 + 0.75 * e ** 4 - e ** 5 / 5);
  const slopeX = lam => 2 + lam / 6;
  const SEPARATION = bisect(slopeX, -30, 0);                         // Λ at which the wall slope is zero
  const etaZero = lam => {                                                    // where the profile crosses zero (0 if it does not)
    if (lam >= SEPARATION) return 0;
    let lo = 1e-9, hi = 1;
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (poly(mid, lam) < 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const dip = lam => {                                                        // the most negative u/U of the profile, by ternary search
    let lo = 0, hi = etaZero(lam) || 0.5;
    for (let i = 0; i < 80; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (poly(a, lam) < poly(b, lam)) hi = b; else lo = a; }
    return { eta: (lo + hi) / 2, u: poly((lo + hi) / 2, lam) };
  };

  // The chosen field, with x in units of the separation distance and speeds in units of the speed U₀ at x = 0.
  const XA = 0.15, XB = 2.0;
  const lamAt = x => -12 * x;                      // Λ(x): a straight ramp, so Λ = −12 at x = 1
  const outerAt = x => 1 - 0.2 * x;                // U(x)/U₀: a constant adverse gradient
  const thickAt = x => Math.sqrt(x);               // δ(x)/δ₁: grows like √x. With Λ = δ²U′/ν and a constant ν this keeps Λ proportional to x.
  const etaOnLaneX = (psi, x) => {                  // height η of the streamline ψ = U δ Φ(η), for ψ > 0
    const lam = lamAt(x), c = psi / (outerAt(x) * thickAt(x));
    if (c >= PHI1(lam)) return 1 + c - PHI1(lam);
    let lo = etaZero(lam), hi = 1;
    for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (phiX(mid, lam) < c) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const speedOn = (psi, x) => outerAt(x) * profileX(etaOnLaneX(psi, x), lamAt(x));
  const PSI = (eta, x) => outerAt(x) * thickAt(x) * phiX(eta, lamAt(x));
  const OUTER_PSI = PSI(1.05, XA), WALL_PSI = PSI(0.05, XA);   // the outer parcel starts just above the layer edge
  const LANES_X = [0.012, 0.03, 0.06, 0.1, 0.15, 0.21, 0.36];

  const VSX = 0.06, DTX = 0.05, STEPSX = Math.round(50 / DTX), SPAN_X = XB - XA;   // VSX: separation distances for each second of film at speed U₀
  const wrapX = v => XA + ((v - XA) % SPAN_X + SPAN_X) % SPAN_X;
  const march = (psi, x, around) => {              // midpoint steps of dx/dt = VSX u(x, ψ)
    const path = new Float32Array(STEPSX + 1);
    path[0] = x;
    for (let n = 1; n <= STEPSX; n++) {
      const at = v => around ? wrapX(v) : Math.min(XB, v);
      const half = VSX * speedOn(psi, at(x)), mid = VSX * speedOn(psi, at(x + DTX / 2 * half));
      x += DTX * mid; path[n] = x;
    }
    return path;
  };
  const OUTER = march(OUTER_PSI, XA, false), WALLP = march(WALL_PSI, XA, false);
  const DOTSX = LANES_X.flatMap((psi, j) => [0, 1].map(i => ({ psi, path: march(psi, XA + SPAN_X * (i + 0.15 + 0.7 * hashed(11 * j + i)) / 2, true) })));
  const stepAt = (path, t) => { const u = Math.min(50, Math.max(0, t)) / DTX, n = Math.min(STEPSX - 1, Math.floor(u)); return path[n] + (path[n + 1] - path[n]) * (u - n); };

  // Lambda at the station that the picture marks: 24 s, ramp to separation, a hold, then past it (a drawing).
  const lamNow = t => -3.6 - 8.4 * kitSmooth(24, 35, t) - 12 * kitSmooth(39, 49, t);
  function kitSmooth(a, b, x) { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }
  const x32 = {
    lambda: [0, -6, -12, -18, -24], wall_slope: [0, -6, -12, -18, -24].map(slopeX), separation_lambda: SEPARATION,
    reverse_dip_at_minus_24: dip(-24), zero_height_at_minus_24: etaZero(-24),
    parcel_speed_start_and_separation: { outer: [speedOn(OUTER_PSI, XA), speedOn(OUTER_PSI, 1)], wall: [speedOn(WALL_PSI, XA), speedOn(WALL_PSI, 1)] },
    parcel_start_eta: [1.05, 0.05], speed_scale: VSX,
  };

  const signed = (v, d) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−');

  function drawX32(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow, lerp } = kit;
    const { text } = writer(ctx, kit, theme, fs);
    const pad = narrow ? 8 : 16;

    /* ---------- geometry ---------- */
    const y1 = fs * 1.7, y2 = y1 + fs * 1.55;
    const x0 = pad + (narrow ? 4 : 10), right = narrow ? w - pad : 0.54 * w;
    const uwS = narrow ? 34 : 50;                                        // px for u = U in the small profile on the wall
    const Lpx = right - x0 - uwS - 4;
    const wallY = (narrow ? 0.44 : 0.74) * h, viewTop = y2 + fs * 0.9, dpx = 0.4 * (wallY - viewTop);   // dpx: px for δ₁
    const KX = x => x0 + (x - XA) / SPAN_X * Lpx, KY = (x, eta) => wallY - dpx * thickAt(x) * eta;
    const u1 = wallY + 18 + fs * 1.15, u2 = u1 + fs * 1.4;
    const gx0 = narrow ? pad + fs * 2.6 : 0.6 * w + fs * 2.4, gx1 = w - pad - 8;
    const gy0 = narrow ? u2 + fs * 2.3 : 0.2 * h, gy1 = narrow ? h - fs * 3.1 : wallY;
    const gw = gx1 - gx0, gh = gy1 - gy0;
    const head = gy0 - fs * 0.7, headX = gx0 - fs * 2.2;

    /* ---------- the times of the storyboard ---------- */
    const lam = lamNow(t), xc = -lam / 12;                               // the marked station
    const speedGraph = 1 - smooth(24, 25.5, t), profileGraph = smooth(24.5, 26, t);
    const parcels = 1 - smooth(24, 25.5, t), cursor = smooth(22.5, 24, t);
    const pastSep = smooth(-11.8, -13.5, lam), zone = smooth(40, 42, t);  // after separation: the drawing

    /* ---------- the wall and the field ---------- */
    ctx.save(); ctx.beginPath(); ctx.rect(0, viewTop - 2, w, wallY - viewTop + 3); ctx.clip();
    // streamlines of ψ = U δ Φ(η), lifted off the wall as the slope falls
    for (const psi of [...LANES_X, OUTER_PSI, WALL_PSI]) {
      const pts = [];
      for (let i = 0; i <= 60; i++) { const x = XA + SPAN_X * i / 60; pts.push([KX(x), KY(x, etaOnLaneX(psi, x))]); }
      line(ctx, pts, theme.line, 1);
    }
    // the dividing streamline ψ = 0 and the reversed flow below it (a drawing)
    faded(ctx, zone, () => {
      const top = [], x1 = 1;
      for (let i = 0; i <= 50; i++) { const x = x1 + (XB - x1) * i / 50; top.push([KX(x), KY(x, etaZero(lamAt(x)))]); }
      ctx.beginPath(); ctx.moveTo(KX(x1), wallY); top.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(KX(XB), wallY); ctx.closePath();
      ctx.save(); ctx.fillStyle = theme.eddy; ctx.globalAlpha *= 0.45; ctx.fill(); ctx.restore();
      line(ctx, top, theme.ink, 1.5, [5, 4]);
      for (const x of [1.35, 1.65, 1.95]) {
        const y = KY(x, etaZero(lamAt(x)) * 0.5), len = narrow ? 11 : 16;
        arrow(ctx, KX(x) + len / 2, y, KX(x) - len / 2, y, theme.ink, 1.5, 5);
      }
    });
    // dots that move with the flow
    faded(ctx, 1 - 0.4 * smooth(11, 12, t), () => {
      for (const dot of DOTSX) {
        const x = wrapX(stepAt(dot.path, t));
        faded(ctx, smooth(XA, XA + 0.1, x) * (1 - smooth(XB - 0.12, XB, x)), () => {
          ctx.beginPath(); ctx.arc(KX(x), KY(x, etaOnLaneX(dot.psi, x)), narrow ? 2.5 : 3.2, 0, 2 * Math.PI); ctx.fillStyle = theme.dye; ctx.fill();
        });
      }
    });
    // the two parcels, and the push of the pressure on each
    faded(ctx, parcels, () => {
      const outer = Math.min(XB, stepAt(OUTER, t)), wall = Math.min(XB, stepAt(WALLP, t));
      const ox = KX(outer), oy = KY(outer, etaOnLaneX(OUTER_PSI, outer)), wx = KX(wall), wy = KY(wall, etaOnLaneX(WALL_PSI, wall));
      const push = (px, py, x) => arrow(ctx, px - 6, py, px - 6 - (narrow ? 14 : 22) * outerAt(x), py, theme.ink, 2.5, 6);
      push(ox, oy, outer); push(wx, wy, wall);
      const r = narrow ? 4.5 : 5.5;
      ctx.beginPath(); ctx.arc(ox, oy, r, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill();
      ctx.beginPath(); ctx.rect(wx - r, wy - r, 2 * r, 2 * r); ctx.fill();
    });
    // the marked station and its profile
    faded(ctx, cursor, () => {
      const cx = KX(xc);
      line(ctx, [[cx, wallY], [cx, KY(xc, 1.3)]], theme.muted, 1, [3, 3]);
      const pts = [];
      for (let i = 0; i <= 50; i++) { const e = 1.3 * i / 50; pts.push([cx + uwS * profileX(e, lam), KY(xc, e)]); }
      line(ctx, pts, theme.dye, 3, lam < SEPARATION - 0.05 ? [6, 4] : []);
    });
    ctx.restore();
    // the wall
    line(ctx, [[KX(XA) - 6, wallY], [KX(XB) + uwS, wallY]], theme.ink, 3);
    for (let x = KX(XA) - 2; x < KX(XB) + uwS - 4; x += narrow ? 9 : 12) line(ctx, [[x, wallY + 1], [x - 5, wallY + 6]], theme.ink, 1.2);
    // the pressure rises along the wall
    const strip = ctx.createLinearGradient(KX(XA), 0, KX(XB), 0);
    strip.addColorStop(0, theme.panel); strip.addColorStop(1, theme.ink);
    ctx.fillStyle = strip; ctx.fillRect(KX(XA), wallY + 9, KX(XB) - KX(XA), 6);
    ctx.strokeStyle = theme.ink; ctx.lineWidth = 1; ctx.strokeRect(KX(XA), wallY + 9, KX(XB) - KX(XA), 6);
    faded(ctx, 1 - smooth(24, 25.5, t), () => {
      text('pressure rises', pad, u1, { bold: true });
      const tx = pad + ctx.measureText('pressure rises').width + 8;
      arrow(ctx, tx, u1 - fs * 0.35, tx + (narrow ? 22 : 34), u1 - fs * 0.35, theme.ink, 1.5, 6);
    });
    faded(ctx, smooth(28, 29, t), () => {
      const sx = KX(1);
      line(ctx, [[sx, wallY + 1], [sx, wallY + 9]], theme.ink, 2);
      text('separation, Λ = −12', Math.min(sx, w - pad - ctx.measureText('separation, Λ = −12').width / 2 - 4), u1, { align: 'center', bold: true });
    });
    faded(ctx, during(30, 38.5, t, 1), () => text('u/U = 2η − 2η³ + η⁴ + (Λ/6) η (1 − η)³', pad, u2, { color: theme.muted }));
    faded(ctx, smooth(41, 42.5, t), () => text('reversed flow near the wall', w - pad, u2, { align: 'right', bold: true }));

    /* ---------- header ---------- */
    faded(ctx, during(0.3, 24.2, t, 0.6), () => {
      text('pressure pushes back', pad, y1, { bold: true });
      text('same push on both parcels', pad, y2);
    });
    faded(ctx, smooth(24, 25.2, t), () => {
      text(`Λ = ${signed(lam, 1)}`, pad, y1, { bold: true });
      text(`wall slope 2 + Λ/6 = ${signed(slopeX(lam), 2)}`, pad, y2);
    });

    /* ---------- speed graph (beats 1 and 2): the speed of a parcel on each streamline, against the distance along the wall ---------- */
    const XG = 1.2, SX = x => gx0 + (x - XA) / (XG - XA) * gw, SY = v => gy1 - v * gh;
    faded(ctx, speedGraph, () => {
      line(ctx, [[gx0, gy0], [gx0, gy1], [gx1, gy1]], theme.ink, 1.5);
      for (const v of [0, 0.5, 1]) { line(ctx, [[gx0 - 4, SY(v)], [gx0, SY(v)]], theme.ink, 1.5); text(String(v), gx0 - 6, SY(v) + fs * 0.35, { align: 'right' }); }
      text('distance along the wall', (gx0 + gx1) / 2, gy1 + fs * 1.25, { align: 'center', color: theme.muted });
      text('speed / U₀', headX, head, { bold: true });
      const marks = [[OUTER_PSI, OUTER, 'circle', [4, []]], [WALL_PSI, WALLP, 'square', [3, [7, 5]]]];
      for (const [psi, path, mark, style] of marks) {
        const xp = Math.min(XG, stepAt(path, t)), all = [], done = [];
        for (let i = 0; i <= 60; i++) { const x = XA + (XG - XA) * i / 60; all.push([SX(x), SY(speedOn(psi, x))]); if (x <= xp) done.push(all[i]); }
        faded(ctx, 0.35, () => line(ctx, all, theme.dye, style[0], style[1]));
        done.push([SX(xp), SY(speedOn(psi, xp))]);
        line(ctx, done, theme.dye, style[0], style[1]);
        const [px, py] = done[done.length - 1], r = narrow ? 4.5 : 5.5;
        ctx.beginPath(); if (mark === 'circle') ctx.arc(px, py, r, 0, 2 * Math.PI); else ctx.rect(px - r, py - r, 2 * r, 2 * r);
        ctx.fillStyle = theme.ink; ctx.fill();
      }
      [['outer parcel', 'circle'], ['wall parcel', 'square']].forEach(([name, mark], i) => {
        const ly = SY(0.62) + i * fs * 1.5, lx = gx0 + 10, r = narrow ? 4 : 5;
        ctx.fillStyle = theme.ink; ctx.beginPath(); if (mark === 'circle') ctx.arc(lx + r, ly - fs * 0.3, r, 0, 2 * Math.PI); else ctx.rect(lx, ly - fs * 0.3 - r, 2 * r, 2 * r);
        ctx.fill(); text(name, lx + 2 * r + 6, ly);
      });
    });

    /* ---------- profile graph (beats 3 and 4) ---------- */
    const PX = u => gx0 + (u + 0.3) / 1.4 * gw, PY = e => gy1 - e / 1.3 * gh;
    faded(ctx, profileGraph, () => {
      line(ctx, [[gx0, gy1], [gx1, gy1]], theme.ink, 1.5);
      line(ctx, [[PX(0), gy1], [PX(0), gy0]], theme.ink, 1.5);
      line(ctx, [[PX(1), gy1], [PX(1), gy0]], theme.muted, 1, [4, 4]);
      for (const e of [0.5, 1]) { line(ctx, [[PX(0) - 4, PY(e)], [PX(0), PY(e)]], theme.ink, 1.5); text(String(e), PX(0) - 7, PY(e) + fs * 0.35, { align: 'right' }); }
      text('y/δ', PX(0) - 7, PY(1.3) + fs * 0.35, { align: 'right', color: theme.muted });
      text('0', PX(0), gy1 + fs * 1.25, { align: 'center' });
      text('1', PX(1), gy1 + fs * 1.25, { align: 'center' });
      text('u / U', (PX(0) + PX(1)) / 2, gy1 + fs * 1.25, { align: 'center', color: theme.muted });
      text('assumed Pohlhausen profile', headX, head, { bold: true });
      // the reference profile at Λ = 0
      const ref = [], now = [];
      for (let i = 0; i <= 80; i++) { const e = 1.3 * i / 80; ref.push([PX(profileX(e, 0)), PY(e)]); now.push([PX(profileX(e, lam)), PY(e)]); }
      line(ctx, ref, theme.muted, 1.5, [5, 4]);
      // the reversed part
      const back = now.filter(([x]) => x < PX(0) - 0.01);
      if (back.length > 1) {
        ctx.beginPath(); ctx.moveTo(PX(0), PY(0)); now.forEach(([x, y]) => ctx.lineTo(Math.min(x, PX(0)), y)); ctx.lineTo(PX(0), PY(1.3)); ctx.closePath();
        ctx.save(); ctx.fillStyle = theme.eddy; ctx.globalAlpha *= 0.5; ctx.fill(); ctx.restore();
      }
      line(ctx, now, theme.dye, 4, lam < SEPARATION - 0.05 ? [7, 4] : []);
      // the slope at the wall
      const e = Math.min(0.28, 0.25 / Math.max(1e-6, Math.abs(slopeX(lam))));   // the mark is at most 0.25 wide in u/U
      line(ctx, [[PX(0), PY(0)], [PX(slopeX(lam) * e), PY(e)]], theme.ink, narrow ? 3 : 4);
    });
    faded(ctx, smooth(24.5, 26, t), () => {
      const swatchY = PY(0.1) - fs * 0.35, swatchEnd = PX(0.5) + fs * 1.6;
      line(ctx, [[PX(0.5), swatchY], [swatchEnd, swatchY]], theme.muted, 1.5, [5, 4]);
      text('Λ = 0', swatchEnd + fs * 0.85, PY(0.1), { plate: true });
    });
    faded(ctx, pastSep * smooth(39, 41, t), () => {
      text('beyond Λ = −12:', PX(0) + 10, PY(1.22));
      text('a drawing, not', PX(0) + 10, PY(1.22) + fs * 1.25);
      text('a solution', PX(0) + 10, PY(1.22) + fs * 2.5);
      text('u < 0', PX(0) - fs * 0.9, gy1 + fs * 1.25, { align: 'right', bold: true });   // a fixed gap left of the '0' tick (print is narrow)
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'X32', section: 'separation', title: 'How a boundary layer leaves the wall',
    question: 'Why does flow leave a surface?',
    label: 'Constructed', seconds: 50, numbers: x32, draw: drawX32,
    beats: [
      { from: 0, to: 11, still: 10, caption: 'Here the pressure rises along the wall. This pressure slows every parcel.' },
      { from: 11, to: 24, still: 23, caption: 'The outer parcel has enough speed to continue. The slow parcel near the wall does not.' },
      { from: 24, to: 38, still: 36, caption: 'The wall slope falls to zero. At this point the wall friction is zero.' },
      { from: 38, to: 50, still: 50, caption: 'Beyond it, fluid near the wall goes backward. The main flow leaves the surface.' },
    ],
    notes: [
      'Constructed: the profile is assumed, not computed. It is the Pohlhausen quartic profile, u/U = 2η − 2η³ + η⁴ + (Λ/6) η (1 − η)³ with η = y/δ below the edge of the layer, and u = U above it. This profile is not in the notes. It needs review. The parameter is Λ = δ² U′/ν, where U′ = dU/dx is the gradient of the outer speed. An adverse pressure gradient has U′ < 0, so Λ < 0.',
      'The wall slope is d(u/U)/dη = 2 + Λ/6 at η = 0, so it is zero at Λ = −12. The picture uses this closed form; the number check differences the profile and finds the same values. The profile also has f(1) = 1, f′(1) = 0 and f″(1) = 0, so it joins the outer flow smoothly, and f″(0) = −Λ. This agrees with the wall expansion of chapter 16 (equation 16.15): there μ Vₓ,yy(x, 0) = dpₑ/dx, and the outer flow gives dpₑ/dx = −ρ U U′, so f″(0) = −δ² U′/ν = −Λ. The film does not solve the boundary-layer equations or the momentum-integral equation (16.14). It takes the profile as given.',
      'Chosen for the picture: Λ = −12 x/x₁ along the wall (x₁ is the distance of the separation point), the outer speed U = U₀ (1 − 0.2 x/x₁) and the layer thickness δ = δ₁ √(x/x₁). With a constant ν these three choices agree with Λ = δ² U′/ν, but they do not solve any equation. The marked station sits at Λ = −3.6 until 24 s. Then it moves downstream: Λ falls to −12 (separation) by 35 s, stays there to 39 s, and falls to −24 by 49 s. The motion is time compressed. The dot speed is chosen for the picture: 0.06 x₁ in each second at the speed U₀.',
      'The dots and the two parcels follow the streamlines of ψ = U δ ∫f dη, so the picture keeps mass. The parcels start at the left edge: the outer parcel at η = 1.05, just above the edge of the layer, and the wall parcel at η = 0.05. The graph shows the speed of a parcel on each streamline against the distance along the wall. The faint part of each curve is still to come. Along its streamline the outer parcel slows from 0.970 U₀ to 0.755 U₀ at the separation distance, and the wall parcel from 0.084 U₀ to 0.029 U₀. The wall parcel moves little in 24 s because its speed is low. The arrows show the same push of the pressure on both parcels: the pressure is nearly uniform across a thin layer. Their length follows the outer speed and is drawn at a chosen scale.',
      'After separation (Λ < −12) the picture is a drawing, not a solution. The profile and its reversed flow, the dividing streamline (ψ = 0) and the reversed zone for x > x₁ come from the same formula, extended beyond the point where it describes the flow. The attached-flow equations stop being valid there. At Λ = −24 the reversed flow reaches −0.0935 U at η = 0.10, and the profile crosses zero at η = 0.218. The dashed profile shows that this part is a drawing. Zero wall slope is the sign of zero wall friction for steady, two-dimensional flow that was attached. Chapter 16 notes that it is not a universal definition of separation.',
    ],
    sources: [
      'Chapter 16 of these notes, section "Adverse pressure gradients and the onset of reverse flow": the wall expansion (16.15) and the integral equation (16.14).',
      'K. Pohlhausen, Zur näherungsweisen Integration der Differentialgleichung der laminaren Grenzschicht, Zeitschrift für Angewandte Mathematik und Mechanik 1 (1921), 252–268: the original quartic profile method. The citation is not checked against the paper.',
      'H. Schlichting and K. Gersten, Boundary-Layer Theory, 9th edition, Springer, 2017: a general reference for the Pohlhausen profile. The formula, Λ and the value −12 on the picture are written from memory and are not checked against this book.',
    ],
  });
})();
