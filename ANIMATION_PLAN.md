# Plan: explainer films for the NPTEL IIT Kanpur fluid mechanics notes

Date: 2026-12-14. This version replaces the plan for interactive animations.
Source: `az9713/nptel-fluid-mechanics-kanpur-notes`, chapter files as in commit `726ee00`.
Status: plan only. No film is built.

## 1. Result

- The plan has **38 films**: 33 primary films (one for each numbered lecture) and 5 extra films.
- Each of the 17 chapters has at least one film. Section 6 maps each film to its chapter, lecture timestamp and section.
- Each film plays from start to end without input. It has no slider, no quiz and no experiment.
- Section 7 gives a storyboard for each film: beats, picture, captions and length.
- The model film, "How turbulence starts in a pipe", is film L22. It is the pilot.

### The three earlier decisions

| Earlier decision | Result now |
|---|---|
| 1. How do figures enter the chapters? | Same recommendation: a script inserts each film at page load. The 17 reviewed chapter bodies do not change. An edit to a body changes its digest, and its recorded review must then be repeated. |
| 2. What represents pipe transition? | Closed. The turbulence film takes the Lecture 22 place, at chapter 11 `#transition`. The entrance-flow film stays as a short extra (X22). The earlier objection was to a dye line that breaks at one fixed Reynolds number. The film shows the causes and the disturbance, so the objection does not apply. |
| 3. Is the cylinder wake computed live? | Closed. Use precomputed frames. A film has no input, so a live solver gives no benefit. The test solver also needed more than 3 minutes for each 24,000-step run. |

### Decisions that are open now

| # | Decision | Recommendation | Alternative |
|---|---|---|---|
| A | Code-drawn films or MP4 files? | Code-drawn (section 3). | MP4 files, made from the same code. |
| B | How does a film start? | It plays one time, without sound, when it comes into view. The Play/Pause and Replay buttons are below the picture and never cover it. A film plays by itself only while its Pause button is in view. | The reader clicks Play. |
| C | Is there a voice? | No. Use captions first. Add a voice later if the pilot needs it. | Record or generate narration for 38 films. |
| D | How real is the turbulence picture in L22? | A drawn illustration that obeys measured facts. The film shows the label "Illustration". | A three-dimensional simulation, computed offline. Use this if the pilot picture does not look like turbulence to the reviewer. |

## 2. What "film" means here

1. **Length:** 35 to 110 seconds.
2. **One question:** the first beat shows the problem. The last beat gives the answer.
3. **Controls:** Play/Pause and Replay only.
4. **Captions:** one caption for each beat, below the picture, as page text. The caption can contain MathJax formulas. Limit: 2.5 words for each second.
5. **Transcript:** all captions of the film are in a text list below it. A reader who cannot see or play the film gets the same explanation.
6. **Cause before effect:** the picture shows the cause first. Then it shows the change.
7. **Honest label:** one evidence label is always visible on the picture.

| Label | Meaning |
|---|---|
| Exact | The motion evaluates a closed formula. If the formula is not in the chapter, the film shows its source. |
| Computed | A numerical method solves the stated equation before or during the film. |
| Correlation | The values come from an empirical formula. |
| Constructed | The values or the profile are chosen for teaching. They are not data. |
| Illustration | The motion is drawn by hand-made rules. Its sizes, speeds and limits agree with cited measurements. |

## 3. Recommendation: code-drawn films

**Use films that the browser draws from code. Do not use MP4 files in the notes.**

I made one 10-second test scene (900 moving particles, one moving line, 1280×720, 30 frames per second) in both forms.

| Point | Code-drawn | MP4 or WebM |
|---|---|---|
| Size | The test scene is less than 1 kB of code. | 3.24 MB (MP4) and 3.17 MB (WebM) for 10 s. At that rate, all 2117 s of film need about 0.69 GB. This is a high estimate, because 900 independent particles compress badly. Simpler pictures need less. |
| Phone | The figure is 278 px wide in a 390 px window. Code can draw larger labels and a different layout. | A 1280 px picture becomes 278 px. A 28 px label becomes about 6 px. |
| Theme | Follows the light or dark theme and the text-size button. | Fixed colours. |
| Correction | Change one line. Git shows the difference. | Make the file again. Git keeps every old copy. |
| Check | A test can go to any time and read the numbers. | A test can examine pixels only. |
| Same motion on each device | Yes, because each frame depends only on the film time. A slow device drops frames. | Yes. |
| Use outside the notes | Needs an export. | Ready for YouTube or slides. |
| Load on the computer | 2.4 ms for each frame in the test on this PC. A phone was not measured. | Low. |

The MP4 form wins in two rows: use outside the notes, and load on the computer. The export gives the first one later:
each film is a function `draw(t)`, so a script can step through the frames and send them to `ffmpeg`. The test did this in 35 s for 10 s of film, in both video formats together. Do not store exported files in the repository.

**Two films need stored data.** L01 stores wake frames. L22 stores data only if decision D changes. Put the data in classic scripts, because `fetch()` fails from `file://`. Proposed limit: 2 MB for each film.

## 4. Files

| File | Change |
|---|---|
| `assets/films/player.js` | New. It inserts each film, runs the clock, and shows the captions, transcript, label and two buttons. |
| `assets/films/ch01.js` to `ch17.js` | New. Each file holds the storyboard data and the `draw(t)` functions of one chapter. |
| `assets/films/wake-data.js` | New. The stored frames for L01. |
| `assets/book.css` | Add the `.film` rules. |
| `tools/build_book.py`, `page()` | For chapter pages only, put the film scripts before the MathJax script: the chapter file first, then `player.js`. Chapter 1 also needs the wake data. |
| `tools/build_book.py`, `install_assets()` | Add the new files to the `required` tuple. |
| `tools/check_films.py` | New. The Playwright check in section 8. |
| `.github/workflows/publish.yml` | Add one step for that check. |

Earlier tests on a scratch copy of chapter 3 gave these limits:

- A script that loads before MathJax works: captions were typeset, the body digest did not change, and the page had no overflow.
- A script that loads after MathJax leaves raw TeX in the captions.
- ES modules and `fetch()` fail from `file://`. Use classic scripts. Do not use a CDN.
- Insert all films immediately when `player.js` runs. Do not add `<h2>` or `<details>` elements, because existing page features act on them.

`publication-validation.json` holds whole-file digests of the chapter pages, the builder and `book.css`. Make that record again after publication.

## 5. Player rules

1. Reserve the picture height at load, so that the text does not move.
2. Start a film when 60% of the picture and all of the button row below it are visible. Pause it when either one leaves the view. Play only one film at a time. On a window that is too short for both, the reader clicks Play.
3. When the system requests reduced motion, do not start the film. Show one still picture for each beat with its caption.
4. In print, show the final still picture and the transcript. Hide the buttons.
5. Read the theme colours from the CSS variables. Draw again when the theme or text size changes.
6. Do not use colour as the only difference. Add a label or a line style.
7. Design for 278 px width first. The smallest label is 12 px at every width.
8. Do not use rapid flashes. Change the scene with a slow fade or a continuous motion.

## 6. Map

"Tag" is the lecture tag and timestamp in the section heading. A dash means that the heading has no tag.
Effort: S is one formula and one scene. M is several scenes or a small solver. L needs stored data or a special drawing method.

