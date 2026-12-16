#!/usr/bin/env python3
"""Break one thing in a copy of the tree and confirm the film checker catches it.

The Phase 2 suite is 26 faults plus four added for this round: label fitting switched
off, a line drawn through a label, L32 plate profiles clipped away, and a line through
a print label only. With --clean,
one unmodified copy is checked as well. Each applicable fault must make
tools/check_films.py exit 1 and print its own failure. The clean copy must exit 0.

Every fault's patch checks that its anchor text is in the target file. If the anchor
is absent, that fault is 'n/a (target not present on this branch)': it is not counted,
and the rest of the suite still runs. A fault that raises is recorded as an error and
the pool continues. The run prints 'caught X/Y applicable, Z n/a'. It exits 0 only
when every applicable fault is caught, at least one applies, and, with --clean, the
clean copy passes. It exits 1 when any applicable fault is missed or none apply.

The original fault script was not part of this repository. These 26 faults are the
failure modes that script was described as covering, one film or one player rule each.
"""

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# (name, film passed to --only, needle that must appear, list of (relative path, old, new))
FAULTS = [
    ('wrong title', 'L05', 'title is', [
        ('assets/films/ch03.js', "title: 'Steady flow that accelerates'", "title: 'A different title'"),
    ]),
    ('wrong label', 'L05', 'label is', [
        ('assets/films/ch03.js', "id: 'L05', section: 'material-derivative', title: 'Steady flow that accelerates',\n    question: 'How can fluid accelerate when nothing changes with time?',\n    label: 'Exact'",
         "id: 'L05', section: 'material-derivative', title: 'Steady flow that accelerates',\n    question: 'How can fluid accelerate when nothing changes with time?',\n    label: 'Guessed'"),
    ]),
    ('wrong duration', 'L05', 'seconds is', [
        ('assets/films/ch03.js', "label: 'Exact', seconds: 68, numbers, draw,\n    beats: [\n      { from: 0, to: 12, still: 11, caption: 'The flow is steady.",
         "label: 'Exact', seconds: 60, numbers, draw,\n    beats: [\n      { from: 0, to: 12, still: 11, caption: 'The flow is steady."),
    ]),
    ('wrong question', 'L05', 'the question differs', [
        ('assets/films/ch03.js', "question: 'How can fluid accelerate when nothing changes with time?'",
         "question: 'A question the plan does not ask?'"),
    ]),
    ('wrong caption', 'L05', 'beats or captions differ', [
        ('assets/films/ch03.js', 'The flow is steady. A gauge at a fixed point always reads the same speed.',
         'The flow is unsteady. This caption is not the storyboard.'),
    ]),
    ('caption too fast', 'L05', 'caption rate', [
        ('ANIMATION_PLAN.md',
         '| 0-12 | Water goes through a narrowing nozzle. A fixed gauge shows a constant speed. | The flow is steady. A gauge at a fixed point always reads the same speed. |',
         '| 0-1 | Water goes through a narrowing nozzle. A fixed gauge shows a constant speed. | The flow is steady. A gauge at a fixed point always reads the same speed. |'),
    ]),
    ('missing replay', 'L05', 'the controls are not', [
        ('assets/films/player.js', "const again = element('button', '', 'Replay');",
         "const again = element('button', '', 'Again');"),
    ]),
    ('wrong number', 'L07', 'rise:', [
        ('assets/films/ch04.js', 'const RISE = (QIN - QOUT) / AREA;', 'const RISE = 2 * (QIN - QOUT) / AREA;'),
    ]),
    ('draw is not deterministic', 'L05', 'two draws', [
        ('assets/films/ch03.js', 'const pad = narrow ? 8 : 16;\n    const px = x => pad + (x - X0)',
         'const pad = narrow ? 8 : 16;\n    ctx.fillStyle = theme.ink; ctx.fillRect(pad, fs * 6, 8 + Math.random() * 12, 6);\n    const px = x => pad + (x - X0)'),
    ]),
    ('text below 12 px', 'L05', 'font size literal 10px', [
        ('assets/films/ch03.js', 'const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });',
         "const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });\n    ctx.font = '10px sans-serif';"),
    ]),
    ('label floor below 12 px', 'L05', 'MIN_LABEL = 8', [
        ('assets/films/player.js', 'const MIN_LABEL = 12;', 'const MIN_LABEL = 8;'),
    ]),
    ('film moved out of its section', 'L20', 'films ', [
        ('assets/films/ch10.js', "id: 'L20', section: 'similarity'", "id: 'L20', section: 'model'"),
    ]),
    ('missing evidence label', 'L05', 'the evidence label is not visible', [
        ('assets/films/player.js',
         "kit.text(ctx, film.label, w - 6 - width / 2, 5 + size.fs * 1.17, { px: size.fs, bold: true, align: 'center', color: theme.ink });",
         '/* evidence label omitted */'),
    ]),
    ('raw TeX on the picture', 'L05', 'has raw TeX', [
        ('assets/films/ch03.js', 'const pad = narrow ? 8 : 16;\n    const px = x => pad + (x - X0)',
         "const pad = narrow ? 8 : 16;\n    text('$x$', pad, fs * 3);\n    const px = x => pad + (x - X0)"),
    ]),
    ('text cut off', 'L05', 'is cut off', [
        ('assets/films/ch03.js', 'const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });',
         "const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });\n    text('past the edge', -30, fs * 3);"),
    ]),
    ('text on text', 'L05', 'overlaps', [
        ('assets/films/ch03.js', 'const pad = narrow ? 8 : 16;\n    const px = x => pad + (x - X0)',
         "const pad = narrow ? 8 : 16;\n    ctx.font = '700 ' + fs + 'px ' + ctx.filmFont; ctx.fillStyle = theme.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('one label', pad, fs * 4); ctx.fillText('another label', pad, fs * 4);\n    const px = x => pad + (x - X0)"),
    ]),
    ('missing planned words', 'L07', "does not show '3 m/s'", [
        ('assets/films/ch04.js', "text('in: 3 m/s, 10 cm'", "text('in: 3 metres per second, 10 cm'"),
    ]),
    ('missing required label', 'L05', 'slow motion', [
        ('assets/films/ch03.js', "text('slow motion: 1000× slower'", "text('slowed down: 1000× slower'"),
    ]),
    ('missing source', 'L22', 'has no source', [
        ('assets/films/ch11.js', "['K. Avila et al. (2011), Science 333, 192–196,', 'https://doi.org/10.1126/science.1203223', 'doi:10.1126/science.1203223'],\n", ''),
    ]),
    ('network request', 'L05', 'network request', [
        ('assets/films/ch03.js', 'const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });',
         "const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });\n    fetch('https://example.invalid/film');"),
    ]),
    ('console error', 'L05', 'console error', [
        ('assets/films/ch03.js', 'const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });',
         "const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });\n    console.error('fault');"),
    ]),
    ('script error', 'L05', 'script error', [
        ('assets/films/ch03.js', 'function draw(ctx, t, size, theme, kit) {',
         'function draw(ctx, t, size, theme, kit) { throw new Error("fault");'),
    ]),
    ('height changes between beats', 'L05', 'the film height changes', [
        ('assets/films/ch03.js', 'const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });',
         "const text = (s, x, y, o) => kit.text(ctx, s, x, y, { px: fs, color: theme.ink, ...o });\n    ctx.canvas.style.height = (t < 20 ? 420 : 500) + 'px';"),
    ]),
    ('transcript differs', 'L05', 'the transcript differs', [
        ('assets/films/player.js', "list.append(...film.beats.map(beat => element('li', '', beat.caption)));",
         "list.append(...film.beats.map(beat => element('li', '', beat.caption + ' extra')));"),
    ]),
    ('print shows the controls', 'L05', 'print: the buttons', [
        ('assets/book.css', '.film-live,.film-stills{display:none}', '.film-stills{display:none}'),
    ]),
    ('pause key does nothing', 'L05', 'Pause does not work', [
        ('assets/films/player.js', "film.button.addEventListener('click', () => active === film ? pause(film) : play(film));",
         "film.button.addEventListener('keydown', event => event.preventDefault()); film.button.addEventListener('click', () => active === film ? pause(film) : play(film));"),
    ]),
    # A. Fitting switched off. The long L06 label must be reported as clipped at the 278 px picture.
    ('label fit disabled', 'L06', 'with a 278 px picture, L06: text \'the rates add; the shapes after 10 s do not\' is cut off', [
        ('assets/films/player.js', 'let room = limit(), guard = 0;', 'let room = Infinity, guard = 0;'),
    ]),
    # B: a stroke through a label must fail the line-on-label check.
    ('line through a label', 'L05', 'a line crosses the label', [
        ('assets/films/ch03.js', "text('slow motion: 1000× slower', pad, row, { color: theme.muted });",
         "text('slow motion: 1000× slower', pad, row, { color: theme.muted });\n    line(ctx, [[pad, row - fs * 0.35], [pad + 220, row - fs * 0.35]], theme.ink, 3);"),
    ]),
    ('plate profiles clipped', 'L32', 'plate profile curves are not drawn', [
        ('assets/films/ch16.js', 'const arrived = mix > 0.98;', 'const arrived = true;'),
    ]),
    # A stroke on the print canvas only. The live picture has no line, so only the print check can catch it.
    ('line through a print label', 'L05', 'print: a line crosses the label', [
        ('assets/films/ch03.js', "text('slow motion: 1000× slower', pad, row, { color: theme.muted });",
         "text('slow motion: 1000× slower', pad, row, { color: theme.muted });\n    if (ctx.canvas.classList.contains('film-print')) line(ctx, [[pad, row - fs * 0.35], [pad + 220, row - fs * 0.35]], theme.ink, 2);"),
    ]),
]


