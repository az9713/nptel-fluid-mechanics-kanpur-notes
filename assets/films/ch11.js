/* Film L22, chapter 11: how turbulence starts in a pipe.
   Illustration: the motion is drawn by rules. It is not a simulation. The numbers and limits follow the cited sources. */
(() => {
  'use strict';

  /* ---------- numbers ---------- */
  const START = { rho: 1000, U: 0.025, D: 0.010, mu: 0.001 };            // kg/m^3, m/s, m, Pa s
  const CHANGES = [['U', 2], ['D', 2], ['rho', 1.2], ['mu', 1 / 1.5]];   // one each 6 s, from t = 14 s
  const reynolds = p => p.rho * p.U * p.D / p.mu;
  const chain = CHANGES.reduce((list, [key, factor]) => {
    const p = list[list.length - 1];
    return [...list, { ...p, [key]: p[key] * factor }];
  }, [START]);
  const laminarFriction = Re => 64 / Re, blasius = Re => 0.3164 / Re ** 0.25;
  // Fits of K. Avila et al. (2011): mean time before a puff dies or splits, in units of D/U.
  const timeToDie = Re => Math.exp(Math.exp(0.005556 * Re - 8.499));
  const timeToSplit = Re => Math.exp(Math.exp(-0.003115 * Re + 9.161));
  const numbers = {
    reynolds_chain: chain.map(reynolds), friction_laminar: laminarFriction(4000), friction_turbulent: blasius(4000),
    friction_ratio: blasius(4000) / laminarFriction(4000), time_to_die_1900: timeToDie(1900), time_to_split_2300: timeToSplit(2300),
  };

  /* ---------- drawn eddies ---------- */
  const frac = n => { const s = Math.sin(n * 91.7 + 17.3) * 24634.6345; return s - Math.floor(s); };
  const MODES = Array.from({ length: 6 }, (_, i) => {
    const k = 2 * Math.PI / (1.15 * 0.76 ** i), angle = (0.2 + 0.6 * frac(i + 3)) * Math.PI / 2;
    return { kx: k * Math.cos(angle), ky: k * Math.sin(angle), a: 0.62 * k ** (-4 / 3), p: 6.28 * frac(i + 11), q: 6.28 * frac(i + 23), w: (0.5 + 0.35 * i) * (i % 2 ? 1 : -1) };
  });
  // Table lookup, because one picture needs about a million sines.
  const TABLE = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(i * Math.PI / 2048));
  const sine = a => TABLE[Math.round(a * 651.8986469) & 4095], cosine = a => sine(a + Math.PI / 2);
  // Velocity from a stream function that is zero at the walls. X and Y are in diameters, |Y| < 0.5.
  function eddy(X, Y, time) {
    let sum = 0, dX = 0, dY = 0;
    for (const m of MODES) {
      const A = m.kx * X + m.p + m.w * time, B = m.ky * Y + m.q, sA = sine(A), cB = cosine(B);
      sum += m.a * sA * cB; dX += m.a * m.kx * cosine(A) * cB; dY -= m.a * m.ky * sA * sine(B);
    }
    const s = 1 - 4 * Y * Y;
    return [-8 * Y * sum + s * dY, -s * dX];
  }
  const hold = Y => Math.max(-0.47, Math.min(0.47, Y));

  const SCENES = [54, 64.6, 78, 96];   // film times at which the pipe picture fades out and in
  const PUSH = { first: 55.4, second: 66, quiet: 105 };

  function draw(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, ismooth, during, faded, line, arrow, hash, lerp, clamp } = kit;
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const pad = narrow ? 8 : 16, row = fs * 1.45;
    const fade = SCENES.reduce((a, s) => a * Math.max(1 - smooth(s - 0.6, s, t), smooth(s, s + 0.6, t)), 1);

    /* state of the flow */
    const now = { ...START };
    CHANGES.forEach(([key, factor], i) => { now[key] *= 1 + (factor - 1) * smooth(15 + 6 * i, 17 + 6 * i, t); });
    let Re = reynolds(now);
    if (t >= 54) Re = lerp(1800, 1900, smooth(54, 55, t));
    if (t >= 64) Re = lerp(1900, 2300, smooth(64, 65.4, t));
    if (t >= 78) Re = lerp(2300, 4000, smooth(78, 79.4, t));
    if (t >= 96) Re = 4000 * (12800 / 4000) ** smooth(97, 99.4, t);
    if (t >= 101.4) Re = 12800 * (100000 / 12800) ** smooth(101.4, 103.6, t);
    const early = t < 54, quiet = t >= 96, slugs = t >= 78 && t < 96;
    const moving = t >= 64.6 && t < 96;                     // the view moves with the mean flow

    /* geometry */
    const yc = h * (narrow ? 0.335 : 0.36);
    const full = narrow ? 58 : 100;                         // px, a diameter of 20 mm in beats 1 to 3
    const D = early ? full * now.D / 0.020 : quiet ? full * 0.9 : narrow ? 46 : 88, R = D / 2;
    const L20 = 0.2 * w;                                    // 20 diameters on the picture, for the puffs
    const xp = early || quiet ? 0.13 * w : 0;               // pipe inlet, when the picture shows it
    const mean = 0.075 * w;                                 // mean flow on the picture, px per second
    const S = early ? 0.045 * w * (t + ismooth(15, 17, t)) : mean * t;   // distance moved by the mean flow

    /* patches of turbulence: { l, r, a (strength), slug } */
    const patches = [];
    let mixed = [2 * w, 2 * w], dyeAlpha = 1;               // where the dye is spread over the section
    if (t >= PUSH.first && t < 64.6) {
      const age = t - PUSH.first, end = 61.6, l = 0.15 * w + mean * age;
      patches.push({ l, r: l + L20 * lerp(0.15, 1, smooth(0, 1.6, age)), a: smooth(0, 0.7, age) * (1 - smooth(end, end + 0.9, t)) });
      mixed = [l + mean * ismooth(end, end + 0.5, t), patches[0].r + mean * 0.35 * age];
      dyeAlpha = 1 - smooth(end + 0.5, 64, t);              // dye that is mixed stays mixed and washes out
    } else if (t >= PUSH.second && t < 78) {
      const age = t - PUSH.second, l = 0.07 * w, step = 1.5 * L20;
      const second = smooth(68, 70, t), third = smooth(70.6, 72.6, t);
      patches.push({ l, r: l + L20 * lerp(0.15, 1, smooth(0, 1.4, age)), a: smooth(0, 0.7, age) });
      if (second) patches.push({ l: l + step * second, r: l + step * second + L20, a: smooth(0, 0.4, second) });
      if (third) patches.push({ l: l + step * (1 + third), r: l + step * (1 + third) + L20, a: smooth(0, 0.4, third) });
      mixed = [l, patches[patches.length - 1].r + 0.02 * w * age];
    } else if (t >= 79.6 && slugs) {
      const age = t - 79.6, a = smooth(0, 0.7, age);
      patches.push({ l: (0.44 - 0.05 * age) * w, r: (0.5 + 0.055 * age) * w, a, slug: true });
      patches.push({ l: -w, r: (-0.1 + 0.055 * age) * w, a: 1, slug: true });
      patches.push({ l: (1.06 - 0.05 * age) * w, r: 2 * w, a: 1, slug: true });
    } else if (t >= PUSH.quiet) {
      const age = t - PUSH.quiet, l = (0.36 + 0.012 * age) * w;
      patches.push({ l, r: l + w * (0.03 + 0.16 * age), a: smooth(0, 0.7, age), slug: true });
      mixed = [l, patches[0].r];
    }
    // A puff has a sharp upstream edge and a weak downstream edge. A slug is strong along its full length.
    const strength = x => patches.reduce((most, p) => {
      const u = (x - p.l) / (p.r - p.l), edge = 0.035 * w;
      const shape = p.slug ? smooth(p.l, p.l + edge, x) * (1 - smooth(p.r - edge, p.r, x)) : smooth(0, 0.08, u) * (1 - smooth(0.35, 1, u));
      return Math.max(most, p.a * shape);
    }, 0);
    const spread = x => slugs ? strength(x) : smooth(mixed[0], mixed[0] + 0.05 * w, x) * (1 - smooth(mixed[1] - 0.06 * w, mixed[1], x));

    /* ---------- pipe picture ---------- */
    faded(ctx, fade, () => {
      const bell = xp - 0.055 * w, flare = xp ? R + (narrow ? 12 : 22) : R;
      ctx.fillStyle = theme.water;
      ctx.fillRect(xp, yc - R, w - xp, D);
      if (xp) {   // water in the tank and in the bell mouth
        ctx.beginPath(); ctx.moveTo(xp, yc - R); ctx.quadraticCurveTo(bell + 3, yc - R, bell, yc - flare);
        ctx.lineTo(0, yc - flare); ctx.lineTo(0, yc + flare); ctx.lineTo(bell, yc + flare);
        ctx.quadraticCurveTo(bell + 3, yc + R, xp, yc + R); ctx.closePath(); ctx.fill();
      }
      ctx.save(); ctx.beginPath(); ctx.rect(0, yc - flare, w, 2 * flare); ctx.clip();

      // Smooth water: each dash moves with the parabolic profile u = 2U(1 - r^2).
      const W = w - xp, dashes = narrow ? 34 : 70, pace = early ? now.U / 0.05 : 1;
      for (let i = 0; i < dashes; i++) {
        const r = (hash(i + 40) * 2 - 1) * 0.92, u = 2 * (1 - r * r) - (moving ? 1 : 0);
        const x = xp + ((hash(i) * W + u * S) % W + W) % W, length = u * 0.03 * w * pace;
        faded(ctx, 0.55 * (1 - strength(x)), () => line(ctx, [[Math.max(xp, x - length / 2), yc + r * R], [x + length / 2, yc + r * R]], theme.muted, 1.1));
      }

      // Eddies in a patch: short curved strokes that follow the drawn velocity.
      // Beat 6: the eddy lines drift at 0.3 of the mean flow, so that thin lines do not cross a pixel more than 3 times a second (flash check).
      const shift = moving ? 0 : quiet ? 0.3 * S : S, time = t * 1.5, cell = 0.2;
      const first = Math.floor((xp - shift) / D / cell), final = Math.ceil((w - shift) / D / cell);
      const shade = (color, alpha) => {   // colour with an opacity that changes along the pipe
        const gradient = ctx.createLinearGradient(0, 0, w, 0);
        for (let i = 0; i <= 120; i++) gradient.addColorStop(i / 120, color + Math.round(255 * clamp(alpha(i / 120 * w))).toString(16).padStart(2, '0'));
        return gradient;
      };
      if (patches.length) { ctx.fillStyle = shade(theme.eddy, x => x < xp ? 0 : 0.2 * strength(x)); ctx.fillRect(xp, yc - R, w - xp, D); }
      if (patches.length) for (let i = first; i <= final; i++) for (let j = 0; j < 4; j++) {
        const id = i * 4 + j;
        let X = (i + hash(id)) * cell, Y = hold((j + hash(id + 0.5)) / 4 - 0.5);
        const x = X * D + shift, power = strength(x);
        if (power < 0.05 || x < xp) continue;
        const path = [[x, yc + Y * D]];
        for (let s = 0; s < 12; s++) { const [a, b] = eddy(X, Y, time); X += 0.05 * a; Y = hold(Y + 0.05 * b); path.push([X * D + shift, yc + Y * D]); }
        faded(ctx, 0.8 * power, () => line(ctx, path, theme.eddy, narrow ? 1 : 1.3));
      }

      // Small disturbances at Re 1800: each one bends the dye, and each bend fades downstream.
      const sources = early ? [[0.13, 39.4, 43], [0.36, 44, 47.6], [0.56, 48.8, 51.6]] : [];
      const centre = 0.18 * w;   // centreline speed, px per second
      const bend = x => sources.reduce((sum, [at, on, off]) => {
        const d = x - at * w;
        if (d <= 0) return sum;
        const left = t - d / centre;   // time at which this dye passed the source
        return sum + 0.3 * full * smooth(on, on + 0.4, left) * (1 - smooth(off, off + 0.4, left)) * smooth(0, 0.03 * w, d)
          * Math.exp(-d / (0.11 * w)) * Math.sin(2 * Math.PI * left / 0.42);
      }, 0);

      // Dye: one line in smooth flow. The drawn eddies of a patch stretch and fold it into tangled threads.
      // Between patches the dye that is already mixed moves in smooth, separate streaks.
      const threads = narrow ? 6 : 8, tip = xp ? xp - 0.02 * w : 0;
      const front = early ? tip + 0.2 * w * Math.max(0, t - 1.2) : w;
      const thread = lane => {
        const points = [];
        for (let x = tip; x <= Math.min(front, w) + 1;) {
          const power = strength(x), push = 0.1 * Math.min(1, 1.6 * power);
          let X = (x - shift) / D, Y = spread(x) * lane;
          if (power > 0.01) for (let s = 0; s < 9; s++) { const [a, b] = eddy(X, Y, time - 0.12 * s + 1.5 * lane); X += push * a; Y = hold(Y + push * b); }
          points.push([X * D + shift, yc + Y * D + bend(x)]);
          x += power > 0.01 ? 1 : patches.length ? 4 : 1.5;
        }
        return points;
      };
      if (patches.length) {
        const mixedDye = shade(theme.dye, x => 0.8 * dyeAlpha * spread(x) * (0.55 + 0.45 * strength(x)));
        for (let j = 0; j < threads; j++) line(ctx, thread(((j + 0.2 + 0.6 * hash(j + 90)) / threads - 0.5) * 0.78), mixedDye, narrow ? 1.1 : 1.4);
        line(ctx, [[tip, yc], [w, yc]], shade(theme.dye, x => 1 - 2 * spread(x)), 2.4);
      } else if (front > tip) line(ctx, thread(0), theme.dye, 2.4);
      ctx.restore();

      // Walls. The joints show if the view moves.
      for (const side of [-1, 1]) {
        ctx.beginPath();
        if (xp) { ctx.moveTo(bell, yc + side * flare); ctx.quadraticCurveTo(bell + 3, yc + side * R, xp, yc + side * R); } else ctx.moveTo(0, yc + side * R);
        ctx.lineTo(w, yc + side * R); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2.5; ctx.stroke();
        const loop = 1.5 * w;
        for (let k = 0; k < 5; k++) {
          const x = (((0.3 * k + 0.25) * w - (moving ? S : 0)) % loop + loop) % loop;
          if (x > xp + 8 && x < w) line(ctx, [[x, yc + side * (R + 1)], [x, yc + side * (R + 5)]], theme.ink, 5);
        }
      }
      if (xp) line(ctx, [[0, yc], [tip, yc]], theme.ink, 4);   // dye needle

      const above = yc - R - (narrow ? 10 : 14), below = yc + R + fs + (narrow ? 8 : 12), under = yc + flare + fs + 4;
      // Beats 1 and 2: the velocity profile
      faded(ctx, smooth(5, 6, t) * (1 - smooth(37, 38, t)), () => {
        const x0 = 0.52 * w, longest = 0.36 * w * now.U / 0.05, edge = [];
        for (let i = 0; i <= 24; i++) { const r = i / 12 - 1; edge.push([x0 + longest * (1 - r * r), yc + r * R]); }
        line(ctx, [[x0, yc - R], [x0, yc + R]], theme.ink, 1.5); line(ctx, edge, theme.ink, 1.5);
        for (const r of narrow ? [-0.55, 0.55] : [-0.75, -0.4, 0.4, 0.75]) arrow(ctx, x0, yc + r * R, x0 + longest * (1 - r * r), yc + r * R, theme.ink, 1.5, narrow ? 5 : 8);
        text('velocity profile', x0, below);
      });
      faded(ctx, smooth(1.5, 2.5, t) * (1 - smooth(37, 38, t)), () => text('dye', 0.3 * w, above, { bold: true }));

      // Beat 3: three sources
      faded(ctx, during(38.6, 43.4, t), () => {
        for (const [dx, dy, spin] of [[0.028, -0.5, 1], [0.05, 0.45, -1], [0.025, 0.85, 1]]) {
          const points = [];
          for (let i = 0; i < 22; i++) { const a = spin * (i * 0.5 + t * 3), r = i * (narrow ? 0.33 : 0.55); points.push([dx * w + r * Math.cos(a), yc + dy * flare + r * Math.sin(a)]); }
          line(ctx, points, theme.eddy, 1.8);
        }
        text('1: unsteady inlet', pad, under, { bold: true });
      });
      faded(ctx, during(43.4, 48.2, t), () => {
        ctx.fillStyle = theme.ink; ctx.beginPath(); ctx.moveTo(0.3 * w, yc + R);
        for (let i = 0; i <= 14; i++) ctx.lineTo((0.3 + 0.0086 * i) * w, yc + R - (i % 2 ? R * (0.16 + 0.16 * hash(i)) : 0));
        ctx.closePath(); ctx.fill();
        text('2: rough wall', 0.36 * w, below, { bold: true, align: 'center' });
      });
      faded(ctx, during(48.2, 53.4, t), () => {
        const x = 0.56 * w, shake = 2.5 * Math.sin(4 * Math.PI * t) * during(48.8, 52.4, t);
        for (const side of [-1, 1]) {
          ctx.fillStyle = theme.ink; ctx.fillRect(x - 9, yc + shake + side * (R + 5) - 4, 18, 8);
          arrow(ctx, x + side * 17, yc - R - 5, x + side * 17, yc - R - 5 - side * 10, theme.ink, 1.5, 5);
        }
        line(ctx, [[x, yc + R + 8 + shake], [x, yc + R + 24]], theme.ink, 4); line(ctx, [[x - 16, yc + R + 24], [x + 16, yc + R + 24]], theme.ink, 3);
        text('3: vibration', x + 26, below, { bold: true });
      });

      // A push: a short jet through the wall
      const push = (x, words, reach, force) => {
        arrow(ctx, x, yc - R - (narrow ? 14 : 22), x, yc - R + reach * R, theme.ink, force ? 5 : 3, force ? 13 : 9);
        text(words, x + (narrow ? 8 : 12), above - 2, { bold: true });
      };
      for (const [at, x] of [[PUSH.first, 0.16 * w], [PUSH.second, 0.09 * w]])
        faded(ctx, during(at - 0.7, at + 1.6, t, 0.4), () => push(x, 'strong push', 0.9 * smooth(at - 0.4, at, t), true));
      if (quiet) faded(ctx, smooth(PUSH.quiet - 0.8, PUSH.quiet - 0.3, t), () => push(0.37 * w, 'small push', 0.3 * smooth(PUSH.quiet - 0.4, PUSH.quiet, t), false));

      // Names of the patches and the length scale
      if (t < 78) patches.forEach((p, i) => {
        const shown = i ? smooth(0.8, 1, p.a) : p.a * (moving ? smooth(67.6, 68, t) : smooth(57.2, 57.7, t));
        faded(ctx, shown, () => text('puff', clamp((p.l + p.r) / 2, 20, w - 20), above, { align: 'center', bold: true }));
      });
      faded(ctx, during(62.2, 64.2, t, 0.4), () => text('the puff dies', pad, above - fs * 0.35, { bold: true, plate: true }));
      if (patches.length && t < 78) faded(ctx, Math.max(during(57.4, 61.8, t), smooth(67.6, 68.2, t)), () => {
        const y = yc + R + (narrow ? 10 : 14), a = patches[0].l, b = a + L20, right = a > 0.45 * w;
        line(ctx, [[a, y - 3], [a, y + 3], [a, y], [b, y], [b, y - 3], [b, y + 3]], theme.ink, 1.5);
        text('20 D, drawn shorter', right ? b : a, y + fs * 1.3, { align: right ? 'right' : 'left' });
      });
      faded(ctx, during(80.4, 84.6, t), () => {
        text('slug', 0.47 * w, above, { bold: true, align: 'center' });
        for (const side of [-1, 1]) arrow(ctx, (0.47 + side * 0.08) * w, above - 4, (0.47 + side * 0.17) * w, above - 4, theme.ink, 2, 7);
        text('more slugs come from the inlet', pad, below);
      });
      if (slugs) faded(ctx, smooth(85.6, 86.2, t), () => text('turbulent: the dye fills the pipe', pad, below));
      if (quiet) text('smooth, quiet inlet', pad, under);
    });

    /* ---------- text above the pipe ---------- */
    const shown = Re < 9999 ? String(Math.round(Re)) : (Math.round(Re / 100) * 100).toLocaleString('en-US');
    text(`Re ${t > 103.6 ? '≈' : '='} ${shown}`, pad, row * 2.5, { px: fs * 1.6, bold: true });
    const note = (from, to, s, y) => faded(ctx, to > 110 ? smooth(from, from + 0.4, t) : during(from, to, t, 0.4), () => text(s, pad, y, { color: theme.muted }));
    note(54.2, 111, 'time is compressed', row);
    note(-1, 13.8, 'as in Reynolds’ experiment, 1883', row * 3.5);
    note(65, 95.6, 'the view moves with the mean flow', row * 3.5);
    note(99, 101.8, 'Reynolds’ quiet tank', row * 3.5);
    note(102.4, 111, 'later experiment, Pfenniger 1961', row * 3.5);

    /* ---------- lower panel ---------- */
    const top = h * (narrow ? 0.545 : 0.6), bottom = h - 8;
    // Panel 1: the Reynolds number
    faded(ctx, 1 - smooth(53.4, 54, t), () => {
      const turn = Math.floor((t - 14) / 6), lit = turn >= 0 && turn < 4 ? CHANGES[turn][0] : '';
      const big = fs * 1.5, fx = pad + big * 2.6, fy = top + big * 1.35;
      const symbol = (s, key, x, y) => {
        text(s, x, y, { px: big, bold: lit === key, align: 'center' });
        if (lit === key) { ctx.strokeStyle = theme.dye; ctx.lineWidth = 2; ctx.strokeRect(x - big * 0.54, y - big * 0.9, big * 1.08, big * 1.2); }
      };
      text('Re =', pad, fy + big * 0.35, { px: big });
      [['ρ', 'rho'], ['U', 'U'], ['D', 'D']].forEach(([s, key], i) => symbol(s, key, fx + big * (0.6 + 1.15 * i), fy - big * 0.45));
      line(ctx, [[fx, fy], [fx + big * 3.5, fy]], theme.ink, 1.5);
      symbol('μ', 'mu', fx + big * 1.75, fy + big * 1.1);
      text('inertia', fx + big * 4, fy - big * 0.4, { color: theme.muted });
      text('viscous damping', fx + big * 4, fy + big, { color: theme.muted });
      const tx = narrow ? pad : 0.5 * w, ty = narrow ? fy + big * 2.7 : top + fs * 1.6, step = narrow ? fs * 1.55 : fs * 2;
      const columns = narrow ? [fs * 1.3, fs * 7.4, w - pad] : [28, 130, w - pad];
      [['U', 'U', 'speed', `${now.U.toFixed(3)} m/s`, '× 2'], ['D', 'D', 'diameter', `${(now.D * 1000).toFixed(0)} mm`, '× 2'],
        ['rho', 'ρ', 'density', `${now.rho.toFixed(0)} kg/m³`, '× 1.2'], ['mu', 'μ', 'viscosity', `${(now.mu * 1000).toFixed(2)} mPa·s`, '÷ 1.5']].forEach(([key, s, name, value, change], i) => {
        const y = ty + i * step, bold = lit === key;
        if (bold) { ctx.strokeStyle = theme.dye; ctx.lineWidth = 2; ctx.strokeRect(tx - 4, y - fs * 1.05, w - pad - tx + 8, fs * 1.42); }
        text(s, tx, y, { bold }); text(name, tx + columns[0], y, { bold }); text(value, tx + columns[1], y, { bold });
        faded(ctx, smooth(14.4 + 6 * i, 14.9 + 6 * i, t), () => text(change, columns[2], y, { align: 'right', bold }));
      });
    });

    // Panel 2: which comes first, the end of a puff or a split?
    faded(ctx, during(54.2, 78, t, 0.6), () => {
      const x0 = pad + 4, x1 = w - pad - 4, y0 = top + fs * 2.4, y1 = bottom - fs * 1.7, lo = 1820, hi = 2340;
      const X = r => lerp(x0, x1, (r - lo) / (hi - lo)), Y = v => lerp(y1, y0, (Math.log10(v) - 2.1) / 6.9);
      text('mean time until it happens (log scale)', pad, top + fs * 0.9, { color: theme.muted });
      line(ctx, [[x0, y0], [x0, y1], [x1, y1]], theme.muted, 1);
      for (const [f, color, dash] of [[timeToDie, theme.eddy, []], [timeToSplit, theme.dye, [7, 5]]]) {
        const points = [];
        for (let r = lo; r <= hi; r += 2) if (f(r) < 1e9) points.push([X(r), Y(f(r))]);
        line(ctx, points, color, 2.5, dash);
      }
      text('puff dies', x0, y0 - fs * 0.15, { bold: true });
      text('puff splits', x1 - 4, y0 - fs * 0.15, { align: 'right', bold: true });
      const here = t > 73 ? 2040 : Re;
      for (const r of [1900, 2040, 2300]) {
        line(ctx, [[X(r), y1], [X(r), y1 + 4]], theme.ink, 1.5);
        text(String(r), X(r), y1 + fs * 1.4, { align: 'center', bold: Math.abs(here - r) < 1 });
      }
      // The marker is at the event that usually comes first.
      line(ctx, [[X(Re), y0], [X(Re), y1]], theme.ink, 1, [2, 4]);
      ctx.beginPath(); ctx.arc(X(Re), Y(Math.min(timeToDie(Re), timeToSplit(Re))), 5, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill();
      faded(ctx, smooth(72.6, 73.4, t), () => {
        ctx.beginPath(); ctx.arc(X(2040), Y(timeToDie(2040)), 8, 0, 2 * Math.PI); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2.5; ctx.stroke();
        text('equal near 2040', X(2040) - fs * 0.7, Y(timeToDie(2040)) - fs * 1.7, { align: 'right', bold: true, plate: true });
      });
    });

    // Panel 3: mean profile and wall friction at Re 4000
    faded(ctx, during(79, 96, t, 0.6), () => {
      const change = smooth(83.4, 86, t), split = w * 0.5;
      const x0 = pad + 2, scale = (split - (narrow ? 14 : 50) - x0) / 2.05, half = (bottom - top - fs * 3.4) / 2, mid = top + fs * 1.6 + half;
      text('mean profile', pad, top + fs * 0.9, { bold: true });
      for (const side of [-1, 1]) line(ctx, [[x0, mid + side * half], [x0 + 2.05 * scale, mid + side * half]], theme.ink, 2);
      line(ctx, [[x0, mid - half], [x0, mid + half]], theme.muted, 1);
      const laminar = r => 2 * (1 - r * r), flat = r => 1.25 * Math.max(0, 1 - r * r) ** 0.25;   // both have mean 1 over a round section
      const profile = f => Array.from({ length: 81 }, (_, i) => Math.sin((i / 40 - 1) * Math.PI / 2)).map(r => [x0 + scale * f(r), mid + r * half]);
      line(ctx, profile(laminar), theme.muted, 2, [5, 4]);
      line(ctx, profile(r => lerp(laminar(r), flat(r), change)), theme.dye, 3);
      text('dashed: laminar', pad, bottom - 1, { color: theme.muted });

      const gx = split, f0 = laminarFriction(4000), f = lerp(f0, blasius(4000), change), unit = (w - pad - gx) / 0.043;
      text('wall friction', gx, top + fs * 0.9, { bold: true }); text('for the same flow', gx, top + fs * 2.2, { color: theme.muted });
      const bar = narrow ? 10 : 16, b1 = top + fs * 4.1, b2 = b1 + bar + fs * 1.7;
      text(`laminar ${f0.toFixed(4)}`, gx, b1 - 4); ctx.strokeStyle = theme.ink; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.strokeRect(gx, b1, f0 * unit, bar); ctx.setLineDash([]);
      text(`now ${f.toFixed(4)}`, gx, b2 - 4, { bold: true }); ctx.fillStyle = theme.dye; ctx.fillRect(gx, b2, f * unit, bar);
      faded(ctx, smooth(86, 86.6, t), () => text(`${numbers.friction_ratio.toFixed(2)} times larger`, gx, bottom - 1, { bold: true }));
    });

    // Panel 4: how far laminar flow has been kept
    faded(ctx, smooth(96.2, 96.8, t), () => {
      const x0 = pad, x1 = w - pad, y = (top + bottom) / 2, X = r => lerp(x0, x1, Math.log10(r / 1000) / 2), bar = narrow ? 14 : 20;
      ctx.fillStyle = theme.eddy; ctx.fillRect(x0, y, X(Re) - x0, bar);
      ctx.strokeStyle = theme.muted; ctx.lineWidth = 1.5; ctx.strokeRect(x0, y, x1 - x0, bar);
      text(t < PUSH.quiet + 0.4 ? 'still laminar' : 'one small push: now turbulent', pad, top + fs * 1.4, { bold: true, px: fs * 1.15 });
      for (const [r, s, align] of [[1000, '1000', 'left'], [10000, '10,000', 'center'], [100000, '100,000', 'right']]) {
        line(ctx, [[X(r), y + bar], [X(r), y + bar + 5]], theme.ink, 1.5); text(s, X(r), y + bar + 5 + fs * 1.1, { align });
      }
      for (const [r, s] of [[2040, '2040'], [12800, '12,800']]) {
        line(ctx, [[X(r), y - 6], [X(r), y + bar]], theme.ink, 2); text(s, X(r), y - 9, { align: 'center' });
      }
      text('Reynolds number (log scale)', w / 2, y + bar + 5 + fs * 2.6, { align: 'center', color: theme.muted });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L22', section: 'transition', title: 'How turbulence starts in a pipe',
    question: 'What makes a smooth pipe flow become turbulent?',
    label: 'Illustration', seconds: 110, numbers, draw,
    beats: [
      { from: 0, to: 14, still: 12, caption: 'Osborne Reynolds put a thin line of dye into water in a glass pipe. In slow flow, the line stays straight. The flow is laminar.' },
      { from: 14, to: 38, still: 36, caption: 'More speed, diameter or density raises the Reynolds number. More viscosity lowers it. The number compares inertia with viscous damping. Here it climbs to 1800, and the dye is still straight.' },
      { from: 38, to: 54, still: 46, caption: 'Real pipes have disturbances: an unsteady inlet, a rough wall, vibration. Each one bends the dye. At this Reynolds number, these small bends die out.' },
      { from: 54, to: 78, still: 75, caption: 'A strong push can make a puff, a short patch of turbulence. At 1900, puffs usually die before they split. At 2300, they usually split before they die. The two are equal near 2040.' },
      { from: 78, to: 96, still: 92, caption: 'At higher values, patches grow at both ends, join and fill the pipe. The dye mixes. The mean profile becomes flatter. For the same flow, wall friction is about 2.5 times larger.' },
      { from: 96, to: 110, still: 110, caption: 'With a very quiet inlet, flow has stayed laminar up to about 100,000. A high Reynolds number is not enough. A large enough disturbance must start turbulence.' },
    ],
    notes: [
      'This film is an illustration. The motion is drawn by rules. It is not a simulation or a measurement. The puff length, the puff speed, the friction values and the Reynolds number limits agree with the sources below. The eddy shapes, the bends of the dye and the growth speed of the slugs are drawn.',
      'Time is compressed. The pipe length is drawn shorter than its true scale. A puff is about 20 diameters long and moves at about the mean flow speed.',
      'Each change in the second part holds the other three values fixed. The density and viscosity steps are ideal, because a real change of fluid changes both.',
      'The two curves are the fits of K. Avila et al. (2011) for the mean time before a puff dies and before it splits. The two times are equal at 2040 ± 10. This is a balance. It is not a sudden switch.',
      'At a Reynolds number of 4000, the laminar friction factor is 64/Re = 0.0160, and the Blasius formula gives 0.0398. The flatter profile is a drawn teaching shape with the same mean speed.',
      'The value 12,800 is the conversion in chapter 7 of the critical speed that Reynolds reported for his quiet tank. The value of about 100,000 is reported by Hof et al. (2003) and M. Avila et al. (2023), who cite Pfenniger (1961). These notes do not verify it independently.',
    ],
    sources: [
      ['Reynolds (1883), as used in chapters 7 and 11 of these notes,', 'https://doi.org/10.1098/rstl.1883.0029', 'doi:10.1098/rstl.1883.0029'],
      ['K. Avila et al. (2011), Science 333, 192–196,', 'https://doi.org/10.1126/science.1203223', 'doi:10.1126/science.1203223'],
      ['M. Avila, Barkley and Hof (2023), Annual Review of Fluid Mechanics,', 'https://doi.org/10.1146/annurev-fluid-120720-025957', 'doi:10.1146/annurev-fluid-120720-025957'],
      ['Hof, Juel and Mullin (2003), Physical Review Letters 91, 244502,', 'https://doi.org/10.1103/PhysRevLett.91.244502', 'doi:10.1103/PhysRevLett.91.244502'],
      ['Willis et al. (2008), Phil. Trans. R. Soc. A,', 'https://doi.org/10.1098/rsta.2008.0063', 'doi:10.1098/rsta.2008.0063'],
    ],
  });
})();