<!-- MAP-START -->
| ID | Ch | Tag | Section | Section heading | Film | Equations | Label | Seconds | Effort |
|---|---|---|---|---|---|---|---|---|---|
| L01 | 1 | L1 19:37 | `#cylinder` | Flow past a cylinder: the Reynolds number and what the flow does | Why a steady wake starts to swing | 1.1 | Illustration | 62 | L |
| L02 | 1 | L2 30:10 | `#startup` | How fast the plate drags the fluid: a diffusion equation | How motion spreads from a moving plate | 1.11, 1.12 | Exact | 47 | S |
| L03 | 2 | L3 37:20 | `#symmetry` | The stress tensor is symmetric | Why shear stresses come in equal pairs | 2.7 | Exact | 50 | S |
| X03 | 2 | - | `#cauchy` | The traction on an arbitrary plane | One point, many cuts | 2.6 | Exact | 58 | M |
| L04 | 2 | L4 0:14 | `#pascal` | Pressure in a fluid at rest is the same in all directions | Why pressure has no direction | 2.8 | Exact | 46 | S |
| L05 | 3 | L5 7:30 | `#material-derivative` | The material derivative | Steady flow that accelerates | 3.3, 3.4, 3.5 | Exact | 68 | M |
| X05 | 3 | L5 44:30 | `#wind-shift` | A flow in which the three lines differ | Three lines from one smoke source | 3.17, 3.18 | Exact | 62 | M |
| L06 | 3 | L6B 0:17 | `#split` | The velocity gradient splits into a strain rate and a rotation | Shear is strain plus rotation | 3.32 to 3.38 | Exact | 66 | M |
| L07 | 4 | L7 15:46 | `#ports` | The accumulation balance for a control volume with ports | Follow the fluid or watch the box | 4.3, 4.4, 4.5 | Exact | 70 | M |
| L08 | 4 | L8B 14:50 | `#special` | Steady, incompressible and divergence-free flow | Steady is not the same as incompressible | 4.17, 4.18 | Exact | 66 | M |
| L09 | 5 | L9 18:42 | `#vane` | A jet turned through 60 degrees | Where the force on a vane comes from | 5.7, 5.8 | Exact | 50 | S |
| L10 | 5 | L10 3:13 | `#element` | Differential momentum from opposing face stresses | Only differences of stress move fluid | 5.11, 5.12 | Exact | 50 | S |
| L11 | 6 | L11 30:51 | `#cylindrical-momentum` | Turning basis vectors, material acceleration and viscous force | The extra terms in round coordinates | 6.13 to 6.18 | Exact | 52 | S |
| L12 | 6 | L12 18:52 | `#flat-interface` | The flat-interface reduction and a two-layer check | Two liquids that share one stress | 6.25, 6.26, 6.27 | Exact | 48 | S |
| L13 | 7 | L13 23:48 | `#combined` | Combined flow: favourable and adverse pressure gradients | When the flow near the wall goes backward | none tagged | Exact | 60 | S |
| L14 | 7 | L14 36:10 | `#pipe-flow-rate` | Mean velocity, flow rate and the fourth-power law | The power of a wider pipe | 7.21, 7.22 | Exact | 52 | M |
| L15 | 8 | L15 36:32 | `#enthalpy` | Pressure work and the appearance of enthalpy | The hidden work of pushing fluid in | 8.6, 8.7 | Exact | 64 | M |
| L16 | 8 | L16 8:07 | `#profiles` | What a mean speed misses | Why the mean speed hides energy | 8.11, 8.12 | Exact | 46 | S |
| L17 | 8 | L17 0:29 | `#fan` | A ducted fan: power, speed and suction | What a fan gives to the air | 8.18 | Exact | 45 | S |
| L18 | 9 | L18A 15:13 | `#venturi` | The Venturi meter: turning pressure into flow | Where the pressure goes in a Venturi | 9.9 | Exact | 50 | S |
| L19 | 10 | L19 13:16 | `#repeating` | Constructing groups and choosing their normalization | How units choose the groups | 10.5 | Constructed | 54 | M |
| L20 | 10 | L20 35:43 | `#similarity` | Geometric, kinematic and dynamic similarity | When a small model agrees with the large flow | 10.11 | Exact | 56 | M |
| L21 | 10 | L21B 16:45 | `#incomplete` | Incomplete similarity and the evidence needed for extrapolation | The danger beyond the test range | 10.19 | Constructed | 46 | S |
| L22 | 11 | L22 22:50 | `#transition` | Transition depends on disturbances | How turbulence starts in a pipe | none tagged | Illustration | 110 | L |
| X22 | 11 | L22 12:24 | `#entrance` | Entrance length is part of the model | How a pipe flow takes its shape | 11.2, 11.3 | Computed | 44 | M |
| L23 | 11 | L23B 0:13 | `#reservoirs` | The two-reservoir calculation | Follow the energy from tank to tank | 11.12 | Correlation | 52 | M |
| L24 | 12 | L24 29:42 | `#sphere-field` | The sphere field: coordinates, construction and checks | A small sphere moves the fluid far away | 12.6 | Exact | 50 | M |
| L25 | 12 | L25 16:23 | `#inner-outer` | A thin layer reconciles the wall with the outer flow | The thin layer that viscosity keeps | none tagged | Computed | 50 | S |
| L26 | 13 | L26 6:08 | `#rotation` | Local rotation is different from streamline curvature | Going around is not the same as spinning | 13.3, 13.4 | Exact | 52 | S |
| X26 | 13 | L26 38:40 | `#kelvin` | Why initially irrotational fluid can stay irrotational | A loop that keeps its circulation | 13.7 | Computed | 54 | M |
| L27 | 13 | L27 24:41 | `#orthogonality` | Orthogonal level curves and a consistent complex convention | Two sets of curves that cross squarely | 13.19, 13.20 | Exact | 54 | M |
| L28 | 14 | L28 45:15 | `#vortex` | A free vortex and circulation around a hole | What a loop measures around a point | 14.9 | Exact | 54 | M |
| L29 | 14 | L29 28:06 | `#doublet-limit` | The source–sink limit at fixed moment | How a source and a sink make a doublet | 14.16, 14.17, 14.18 | Exact | 48 | S |
| L30 | 15 | L30A 24:19 | `#pressure` | Surface pressure and the favourable and adverse gradients | The cylinder that feels no drag | 15.4, 15.5 | Exact | 58 | S |
| L31 | 15 | L31 13:46 | `#stagnation` | Stagnation points merge and then move off the surface | How circulation makes lift | 15.10, 15.11 | Exact | 62 | M |
| L32 | 16 | L32A 36:58 | `#similarity` | A flat plate: derive the similarity problem | One curve for the whole boundary layer | 16.6, 16.7 | Computed | 62 | M |
| X32 | 16 | L32B 13:49 | `#separation` | Adverse pressure gradients and the onset of reverse flow | How a boundary layer leaves the wall | 16.15 | Constructed | 50 | S |
| L33 | 17 | L33 51:13 | `#trajectory` | Force histories, flight time, and the required deflection | Why an early push moves the ball more | 17.6, 17.7 | Constructed | 49 | S |
<!-- MAP-END -->

Total film time: 2117 s, or about 35 minutes. The mean length is 56 s.

### Coverage

| Chapter | IDs | Chapter | IDs |
|---|---|---|---|
| 1 | L01, L02 | 10 | L19, L20, L21 |
| 2 | L03, X03, L04 | 11 | L22, X22, L23 |
| 3 | L05, X05, L06 | 12 | L24, L25 |
| 4 | L07, L08 | 13 | L26, X26, L27 |
| 5 | L09, L10 | 14 | L28, L29 |
| 6 | L11, L12 | 15 | L30, L31 |
| 7 | L13, L14 | 16 | L32, X32 |
| 8 | L15, L16, L17 | 17 | L33 |
| 9 | L18 | | |

Seven lectures have two recordings: 6, 8, 18, 21, 23, 30 and 32. Each of these lectures has a film.
Recordings 6A, 8A, 18B, 21A, 23A and 30B do not have their own film.

## 7. Storyboards

"Time" is in seconds. "Numbers" lists the values that the film must show or obey. "Derived" means that this plan calculated the value.
Films are in chapter order. L22 is the model for the others.

### Chapter 1

#### L01. Why a steady wake starts to swing

Place: chapter 1, `#cylinder`, lecture tag L1 19:37. Length: 62 s. Label: Illustration.