NA = 'n/a (target not present on this branch)'


def anchors_present(edits):
    """True when every patch anchor is in its target file on this branch."""
    for relative, old, _new in edits:
        path = ROOT / relative
        if not path.is_file():
            return False
        if old not in path.read_text(encoding='utf-8'):
            return False
    return True


def prepare(directory, edits):
    ignore = shutil.ignore_patterns('.git', '__pycache__', '*.pyc')
    shutil.copytree(ROOT, directory, ignore=ignore, dirs_exist_ok=True)
    for relative, old, new in edits:
        path = Path(directory, relative)
        text = path.read_text(encoding='utf-8')
        if old not in text:
            raise RuntimeError(f'{relative}: the fault text was not found')
        path.write_text(text.replace(old, new, 1), encoding='utf-8')


def run_one(job):
    name, film, needle, edits = job
    directory = None
    try:
        if not anchors_present(edits):
            return name, 'na', None, needle, NA
        directory = tempfile.mkdtemp(prefix='film-fault-')
        prepare(directory, edits)
        run = subprocess.run(
            [sys.executable, 'tools/check_films.py', '--phase', '2', '--skip-flash', '--only', film],
            cwd=directory, capture_output=True, text=True, timeout=1200,
        )
        output = run.stdout + '\n' + run.stderr
        status = 'caught' if run.returncode != 0 and needle in output else 'missed'
        return name, status, run.returncode, needle, output[-1500:]
    except Exception as error:
        return name, 'error', -1, needle, f'{type(error).__name__}: {error}'
    finally:
        if directory:
            shutil.rmtree(directory, ignore_errors=True)


