/* Films L01 and L02, chapter 1: the cylinder wake and the startup of a shear layer. */
(() => {
  'use strict';

  /* ---------- L01: why a steady wake starts to swing ---------- */
  // The growth rate is film timing, not a measured Navier-Stokes eigenvalue.
  // dA/dt = (Re - 46.5) A / 80. The checker integrates this with Euler steps.
  const RC = 46.5, RATE = 80;
  const CRITICAL = [46.2, 47.9, 47.0, 46.9, 47.2, 46.6, 47.0, 46.7, 46.9];
  const sigma = re => (re - RC) / RATE;
  const amplitude = (re, t0, t, a0) => a0 * Math.exp(sigma(re) * Math.max(0, t - t0));
  const push = [{ re: 26, t0: 12, t: 21.5, a0: 0.35 }, { re: 60, t0: 34, t: 42, a0: 0.12 }];
  push.forEach(p => { p.a = amplitude(p.re, p.t0, p.t, p.a0); });
  const l01 = { band: [40, 47], rc: RC, rate: RATE, shows_strouhal: false, critical: CRITICAL, push };

  function stage(w, h, narrow, fs) {
    const pad = narrow ? 8 : 16;
    if (narrow) return { pad, x0: pad, y0: fs * 2.2, x1: w - pad, y1: h * 0.58, tx: pad, ty: h * 0.66 };
    return { pad, x0: pad, y0: fs * 2.6, x1: w * 0.58, y1: h - fs * 1.5, tx: w * 0.62, ty: fs * 3.6 };
  }
  function column(ctx, kit, theme, fs, x, y, rows) {
    rows.forEach((row, i) => {
      if (!row) return;
      kit.text(ctx, row, x, y + i * fs * 1.95, { px: fs, color: theme.ink, plate: true });
    });
  }

  function drawL01(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, line, clamp } = kit;
    const g = stage(w, h, narrow, fs);
    const re = t < 10 ? 20 : t < 22 ? 26 : t < 34 ? 40 : t < 50 ? 60 : 100;
    const band = smooth(22, 23, t) * (1 - smooth(33.2, 34, t));
    const cx = g.x0 + (g.x1 - g.x0) * 0.34, cy = (g.y0 + g.y1) * 0.46;
    const R = Math.min((g.x1 - g.x0) * 0.11, (g.y1 - g.y0) * 0.16);
    const wake = re === 26 ? amplitude(26, 12, t, 0.35) : re >= 60 ? Math.min(0.55, amplitude(60, 34, t, 0.12)) : 0;
    const swing = re >= 60 ? Math.sin((t - 42) * Math.PI / 4) * smooth(42, 46, t) : 0;   // an 8 s cycle
    const side = (wake + 0.35 * swing * (re === 100 ? 1 : 0.7)) * R;

    if (band < 0.98) {
      ctx.save(); ctx.globalAlpha *= 1 - band;
      ctx.fillStyle = theme.water;
      ctx.fillRect(g.x0, g.y0, g.x1 - g.x0, (g.y1 - g.y0) * 0.72);
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.fillStyle = theme.panel; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = theme.ink; ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        const y0 = cy + i * R * 0.85;
        const pts = [];
        for (let k = 0; k <= 28; k++) {
          const x = g.x0 + (g.x1 - g.x0) * k / 28;
          const dx = (x - cx) / R, dy = (y0 - cy) / R;
          const bump = Math.exp(-dx * dx / 1.3);
          const clear = Math.max(0, 1.2 - Math.abs(dy));
          let y = y0 + Math.sign(dy || 1) * clear * bump * R * 0.55;
          if (x > cx) y += side * Math.exp(-(x - cx) / (R * 6)) * (i === 0 ? 1 : 0.25);
          if (Math.hypot(x - cx, y - cy) > R * 1.08) pts.push([x, y]);
        }
        line(ctx, pts, theme.ink, 1.25);
      }
      const len = (re === 20 ? 1.05 : 1.7) * R;
      [-1, 1].forEach(s => {
        ctx.beginPath();
        ctx.ellipse(cx + R * 1.15 + len * 0.45, cy + s * R * 0.55 + side * 0.65 * s, len * 0.48, R * 0.36, 0, 0, 2 * Math.PI);
        ctx.fillStyle = theme.eddy; ctx.globalAlpha *= 0.85; ctx.fill(); ctx.globalAlpha /= 0.85;
        ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.5; ctx.stroke();
      });
      if (re >= 60) {
        for (let n = 0; n < 3; n++) {
          const age = ((t - 40) / 8 + n / 3) % 1;
          const x = cx + R * 2.2 + age * (g.x1 - cx - R * 2.4);
          const y = cy + (n % 2 ? 1 : -1) * (R * 0.7 + side * 0.3);
          ctx.beginPath(); ctx.arc(x, y, R * 0.28, 0, 2 * Math.PI);
          ctx.fillStyle = theme.dye; ctx.fill();
        }
      }
      if (re === 100) {
        const yb = g.y0 + (g.y1 - g.y0) * 0.78, xL = g.x0, xR = g.x1;
        const pts = [];
        for (let k = 0; k <= 40; k++) {
          const u = k / 40, phase = (t - 50) * Math.PI / 4 - u * Math.PI * 2;
          pts.push([xL + u * (xR - xL), yb - Math.sin(phase) * R * 0.35 * smooth(50, 52, t)]);
        }
        line(ctx, pts, theme.accent, 1.5);
      }
      ctx.restore();
    }
    if (band > 0.02) {
      ctx.save(); ctx.globalAlpha *= band;
      const yA = (g.y0 + g.y1) / 2, xA0 = g.x0 + 8, xA1 = g.x1 - 8;
      line(ctx, [[xA0, yA], [xA1, yA]], theme.ink, 1.5);
      const X = reN => xA0 + clamp(reN / 100, 0, 1) * (xA1 - xA0);
      ctx.fillStyle = theme.eddy;
      ctx.fillRect(X(40), yA - fs, X(47) - X(40), fs * 2);
      const mark = 20 + 50 * smooth(22.4, 33.2, t);
      line(ctx, [[X(mark), yA - fs * 1.4], [X(mark), yA + fs * 1.4]], theme.accent, 2);
      ctx.restore();
    }

    const rows = [
      re === 40 ? 'Re about 40 to 47' : `Re = ${re}`,
      re === 20 ? 'steady twin eddies' : re === 26 ? 'a push dies away' : re === 40 ? 'the steady wake ends' : re === 60 ? 'the push grows' : 'the inlet stays steady',
      re >= 60 ? 'eddies leave in turn' : '',
      re === 100 ? 'the wake keeps a rhythm' : '',
    ];
    column(ctx, kit, theme, fs, g.tx, g.ty, rows);
  }

  /* ---------- L02: how motion spreads from a moving plate ---------- */
  // Chapter (1.12) moves the upper plate. This picture moves the lower plate, so s = 0 is the fixed top.
  const NU = { water: 8.567e-7, air: 1.5689e-5 }, GAP = 0.001;
  function series(s, tStar, terms = 40) {
    let v = s;
    for (let k = 1; k <= terms; k++) v += (2 / Math.PI) * ((-1) ** k) / k * Math.sin(k * Math.PI * s) * Math.exp(-k * k * Math.PI * Math.PI * tStar);
    return v;
  }
  let lo = 0.2, hi = 0.8;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (series(0.5, m) < 0.495) lo = m; else hi = m; }
  const TSTAR = (lo + hi) / 2;
  const l02 = { tstar: TSTAR, water_s: TSTAR * GAP * GAP / NU.water, air_s: TSTAR * GAP * GAP / NU.air, gap_m: GAP };

  function profile(tStar, x0, yTop, x1, yBot, theme, ctx, kit, fs) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const s = i / 24, speed = series(s, tStar);
      pts.push([x0 + speed * (x1 - x0), yTop + s * (yBot - yTop)]);
    }
    kit.line(ctx, pts, theme.accent, 2);
    kit.line(ctx, [[x0, yTop], [x1, yTop]], theme.ink, 3);
    kit.line(ctx, [[x0, yBot], [x1, yBot]], theme.ink, 3);
    kit.text(ctx, 'height, mm', x0 + 4, yTop - fs * 1.15, { px: fs, plate: true, color: theme.ink });
    kit.text(ctx, 'speed, V/U', x1 - 4, yBot + fs * 1.55, { px: fs, plate: true, align: 'right', color: theme.ink });
  }

  function drawL02(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, line } = kit;
    const g = stage(w, h, narrow, fs);
    const both = smooth(35, 36.2, t);
    const clock = t < 23 ? l02.water_s * smooth(1, 23, t) : t < 35 ? l02.water_s : l02.air_s;
    const tStar = clock * NU.water / (GAP * GAP);
    const x0 = g.x0 + 6, x1 = g.x0 + (g.x1 - g.x0) * (both > 0.5 ? 0.46 : 0.78);
    const yTop = g.y0 + fs * 2.3, yBot = g.y1 - fs * 1.7;
    ctx.save(); ctx.globalAlpha *= 1 - both * 0.15;
    ctx.fillStyle = theme.water;
    ctx.fillRect(x0, yTop, (both > 0.5 ? g.x1 - g.x0 - 12 : x1 - x0), yBot - yTop);
    profile(t < 35 ? tStar : l02.air_s * NU.water / (GAP * GAP), x0, yTop, x1, yBot, theme, ctx, kit, fs);
    if (t >= 23 && t < 36) {
      const ym = (yTop + yBot) / 2;
      line(ctx, [[x0, ym], [x0 + series(0.5, TSTAR) * (x1 - x0), ym]], theme.dye, 1.5);
    }
    ctx.restore();
    if (both > 0.02) {
      ctx.save(); ctx.globalAlpha *= both;
      const ax0 = g.x0 + (g.x1 - g.x0) * 0.52, ax1 = g.x1 - 6;
      ctx.fillStyle = theme.water; ctx.globalAlpha *= 0.45;
      ctx.fillRect(ax0, yTop, ax1 - ax0, yBot - yTop);
      ctx.globalAlpha /= 0.45;
      profile(TSTAR, ax0, yTop, ax1, yBot, theme, ctx, kit, fs);
      ctx.restore();
    }
    const rows = [
      'gap 1 mm',
      both > 0.5 ? 'air 0.0313 s' : `water ${t < 23 ? clock.toFixed(2) : '0.573'} s`,
      both > 0.5 ? 'water still curved' : t >= 23 ? 'middle at 99 percent' : 'layers start in turn',
      both > 0.5 ? 'same clock' : 'lower plate moves',
    ];
    column(ctx, kit, theme, fs, g.tx, g.ty, rows);
  }

  (window.FluidFilmData ||= []).push({
    id: 'L01', section: 'cylinder', title: 'Why a steady wake starts to swing',
    question: 'Why does a smooth steady stream make a wake that swings from side to side?',
    label: 'Illustration', seconds: 62, numbers: l01, draw: drawL01,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'At Re 20, two small eddies sit behind the cylinder. Nothing changes with time.' },
      { from: 10, to: 22, still: 18, caption: 'At Re 26 the eddies are longer. A small push dies out, and the flow is steady again.' },
      { from: 22, to: 34, still: 30, caption: 'Above about 40 to 47, the steady wake cannot recover from a small push.' },
      { from: 34, to: 50, still: 46, caption: 'At Re 60 the same push grows. Eddies now leave the two sides in turn.' },
      { from: 50, to: 62, still: 62, caption: 'At Re 100 the incoming stream is still steady. The wake makes its own rhythm.' },
    ],
    notes: [
      'The sequence follows the chapter: steady twin eddies at Re 20, longer eddies at Re 26 that return after a push, a change somewhere in the band about 40 to 47, then alternate shedding at Re 60 and a regular street at Re 100. These pictures are not a Navier-Stokes solution. No wake frames are stored.',
      'The growth timing is illustrative. The push in the picture obeys dA/dt = (Re − 46.5) A / 80, with the 80 chosen so the decay and the growth fit the film. It is not a measured growth rate, and there is no solver data behind the picture. Real solver values would be needed before this film could be labelled Computed. The swing repeats every 8 seconds of film. Strouhal numbers are not shown. Re 2000 and Re 10,000 are not shown.',
      'The chapter quotes nine critical values from Xu, Liu, Yao, Wang and He, arXiv:2509.07192, Table 5: 46.2, 47.9, 47.0, 46.9, 47.2, 46.6, 47.0, 46.7 and 46.9. Their average is 46.9. Those papers were not read for this film. The band drawn on screen is the chapter\'s "about 40" together with that compiled range, which the chapter states as about 40 to 47.',
    ],
    sources: [
      ['The nine critical Reynolds numbers are the ones quoted in chapter 1 from Xu, Liu, Yao, Wang and He, arXiv:2509.07192, Table 5. The preprint itself was not opened for this film.'],
    ],
  });

  (window.FluidFilmData ||= []).push({
    id: 'L02', section: 'startup', title: 'How motion spreads from a moving plate',
    question: 'A plate starts to move. How does the fluid far from the plate start to move?',
    label: 'Exact', seconds: 47, numbers: l02, draw: drawL02,
    beats: [
      { from: 0, to: 9, still: 7, caption: 'The plate starts suddenly. Only the fluid that touches it moves at once.' },
      { from: 9, to: 23, still: 16, caption: 'Each layer pulls the next layer. Momentum diffuses across the gap, as heat does in a solid.' },
      { from: 23, to: 35, still: 30, caption: 'After 0.573 seconds, the middle has 99 percent of its final speed.' },
      { from: 35, to: 47, still: 44, caption: 'Air needs only 0.031 seconds. Its momentum diffuses faster, because its kinematic viscosity is larger.' },
    ],
    notes: [
      'Equation (1.12) is the series for a gap whose upper plate starts. The picture moves the lower plate instead, which is the same series with s measured from the fixed plate. s = 0 is the fixed top and s = 1 is the moving bottom. The mid-plane time does not change.',
      `The series is summed to 40 terms and the mid-plane root V/U = 0.495 is found by bisection: t* = ${TSTAR.toFixed(4)}. With H = 1 mm, water at 300 K (ν = 8.567×10⁻⁷ m²/s) takes ${l02.water_s.toFixed(3)} s and air (ν = 1.5689×10⁻⁵ m²/s) takes ${l02.air_s.toFixed(4)} s. The caption rounds the air time to 0.031 seconds. The picture shows 0.0313 s.`,
      'The clock on screen is slow motion: the water gap takes about 23 seconds of film to reach 0.573 s. U is 0.1 m/s in the chapter and is not needed for the time.',
    ],
  });
})();