**Question:** Why does a smooth steady stream make a wake that swings from side to side?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | Flow from the left meets a cylinder. Dye shows the streamlines. The label shows Re = 20. | At Re 20, two small eddies sit behind the cylinder. Nothing changes with time. |
| 10-22 | The film changes to Re = 26. The eddies are longer. A small push moves the wake. The wake returns. | At Re 26 the eddies are longer. A small push dies out, and the flow is steady again. |
| 22-34 | A band on an Re line shows "about 40 to 47". The marker goes through the band. | Above about 40 to 47, the steady wake cannot recover from a small push. |
| 34-50 | Re = 60. The same push grows. The wake starts to swing. Eddies leave from alternate sides. | At Re 60 the same push grows. Eddies now leave the two sides in turn. |
| 50-62 | Re = 100. Eddies of two rotation directions make a regular street. A velocity trace makes a regular wave. | At Re 100 the incoming stream is still steady. The wake makes its own rhythm. |

**Numbers:** Test-solver values: St 0.1517 at Re 60 and 0.1778 at Re 100. Do not show them until a published source agrees. The test did not include Re 26 or the push. At Re 60 and above, store the growth of the push and one full swing cycle. The film repeats the cycle. If the data exceed 2 MB, reduce the grid. Do not show Re 2000 or Re 10,000, because this two-dimensional solver does not represent them.

#### L02. How motion spreads from a moving plate

Place: chapter 1, `#startup`, lecture tag L2 30:10. Length: 47 s. Label: Exact.

**Question:** A plate starts to move. How does the fluid far from the plate start to move?

| Time | On screen | Caption |
|---|---|---|
| 0-9 | Two plates with water at rest between them. The gap is 1 mm. The lower plate starts to move. | The plate starts suddenly. Only the fluid that touches it moves at once. |
| 9-23 | Horizontal layers start one after another. The velocity profile spreads into the gap. A slow-motion clock runs. | Each layer pulls the next layer. Momentum diffuses across the gap, as heat does in a solid. |
| 23-35 | The curved profile becomes a straight line. A mark appears at the middle of the gap. | After 0.573 seconds, the middle has 99 percent of its final speed. |
| 35-47 | Water and air are side by side on the same clock. The air profile becomes straight first. | Air needs only 0.031 seconds. Its momentum diffuses faster, because its kinematic viscosity is larger. |

**Numbers:** Dimensionless time 0.4911; 0.573 s in water; 0.0313 s in air; gap 1 mm.

### Chapter 2

#### L03. Why shear stresses come in equal pairs

Place: chapter 2, `#symmetry`, lecture tag L3 37:20. Length: 50 s. Label: Exact.

**Question:** Why must T_xy equal T_yx?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A square of water. Arrows show T_xy on two faces and T_yx on the other two faces. | One pair of shear stresses turns the square left. The other pair turns it right. |
| 11-22 | T_xy becomes larger by 0.001 Pa. The square starts to turn. | Suppose the pairs differ by only one thousandth of a pascal. The square starts to turn. |
| 22-38 | The square shrinks: 1 mm, 0.1 mm, 10 micrometres. A counter shows the angular acceleration. | Make the square smaller. The torque falls with size squared, but the inertia falls with size to the fourth power. |
| 38-50 | The counter goes up without a limit. Then the two stresses become equal. The angular acceleration becomes zero. | A fluid point cannot have unlimited acceleration. So the two shear stresses must be equal. |

**Numbers:** 6.0, 602 and 6.0×10⁴ rad/s² at the three sizes.

#### X03. One point, many cuts

Place: chapter 2, `#cauchy`, no lecture tag. Length: 58 s. Label: Exact.

**Question:** How can one stress tensor give the force on every plane through a point?

| Time | On screen | Caption |
|---|---|---|
| 0-12 | A block of fluid with stresses on its faces. A vertical cut appears. The traction arrow is not normal to the cut. | Cut the fluid at one point. The other side pulls or pushes on the cut with a force per area. |
| 12-28 | The cut turns slowly. The arrow changes length and direction. It divides into a normal part and a shear part. | Turn the cut. The stress in the fluid does not change, but the traction on the cut does. |
| 28-42 | A small tetrahedron shrinks to the point. Its four face forces balance. | A shrinking tetrahedron shows why. Its three axis faces fix the force on the sloping face. |
| 42-58 | The cut turns again. A point draws a circle: normal stress across, shear stress up. | All the cuts together draw one circle. Two of them have no shear at all. |

**Numbers:** Constructed two-dimensional state: T_xx = −120, T_yy = −80, T_xy = 30 Pa. Derived: centre −100 Pa, radius 36.06 Pa, shear-free cuts at −63.94 and −136.06 Pa.

#### L04. Why pressure has no direction

Place: chapter 2, `#pascal`, lecture tag L4 0:14. Length: 46 s. Label: Exact.

**Question:** Why is the pressure at a point the same in all directions?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A wedge of still water, 1 m high. Pressure arrows push on its three faces. A weight arrow points down. | Cut a wedge from still water. The pressure on three faces must hold its weight. |
| 11-24 | The wedge shrinks to 1 mm. The weight arrow shrinks faster than the pressure arrows. | Shrink the wedge. Its weight falls with volume, faster than the face forces, which fall with area. |
| 24-36 | A bar shows the difference between two face pressures: 4905 Pa, then 4.905 Pa, then zero. | The pressure difference falls with size. At a point, it is zero. |
| 36-46 | The small wedge changes through many angles. The three arrows stay equal in length. | The angle of the wedge does not matter. Pressure in still fluid is equal in every direction. |

**Numbers:** Derived with ρ = 1000 kg/m³ and g = 9.81 m/s²: 4905 Pa at 1 m and 4.905 Pa at 1 mm.

### Chapter 3

#### L05. Steady flow that accelerates

Place: chapter 3, `#material-derivative`, lecture tag L5 7:30. Length: 68 s. Label: Exact.

**Question:** How can fluid accelerate when nothing changes with time?

| Time | On screen | Caption |
|---|---|---|
| 0-12 | Water goes through a narrowing nozzle. A fixed gauge shows a constant speed. | The flow is steady. A gauge at a fixed point always reads the same speed. |
| 12-28 | A coloured drop enters. A second gauge moves with it. Its reading climbs. | Now move with one drop. It goes to places where the water is faster. |
| 28-42 | The speed graph appears below the nozzle. The drop moves along it. The slope becomes steeper. | Its acceleration is its speed times the slope of the speed along its path. |
| 42-58 | The formula appears in two parts: local change, then change by motion. The first part shows zero. | The material derivative adds the local change and the change by motion. Here only the second part acts. |
| 58-68 | The drop leaves. Its total values appear. | In 13 milliseconds the drop goes from 1 to 16 metres per second, in a steady flow. |

**Numbers:** 0.995 to 15.915 m/s; transit 13.19 ms; exit acceleration 50661 m/s². The playback is in slow motion and the film says so.

#### X05. Three lines from one smoke source

Place: chapter 3, `#wind-shift`, lecture tag L5 44:30. Length: 62 s. Label: Exact.

**Question:** Why do a streamline, a pathline and a streakline differ?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | A chimney on a map. Wind blows to the right. Smoke puffs move in a straight line. | The wind is steady. All three lines lie on top of each other. |
| 10-20 | At 5 s the wind turns by 45 degrees. All puffs change direction together. | After five seconds the wind turns. Every puff already in the air turns with it. |
| 20-34 | The first puff leaves a permanent trail. The trail bends at (5, 0). | The pathline is the history of one puff. It bends where that puff was when the wind turned. |
| 34-48 | A curve connects all puffs at one instant. It bends at (3.54, 3.54). | The streakline joins all puffs that left the chimney. Smoke photographs show this line. |
| 48-62 | Short arrows show the wind now. A straight line follows them. All three lines are visible. | The streamline follows the wind at this instant only. Three questions give three different lines. |

**Numbers:** At t = 10 s the first puff is at (8.54, 3.54). Path bend (5, 0). Streak bend (3.54, 3.54).

#### L06. Shear is strain plus rotation

Place: chapter 3, `#split`, lecture tag L6B 0:17. Length: 66 s. Label: Exact.

**Question:** What does a simple shear flow do to a small piece of fluid?

