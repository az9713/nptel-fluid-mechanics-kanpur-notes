# Fluid Mechanics — a textbook rewrite

**[Read the live textbook](https://az9713.github.io/nptel-fluid-mechanics-kanpur-notes/)**

[![Preview of the live fluid mechanics textbook](assets/site-preview.png)](https://az9713.github.io/nptel-fluid-mechanics-kanpur-notes/)

This project is an independent rewrite and expansion of the course materials
for Prof. Sanjay Mittal's NPTEL IIT Kanpur
[Fluid Mechanics](https://nptel.ac.in/courses/101104808).
The **[YouTube playlist](https://www.youtube.com/playlist?list=PLFW6lRTa1g81Aty79boPFJpzOpGd6Nlh2)
serves as the spine**: it sets the topic sequence and provides timestamped
anchors for the exposition.

Around that spine, the project develops original explanations, definitions,
derivations, diagrams, runnable Python examples, and fully worked problems.
Inspected primary research extends and checks the lecture material. Source
maps distinguish lecture content, research evidence, and original teaching
constructions; empirical observations and synthetic examples carry separate
labels.

All **33 numbered lectures** are covered in **17 chronological topic chapters**,
with **102 worked chapter problems** and **two numerical-lab studies**.
Seven lectures are split into two parts, giving **40 recordings**, each assigned
once in the chapter source records. Publisher-provided caption pairs are retained
outside this repository. The source videos were intentionally deleted; retained
captions and selected frames support the recorded editorial evidence. Current
full-media verification or new playback is not claimed.

The reader includes searchable chapter navigation, local MathJax, light/dark
themes, adjustable text size, expandable solutions, printing with solutions,
and a numerical laboratory with downloadable Python code. Rendering assets are
bundled, so a downloaded copy also works offline.

Explore the [source map](https://az9713.github.io/nptel-fluid-mechanics-kanpur-notes/source-map.html),
[primary references](https://az9713.github.io/nptel-fluid-mechanics-kanpur-notes/references.html),
and [numerical lab](https://az9713.github.io/nptel-fluid-mechanics-kanpur-notes/numerical-lab.html).
The preview above opens the live GitHub Pages edition, served from `index.html`.

## Run locally

Open `index.html` after downloading the repository. To rebuild and check it:

```sh
python tools/build_book.py
python tools/validate_books.py --browser
python numerical_lab.py
python tools/audit_numerical_lab.py
python tools/check_chapter_code.py
```

The rebuild, downloadable numerical laboratory, and numerical audit use Python's
standard library. Browser checks require Python Playwright and an installed
supported browser. Some chapter listings require NumPy; their imports are
shown with the examples.

## Evidence and scope

Independent chapter review accepted all 17 chapters. Independent supporting-material
review accepted the learning route and numerical laboratory with zero blocking
findings. All 17 Python listings passed actual isolated execution and matched
their displayed output. The laboratory checks prescribed-field finite-volume
continuity and exact laminar-pipe quadrature and wall-force closure, including
refinement and deliberate sign-error probes. These are constructed-model
implementation checks, not real-flow validation.

Offline desktop/mobile reader checks passed. The assembled-book acceptance and
metadata audits passed with 14 nonblocking warnings for additional revision fields;
this does not assert a new independent whole-book mathematical review.
An isolated, source-free Git export rebuilt all 22 HTML files byte-for-byte and
passed all executable checks and 43 offline page-and-viewport checks. Live
publication checks passed for served-file integrity, desktop/mobile reader
controls, and the GitHub-rendered preview linking to the live book.

The [workflow](WORKFLOW.md), [source record](source-validation-summary.json),
[editorial record](editorial-review-summary.json), [course review](course-review.json),
[code checks](chapter-code-validation.json), [reader checks](reader-validation.json),
[clean-export checks](source-free-validation.json), and
[package checks](package-validation.json) retain the evidence and its limits.
Full audiovisual review and human accessibility certification are not claimed.
The [publication check](publication-validation.json) records the scope and outcome
of served-file, live reader, and README-preview checks.

Public files contain the rewritten textbook, supporting code, source citations,
and curated verification records. Raw recordings, transcripts, downloaded
papers, acquisition logs, and private editorial records remain outside this
repository. Published instructor and research-author names are retained for
source attribution.

## How this was built: the Grok Bot team

The films in this repo were built by a small team of Grok Bot agents working for the repo's owner. No agent merges anything; every merge, and every push to `main`, needs the owner's explicit yes. Passing tests is not approval to merge.

### The team

- **Devin Development: senior developer.** Owns architecture, implementation, reviews and shipping, and does the repo work through Cursor cloud agents. Fixes wrong contracts by hand (schemas, registration, human-in-the-loop steps). Also covers backend work (APIs, auth, databases) and wraps APIs into Cursor and agent plugins (an MCP server plus skills). On Dec 15, 2026, Devin landed 36 fix commits, all pushed to GitHub: 15 on PR #3, 11 on PR #4 and 10 on PR #5. PR #2 got none, because its fixes went into PR #4.
- **Rex Research: proposals.** Turns primary sources into ranked shortlists: brand-new interactive rigs, and upgrades that make existing films playable.
- **Tess Tester: QA.** Verifies a film only once the whole animation is finished, never work in progress. Her findings authorize Devin to start fixing them.

### The self-driving loop

![The Grok Bot self-driving loop: Rex proposes, Devin implements, Tess verifies, with checklist gates and a 3-round stall limit](docs/grokbot-loop.svg)

1. **Rex proposes.** Rex writes a ranked shortlist.
2. **Devin implements.** Devin builds the work and opens a pull request.
3. **Tess verifies.** Tess tests the finished films in the pull request and reports what fails.
4. **Devin fixes.** The fixes go in a new, second pull request branched from the tested one. Later rounds update that second pull request. Fixes never go into a merge of the first pull request, and never onto `main`.
5. **Tess retests.** Devin sends the fix pull request straight back to Tess, without asking the owner.

The loop repeats until every issue passes. **Stall limit:** if the same issues are still unresolved after 3 fix-and-retest rounds, the loop stops. Devin then escalates to the owner with the blocking details: what fails, what was tried each round, and where the evidence is.

### Missed-issue check and handoff checklist

- **Missed-issue check.** Before sending a pull request to Tess, the developer goes through every item in the prior test report. Each item is marked verified as addressed, or deferred with a written reason.
- **Live evidence.** The developer runs the films live and attaches evidence: screenshots, logs or a short recording. A cloud agent's summary alone is never enough.
- **Missed issues get a written explanation.** If a fix pull request misses a known issue from the prior report, the developer explains in writing why it was missed and what changes so it won't happen again, before the next round starts.
- **Every handoff carries a checklist.** Every bot runs a verified checklist before handing work downstream or declaring a round done. The developer's checklist covers every item in the prior test report. Tess's checklist covers every item in her test plan and every claimed fix, each marked pass, fail or not tested, with evidence.
- **No checklist, no review.** A handoff without its checklist is sent back unreviewed.

### Status (Dec 15, 2026, 5:40 PM PT)

The project is **paused**. All 38 films are built and pushed, in four open, unmerged pull requests:

- **#5:** Phase 2 fixes, 16 films.
- **#3:** batch A, chapters 1–7, 9 films.
- **#2:** batch B, chapters 8–17, 11 films.
- **#4:** fixes for batch B.

**Still open:**
- Tess's round 2 retest of #5.
- Tess's tests of #3 and #4.
- The owner's merge decision, in this order: #5, #3, #2, #4, then `films/phase2` into `main`.
