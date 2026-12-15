# How this was built

This note describes how the explainer films in this repository were planned, written and checked, and what the tools used for it can do. It covers the pilot (films L05 and L22) and Phase 2 (16 films on abstract concepts). The plan for all 38 films is in [ANIMATION_PLAN.md](../ANIMATION_PLAN.md).

## Who did the work

**Grok Bot** is a team of AI agents. Two of them worked on the films:

- **Devin Development**, the developer agent. It read the plan, split the work into briefs, drove the coding sessions, reviewed their output, ran the checks and prepared the handoff.
- **Tess Tester**, the QA agent. It tested the films independently, end to end, from a copy of the repository. It proposed the stricter flash-check method now used by the checker, and it retested each fix against the developer's handoff checklist.

The coding itself was done by **Claude Code**, run on the user's own computer and signed in with the user's Claude plan. The model was Opus, the default set in the user's Claude Code settings.

The user set the goals and the limits, accepted the pilot films, chose the design decisions, and is the only one who approves a merge.

## How the coding was organised

1. **A shared brief.** The developer wrote one common brief for the whole phase. It named the plan sections to follow, the film rules, the git rules (stage files by explicit path, never commit files that the validators rewrite, no push or merge) and the evidence to produce. Each part of the work had its own short brief that was joined to the common brief.
2. **A session driver.** A small script ran the Claude Code sessions one after another in non-interactive mode. It logged the start and end of each session, and it marked a session done only when it exited with code 0, so an interrupted run could continue with the next unfinished session. A progress file, kept outside the repository, passed notes, open items and check results from one session to the next.
3. **Parallel work inside a session.** Inside a session, Claude Code started local subagents that built films for different chapters at the same time from one shared agent brief. The lead session then merged their checker additions, ran the real checks and committed.
4. **One commit per film or chapter batch.** Films were committed by chapter, for example "Films L03 and X03 in chapter 2". Checker changes, number checks and small fixes each got their own commit. Nothing was pushed or merged during the build.

The four sessions of Phase 2 were: setup, the checker and chapters 2 to 4; chapters 10, 12, 13 and 14, with the flash fix for L22; chapters 15 and 16 and the full check; and final verification, evidence and the handoff checklist.

## How a film works

- Each film is JavaScript that draws on an HTML canvas element inside its chapter page. There is no video file in the repository. The films work offline from file URLs, with no network requests.
- A chapter film file (for example assets/films/ch13.js) holds the storyboard data: beats with times, captions, the evidence label and the numbers. Its draw function depends only on the film time, so two draws at the same time give the same picture.
- assets/films/player.js inserts each film into its planned section when the page loads. It shows the caption under the picture, a transcript below, and the evidence label (Exact, Computed, Constructed or Illustration) on the picture for the whole film.
- Player rules:
  - A film plays by itself once, muted, and only while at least 60% of the picture and the whole controls row are in view. It pauses when either leaves view.
  - The controls, Play/Pause and Replay, sit below the picture and never cover it.
  - Only one film plays at a time. A film stops on its final picture.
  - With reduced motion, the film does not start and shows one still per beat. Print shows the final still and the transcript.
  - The player follows the page theme and text size, works with the keyboard, and keeps drawn text at 12 px or larger.
- The player offers a small test interface, window.FluidFilms, with list(), seek(id, t), play, pause and state(id). The checks and the evidence capture use it to go to any film time.
- tools/build_book.py adds the film scripts to the chapter pages. The chapter text itself is unchanged: all 17 chapter body digests match main.

## How the films were verified

**The film checker, tools/check_films.py.** It opens all 17 chapters from file URLs with the network blocked, at 1280 px and 390 px. The options --phase pilot, --phase 2 and --phase all choose the expected film set; --phase 2 expects the pilot and the 16 Phase 2 films, and --phase all expects all 38. --only checks a few films for a partial run. The checker confirms:

- each film is in its planned section;
- the chapter body digests are unchanged;
- at the middle of each beat, the caption and numbers match the plan;
- captions stay within 2.5 words per second;
- two draws at the same time are identical;
- there is no raw TeX, no horizontal overflow and no script error;
- the keyboard controls work and only one film plays at a time;
- reduced motion and print behave as planned;
- the label is visible and drawn text is at least 12 px.

**Number checks.** For each film, the checker recomputes the shown numbers with a second method, such as a different numerical scheme or a substitution into the governing equations.

**The other repository checks.** tools/validate_books.py (static and with --browser), tools/check_chapter_code.py and .github/scripts/check_math_layout.py were run as well.

**The flash-safety test.** The checker measures flashing on exact frames drawn by seeking the canvas, at 25 and 60 frames per second, never on compressed video, because video encoding adds noise. It uses the method the QA agent proposed, based on the WCAG general flash rule:

- A pixel changes when its relative luminance changes by at least 0.10 and the darker state is below 0.80.
- A pixel counts as flashing when it has more than 3 such flashes in any one second.
- The result is the largest fraction of flashing pixels in the worst 341x256 window. The limit is 25%.