| Time | On screen | Caption |
|---|---|---|
| 0-12 | A square of dye in a shear flow. It becomes a leaning parallelogram. | A shear flow moves the top of the square faster than the bottom. The square leans. |
| 12-26 | A second square appears. It stretches along one diagonal and shrinks along the other. It does not turn. | One part of this motion is pure strain. It stretches one diagonal and shortens the other. |
| 26-38 | A third square appears. It turns clockwise and keeps its shape. | The other part is pure rotation. It turns the square and does not change its shape. |
| 38-54 | For one instant, the strain arrows and the rotation arrows add. The sum is the shear arrow pattern. | At each instant, the two velocity patterns add up exactly to the shear. |
| 54-66 | The three squares are side by side after 10 s. Only the velocity patterns have a plus sign between them. | The rates add. The finished shapes do not, because the order of finite turns and stretches matters. |

**Numbers:** Shear 0.1 s⁻¹ for 10 s: the edge goes to (1, 1), length √2, area 1. Rotation rate −0.05 s⁻¹, vorticity −0.10 s⁻¹. Derived: the rotation copy turns 28.6° clockwise; the strain copy stretches by 1.65 along its diagonal.

### Chapter 4

#### L07. Follow the fluid or watch the box

Place: chapter 4, `#ports`, lecture tag L7 15:46. Length: 70 s. Label: Exact.

**Question:** How can a law for moving matter become a law for a fixed box?

| Time | On screen | Caption |
|---|---|---|
| 0-12 | A dashed box surrounds a tank with an inlet and an outlet. All fluid inside is coloured. | Physical laws follow matter. Colour all the matter that is in the box now. |
| 12-28 | The coloured fluid moves. A slab leaves through the outlet. An uncoloured slab enters at the inlet. | A moment later, some coloured matter is outside. New matter has entered behind it. |
| 28-44 | The slabs show length V times Δt. Three columns show storage, outflow and inflow. | So the change for the matter is the change in the box, plus outflow, minus inflow. |
| 44-58 | Δt becomes smaller. The slabs become thin. The column equation stays balanced. | Make the time step very small. The slabs become flow rates through the surface. |
| 58-70 | The tank fills. The level rises slowly. The counter shows the rise rate. | Now we can watch the box only. Inflow is larger than outflow, so the level rises. |

**Numbers:** Inlet 3 m/s through 10 cm, outlet 2 m/s through 6 cm, tank diameter 5 m: rise 9.12×10⁻⁴ m/s.

#### L08. Steady is not the same as incompressible

Place: chapter 4, `#special`, lecture tag L8B 14:50. Length: 66 s. Label: Exact.

**Question:** Do steady, uniform and incompressible mean the same thing?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | Three empty panels with three lamps each: steady, uniform, incompressible. | These three words sound alike. Three flows show that they are different. |
| 10-26 | Panel 1: gas speeds up along a channel. Marked parcels become longer and less dense. Only "steady" is on. | Here nothing changes at a fixed point. But each parcel expands as it moves. Steady, not incompressible. |
| 26-42 | Panel 2: a smooth front between a light and a dense liquid moves past a gauge. The gauge rises. Parcels keep their density. Only "incompressible" is on. | Here the gauge changes when the front passes. But no parcel changes density. Incompressible, not steady. |
| 42-56 | Panel 3: air fills a closed tank. The colour is the same everywhere and becomes stronger. Only "uniform" is on. | Here density is the same everywhere, but it grows with time. Uniform, not steady and not incompressible. |
| 56-66 | The three panels are together. A parcel in each panel shows its own density meter. | Incompressible asks one question only: does the density of each moving parcel change? |

**Numbers:** Panel 1: divergence 0.4 s⁻¹ and Dρ/Dt = −0.300 kg/(m³·s) at x = 3 m. Panel 2: 850 and 998 kg/m³. Panel 3: density ratio 2.96 in 552 s.

### Chapter 5

#### L09. Where the force on a vane comes from

Place: chapter 5, `#vane`, lecture tag L9 18:42. Length: 50 s. Label: Exact.

**Question:** A jet keeps its speed. Why does it push on the vane?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | A water jet hits a curved vane and turns through 60 degrees. The speed meter stays at 10 m/s. | The jet leaves as fast as it came. Only its direction changes. |
| 10-24 | The inlet and outlet velocity arrows move to a common point. A third arrow closes the triangle. | Momentum has a direction. The difference between the two arrows is not zero. |
| 24-38 | The third arrow becomes the force on the water. An equal and opposite arrow appears on the vane. | The vane must supply this change each second. The water pushes back with an equal force. |
| 38-50 | The film changes the turn angle from 0 to 180 degrees. The force arrow grows. | A straight jet gives no force. A jet that turns back gives the largest force. |

**Numbers:** 1 cm jet: force on the water (−3.927, +6.802) N, magnitude 7.854 N at 60°. Derived: 15.708 N at 180°.

#### L10. Only differences of stress move fluid

Place: chapter 5, `#element`, lecture tag L10 3:13. Length: 50 s. Label: Exact.

**Question:** Why does a large uniform stress not move a fluid element?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A cube of fluid. Large equal arrows push on opposite faces. The cube stays still. | Very large stresses act on this element. They are equal on opposite faces, so they cancel. |
| 11-24 | The arrow on one face becomes slightly larger. The cube starts to move. | Now the stress changes a little across the element. The small difference does not cancel. |
| 24-38 | The same happens with shear arrows on the top and bottom faces. | Shear works in the same way. A stronger pull on top than on the bottom moves the element. |
| 38-50 | The cube becomes smaller. The force and the mass shrink together. The acceleration arrow stays the same. | Net force and mass both fall with volume. The stress gradient alone sets this part of the acceleration. |

**Numbers:** Uniform stress gives a net force of exactly zero.

### Chapter 6

#### L11. The extra terms in round coordinates

Place: chapter 6, `#cylindrical-momentum`, lecture tag L11 30:51. Length: 52 s. Label: Exact.

**Question:** Why does fluid that moves at constant speed still accelerate?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A parcel goes around a circle. Its speed meter stays at 1 m/s. | This parcel moves in a circle. Its speed never changes. |
| 11-26 | Two unit arrows move with the parcel: one outward, one along the path. Both turn. | In round coordinates, the direction arrows travel with the parcel. They turn as it moves. |
| 26-40 | Two velocity arrows from near points are put tail to tail. Their difference points to the centre. | The velocity components stay the same, but the directions change. The difference points to the centre. |
| 40-52 | The term −v²/r appears next to the inward arrow. | This extra term is not a new force. It is acceleration that comes from the turning directions. |

**Numbers:** 10 rad/s at 0.1 m gives −10 m/s².

#### L12. Two liquids that share one stress

Place: chapter 6, `#flat-interface`, lecture tag L12 18:52. Length: 48 s. Label: Exact.

**Question:** What is the same on both sides of a liquid interface, and what is different?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | Two liquid layers lie between plates. One plate starts to move. Dye lines lean. | A plate pulls two layers of liquid. One is five times more viscous than the other. |
| 11-24 | The view moves to the interface. The two liquids move together there. | At the interface the liquids do not slip. They have one common speed. |
| 24-38 | Equal shear arrows appear on both sides. The dye line has a sharp bend. | They also share one stress. So the less viscous liquid must shear five times faster. |
| 38-48 | The full profile shows two straight lines with different slopes. | The stress is continuous. The velocity slope is not. |

**Numbers:** Stress 0.857143 Pa; interface speed 0.042857 m/s; slopes 42.857 and 8.571 s⁻¹.

### Chapter 7

#### L13. When the flow near the wall goes backward

Place: chapter 7, `#combined`, lecture tag L13 23:48. Length: 60 s. Label: Exact.

**Question:** How can a moving plate pull fluid forward while some fluid goes back?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | Two plates. One plate moves. The profile is a straight line. | With no pressure gradient, the plate pulls the fluid into a straight profile. |
| 10-22 | The pressure now helps. The profile bulges forward beyond the plate speed. | Add a pressure that helps. Some fluid now moves faster than the plate. |
| 22-36 | The pressure reverses slowly. The slope of the profile at the fixed wall goes to zero. | Now the pressure opposes the motion. Slow fluid near the fixed wall is the first to stop. |
| 36-50 | The profile near the fixed wall goes backward. Dye particles there change direction. | Past a limit, the plate cannot pull the wall fluid forward. That fluid reverses. |
| 50-60 | The forward and backward areas become equal. | With a stronger opposing pressure, the net flow is zero, but the fluid still moves. |