/* X22 and L23. Added after L22; the film above is unchanged. */
(() => {
  'use strict';
  const textOf = (ctx, kit, theme, fs) => (s, x, y, o = {}) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
  function frame(ctx, w, h, fs, label, lines) {
    ctx.font = `700 ${fs}px ${ctx.filmFont}`;
    const top = 8 + fs * 1.7, foot = h - fs * 1.35 * lines - 8;
    return { top, foot, pad: w < 520 ? 8 : 16 };
  }

  /* Chapter formula (11.3). The 0.05601 figure is the plan's test value, not this formula. */
  const RE = 1000, ASYMP = 0.055935, TEST = 0.05601;
  const entrance = re => (0.6044 ** 1.5975 + (ASYMP * re) ** 1.5975) ** (1 / 1.5975);
  const x22 = { test_coefficient: TEST, asymptotic_coefficient: ASYMP, diameters_at_1000: entrance(RE), centre_over_mean: 2, reynolds: RE };

  function drawX22(ctx, t, size, theme, kit) {
    const { w, h, fs } = size, { smooth, faded, line, clamp } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Computed', 2);
    const span = w - 2 * pad;
    const yTop = top + 16, yBot = foot - 28, mid = (yTop + yBot) / 2, rad = (yBot - yTop) / 2;
    ctx.fillStyle = theme.water;
    ctx.fillRect(pad, yTop, span, yBot - yTop);
    line(ctx, [[pad, yTop], [pad + span, yTop]], theme.ink, 2);
    line(ctx, [[pad, yBot], [pad + span, yBot]], theme.ink, 2);
    const grown = smooth(8, 32, t);
    const stations = [0.06, 0.28, 0.5, 0.74, 0.92];
    stations.forEach(u => {
      const g = clamp((u - 0.04) / 0.7) * grown;
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const s = Math.abs(i / 8 - 1);
        const flat = s > 0.97 ? 0 : 1;
        const speed = flat * (1 - g) + 2 * (1 - s * s) * g;
        pts.push([pad + span * u + speed * span * 0.04, mid + (i / 8 - 1) * rad * 0.92]);
      }
      line(ctx, pts, theme.ink, 2);
    });
    // The wall speed is zero. A short mark at the inlet wall says so, away from the profiles.
    faded(ctx, smooth(2, 5, t), () => {
      line(ctx, [[pad + 2, yTop], [pad + 2, yTop + 10]], theme.eddy, 3);
      line(ctx, [[pad + 2, yBot], [pad + 2, yBot - 10]], theme.eddy, 3);
    });
    faded(ctx, smooth(36, 39, t), () => {
      const x0 = pad + span * 0.06, x1 = pad + span * 0.92, y = yBot + 10;
      line(ctx, [[x0, y], [x1, y]], theme.accent, 2);
      line(ctx, [[x0, y - 5], [x0, y + 5]], theme.accent, 2);
      line(ctx, [[x1, y - 5], [x1, y + 5]], theme.accent, 2);
    });
    const base = foot + fs * 1.15;
    faded(ctx, smooth(25, 28, t) * (1 - smooth(34.5, 35.6, t)), () => text('2 × mean', pad, base, { bold: true }));
    faded(ctx, smooth(36.5, 38, t) * (1 - smooth(40.2, 41, t)), () => {
      text('test 0.05601', pad, base, { bold: true });
      text('Re 1000', w * 0.58, base, { bold: true });
    });
    faded(ctx, smooth(41.2, 42.2, t), () => {
      text('limit 0.055935 (no unit)', pad, base, { bold: true });
      text('56 dia', pad, base + fs * 1.35, { bold: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'X22', section: 'entrance', title: 'How a pipe flow takes its shape',
    question: 'How far must fluid travel before the parabola appears?',
    label: 'Computed', seconds: 44, numbers: x22, draw: drawX22,
    beats: [
      { from: 0, to: 10, still: 8, caption: 'At the inlet, all fluid has the same speed. Then the wall stops the fluid that touches it.' },
      { from: 10, to: 24, still: 20, caption: 'Slow layers grow inward. The flow rate cannot change, so the centre must speed up.' },
      { from: 24, to: 36, still: 32, caption: 'When viscous effects reach the centre, the profile approaches a parabola. Then it stays the same.' },
      { from: 36, to: 44, still: 42, caption: 'At a Reynolds number of 1000, this takes about 56 diameters.' },
    ],
    notes: [
      'Computed from the chapter formulas, with one figure kept from the storyboard. Equation (11.2) gives a laminar entrance of about 0.0575 Re diameters, which is 57.5 diameters at Re = 1000. Equation (11.3) is [0.6044^1.5975 + (0.055935 Re)^1.5975]^(1/1.5975). At Re = 1000 it is 55.96 diameters, so the caption says about 56. Its large-Re coefficient is exactly 0.055935, and that coefficient has no unit.',
      'The storyboard also quotes a test calculation, length/(D·Re) = 0.05601. That value is shown because the plan asks for it. It was not reproduced by solving the entrance equation in this film. The drawing ignores axial diffusion, so it is not valid at low Reynolds number, as the chapter warns: (11.3) tends to 0.6044 diameters as Re tends to 0.',
      'The centre of a developed laminar pipe profile is twice the mean speed. The profiles are that parabola blended with a flat inlet. They are not a marched solution of the boundary-layer equation.',
    ],
    sources: ['Chapter 11, equations (11.2) and (11.3). The chapter cites Ray, Durst and Ray, arxiv.org/abs/1707.04947, equation (19).'],
  });

  /* Two-reservoir Colebrook solution of the chapter's running case. */
  const RHO = 996.556, MU = 8.537e-4, G = 9.81, D = 0.05, LEN = 200, EPS = 0.00015, KSUM = 17.85, HEAD = 35;
  function friction(re) {
    let lo = 0.008, hi = 0.1;
    for (let n = 0; n < 60; n++) {
      const f = (lo + hi) / 2;
      const left = 1 / Math.sqrt(f);
      const right = -2 * Math.log10(EPS / D / 3.7 + 2.51 / (re * Math.sqrt(f)));
      if (left > right) lo = f; else hi = f;
    }
    return (lo + hi) / 2;
  }
  function solveSpeed() {
    let lo = 0.3, hi = 6;
    for (let n = 0; n < 70; n++) {
      const v = (lo + hi) / 2;
      const re = RHO * v * D / MU;
      const f = friction(re);
      const loss = (f * LEN / D + KSUM) * v * v / (2 * G);
      if (loss > HEAD) hi = v; else lo = v;
    }
    return (lo + hi) / 2;
  }
  const V = solveSpeed();
  const REY = RHO * V * D / MU;
  const F = friction(REY);
  const pipeM = F * (LEN / D) * V * V / (2 * G);
  const fitM = KSUM * V * V / (2 * G);
  const l23 = {
    speed: V, flow_Lps: V * Math.PI * D * D / 4 * 1000, reynolds: REY, friction: F,
    pipe_m: pipeM, fittings_m: fitM, head_m: HEAD, density: RHO, viscosity: MU,
  };

  function drawL23(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, faded, line } = kit;
    const text = textOf(ctx, kit, theme, fs);
    const { top, foot, pad } = frame(ctx, w, h, fs, 'Correlation', 2);
    const tank = narrow ? 34 : 52;
    const yHigh = top + 6, yLow = top + (foot - top) * 0.42, yPipe = yLow + fs * 2.2;
    const xL = pad, xR = w - pad - tank;
    ctx.fillStyle = theme.water;
    ctx.fillRect(xL, yHigh, tank, yPipe - yHigh);
    ctx.fillRect(xR, yLow, tank, yPipe - yLow);
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(xL, top, tank, foot - top - 4);
    ctx.strokeRect(xR, top, tank, foot - top - 4);
    const pipeL = xL + tank, pipeR = xR;
    line(ctx, [[pipeL, yPipe - 5], [pipeR, yPipe - 5]], theme.ink, 2);
    line(ctx, [[pipeL, yPipe + 5], [pipeR, yPipe + 5]], theme.ink, 2);
    const close = smooth(40, 49, t);
    const gate = 8 * (1 - 0.65 * close);
    ctx.fillStyle = theme.eddy;
    ctx.fillRect(pipeL + (pipeR - pipeL) * 0.72, yPipe - gate / 2, 4, gate);
    // Energy line. The valve step grows and the pipe slope shrinks. The ends stay on the two levels.
    const valve = 0.1 + 0.4 * close;
    const fittings = 0.14;
    const pipe = 1 - valve - fittings;
    const x0 = xL + tank / 2, x1 = xR + tank / 2;
    const drop = yLow - yHigh;
    const pts = [[x0, yHigh]];
    const marks = [0.18, 0.4, 0.72, 1];
    const steps = [fittings * 0.5, fittings * 0.5, valve, 0];
    let used = 0, prev = 0;
    marks.forEach((m, i) => {
      const x = x0 + (x1 - x0) * m;
      const run = (m - prev) * pipe;
      used += run;
      pts.push([x, yHigh + drop * used]);
      used += steps[i];
      pts.push([x, yHigh + drop * Math.min(1, used)]);
      prev = m;
    });
    faded(ctx, smooth(12, 16, t), () => line(ctx, pts, theme.accent, 2));
    const base = foot + fs * 1.15;
    faded(ctx, smooth(1, 3, t) * (1 - smooth(9.5, 10.6, t)), () => text('35 m', pad, base, { bold: true }));
    faded(ctx, smooth(27, 28.5, t) * (1 - smooth(31.2, 32, t)), () => {
      text('pipe 30.0582 m', pad, base, { bold: true });
      text('fittings 4.9418 m', pad, base + fs * 1.35, { bold: true });
    });
    faded(ctx, smooth(32.2, 33.2, t) * (1 - smooth(35.2, 36, t)), () => {
      text('V 2.330632 m/s', pad, base, { bold: true });
      text('Q 4.576185 L/s', pad, base + fs * 1.35, { bold: true });
    });
    faded(ctx, smooth(36.1, 36.8, t) * (1 - smooth(37.6, 38, t)), () => {
      text('Re 136032', pad, base, { bold: true });
      text('f 0.0271428', pad, base + fs * 1.35, { bold: true });
    });
    faded(ctx, smooth(40, 42, t), () => text('35 m', pad, base, { bold: true }));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L23', section: 'reservoirs', title: 'Follow the energy from tank to tank',
    question: 'Two tanks differ in level by 35 metres. Where does that energy go?',
    label: 'Correlation', seconds: 52, numbers: l23, draw: drawL23,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'Water goes from one tank to another, 35 metres lower. In both tanks it is almost at rest.' },
      { from: 11, to: 26, still: 20, caption: 'Draw the energy that is left at each point. Friction lowers the line along the whole pipe.' },
      { from: 26, to: 38, still: 34, caption: 'Each fitting takes a step down. Here the long pipe takes much more than the fittings.' },
      { from: 38, to: 52, still: 48, caption: 'Close the valve a little. The total fall stays 35 metres, so the flow must become smaller.' },
    ],
    notes: [
      'Correlation. The friction factor is the Colebrook equation (11.9), solved together with the energy balance (11.12). Water at 300 K: ρ = 996.556 kg/m³, μ = 8.537×10⁻⁴ Pa·s, g = 9.81 m/s². Pipe: D = 0.05 m, L = 200 m, ε = 0.00015 m. The fitting coefficients sum to 17.85. The head is 35 m.',
      'The solved values are V = 2.330632 m/s, Q = 4.576185 L/s, Re = 136032, f = 0.0271428. The pipe loss is 30.0582 m and the fittings 4.9418 m. A Moody-chart value f = 0.027 is the lecture approximation and is not the number drawn here.',
      'The last picture moves loss from the pipe onto the valve while the total stays 35 m. It does not solve a second flow rate. The label is Correlation because the friction formula is a fit.',
    ],
    sources: ['Chapter 11, the two-reservoir example, equations (11.9) and (11.12).'],
  });
})();