It runs for every film at 1280 and 390 px, in light and dark mode. In the pilot retest, L22 at 1280 px in light mode failed at 27.7% (25 fps), caused by the eddy lines of beat 6. Those lines were made thinner, and nothing else in the accepted film changed. Before the fix, the same measure gave 28.50% at 25 fps and 28.82% at 60 fps. After it, L22 reached 18.51% at 25 fps and 17.78% at 60 fps (1280 px, light). Across all 18 built films, widths, themes and both frame rates, the worst result is that 18.51%. The next highest are L22 at 1280 px in dark mode (15.01%) and L28 at 1280 px in light mode at 60 fps (15.08%).

**The checker fault test.** A script, break_checker, makes copies of the repository and breaks one thing in each, such as a wrong caption, a missing label, a draw that is not deterministic, a film moved out of its section, or text below 12 px. The Phase 2 run used 26 faults and 1 clean copy. Every fault made the checker fail (exit 1), and the clean copy passed (exit 0).

**Results on the final Phase 2 commit.** validate_books (static and browser), check_chapter_code (17 of 17), check_math_layout (34 checks), check_films --phase 2 and check_films --phase pilot all passed. check_films --phase all fails as expected, and lists only the 20 films of the later phases.

**Live evidence.** Screenshots were taken at the middle of every beat of each new film, at 1280 and 390 px, in light and dark mode, plus reduced-motion and print stills. Each new film also has a real-time recording of playback at 1280 px. All captures come from a headless browser.

## The QA loop

1. The developer finishes a complete piece of work, such as the pilot or a whole phase, and writes a handoff checklist. The checklist marks every item from the plan and from the previous test report as verified, with an evidence path, or deferred, with a reason.
2. The QA agent, Tess Tester, tests independently on a copy, end to end. It checks loading, autoplay, keyboard use, themes, text size, reduced motion, print, captions and numbers, and the check scripts. It reports each item as pass, fail or not tested, with evidence.
3. Findings go back to the developer as authorization to fix them. Fixes go into the same working branch, and the QA agent retests them against the checklist.
4. In the pilot retest, the QA agent found that the earlier flash figure came from compressed video, and proposed the seek-rendered flash-frequency check. That check is now part of tools/check_films.py.
5. Some items stay with the user: watching each film once and answering its question, and the scientific review of content that is not in the notes. No merge happens without the user's approval.

## Phase 3

The remaining 20 films are the 17 films of Phase 3 and the cylinder-wake film L01. They move to Cursor cloud agents, which work from this GitHub branch, with one pull request per batch. Each batch goes through the same checks and the same independent QA before the user decides on a merge.

### Batch A, chapters 1 to 7

This batch was built by a Cursor cloud agent orchestrated by Grok Bot. It adds nine films: L01 and L02 in chapter 1, L04 in chapter 2, L09 and L10 in chapter 5, L11 and L12 in chapter 6, and L13 and L14 in chapter 7. Chapter body text is unchanged. Only the film script tags in the page head differ, and chapter 2 already had its script tag.

Two shared changes came from Phase 2 testing.

- Labels are fitted in `assets/films/player.js`. The shared text helper measures each string and, when it is wider than the picture minus padding, scales it down toward 12 px. If it is still more than 8 percent over and the string has a space, it wraps once, at the split whose wider line is shorter, and only when both lines fit. A single line that is only slightly over is tightened with letter spacing, never past 0.8 px. Text that already fits is left as it was. A label that would cover the evidence badge, or another opaque label, is shifted just clear of that box.
- `tools/check_films.py` now compares the pixels inside each recorded label box on a frame drawn without text. A box whose interior is not a flat colour is a line through the label. For these nine films that fails the run. For the earlier films it is printed and does not change the exit code. Those films are not relaid out in this batch. The nine new films keep labels off the drawing or on an opaque plate.

Checks on the finished tree:

- `tools/check_films.py --phase 3` with the normal font, including the flash test at 25 and at 60 fps, passed for every film of the pilot, Phase 2 and this batch. The worst 341×256 window was under the 20 percent target. The highest new-film figure is L04 at 0.36 percent. The highest of the earlier films is L22 at 16.93 percent.
- The same run with the picture font forced to DejaVu Sans, at 1280 px, at 390 px and at the 278 px picture, including large text, also passed. The long L06 label wraps instead of leaving the picture.
- `tools/validate_books.py` passed static and browser checks. `tools/check_chapter_code.py` passed. `.github/scripts/check_math_layout.py` passed its 34 desktop and mobile checks.

On the normal font the line check flags these earlier films, which this batch does not change: L05, L07, L08, L22, L25, L26, L27, L28, L29, L31, L32, X03, X05 and X26. With DejaVu Sans it also flags X32. None of L01, L02, L04, L09, L10, L11, L12, L13 or L14 is flagged.

Open item: the L01 pictures are not a Navier-Stokes solution, and the growth rate on screen is illustrative film timing, not a measured eigenvalue. The evidence label is Illustration. Real solver values would be needed to restore Computed. Strouhal numbers, Re 2000 and Re 10,000 are not shown. The nine critical Reynolds numbers are quoted from chapter 1, which quotes arXiv:2509.07192 Table 5. That preprint was not opened for this film.