**Numbers:** Maximum 1.125U at Π = 0.5; reversal below Π = −1/4; zero net flow at Π = −0.75.

#### L14. The power of a wider pipe

Place: chapter 7, `#pipe-flow-rate`, lecture tag L14 36:10. Length: 52 s. Label: Exact.

**Question:** Why does a pipe with twice the diameter carry sixteen times the flow?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A flat disk of dye is in a pipe. It stretches into a paraboloid. | Wall fluid sticks. Centre fluid moves fastest. A flat dye disk becomes a paraboloid. |
| 11-25 | Pipes of 1, 2 and 4 mm are side by side, with the same pressure gradient. Three containers fill. | Double the diameter. The area is four times larger, and the mean speed is four times larger. |
| 25-37 | The numbers 4 × 4 = 16 appear. The containers show the flow rates. | Four times four is sixteen. This is the fourth-power law. |
| 37-52 | An 8 mm pipe appears. Its laminar value is crossed out. A lower measured-law value appears. | But the law needs laminar flow. In the 8 mm pipe, ordinary disturbances make the flow turbulent. |

**Numbers:** 0.0017, 0.028 and 0.44 L/min. At 8 mm: 7.1 L/min by the laminar formula and 2.0 L/min by the turbulent law. At 4 mm, Re is 2735, so laminar flow is possible but not certain. The transcript must say this.

### Chapter 8

#### L15. The hidden work of pushing fluid in

Place: chapter 8, `#enthalpy`, lecture tag L15 36:32. Length: 64 s. Label: Exact.

**Question:** Why does the energy equation for a flow use enthalpy?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A slug of fluid waits at the inlet of a machine. Fluid behind it pushes. | Fluid does not enter a machine by itself. The fluid behind must push it in. |
| 11-25 | The slug moves a short distance. A work counter fills: pressure times volume. | That push does work: pressure times the volume that enters. It is called flow work. |
| 25-38 | The flow-work block joins the internal-energy block. The joined block has the name "enthalpy". | The slug also carries internal energy. Put the two together and call the sum enthalpy. |
| 38-52 | Energy bars for the machine appear. The left and right sides are equal. | Now the balance is short: shaft work and heat equal the change in what the flow carries. |
| 52-64 | A second flow-work block tries to enter the balance. It is crossed out. | Do not add flow work again. Enthalpy already contains it. |

**Numbers:** Shaft 3.507 + heat 0.200 = mechanical 3.007 + remainder 0.700 kW. Error from a double count: 1000 W.

#### L16. Why the mean speed hides energy

Place: chapter 8, `#profiles`, lecture tag L16 8:07. Length: 46 s. Label: Exact.

**Question:** Two pipes have the same mean speed. Do they carry the same kinetic energy?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | Two pipes with equal flow. One profile is flat. One is a parabola. | These two pipes carry the same flow rate. Their mean speeds are equal. |
| 10-24 | Rings of fluid show v, then v², then v³. The centre of the parabola becomes tall. | Energy flow depends on speed cubed. Fast fluid at the centre counts much more. |
| 24-36 | Two bars fill: 45 W and 90 W. | The parabola carries twice the kinetic energy of the flat profile. |
| 36-46 | The parabola becomes flatter. The factor falls from 2 toward 1. | The factor alpha corrects for this. It is two for laminar pipe flow and near one for flat profiles. |

**Numbers:** 45 W and 90 W; α = 2. Derived: 1.3207 at n = 7 and 1.0464 at n = 50.

#### L17. What a fan gives to the air

Place: chapter 8, `#fan`, lecture tag L17 0:29. Length: 45 s. Label: Exact.

**Question:** Why does twice the air speed need eight times the power?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | Still air in a room. A fan in a duct starts. Air lines come from all directions. | The fan takes still air and gives it speed. Its power becomes kinetic energy. |
| 10-22 | The pressure falls along the inlet and goes up at the fan. | In front of the fan, the pressure is below atmospheric. The room air moves in. |
| 22-36 | Speed doubles. Two blocks show the cause: twice the mass, four times the energy for each kilogram. | Double the speed. Twice the mass passes each second, and each kilogram carries four times the energy. |
| 36-45 | The power bar becomes eight times higher. | Two times four is eight. The power grows with speed cubed. |

**Numbers:** 500 W gives 18.8207 m/s and −265.665 Pa. Derived: 4000 W gives 37.641 m/s.

### Chapter 9

#### L18. Where the pressure goes in a Venturi

Place: chapter 9, `#venturi`, lecture tag L18A 15:13. Length: 50 s. Label: Exact.

**Question:** Why is the pressure lowest where the flow is fastest?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | Water flows through a pipe with a narrow throat. Parcels become longer in the throat. | The same flow must pass the narrow throat. So the water there must be faster. |
| 10-24 | One parcel shows pressure arrows behind and in front. The arrow behind is larger. | To gain speed, a parcel needs a push from behind. The pressure must fall along its path. |
| 24-38 | Tubes on the pipe show the water levels. The level is lower at the throat. The total line stays flat. | Pressure head falls. Velocity head rises by the same amount. The total stays constant. |
| 38-50 | Behind the throat, the ideal level returns. A lower dashed line shows a real pipe. | After the throat, pressure returns. In a real pipe, some of it does not return. |

**Numbers:** Diameters 0.100 and 0.050 m; 15000 Pa; head fall 1.52905 m. Derived: 1.414 and 5.657 m/s. The dashed line has the label "not to scale".

### Chapter 10

#### L19. How units choose the groups

Place: chapter 10, `#repeating`, lecture tag L19 13:16. Length: 54 s. Label: Constructed.

**Question:** How can many experiments fall on one curve?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A drag experiment with many spheres, speeds and fluids. Points scatter over the plot. | Change the size, speed, density or viscosity. Each change gives a new drag value. |
| 11-27 | A block for drag shows its dimensions M L T⁻². Blocks for density M L⁻³, speed L T⁻¹ and length L join it. The units cancel one by one. | Drag has units. Combine it with density, speed and diameter until every unit cancels. |
| 27-40 | The same happens for viscosity, whose dimensions are M L⁻¹ T⁻¹. | Do the same for viscosity. Only two pure numbers are left. |
| 40-54 | The scattered points move to the new axes. They form one curve. | Plot one number against the other. The scattered points fall on one curve. |

**Numbers:** Exponents (−1, −2, −2) and (−1, −1, −1). The points are synthetic, and the plot says "synthetic".

#### L20. When a small model agrees with the large flow

Place: chapter 10, `#similarity`, lecture tag L20 35:43. Length: 56 s. Label: Exact.

**Question:** When does a small model move like the large flow?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A large and a small pattern of eddies are side by side. Dye particles start at matching points. | These two flows have the same shape. The same shape is not enough. |
| 11-26 | The same fluid and the same speed. The small pattern loses its motion in fewer turns. The particles no longer match. | With the same speed and fluid, the small eddies decay sooner. Viscosity is stronger at small size. |
| 26-40 | The small flow starts again with a higher speed. The Reynolds numbers become equal. | Now raise the speed of the small flow until the Reynolds numbers are equal. |
| 40-56 | The two clocks run at different rates. The particles match at each scaled time. | The patterns match at every step, but the small flow runs on a faster clock. |

**Numbers:** Length ratio λ_L, speed ratio λ_U, time ratio λ_L/λ_U. The flow is the decaying Taylor–Green solution. It is not in the notes and needs review.

#### L21. The danger beyond the test range

Place: chapter 10, `#incomplete`, lecture tag L21B 16:45. Length: 46 s. Label: Constructed.

**Question:** Two formulas fit the model test. Which one is correct for the full-size machine?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | Test points at low Reynolds numbers. Two curves pass through all of them. | Both curves fit every test point. The test cannot choose between them. |
| 11-24 | The view moves right to the full-size value. The curves separate. | But the real machine runs far outside the tested range. There the curves separate. |
| 24-36 | Two predicted values appear. A question mark is between them. | The predictions now differ by a factor of 1.77. More decimals in the fit do not help. |
| 36-46 | A new test point appears at a higher value. One curve misses it. | Only new evidence nearer the real conditions can decide. |

