/* Films L03 and X03, chapter 2: the stress tensor. */
(() => {
  'use strict';

  /* Text with subscripts. A part that starts with '_' is a subscript. Returns the width. */
  const GAP = 2;
  function writer(ctx, kit, theme, fs) {
    const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });
    const rich = (parts, x, y, o = {}) => {
      const px = o.px || fs, small = Math.max(12, px * 0.72), size = p => p[0] === '_' ? small : px;
      let width = 0;
      for (const p of parts) { ctx.font = `${o.bold ? 700 : 400} ${size(p)}px ${ctx.filmFont}`; width += ctx.measureText(p.replace(/^_/, '')).width + (p[0] === '_' ? GAP : 0); }
      let left = o.align === 'center' ? x - width / 2 : o.align === 'right' ? x - width : x;
      for (const p of parts) {
        const s = p.replace(/^_/, '');
        if (p[0] === '_') left += GAP;   // the box of a capital can reach past its advance
        text(s, left, y + (p[0] === '_' ? px * 0.3 : 0), { ...o, px: size(p), align: 'left' });
        left += ctx.measureText(s).width;
      }
      return width;
    };
    return { text, rich };
  }

  /* ---------- L03: why shear stresses come in equal pairs ---------- */
  const RHO = 996.556, TAU = 1e-3;                    // water at 300 K (chapter 2), kg/m^3; T_xy - T_yx, Pa
  const accel = s => 6 * TAU / (RHO * s * s);         // torque / moment of inertia for a square of side s
  // side, words, film time at which the square reaches it, drawn size (not to scale)
  const SIDES = [[1e-3, '1 mm', 0, 1], [1e-4, '0.1 mm', 27, 0.66], [1e-5, '10 µm', 32, 0.44], [1e-6, '1 µm', 38.6, 0.32], [1e-7, '0.1 µm', 41, 0.24]];
  const SPIN = [[13, 0.12], [27, 0.3], [32, 0.6], [38.6, 1.0], [41, 1.4]];   // drawn turning rate, rad/s: not to scale
  const sup = n => String(n).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
  const shown = a => a < 100 ? a.toFixed(1) : a < 1000 ? a.toFixed(0) : `${(a / 10 ** Math.floor(Math.log10(a))).toFixed(1)}×10${sup(Math.floor(Math.log10(a)))}`;
  const l03 = { rho: RHO, tau: TAU, sides: SIDES.slice(0, 3).map(s => s[0]), accelerations: SIDES.slice(0, 3).map(s => accel(s[0])) };

  function drawL03(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, ismooth, during, faded, line, arrow, lerp } = kit;
    const { text, rich } = writer(ctx, kit, theme, fs);
    const pad = narrow ? 8 : 16;
    const cx = narrow ? w / 2 : 0.26 * w, cy = narrow ? 0.29 * h : 0.5 * h, S0 = narrow ? Math.min(100, 0.36 * w) : Math.min(0.2 * w, 0.36 * h);
    const k = SIDES.reduce((n, s, i) => t >= s[2] ? i : n, 0);
    const scale = SIDES.reduce((v, s, i) => i ? lerp(v, s[3], smooth(s[2] - 0.6, s[2] + 0.6, t)) : v, 1);
    const rest = smooth(43.8, 45.2, t);                       // the two stresses become equal
    const extra = 0.3 * smooth(11.5, 13, t);                  // T_xy is larger: the difference is drawn much larger
    const angle = SPIN.reduce((a, [from, rate]) => a + rate * ismooth(from, from + 1.5, t), 0);

    // A square turned by angle a (counter-clockwise), side S, with the four shear arrows.
    const square = (a, S, more) => {
      const c = Math.cos(a), s = Math.sin(a), at = (x, y) => [cx + x * c - y * s, cy - (x * s + y * c)];
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => at(x * S / 2, y * S / 2));
      ctx.beginPath(); corners.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath();
      ctx.fillStyle = theme.water; ctx.fill(); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.stroke();
      const g = narrow ? 6 : 9, half = S * 0.36, head = narrow ? 7 : 9;
      for (const side of [1, -1]) {
        // T_xy on the x faces, along y: solid arrows. T_yx on the y faces, along x: dashed arrows.
        const ax = at(side * (S / 2 + g), -side * half * (1 + more)), bx = at(side * (S / 2 + g), side * half * (1 + more));
        arrow(ctx, ...ax, ...bx, theme.dye, 2.5, head);
        const ay = at(-side * half, side * (S / 2 + g)), by = at(side * half, side * (S / 2 + g));
        line(ctx, [ay, by], theme.eddy, 2.5, [5, 4]); arrow(ctx, ...at(side * half * 0.5, side * (S / 2 + g)), ...by, theme.eddy, 2.5, head);
      }
      const off = S / 2 + g + fs * 1.5;
      rich(['T', '_xy'], ...at(off, 0).map((v, i) => v + (i ? fs * 0.35 : 0)), { bold: true, align: 'center' });
      rich(['T', '_yx'], ...at(0, off).map((v, i) => v + (i ? fs * 0.35 : 0)), { bold: true, align: 'center' });
    };
    faded(ctx, 1 - smooth(43.6, 44.6, t), () => square(angle, S0 * scale, extra));
    faded(ctx, smooth(44.2, 45.2, t), () => square(0, S0 * 0.55, 0));

    /* readings */
    const x0 = narrow ? pad : 0.52 * w, step = fs * 1.6;
    let y = narrow ? 0.6 * h + fs : 0.2 * h;
    const running = t >= 11.5 && t < 44.8;
    rich(['T', '_xy', ' − ', 'T', '_yx', ` = ${running ? '0.001' : '0'} Pa`], x0, y);
    y += step; text(t >= 44.8 ? 'side → 0: a point' : `side ${SIDES[k][1]}${narrow ? '' : ' (drawn larger)'}`, x0, y);
    y += step; text('angular acceleration', x0, y, { color: theme.muted });
    y += step * 1.3; text(`${running ? shown(accel(SIDES[k][0])) : '0'} rad/s²`, x0, y, { px: fs * 1.5, bold: true });
    // A small curved arrow: counter-clockwise (left) or clockwise (right).
    const turn = (x, y, left, color, dash) => {
      const r = fs * 0.45, a0 = left ? 0.3 : 2.8, a1 = left ? 2.8 : 0.3, e = [x + r * Math.cos(a1), y - r * Math.sin(a1)];
      const points = Array.from({ length: 13 }, (_, i) => { const a = a0 + (a1 - a0) * i / 12; return [x + r * Math.cos(a), y - r * Math.sin(a)]; });
      line(ctx, points, color, 2, dash);
      arrow(ctx, e[0] + (left ? 4 : -4) * Math.sin(a1), e[1] + (left ? 4 : -4) * Math.cos(a1), ...e, color, 2, 6);
    };
    const lines = (from, to, rows) => faded(ctx, during(from, to, t), () => rows.forEach(([icon, r], i) => {
      const at = y + step * (1.4 + i), x = x0 + (icon ? fs * 1.5 : 0);
      if (icon) turn(x0 + fs * 0.55, at - fs * 0.35, ...icon);
      typeof r === 'string' ? text(r, x, at) : rich(r, x, at);
    }));
    lines(-1, 11, [[[true, theme.dye, []], ['T', '_xy', ' pair: turns it left']], [[false, theme.eddy, [3, 3]], ['T', '_yx', ' pair: turns it right']], [null, 'the turns cancel']]);
    lines(11.4, 22, [[null, ['T', '_xy', ' is larger']], [[true, theme.ink, []], 'the square turns left']]);
    lines(22.4, 38.2, [[null, 'torque ∝ side²'], [null, 'inertia ∝ side⁴'], [null, 'side ÷ 10: acceleration × 100']]);
    lines(38.6, 44, [[null, 'the side shrinks more'], [null, 'the acceleration has no limit']]);
    lines(45, 51, [[null, ['T', '_xy', ' = ', 'T', '_yx']], [null, 'no turn at a point']]);
    faded(ctx, during(-1, 44, t), () => text('water at 300 K', pad, fs * 1.4, { color: theme.muted }));
  }

  (window.FluidFilmData ||= []).push({
    id: 'L03', section: 'symmetry', title: 'Why shear stresses come in equal pairs',
    question: 'Why must T_xy equal T_yx?',
    label: 'Exact', seconds: 50, numbers: l03, draw: drawL03,
    beats: [
      { from: 0, to: 11, still: 9, caption: 'One pair of shear stresses turns the square left. The other pair turns it right.' },
      { from: 11, to: 22, still: 20, caption: 'Suppose the pairs differ by only one thousandth of a pascal. The square starts to turn.' },
      { from: 22, to: 38, still: 36, caption: 'Make the square smaller. The torque falls with size squared, but the inertia falls with size to the fourth power.' },
      { from: 38, to: 50, still: 50, caption: 'A fluid point cannot have unlimited acceleration. So the two shear stresses must be equal.' },
    ],
    notes: [
      'T_xy acts on the two x faces (solid arrows) and T_yx on the two y faces (dashed arrows). The difference of 0.001 Pa is drawn much larger, and the sizes are not to scale.',
      'The counter evaluates the angular acceleration of a square of side s, 6 (T_xy − T_yx) / (ρ s²), from the torque (T_xy − T_yx) s² and the moment of inertia ρ s⁴ / 6 per unit depth (section "The stress tensor is symmetric"). Water at 300 K, ρ = 996.556 kg/m³: 6.0 rad/s² at 1 mm, 602 rad/s² at 0.1 mm, 6.0×10⁴ rad/s² at 10 µm.',
      'The turning of the square shows the direction and that it speeds up. Its rate is not to scale.',
    ],
  });

  /* ---------- X03: one point, many cuts ---------- */
  // Constructed two-dimensional state (Pa). The tetrahedron uses the full state of the chapter's check, whose x-y part is this one.
  const T = [[-120, 30, 0], [30, -80, 10], [0, 10, -100]];
  const traction = n => [0, 1, 2].map(j => n.reduce((sum, ni, i) => sum + ni * T[i][j], 0));   // (2.6): t_j = n_i T_ij
  const cut = phi => {   // a cut in the x-y plane, normal at angle phi
    const n = [Math.cos(phi), Math.sin(phi), 0], tv = traction(n), normal = tv[0] * n[0] + tv[1] * n[1];
    return { n, t: tv, normal, shear: -tv[0] * n[1] + tv[1] * n[0] };
  };
  const CENTRE = (T[0][0] + T[1][1]) / 2, RADIUS = Math.hypot((T[0][0] - T[1][1]) / 2, T[0][1]);
  const FREE = [0.5 * Math.atan2(2 * T[0][1], T[0][0] - T[1][1]) + Math.PI / 2, 0.5 * Math.atan2(2 * T[0][1], T[0][0] - T[1][1]) + Math.PI]
    .map(p => ((p % Math.PI) + Math.PI) % Math.PI).sort((a, b) => a - b);   // shear-free cuts in [0, pi)
  const N3 = [1 / 3, 2 / 3, 2 / 3];   // the sloping face of the tetrahedron (the chapter's check)
  const x03 = { centre: CENTRE, radius: RADIUS, shear_free: FREE.map(p => cut(p).normal), shear_free_angles_deg: FREE.map(p => p * 180 / Math.PI),
    sloping_traction: traction(N3), face_sum: [0, 1, 2].map(j => traction(N3)[j] - N3.reduce((s, ni, i) => s + ni * T[i][j], 0)) };
  const angleAt = t => t < 35 ? Math.PI / 2 * kitSmooth(13, 27, t) : Math.PI * kitClamp((t - 43.5) / 13);   // the snap to 0 is at 35 s, while the block is hidden (29.2 to 41.6 s)
  const kitClamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const kitSmooth = (a, b, x) => { const u = kitClamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

  function drawX03(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, during, faded, line, arrow } = kit;
    const { text, rich } = writer(ctx, kit, theme, fs);
    const pad = narrow ? 8 : 16, step = fs * 1.6;
    const P = narrow ? [w / 2, 0.27 * h] : [0.25 * w, 0.5 * h], B = narrow ? 86 : 150, k = narrow ? 0.42 : 0.75;   // block side px, px per Pa
    const px0 = narrow ? pad : 0.5 * w, py0 = narrow ? 0.57 * h + fs : 0.15 * h;   // readings
    const scene = 1 - during(28.4, 42.4, t, 0.8);   // block and cut; the tetrahedron in between
    const phi = angleAt(t), c = cut(phi);
    const v = ([x, y], scale = k) => [P[0] + x * scale, P[1] - y * scale];

    /* block, cut, traction */
    faded(ctx, scene, () => {
      faded(ctx, 1 - 0.6 * smooth(3, 4.5, t), () => {
        ctx.fillStyle = theme.water; ctx.fillRect(P[0] - B / 2, P[1] - B / 2, B, B);
        ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.strokeRect(P[0] - B / 2, P[1] - B / 2, B, B);
        const g = 5, unit = narrow ? 0.2 : 0.3, head = narrow ? 6 : 8;
        for (const side of [1, -1]) {   // compression: the arrows push on the faces
          arrow(ctx, P[0] + side * (B / 2 + g + 120 * unit), P[1], P[0] + side * (B / 2 + g), P[1], theme.ink, 2, head);
          arrow(ctx, P[0], P[1] - side * (B / 2 + g + 80 * unit), P[0], P[1] - side * (B / 2 + g), theme.ink, 2, head);
          arrow(ctx, P[0] + side * (B / 2 + g), P[1] + side * 15 * unit * 2, P[0] + side * (B / 2 + g), P[1] - side * 15 * unit * 2, theme.eddy, 2, head);
          arrow(ctx, P[0] - side * 15 * unit * 2 + side * B * 0.3, P[1] - side * (B / 2 + g), P[0] + side * 15 * unit * 2 + side * B * 0.3, P[1] - side * (B / 2 + g), theme.eddy, 2, head);
        }
      });
      faded(ctx, smooth(2.5, 4, t), () => {
        const d = [-c.n[1], c.n[0]], L = B * 0.75;
        line(ctx, [[P[0] - d[0] * L, P[1] + d[1] * L], [P[0] + d[0] * L, P[1] - d[1] * L]], theme.ink, 3);
        line(ctx, [P, v(c.n, 0.45 * B)], theme.muted, 1.5, [4, 3]);
        const nEnd = v(c.n, 0.45 * B), ndx = c.n[0], ndy = -c.n[1];
        text('n', nEnd[0] + ndx * fs * 0.95, nEnd[1] + ndy * fs * 0.3, { align: ndx > 0.35 ? 'left' : ndx < -0.35 ? 'right' : 'center', color: theme.muted, bold: true, plate: true });
        const n2 = [c.normal * c.n[0], c.normal * c.n[1]], tip = v(c.t);
        faded(ctx, smooth(13.5, 15, t), () => {
          line(ctx, [P, v(n2)], theme.dye, 2.5, [6, 4]);
          line(ctx, [v(n2), tip], theme.eddy, 2.5, [2, 4]);
        });
        arrow(ctx, ...P, ...tip, theme.ink, 3, narrow ? 9 : 11);
        ctx.beginPath(); ctx.arc(...P, 4, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill();
        const tlen = Math.hypot(c.t[0], c.t[1]) || 1, tdx = c.t[0] / tlen, tdy = -c.t[1] / tlen;
        text('t', tip[0] + tdx * fs * 1.15, tip[1] + tdy * fs * 0.3, { align: tdx > 0.35 ? 'left' : tdx < -0.35 ? 'right' : 'center', bold: true, plate: true });
      });
    });

    /* readings, beats 1 and 2 */
    faded(ctx, 1 - smooth(27.6, 28.4, t), () => {
      let y = py0;
      rich(['T', '_xx', ' = −120 Pa,  ', 'T', '_yy', ' = −80 Pa'], px0, y);
      y += step; rich(['T', '_xy', ' = 30 Pa  (constructed)'], px0, y);
      y += step * 1.4; text(`cut normal n turned ${(phi * 180 / Math.PI).toFixed(0)}°`, px0, y);
      faded(ctx, during(4, 13.6, t), () => text('t is not normal to the cut', px0, y + step, { bold: true }));
      faded(ctx, smooth(13.5, 15, t), () => {
        const key = (yy, color, dash) => line(ctx, [[px0, yy - fs * 0.35], [px0 + fs * 1.6, yy - fs * 0.35]], color, 2.5, dash);
        key(y + step, theme.dye, [6, 4]); text(`normal part ${c.normal.toFixed(1).replace('-', '−')} Pa`, px0 + fs * 2.2, y + step);
        key(y + 2 * step, theme.eddy, [2, 4]); text(`shear part ${Math.abs(c.shear).toFixed(1)} Pa`, px0 + fs * 2.2, y + 2 * step);
        text('the stress in the fluid is the same', px0, y + 3.2 * step, { color: theme.muted });
      });
    });

    /* beat 3: the tetrahedron and its force polygon */
    faded(ctx, 1 - scene, () => {
      const shrink = 1 - 0.55 * smooth(30, 38, t), d = (narrow ? 36 : 58) * shrink;
      const U = [[0.97, -0.24], [0, 1], [-0.77, -0.64]];   // screen directions of x, y, z (y up)
      const O = narrow ? [0.36 * w, 0.31 * h] : [0.17 * w, 0.62 * h];
      const at = (p, s = 1) => [O[0] + s * (p[0] * U[0][0] + p[1] * U[1][0] + p[2] * U[2][0]), O[1] - s * (p[0] * U[0][1] + p[1] * U[1][1] + p[2] * U[2][1])];
      const A = [3 * d, 0, 0], Bv = [0, 1.5 * d, 0], C = [0, 0, 1.5 * d], O3 = [0, 0, 0];
      ctx.beginPath(); [A, Bv, C].forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p))); ctx.closePath(); ctx.fillStyle = theme.water; ctx.fill();
      for (const [p, q] of [[O3, A], [O3, Bv], [O3, C], [A, Bv], [Bv, C], [C, A]]) line(ctx, [at(p), at(q)], theme.ink, 2);
      ctx.beginPath(); ctx.arc(...at(O3), 4, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill();
      const mid = (...ps) => [0, 1, 2].map(j => ps.reduce((s, p) => s + p[j], 0) / ps.length);
      const f = narrow ? 0.4 : 0.8, sloping = traction(N3);
      const faces = [[sloping, mid(A, Bv, C), theme.dye, []], ...[0, 1, 2].map(i => [T[i].map(x => -N3[i] * x), mid(O3, ...[A, Bv, C].filter((_, j) => j !== i)), theme.eddy, [4, 3]])];
      for (const [force, centre, color] of faces) faded(ctx, 1 - smooth(30, 31.5, t), () => { const a = at(centre); arrow(ctx, ...a, ...[a[0] + f * (force[0] * U[0][0] + force[1] * U[1][0] + force[2] * U[2][0]), a[1] - f * (force[0] * U[0][1] + force[1] * U[1][1] + force[2] * U[2][1])], color, 2.5, narrow ? 7 : 9); });
      const origin = at(O3), lx = origin[0] - fs * 1.1, ly = origin[1] - fs * 2.5;
      line(ctx, [[origin[0] - 5, origin[1] - 5], [lx + 4, ly + fs * 0.85]], theme.muted, 1);
      text('the point', lx, ly, { align: 'right', color: theme.muted, plate: true });
      // Force polygon: the three axis faces, then the sloping face closes it.
      let y = py0;
      text('face forces ÷ area of the sloping face', px0, y, { color: theme.muted });
      faded(ctx, during(32, 38.8, t), () => text('x, y, z: the three axis faces', px0, y + 2 * step, { color: theme.muted }));
      text(`t on the sloping face (${sloping.map(x => x.toFixed(2).replace(/\.?0+$/, '').replace('-', '−')).join(', ')}) Pa`, px0, y + step);
      const g = narrow ? 1.5 : 2.6, start = narrow ? [px0 + 0.5 * w, y + step * 2.6 + 66] : [px0 + 0.45 * (w - px0), py0 + step * 2 + 175];
      let pt = start;
      const legs = [...faces.slice(1).map(([force, , color, dash], i) => [force, color, dash, ['x', 'y', 'z'][i]]), [sloping, theme.dye, [], 'sloping']];
      const ends = legs.reduce((list, [force]) => { const a = list[list.length - 1]; return [...list, [a[0] + g * (force[0] * U[0][0] + force[1] * U[1][0] + force[2] * U[2][0]), a[1] - g * (force[0] * U[0][1] + force[1] * U[1][1] + force[2] * U[2][1])]]; }, [pt]);
      const centre = [0, 1].map(j => ends.slice(0, 4).reduce((s, p) => s + p[j], 0) / 4);
      legs.forEach(([, color, dash, name], i) => faded(ctx, smooth(32 + 1.5 * i, 33 + 1.5 * i, t), () => {
        const a = ends[i], b = ends[i + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], out = [m[0] - centre[0], m[1] - centre[1]], n = Math.hypot(...out) || 1;
        line(ctx, [a, b], color, 2.5, dash);
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], tip = [m[0] + 5 * u[0], m[1] + 5 * u[1]];
        arrow(ctx, tip[0] - 9 * u[0], tip[1] - 9 * u[1], ...tip, color, 2.5, 9);
        let p = [-u[1], u[0]];
        if (p[0] * out[0] + p[1] * out[1] < 0) p = [-p[0], -p[1]];   // the side away from the middle of the polygon
        text(name, m[0] + p[0] * fs * 0.9, m[1] + p[1] * fs * 1.3 + fs * 0.35, { align: p[0] < -0.3 ? 'right' : p[0] > 0.3 ? 'left' : 'center' });
      }));
      faded(ctx, smooth(38.8, 39.4, t), () => text('the four forces close: sum = 0', px0, y + 2 * step, { bold: true }));
    });

    /* beat 4: all cuts draw one circle */
    faded(ctx, smooth(42.6, 43.4, t), () => {
      let y = py0;
      text('centre −100 Pa, radius 36.06 Pa', px0, y, { bold: true });
      text('across: normal stress; up: shear stress', px0, y + step, { color: theme.muted });
      const room = narrow ? w - 2 * pad : w - px0 - pad, top = y + step * 1.8, s = Math.min((room - 2 * fs * 4.6) / (2 * RADIUS), (h - 10 - top) / (2 * RADIUS));
      const mid = narrow ? w / 2 : px0 + room / 2, cy = top + RADIUS * s;
      const X = sigma => mid + (sigma - CENTRE) * s, Y = tau => cy - tau * s;
      line(ctx, [[X(CENTRE - RADIUS - 8), cy], [X(CENTRE + RADIUS + 8), cy]], theme.muted, 1);
      line(ctx, [[X(CENTRE), cy - 4], [X(CENTRE), cy + 4]], theme.muted, 1.5);
      text('−100', X(CENTRE), cy + fs * 1.3, { align: 'center', color: theme.muted });
      const end = angleAt(t), points = [];
      for (let a = 0; a <= end + 1e-9; a += Math.PI / 180) { const q = cut(Math.min(a, end)); points.push([X(q.normal), Y(q.shear)]); }
      line(ctx, points, theme.dye, 2.5);
      FREE.forEach((p, i) => faded(ctx, smooth(p - 0.05, p + 0.05, end), () => {
        const q = cut(p);
        ctx.beginPath(); ctx.arc(X(q.normal), cy, 7, 0, 2 * Math.PI); ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.stroke();
        const right = q.normal > CENTRE;
        text(q.normal.toFixed(2).replace('-', '−'), X(q.normal) + (right ? 10 : -10), cy - 4, { align: right ? 'left' : 'right', bold: true });
        text('no shear', X(q.normal) + (right ? 10 : -10), cy + fs * 1.1, { align: right ? 'left' : 'right' });
      }));
      ctx.beginPath(); ctx.arc(X(c.normal), Y(c.shear), 5, 0, 2 * Math.PI); ctx.fillStyle = theme.ink; ctx.fill();
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'X03', section: 'cauchy', title: 'One point, many cuts',
    question: 'How can one stress tensor give the force on every plane through a point?',
    label: 'Exact', seconds: 58, numbers: x03, draw: drawX03,
    beats: [
      { from: 0, to: 12, still: 11, caption: 'Cut the fluid at one point. The other side pulls or pushes on the cut with a force per area.' },
      { from: 12, to: 28, still: 24, caption: 'Turn the cut. The stress in the fluid does not change, but the traction on the cut does.' },
      { from: 28, to: 42, still: 40, caption: 'A shrinking tetrahedron shows why. Its three axis faces fix the force on the sloping face.' },
      { from: 42, to: 58, still: 58, caption: 'All the cuts together draw one circle. Two of them have no shear at all.' },
    ],
    notes: [
      'The stress state is constructed for teaching, not measured: T_xx = −120 Pa, T_yy = −80 Pa, T_xy = 30 Pa. The traction on each cut is t = n·T, equation (2.6). Its normal part is t·n, and its shear part lies along the cut.',
      'The circle has its centre at −100 Pa and the radius 36.06 Pa. The two cuts without shear have the normal stresses −63.94 Pa and −136.06 Pa.',
      'The tetrahedron uses the full state of the chapter\'s check, whose x-y part is the state above: rows (−120, 30, 0), (30, −80, 10), (0, 10, −100) Pa, and the sloping face n = (1, 2, 2)/3. The traction on that face is (−20, −36.67, −60) Pa. The arrows show each face force divided by the area of the sloping face, so they keep their length as the tetrahedron shrinks.',
    ],
  });

  /* ---------- L04: why pressure has no direction ---------- */
  const RHO4 = 1000, G4 = 9.81;
  const l04 = { differences: [1, 1e-3, 0].map(h => RHO4 * G4 * h / 2) };

  function drawL04(ctx, t, size, theme, kit) {
    const { w, h, narrow, fs } = size, { smooth, lerp, line, arrow } = kit;
    const pad = narrow ? 8 : 16;
    const scene = narrow
      ? { x0: pad, y0: fs * 2.2, x1: w - pad, y1: h * 0.58, tx: pad, ty: h * 0.66 }
      : { x0: pad, y0: fs * 2.6, x1: w * 0.58, y1: h - fs * 1.4, tx: w * 0.62, ty: fs * 3.6 };
    // Each pressure value is drawn on the wedge it belongs to. The small wedge stays large enough to read.
    let scale = 1, height = 'height 1 m', diff = '', note = 'weight shrinks faster';
    if (t < 11) {
      scale = 1; height = 'height 1 m'; note = 'three faces hold it';
    } else if (t < 24) {
      scale = lerp(1, 0.62, smooth(11, 22, t));
      height = t < 16 ? 'height 1 m' : 'height 1 mm';
      note = 'weight shrinks faster';
    } else if (t < 28) {
      scale = lerp(0.62, 1, smooth(24, 25.6, t));
      height = 'height 1 m'; diff = 'difference 4905 Pa'; note = 'this wedge, 1 m';
    } else if (t < 32) {
      scale = lerp(1, 0.62, smooth(28, 29.6, t));
      height = 'height 1 mm'; diff = 'difference 4.905 Pa'; note = 'this wedge, 1 mm';
    } else if (t < 36) {
      scale = lerp(0.62, 0.42, smooth(32, 33.6, t));
      height = 'a point'; diff = 'difference 0 Pa'; note = 'the difference is zero';
    } else {
      scale = 0.55; height = 'height 1 mm'; diff = ''; note = 'equal on every face';
    }
    const spin = t < 36 ? 28 * Math.PI / 180 : lerp(20, 70, smooth(36.4, 45.5, t)) * Math.PI / 180;
    const room = Math.min(scene.x1 - scene.x0, scene.y1 - scene.y0);
    const depth = Math.max(fs * 5.2, room * 0.58 * scale);
    const cx = (scene.x0 + scene.x1) / 2, cy = (scene.y0 + scene.y1) / 2;
    const ax = cx - depth * 0.42, ay = cy + depth * 0.22;
    const bx = ax + depth * 0.92, by = ay;
    const hx = ax + depth * Math.cos(spin), hy = ay - depth * Math.sin(spin);
    ctx.fillStyle = theme.water;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(hx, hy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = theme.ink; ctx.lineWidth = 2; ctx.stroke();
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const inward = (p, q, c) => {
      const m = mid(p, q), vx = c[0] - m[0], vy = c[1] - m[1], len = Math.hypot(vx, vy) || 1;
      const reach = fs * 2.15;
      return [m[0], m[1], m[0] + vx / len * reach, m[1] + vy / len * reach];
    };
    [[[ax, ay], [bx, by]], [[bx, by], [hx, hy]], [[hx, hy], [ax, ay]]].forEach(([p, q]) => {
      const a = inward(p, q, [cx, cy]);
      arrow(ctx, a[2], a[3], a[0], a[1], theme.ink, 1.5, 7);
    });
    const weight = fs * (0.55 + 3.4 * scale * scale);
    arrow(ctx, cx, cy, cx, cy + weight, theme.dye, 2, 7);
    if (diff) {
      const yb = scene.y0 + fs * 1.15;
      const frac = diff.includes('4905') && !diff.includes('4.905') ? 1 : diff.includes('4.905') ? 0.46 : 0.08;
      const x0 = scene.x0 + 10;
      line(ctx, [[x0, yb], [x0 + (scene.x1 - scene.x0) * 0.42 * frac, yb]], theme.accent, 6);
    }
    [height, diff, note].forEach((row, i) => {
      if (row) kit.text(ctx, row, scene.tx, scene.ty + i * fs * 1.95, { px: fs, plate: true });
    });
  }

  (window.FluidFilmData ||= []).push({
    id: 'L04', section: 'pascal', title: 'Why pressure has no direction',
    question: 'Why is the pressure at a point the same in all directions?',
    label: 'Exact', seconds: 46, numbers: l04, draw: drawL04,
    beats: [
      { from: 0, to: 11, still: 8, caption: 'Cut a wedge from still water. The pressure on three faces must hold its weight.' },
      { from: 11, to: 24, still: 18, caption: 'Shrink the wedge. Its weight falls with volume, faster than the face forces, which fall with area.' },
      { from: 24, to: 36, still: 30, caption: 'The pressure difference falls with size. At a point, it is zero.' },
      { from: 36, to: 46, still: 44, caption: 'The angle of the wedge does not matter. Pressure in still fluid is equal in every direction.' },
    ],
    notes: [
      'Equation (2.8) gives the difference of the two face pressures as ρ g δz / 2. The plan uses ρ = 1000 kg/m³ and g = 9.81 m/s², so the difference is 4905 Pa on a wedge 1 m high and 4.905 Pa on a wedge 1 mm high. At a point the height is zero and the difference is zero.',
      'The weight arrow is drawn proportional to the square of the wedge size. The pressure arrows keep a readable length, so the weight disappears first. That is the volume-against-area argument, not a second formula. From 24 s each value is shown on its own wedge: 4905 Pa with the 1 m wedge, 4.905 Pa with the 1 mm wedge, and 0 Pa at a point. The wedge never shrinks below a readable size. The last part turns the lower angle from 20° to 70° with the three pressure arrows kept equal.',
    ],
  });
})();
