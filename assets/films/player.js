/* Explainer films: insert, clock, captions, transcript, evidence label, two buttons.
   Classic script. A chapter file (ch03.js, ...) loads first and fills window.FluidFilmData.
   Each film supplies draw(ctx, t, size, theme, kit). The picture depends on film time t only. */
(() => {
  'use strict';
  const START_VISIBLE = 0.6;   // start when this fraction of the picture is in view
  const MIN_LABEL = 12;        // px, the smallest text on a picture at every width
  const films = [];
  let active = null;

  /* ---------- drawing helpers for the films ---------- */
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const kit = {
    clamp, smooth,
    lerp: (a, b, u) => a + (b - a) * u,
    // Integral of smooth(a, b, x) from a to x: distance for a speed that changes smoothly.
    ismooth: (a, b, x) => { const u = clamp((x - a) / (b - a)); return (b - a) * (u * u * u - u * u * u * u / 2) + Math.max(0, x - b); },
    // 1 inside [a, b], 0 outside, with slow ends.
    during: (a, b, t, ramp = 0.5) => Math.min(smooth(a, a + ramp, t), 1 - smooth(b - ramp, b, t)),
    // Repeatable pseudo-random number in [0, 1).
    hash: n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); },
    // Keep a label inside the picture on a wide font. Scale it down to 12 px, then wrap once.
    text(ctx, string, x, y, { px = MIN_LABEL, color, align = 'left', bold = false, plate = false } = {}) {
      const pad = 8, picture = ctx.filmWidth || 0, height = ctx.filmHeight || 0;
      let size = Math.max(MIN_LABEL, px);
      const setFont = s => { ctx.font = `${bold ? '700' : '400'} ${s}px ${ctx.filmFont}`; };
      const badge = () => (ctx.filmAvoid || [])[0];
      const limit = () => {
        if (!picture) return Infinity;
        let room = align === 'center' ? picture - 2 * pad : align === 'right' ? x - pad : picture - pad - x;
        const box = badge();
        // A label in the evidence badge's band stays left of the badge, including its border.
        if (box && y - size < box.b + 2 && y + size * 0.35 > box.t) {
          if (align === 'left' && x < box.l) room = Math.min(room, box.l - 6 - x);
          if (align === 'center' && x < box.l - 8) room = Math.min(room, 2 * (box.l - 6 - x));
        }
        return Math.max(MIN_LABEL, room);
      };
      ctx.letterSpacing = '0' + 'px';
      setFont(size);
      let room = limit(), guard = 0;
      while (ctx.measureText(string).width > room + 0.5 && size > MIN_LABEL + 0.05 && guard++ < 6) {
        size = Math.max(MIN_LABEL, size * room / ctx.measureText(string).width);
        setFont(size);
        room = limit();
      }
      let lines = [string], spacing = 0;
      const tooWide = () => ctx.measureText(string).width > room + 0.5;
      // Squeeze a line that is only a little too wide before wrapping it onto the row below.
      if (picture && tooWide()) {
        const width = ctx.measureText(string).width, count = Math.max(1, string.length - 1);
        const squeeze = Math.min(0.8, (width - room) / count + 0.02);
        if (width - squeeze * count <= room + 0.5) { spacing = -squeeze; ctx.letterSpacing = `${spacing}px`; }
      }
      if (picture && !spacing && tooWide() && string.includes(' ') && ctx.measureText(string).width > room * 1.08) {
        const words = string.split(' ');
        let best = null, widest = Infinity;
        for (let i = 1; i < words.length; i++) {
          const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
          const span = Math.max(ctx.measureText(pair[0]).width, ctx.measureText(pair[1]).width);
          if (span < widest) { widest = span; best = pair; }
        }
        if (best && widest <= room + 0.5) lines = best;
      }
      if (lines.length === 1 && tooWide()) {
        const width = ctx.measureText(string).width;
        spacing = -Math.min(0.8, (width - room) / Math.max(1, string.length - 1) + 0.02);
        ctx.letterSpacing = `${spacing}px`;
      }
      setFont(size);
      ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
      if (color) ctx.fillStyle = color;
      const probe = ctx.measureText('Mg');
      const ascent = probe.actualBoundingBoxAscent || size * 0.8;
      const descent = probe.actualBoundingBoxDescent || size * 0.25;
      const gap = ascent + descent + 3;
      let top = y;
      if (height && lines.length > 1) {
        const bottom = top + gap + descent;
        if (bottom > height - 4) top -= bottom - (height - 4);
        if (top - ascent < 4) top += 4 - (top - ascent);
      }
      const obstacles = () => (ctx.filmAvoid || []).concat(ctx.filmBoxes || []);
      const boxesAt = yy => lines.map((line, i) => {
        const m = ctx.measureText(line), baseline = yy + i * gap;
        return { l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight,
          t: baseline - m.actualBoundingBoxAscent, b: baseline + m.actualBoundingBoxDescent };
      });
      const hits = (mine, box) => Math.min(mine.r, box.r) - Math.max(mine.l, box.l) > 1
        && Math.min(mine.b, box.b) - Math.max(mine.t, box.t) > 1;
      for (let step = 0; step < 6; step++) {
        let down = 0, up = 0;
        for (const mine of boxesAt(top)) for (const box of obstacles()) if (hits(mine, box)) {
          down = Math.max(down, box.b + 2 - mine.t);
          up = Math.max(up, mine.b + 2 - box.t);
        }
        if (!down) break;
        const lowest = top + down + (lines.length - 1) * gap + descent;
        if (!height || lowest <= height - 2) top += down;
        else if (top - up - ascent >= 2) top -= up;
        else break;
      }
      if (ctx.globalAlpha > 0.5) {
        ctx.filmBoxes = obstacles().filter(box => !(ctx.filmAvoid || []).includes(box));
        boxesAt(top).forEach(box => ctx.filmBoxes.push(box));
      }
      if (plate && ctx.filmPlate && ctx.globalAlpha > 0.45) {
        ctx.save();
        ctx.globalAlpha = 1; ctx.fillStyle = ctx.filmPlate;
        lines.forEach((line, i) => {
          const m = ctx.measureText(line);
          const l = x - m.actualBoundingBoxLeft - 4, r = x + m.actualBoundingBoxRight + 4;
          const a = top + i * gap - m.actualBoundingBoxAscent - 3, b = top + i * gap + m.actualBoundingBoxDescent + 3;
          ctx.fillRect(l, a, Math.max(1, r - l), Math.max(1, b - a));
        });
        ctx.restore();
        setFont(size); ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
        if (color) ctx.fillStyle = color;
      }
      lines.forEach((line, i) => ctx.fillText(line, x, top + i * gap));
      ctx.letterSpacing = '0' + 'px';
    },
    line(ctx, points, color, width = 1.5, dash = []) {
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.setLineDash([]);
    },
    arrow(ctx, x0, y0, x1, y1, color, width = 1.5, head = 6) {
      const length = Math.hypot(x1 - x0, y1 - y0);
      if (length < 1) return;
      const ux = (x1 - x0) / length, uy = (y1 - y0) / length, h = Math.min(head, length);
      kit.line(ctx, [[x0, y0], [x1 - ux * h * 0.7, y1 - uy * h * 0.7]], color, width);
      ctx.beginPath(); ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - ux * h - uy * h * 0.5, y1 - uy * h + ux * h * 0.5);
      ctx.lineTo(x1 - ux * h + uy * h * 0.5, y1 - uy * h - ux * h * 0.5);
      ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    },
    faded(ctx, alpha, fn) {
      if (alpha <= 0.003) return;
      ctx.save(); ctx.globalAlpha *= Math.min(1, alpha); fn(); ctx.restore();
    },
  };

  /* ---------- painting ---------- */
  function themeOf(element) {
    const css = getComputedStyle(element);
    const theme = { font: css.fontFamily };
    for (const name of ['bg', 'panel', 'ink', 'muted', 'line', 'accent', 'film-water', 'film-dye', 'film-eddy'])
      theme[name.replace('film-', '')] = css.getPropertyValue(`--${name}`).trim();
    return theme;
  }

  function paint(film, canvas, t, w = canvas.clientWidth, h = canvas.clientHeight) {
    if (!w || !h) return;   // not displayed now
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(w * scale), H = Math.round(h * scale);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext('2d'), theme = themeOf(canvas);
    const narrow = w < 520, large = document.body.classList.contains('large-text');
    const size = { w, h, narrow, fs: (narrow ? 12 : 15) * (large ? 1.13 : 1) };
    ctx.filmFont = theme.font;
    ctx.filmWidth = w; ctx.filmHeight = h; ctx.filmPlate = theme.panel;
    ctx.setTransform(W / w, 0, 0, H / h, 0, 0);
    ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.lineJoin = ctx.lineCap = 'round';
    ctx.fillStyle = theme.panel; ctx.fillRect(0, 0, w, h);
    ctx.font = `700 ${size.fs}px ${theme.font}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.letterSpacing = '0' + 'px';
    const badgeText = ctx.measureText(film.label);
    const badgeWidth = badgeText.width + size.fs, badgeLeft = w - badgeWidth - 6, badgeTop = 5, badgeHeight = size.fs * 1.6;
    ctx.filmAvoid = [{ l: badgeLeft - 3, r: w - 2, t: badgeTop - 2, b: badgeTop + badgeHeight + 3 }];
    ctx.filmBoxes = [];
    ctx.save(); film.draw(ctx, t, size, theme, kit); ctx.restore();
    ctx.filmAvoid = []; ctx.filmBoxes = [];
    // The evidence label is drawn last, so that no scene can cover it.
    ctx.font = `700 ${size.fs}px ${theme.font}`;
    const width = ctx.measureText(film.label).width + size.fs;
    ctx.fillStyle = theme.bg; ctx.strokeStyle = theme.accent; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(w - width - 6, 5, width, size.fs * 1.6, 4); ctx.fill(); ctx.stroke();
    kit.text(ctx, film.label, w - 6 - width / 2, 5 + size.fs * 1.17, { px: size.fs, bold: true, align: 'center', color: theme.ink });
  }

  const beatAt = (film, t) => film.beats.reduce((k, beat, i) => t >= beat.from ? i : k, 0);

  function show(film) {
    const k = beatAt(film, film.t), name = film === active ? 'Pause' : 'Play';
    film.captions.forEach((p, i) => p.classList.toggle('now', i === k));
    if (film.button.textContent !== name) {
      film.button.textContent = name;
      film.button.setAttribute('aria-label', `${name} film: ${film.title}`);
    }
    paint(film, film.canvas, film.t);
    film.stills.forEach(([canvas, t]) => paint(film, canvas, t));
  }

  /* ---------- clock: at most one film plays ---------- */
  let last = 0, frame = 0;
  function tick(now) {
    if (!active) return;
    const film = active;
    // A slow device drops frames. A hidden tab does not make the film jump.
    film.t = Math.min(film.seconds, film.t + Math.min(0.25, Math.max(0, now - last) / 1000)); last = now;
    if (film.t >= film.seconds) { film.done = true; active = null; }
    show(film);
    if (active) frame = requestAnimationFrame(tick); else autoplay();
  }
  function play(film) {
    if (active === film) return;
    const previous = active;
    if (film.t >= film.seconds) film.t = 0;
    film.held = false; active = film; last = performance.now();
    cancelAnimationFrame(frame); frame = requestAnimationFrame(tick);
    if (previous) show(previous);
    show(film);
  }
  function pause(film, held = true) {
    film.held = held;   // a film that the reader paused does not start again by itself
    if (active === film) active = null;
    show(film);
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // A film plays by itself only while 60% of the picture and all of the controls row are in view,
  // so that Pause is always visible. On a very short window the reader presses Play.
  const LIMIT = { visible: START_VISIBLE, controlsIn: 0.99 };   // 0.99: a box at a fractional pixel never reports 1
  const ready = f => f.visible >= LIMIT.visible && f.controlsIn >= LIMIT.controlsIn;
  function autoplay() {
    if (reduced.matches || (active && ready(active))) return;
    const next = films.find(f => ready(f) && !f.done && !f.held);
    if (next) play(next);
  }
  const viewport = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const film = films.find(f => f.canvas === entry.target || f.controls === entry.target);
      const key = entry.target === film.canvas ? 'visible' : 'controlsIn';
      const was = film[key] >= LIMIT[key];
      film[key] = entry.isIntersecting ? entry.intersectionRatio : 0;
      // Pause when the picture or the controls leave the view, not on every frame: a film that the reader
      // started on a short window keeps playing until it scrolls away.
      if (film === active && was && film[key] < LIMIT[key]) pause(film, false);
    }
    autoplay();
  }, { threshold: [0, START_VISIBLE, LIMIT.controlsIn, 1] });

  /* ---------- page elements ---------- */
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function picture(className, description) {
    const canvas = element('canvas', className);
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', description);
    return canvas;
  }
  function makeStills(film) {   // reduced motion: one still picture for each beat
    if (!reduced.matches || film.stills.length) return;
    film.beats.forEach((beat, i) => {
      const canvas = picture('film-picture', `${film.title}, still ${i + 1} of ${film.beats.length}. Evidence label: ${film.label}.`);
      film.stillBox.append(canvas, element('p', 'film-caption', beat.caption));
      film.stills.push([canvas, beat.still]);
    });
    window.MathJax?.typesetPromise?.([film.stillBox]);
  }
  function insert(data) {
    const heading = document.getElementById(data.section);
    if (!heading) { console.error(`Film ${data.id}: no section ${data.section}`); return; }
    const film = { ...data, t: 0, visible: 0, controlsIn: 0, done: false, held: false, stills: [] };
    const figure = film.figure = element('figure', 'film');
    figure.id = `film-${film.id}`;
    const title = element('p', 'film-title'); title.id = `${figure.id}-title`;
    title.append(element('strong', '', `Film: ${film.title}.`), ` ${film.question}`);
    figure.setAttribute('aria-labelledby', title.id);

    const live = element('div', 'film-live');
    film.canvas = picture('film-picture', `${film.title}. Evidence label: ${film.label}. The transcript below gives the same explanation.`);
    const controls = film.controls = element('div', 'film-controls');   // in the page flow, below the picture
    film.button = element('button'); film.button.type = 'button';
    film.button.addEventListener('click', () => active === film ? pause(film) : play(film));
    const again = element('button', '', 'Replay'); again.type = 'button';
    again.setAttribute('aria-label', `Replay film: ${film.title}`);
    again.addEventListener('click', () => { film.t = 0; film.done = false; play(film); show(film); });
    controls.append(film.button, again);
    // All captions share one grid cell. The tallest one sets the height, so the page does not move.
    const captions = element('div', 'film-captions');
    film.captions = film.beats.map(beat => element('p', 'film-caption', beat.caption));
    captions.append(...film.captions);
    live.append(film.canvas, controls, captions);

    film.stillBox = element('div', 'film-stills');
    const print = picture('film-print', `${film.title}, final picture. Evidence label: ${film.label}.`);

    const transcript = element('div', 'film-transcript');
    const list = element('ol');
    list.append(...film.beats.map(beat => element('li', '', beat.caption)));
    transcript.append(element('p', 'film-transcript-title', 'Transcript'), list);
    for (const [name, items] of [['About the picture', film.notes], ['Sources', film.sources]]) {
      if (!items) continue;
      const ul = element('ul');
      for (const item of items) {
        const [text, url, linkText] = [].concat(item), li = element('li', '', text);
        if (url) { const a = element('a', '', linkText); a.href = url; li.append(' ', a, '.'); }
        ul.append(li);
      }
      transcript.append(element('p', 'film-transcript-title', name), ul);
    }
    figure.append(title, live, film.stillBox, print, transcript);
    heading.after(figure);
    films.push(film);
    makeStills(film);
    show(film);
    paint(film, print, film.seconds, 640, 460);   // .film-print has fixed paper colours
    viewport.observe(film.canvas); viewport.observe(film.controls);
    new ResizeObserver(() => show(film)).observe(figure);
  }

  (window.FluidFilmData || []).forEach(insert);
  new MutationObserver(() => films.forEach(show)).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  reduced.addEventListener('change', () => {
    if (reduced.matches && active) pause(active, false);
    films.forEach(makeStills); films.forEach(show); autoplay();
  });

  /* ---------- hook for checks and exports ---------- */
  const find = id => films.find(f => f.id === id);
  window.FluidFilms = {
    kit,   // the check calls kit.text with a small size to test the 12 px floor
    list: () => films.map(f => ({ id: f.id, section: f.section, title: f.title, label: f.label, seconds: f.seconds,
      numbers: f.numbers, beats: f.beats.map(({ from, to, still, caption }) => ({ from, to, still, caption })) })),
    seek(id, t) { const f = find(id); f.t = clamp(t, 0, f.seconds); pause(f); },
    // The print picture is painted once, at the final frame. The checker repaints it to test lines through labels.
    repaintPrint(id) {
      const f = find(id);
      paint(f, f.figure.querySelector('canvas.film-print'), f.seconds, 640, 460);
    },
    play: id => play(find(id)),
    pause: id => pause(find(id)),
    state(id) { const f = find(id), beat = beatAt(f, f.t); return { t: f.t, playing: f === active, beat, caption: f.beats[beat].caption }; },
  };
})();