**Numbers:** 0.020800 and 0.036885. Derived: ratio 1.77. All data are synthetic, including the last point.

### Chapter 11

#### L22. How turbulence starts in a pipe

Place: chapter 11, `#transition`, lecture tag L22 22:50. Length: 110 s. Label: Illustration.

**Question:** What makes a smooth pipe flow become turbulent?

| Time | On screen | Caption |
|---|---|---|
| 0-14 | A glass pipe, as in Reynolds' 1883 experiment. A thin dye line stays straight. Arrows show the parabolic profile. Re = 250. | Osborne Reynolds put a thin line of dye into water in a glass pipe. In slow flow, the line stays straight. The flow is laminar. |
| 14-38 | Four changes, one at a time. Speed ×2: Re 500. Diameter ×2: Re 1000. Density ×1.2: Re 1200. Viscosity ÷1.5: Re 1800. The formula highlights each symbol. The dye stays straight. | More speed, diameter or density raises the Reynolds number. More viscosity lowers it. The number compares inertia with viscous damping. Here it climbs to 1800, and the dye is still straight. |
| 38-54 | Three sources appear in turn: eddies at the inlet, a rough wall, a vibrating support. Each one makes a wiggle. Each wiggle fades downstream. | Real pipes have disturbances: an unsteady inlet, a rough wall, vibration. Each one bends the dye. At this Reynolds number, these small bends die out. |
| 54-78 | Re = 1900: a strong push makes a turbulent patch, a puff. It moves with the flow and then suddenly dies. Re = 2300: a puff splits into two, then more. A scale shows 2040. | A strong push can make a puff, a short patch of turbulence. At 1900, puffs usually die before they split. At 2300, they usually split before they die. The two are equal near 2040. |
| 78-96 | Re = 4000. The view moves with the mean flow. A patch grows at both ends, a slug. The inlet disturbance continues, so slugs join and fill the pipe. The dye spreads over the full width. The mean profile becomes flatter. The friction gauge jumps. | At higher values, patches grow at both ends, join and fill the pipe. The dye mixes. The mean profile becomes flatter. For the same flow, wall friction is about 2.5 times larger. |
| 96-110 | A very smooth, quiet inlet. The Re counter stops at 12,800 ("Reynolds' quiet tank"). Then it climbs to about 100,000 ("later experiment, Pfenniger 1961"). The dye stays straight. Then one small push makes the flow turbulent. | With a very quiet inlet, flow has stayed laminar up to about 100,000. A high Reynolds number is not enough. A large enough disturbance must start turbulence. |

**Numbers:** See "Number check for L22" below.

**Number check for L22**

| Statement in the request | Result | Use in the film |
|---|---|---|
| Reynolds' 1883 dye pipe | Correct, with one caution. Chapter 7 converts his results to two values: about 12,800 for the quiet dye tank, and 2010 to 2040 for disturbed inflow. | The film uses his apparatus for the picture. It does not say that his dye line broke at 2000. |
| Re = ρUD/μ, with one change at a time | Correct. Derived start: 1000 kg/m³, 0.001 Pa·s, 0.025 m/s and 0.010 m give Re 250. The four changes give 500, 1000, 1200 and 1800. | Each change holds the other three values fixed. The density and viscosity steps are ideal, because a real change of fluid changes both. |
| Disturbances die at low Re | Correct for small disturbances. A strong push can make a puff that lives for a time at Re 1800 (Willis et al., 2008). | The caption says that "these small bends" die out. It does not say that turbulence is impossible at 1800. |
| A wiggle grows into a puff past about Re 2000 | Needs a correction. Temporary puffs occur below 2000. M. Avila et al. (2023) give about 1500 as the lowest value seen. | The film shows a puff that dies at 1900. |
| Puff splitting is faster than decay above about 2040 | Correct: 2040 ± 10 (K. Avila et al., 2011). There, the mean time for each is about 2×10⁷ D/U. A puff then travels about 2×10⁷ diameters. | The scale shows 2040 as a balance, not as a sudden switch. |
| Slugs fill the pipe | Correct at higher Re. Puffs change to slugs in the range of about 2300 to 2700 (Willis et al., 2008). | The film uses Re 4000 for the slug. |
| The profile flattens and friction jumps | Correct. Derived at Re 4000: laminar 64/Re = 0.0160; Blasius 0.3164/Re^0.25 = 0.0398. The ratio is 2.49. | The caption says "for the same flow". At a fixed pressure difference, the flow rate falls instead. |
| A quiet inlet stays laminar to about 100,000 | Hof et al. (2003) and M. Avila et al. (2023) report this value and cite Pfenniger (1961). The chapter does not adopt it as verified. | The caption says "has stayed laminar up to about". The transcript gives the source. |
| Pipe flow needs a finite disturbance | Supported. Calculations find that very small disturbances decay, at least up to Re 10⁷. In tests from 2000 to 18,000, the necessary push falls as 1/Re (Hof et al., 2003). | The last push in the film is small. The film gives no ratio, because the 1/Re tests stop at 18,000. |

**How to draw the puffs.** A puff is about 20 diameters long and moves at about the mean flow speed. Its upstream edge is sharp and its downstream edge is weak.
The fitted mean decay time at Re 1900 is about 2500 D/U. The fitted mean splitting time at Re 2300 is about 1600 D/U. Both are derived from the formulas of K. Avila et al. (2011).
These times are too long for a film in real time. Show the label "time is compressed". Show slugs only in the Re 4000 beat.

**Sources for L22**