def show(name, film, status, code):
    if status == 'na':
        print(f'  {NA}  {name} on {film}', flush=True)
    elif status == 'caught':
        print(f'  caught  {name} on {film} (exit {code})', flush=True)
    elif status == 'error':
        print(f'  error  {name} on {film} (exit {code})', flush=True)
    else:
        print(f'  MISSED  {name} on {film} (exit {code})', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workers', type=int, default=4)
    parser.add_argument('--clean', action='store_true', help='also run one unmodified copy of the phase 2 check')
    args = parser.parse_args()
    if len(FAULTS) != 30:
        raise SystemExit(f'{len(FAULTS)} faults, expected 30')
    results = {}

    def keep(name, status, code, needle, tail):
        results[name] = (status, code, needle, tail)
        if status == 'na':
            print(f'{NA}  {name}', flush=True)
        elif status == 'caught':
            print(f'caught  {name}  (exit {code})', flush=True)
        elif status == 'error':
            print(f'error  {name}  (exit {code})', flush=True)
            print(tail, flush=True)
        else:
            print(f'MISSED  {name}  (exit {code})', flush=True)
            print(tail, flush=True)

    try:
        with ProcessPoolExecutor(max_workers=args.workers) as pool:
            futures = {pool.submit(run_one, fault): fault[0] for fault in FAULTS}
            for future in as_completed(futures):
                fallback = futures[future]
                try:
                    name, status, code, needle, tail = future.result()
                except Exception as error:
                    name, status, code, needle, tail = fallback, 'error', -1, '', f'{type(error).__name__}: {error}'
                keep(name, status, code, needle, tail)
    except Exception as error:
        print(f'error  pool  (exit -1)', flush=True)
        print(f'{type(error).__name__}: {error}', flush=True)
    for name, film, needle, edits in FAULTS:
        if name not in results:
            results[name] = ('error', -1, needle, 'the pool stopped before this fault finished')
    applicable = [name for name, film, needle, edits in FAULTS if results[name][0] != 'na']
    caught = [name for name in applicable if results[name][0] == 'caught']
    missed = [name for name in applicable if name not in caught]
    print('Fault suite:', flush=True)
    for name, film, needle, edits in FAULTS:
        status, code, needle, tail = results[name]
        show(name, film, status, code)
    print(f'caught {len(caught)}/{len(applicable)} applicable, {len(FAULTS) - len(applicable)} n/a', flush=True)
    clean = 0
    if args.clean:
        directory = tempfile.mkdtemp(prefix='film-clean-')
        try:
            prepare(directory, [])
            run = subprocess.run(
                [sys.executable, 'tools/check_films.py', '--phase', '2', '--skip-flash'],
                cwd=directory, capture_output=True, text=True, timeout=3600,
            )
            clean = run.returncode
            print(run.stdout[-2000:], flush=True)
            print(f'CLEAN exit {clean}', flush=True)
        except Exception as error:
            clean = 1
            print(f'CLEAN error {type(error).__name__}: {error}', flush=True)
        finally:
            shutil.rmtree(directory, ignore_errors=True)
    if not applicable or missed or (args.clean and clean != 0):
        print('Missed:', ', '.join(missed) or ('no applicable faults' if not applicable else 'clean copy'), flush=True)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