- Reynolds (1883), as used in chapters 7 and 11 of the notes.
- K. Avila et al. (2011), *Science* 333, 192–196, [doi:10.1126/science.1203223](https://doi.org/10.1126/science.1203223).
- M. Avila, Barkley and Hof (2023), *Annual Review of Fluid Mechanics*, [doi:10.1146/annurev-fluid-120720-025957](https://doi.org/10.1146/annurev-fluid-120720-025957).
- Hof, Juel and Mullin (2003), *Physical Review Letters* 91, 244502, [doi:10.1103/PhysRevLett.91.244502](https://doi.org/10.1103/PhysRevLett.91.244502).
- Willis et al. (2008), *Phil. Trans. R. Soc. A*, [doi:10.1098/rsta.2008.0063](https://doi.org/10.1098/rsta.2008.0063).

These checks used long extracts of the papers, not the complete papers. Read the complete papers before the scientific review.

#### X22. How a pipe flow takes its shape

Place: chapter 11, `#entrance`, lecture tag L22 12:24. Length: 44 s. Label: Computed.

**Question:** How far must fluid travel before the parabola appears?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | Fluid enters a pipe with a flat profile. The wall stops the outer fluid. | At the inlet, all fluid has the same speed. Then the wall stops the fluid that touches it. |
| 10-24 | Slow layers grow from the wall. The centre becomes faster. | Slow layers grow inward. The flow rate cannot change, so the centre must speed up. |
| 24-36 | The slow layers meet. The profile becomes a parabola and stays the same. | When viscous effects reach the centre, the profile approaches a parabola. Then it stays the same. |
| 36-44 | A length scale appears below the pipe. | At a Reynolds number of 1000, this takes about 56 diameters. |

**Numbers:** Test calculation: length/(D·Re) = 0.05601. Large-Re limit of the chapter formula: 0.055935. The centre speed goes from 1 to 2 times the mean speed. The method ignores axial diffusion, so it is not valid at low Re.

#### L23. Follow the energy from tank to tank

Place: chapter 11, `#reservoirs`, lecture tag L23B 0:13. Length: 52 s. Label: Correlation.

**Question:** Two tanks differ in level by 35 metres. Where does that energy go?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A high tank and a low tank with a long pipe. Water starts to flow. | Water goes from one tank to another, 35 metres lower. In both tanks it is almost at rest. |
| 11-26 | An energy line starts at the high level. It falls slowly along the pipe. | Draw the energy that is left at each point. Friction lowers the line along the whole pipe. |
| 26-38 | The line falls in steps at the local fittings. | Each fitting takes a step down. Here the long pipe takes much more than the fittings. |
| 38-52 | The valve closes a little. Its step grows. The pipe loss becomes smaller. The flow falls. | Close the valve a little. The total fall stays 35 metres, so the flow must become smaller. |

**Numbers:** V = 2.330632 m/s; Q = 4.576185 L/s; Re = 136032; f = 0.0271428; 30.0582 + 4.9418 = 35 m.

### Chapter 12

#### L24. A small sphere moves the fluid far away

Place: chapter 12, `#sphere-field`, lecture tag L24 29:42. Length: 50 s. Label: Exact.

**Question:** What does flow look like when inertia does not matter?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | A very small sphere settles in a liquid. The view moves with the sphere. Streamlines pass it. | When a tiny sphere settles, viscosity controls everything. The flow in front mirrors the flow behind. |
| 11-25 | The view changes to the laboratory. The sphere falls. It drags fluid with it. | Now stand still and watch. The sphere drags fluid with it, even far away. |
| 25-38 | Arrows on the sphere surface show pressure. Other arrows show shear. | Two forces hold it back: pressure gives one third of the drag, and shear gives two thirds. |
| 38-50 | The motion runs backward. Each dye particle returns along its path. | Without inertia, the flow has no memory. Reverse the motion, and each particle returns. |

**Numbers:** Settling speed 0.08175 mm/s; drag 1/3 and 2/3. The last beat follows from the linear Stokes equation. Confirm it in the scientific review.

#### L25. The thin layer that viscosity keeps

Place: chapter 12, `#inner-outer`, lecture tag L25 16:23. Length: 50 s. Label: Computed.

**Question:** If viscosity is very small, why can we not ignore it?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | Fast flow over a plate. The fluid at the wall is at rest. | Far from the wall, viscosity has almost no effect. But the fluid at the wall still does not move. |
| 11-25 | Re increases. The slow layer becomes thinner on the normal scale. It does not disappear. | Raise the Reynolds number. The slow layer becomes thinner, but the wall speed stays zero. |
| 25-40 | A magnifier stretches the wall distance. The profile returns to the same shape each time. | Stretch the distance from the wall by the right amount. The same profile returns each time. |
| 40-50 | The two views join: the outer flow and the inner layer. | So we need two pictures: an outer flow without viscosity, and a thin layer with it. |

**Numbers:** Derived: layer scale/length = Re^(−1/2) = 0.0316 at Re = 1000. The profile comes from the Blasius table of L32.

### Chapter 13

#### L26. Going around is not the same as spinning

Place: chapter 13, `#rotation`, lecture tag L26 6:08. Length: 52 s. Label: Exact.

**Question:** Does fluid that moves in a circle always rotate?

| Time | On screen | Caption |
|---|---|---|
| 0-12 | Water turns like a solid disk. A small cross goes around and turns with it. | In this tank the water turns like a solid wheel. The small cross goes around and also spins. |
| 12-27 | A free vortex. The cross goes around the centre. At each instant, its two arms turn in opposite directions. | In a free vortex, the cross also goes around. But its two arms turn opposite ways. The mean spin is zero. |
| 27-41 | A straight shear flow. The cross moves in a straight line and turns. | Now the path is straight. But the top moves faster than the bottom, so the cross spins. |
| 41-52 | The three flows are together with vorticity meters. | Vorticity measures local spin. It does not measure the shape of the path. |

**Numbers:** The free vortex has zero vorticity for r > 0. Do not show a cross at the centre. Use a new cross at short intervals, because the zero mean rate applies to perpendicular arms.

#### X26. A loop that keeps its circulation

Place: chapter 13, `#kelvin`, lecture tag L26 38:40. Length: 54 s. Label: Computed.

**Question:** What can change the circulation around a moving loop of fluid?

| Time | On screen | Caption |
|---|---|---|
| 0-12 | A closed loop of dye in an ideal vortex. Small arrows show the velocity along it. | Mark a closed loop of fluid. Add the velocity along the loop. The sum is the circulation. |
| 12-28 | The loop moves and becomes long and twisted. The meter stays constant. | The flow stretches and twists the loop. In this ideal flow, the sum does not change. |
| 28-44 | The same loop in a viscous vortex. The vortex core spreads. The meter falls. | Now add viscosity. The vortex spreads out through the loop, and the circulation falls. |
| 44-54 | The two loops are side by side. | So ideal fluid that starts without rotation stays without rotation. Viscosity can break this rule. |

**Numbers:** Ideal vortex with c = 1: circulation 2π for a loop around the centre. The rule also needs conservative body forces and constant density, as in the chapter. The viscous case is the Lamb–Oseen vortex. It is not in the notes and needs review.

#### L27. Two sets of curves that cross squarely

Place: chapter 13, `#orthogonality`, lecture tag L27 24:41. Length: 54 s. Label: Exact.

**Question:** Why do streamlines and potential lines cross at right angles?

| Time | On screen | Caption |
|---|---|---|
| 0-12 | A potential drawn as a hill with level lines. A velocity arrow points straight across a level line. | Velocity points along the steepest change of potential. So it crosses each potential line squarely. |
| 12-24 | A streamline follows the arrows. | A streamline follows the velocity. So the two sets of curves meet at right angles. |
| 24-42 | A square grid bends slowly into the flow in a corner. Very small squares stay almost square. | A complex function can bend a square grid into this corner flow. The right angles survive. |
| 42-54 | The view moves to the corner. The right angle is lost there. | At the corner the velocity is zero. It has no direction there, and the rule stops. |

**Numbers:** a = 0.50: slopes −0.50 and 2 at (1, 0.50); flux 1.00 m²/s.

### Chapter 14

#### L28. What a loop measures around a point

Place: chapter 14, `#vortex`, lecture tag L28 45:15. Length: 54 s. Label: Exact.

**Question:** How can a flow have circulation but no rotation at the points around its centre?

| Time | On screen | Caption |
|---|---|---|
| 0-12 | A source. Fluid moves outward. A loop around it shows the outflow. | A source sends fluid out. Each loop around it measures the same outflow. |
| 12-26 | A loop that does not enclose the source. Inflow and outflow cancel. | A loop beside the source measures zero. What enters on one side leaves on the other. |
| 26-42 | A vortex replaces the source. A large loop, a small loop and a loop of irregular shape all show 2π. | A vortex does the same for circulation. Every loop around the centre gives one value, at any size. |
| 42-54 | A loop slides off the centre. The meter jumps from 2π to zero. | Move the loop off the centre. The value jumps to zero. All the vorticity is at that one point. |

**Numbers:** Unit strength: 2π inside and 0 outside.

#### L29. How a source and a sink make a doublet

Place: chapter 14, `#doublet-limit`, lecture tag L29 28:06. Length: 48 s. Label: Exact.

**Question:** What remains when a source and a sink meet?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | A source and a sink with streamlines from one to the other. | Fluid leaves the source and goes into the sink. |
| 10-22 | They approach each other with fixed strength. The motion fades to nothing. | Move them together with fixed strength. They cancel, and the flow disappears. |
| 22-38 | They approach again. Their strength grows as the distance falls. The streamlines become circles. | Now increase the strength as the distance falls. The product stays fixed, and a flow remains. |
| 38-48 | An error meter falls at each halving of the distance. | This limit is the doublet. Each time the distance halves, the error falls by about four times. |

**Numbers:** Errors at (2, 1): 0.032615, 0.008038, 0.002002, 0.000500.

### Chapter 15

#### L30. The cylinder that feels no drag

Place: chapter 15, `#pressure`, lecture tag L30A 24:19. Length: 58 s. Label: Exact.

**Question:** How can a stream flow past a cylinder and not push it?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | Ideal flow around a cylinder. One parcel comes to the front and stops. | At the front the stream stops. The pressure there is high, and it pushes the cylinder back. |
| 11-24 | A parcel follows the surface. Its speed goes to 2U at the top. The pressure falls. | Then the fluid speeds up to twice the stream speed. The pressure falls far below the stream value. |
| 24-37 | The parcel slows on the rear side. The pressure rises to the same value as at the front. | On the rear, it slows again. The pressure returns to the same high value. |
| 37-48 | Front and rear pressure arrows cancel. | Front and rear pushes cancel exactly. This ideal flow gives no drag. |
| 48-58 | The rear flow fades. A real wake outline appears with a label for the next section. | Real fluid loses energy near the wall and cannot finish this climb. It separates, and drag appears. |

**Numbers:** Cp = 1, −3 and 1; zero at 30°. The last picture adds a dashed wake sketch. The evidence label stays Exact, because the pressure and the streamlines are the ideal solution.

#### L31. How circulation makes lift

Place: chapter 15, `#stagnation`, lecture tag L31 13:46. Length: 62 s. Label: Exact.

**Question:** How does circulation turn a flow without force into a flow with lift?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | Flow around a cylinder with no circulation. Two stagnation points are at front and rear. | Without circulation, the flow above mirrors the flow below. There is no lift. |
| 10-26 | Circulation grows. One side becomes faster. The stagnation points move along the surface. | Add circulation. It helps the stream on one side and opposes it on the other. |
| 26-40 | Pressure arrows change. The fast side has low pressure. The force arrow grows. | The fast side has lower pressure. The difference gives a force across the stream. |
| 40-54 | The stagnation points meet. Then one moves away from the surface. | With more circulation, the two stagnation points meet. Then one moves out into the fluid. |
| 54-62 | The closed flow region around the cylinder becomes visible. | Some fluid now goes around the cylinder and does not join the stream. |

**Numbers:** β = 0.5: 30° and 150°. They meet at β = 1. β = 1.5: 2.618R. Lift example −75.40 N/m. Use the chapter's sign and direction.

### Chapter 16

#### L32. One curve for the whole boundary layer

Place: chapter 16, `#similarity`, lecture tag L32A 36:58. Length: 62 s. Label: Computed.

**Question:** The boundary layer grows along the plate. Why is one profile enough?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | Flow over a flat plate. The slow layer becomes thicker downstream. | The wall slows the fluid. The slow layer becomes thicker along the plate. |
| 11-25 | Profiles at three positions are side by side. They have different heights. | At each position the profile has a different thickness. They look like three different problems. |
| 25-41 | Each profile is compressed by its own scale. All three move to one curve. | Divide the wall distance by a thickness that grows with the square root of x. All profiles become one. |
| 41-54 | The partial differential equation becomes an ordinary one. The curve is drawn from the wall. | So one equation in one variable replaces the full problem. We solve it one time, for every position. |
| 54-62 | The wall slope is marked on the curve. | The slope at the wall gives the friction at every position on the plate. |

**Numbers:** F''(0) = 0.332057; A = 1.72079; B = 0.664115. Four times the distance gives two times the thickness. The result does not apply very near the front edge.

#### X32. How a boundary layer leaves the wall

Place: chapter 16, `#separation`, lecture tag L32B 13:49. Length: 50 s. Label: Constructed.

**Question:** Why does flow leave a surface?

| Time | On screen | Caption |
|---|---|---|
| 0-11 | Flow along a wall. Two parcels: one far from the wall, one near it. The pressure rises downstream. | Here the pressure rises along the wall. This pressure slows every parcel. |
| 11-24 | The outer parcel slows a little. The wall parcel almost stops. | The outer parcel has enough speed to continue. The slow parcel near the wall does not. |
| 24-38 | The profile changes. Its slope at the wall goes to zero. | The wall slope falls to zero. At this point the wall friction is zero. |
| 38-50 | The profile reverses near the wall. The outer flow moves away from the wall. | Beyond it, fluid near the wall goes backward. The main flow leaves the surface. |

**Numbers:** Derived: assumed Pohlhausen profile, wall slope 2 + Λ/6, zero at Λ = −12. It is not in the notes and needs review. It is not a solution after separation.

### Chapter 17

#### L33. Why an early push moves the ball more

Place: chapter 17, `#trajectory`, lecture tag L33 51:13. Length: 49 s. Label: Constructed.

**Question:** Two balls feel side forces. Why is the timing of the force important?

| Time | On screen | Caption |
|---|---|---|
| 0-10 | A ball moves down the pitch, seen from above. A side-force arrow acts on it. | Air pushes the ball to one side. The push is small, but it acts during the whole flight. |
| 10-23 | The sideways speed grows. The path curves more and more. | The push adds sideways speed. The speed adds distance. So most of the swing comes late. |
| 23-37 | A second ball starts with the same push. Its push falls, and reverses at half distance. Its path straightens. | Now the push fades and reverses at half distance. The ball does not turn back. It only loses sideways speed. |
| 37-49 | Both balls arrive. The distances appear: 30 cm and 12 cm. | The second ball still moves 12 centimetres. An early force has more time to act. |

**Numbers:** 0.260 N during 0.600 s gives 0.30 m. The cosine history gives 0.12159 m with zero final sideways speed.

## 8. Checks

`tools/check_films.py` opens all 17 chapters from `file://`, with network access off, at 1280 px and 390 px. It confirms these items:

1. Each of the 38 films is in its planned section.
2. Each chapter body digest is unchanged.
3. At the middle of each beat, the film shows the planned caption and the planned numbers.
4. Two draws at the same film time give the same picture.
5. The page has no raw TeX, no horizontal overflow and no script error.
6. Play/Pause and Replay work from the keyboard. Only one film plays at a time.
7. Reduced motion shows still pictures. Print shows the final picture and the transcript.

Run `tools/validate_books.py`, `tools/check_chapter_code.py` and `.github/scripts/check_math_layout.py` also.

**Review by a person.** Automatic checks cannot decide if a film explains the concept. For each film, a reviewer watches it one time and then says the answer to its question. Correct the film if the answer is wrong.
`WORKFLOW.md` also requires independent scientific review of new content. Films L20, L22, X26 and X32 need special attention, because some of their content is not in the notes.

## 9. Build order

| Phase | Work | Condition to continue |
|---|---|---|
| 0. Prepare | Make a branch from the current `main`. Run the existing checks. | The existing checks pass. |
| 1. Pilot | `player.js`, the generator change, `check_films.py`, L22 and L05. | The project owner accepts both films. Decisions A to D are final. |
| 2. Abstract concepts | L03, X03, X05, L06, L07, L08, L20, L25, L26, X26, L27, L28, L29, L31, L32, X32 | All checks and the scientific review pass. |
| 3. Other films | L02, L04, L09 to L19, L21, X22, L23, L24, L30, L33 | The same. |
| 4. Wake | L01 with stored frames | The same. |
| 5. Publication | The project owner merges. Then make the publication record again. | The public pages pass the same checks. |

L22 is in the pilot because it has the most scenes and the most difficult picture. L05 is in the pilot because it is a typical film with an exact formula.

## 10. Risks

| Risk | Action |
|---|---|
| A drawn turbulence picture looks like data. | Show the label "Illustration" during the whole film. Put the sources in the transcript. |
| A film needs more than one viewing. | Keep one idea in each beat. Keep the caption limit. Use Replay. |
| A self-starting film disturbs a reader. | It plays one time without sound. It plays by itself only while the Pause button below the picture is in view. Reduced motion stops it. |
| 38 films take a long time to build. | Phases 1 and 2 give 18 films for the abstract concepts. The plan has value if the work stops there. |
| A push to `main` publishes the site. | Build on a branch. |
| Git shows `assets/book.css` and `chapter-02-the-stress-tensor-and-fluid-statics.meta.json` as modified after a clone. The only difference is line endings. | Do not use `git add -A`. Correct the line endings in a separate commit. |

## 11. What was not checked

- No film picture was made. The lengths are estimates from the caption limit.
- The frame time was measured on one PC, not on a phone.
- The insertion test used chapter 3 only.
- The repository's own validators were not run.
- The L01 test values were not compared with a published source.
- Pfenniger (1961) was not read. The value near Re 100,000 comes from later papers that cite it.
