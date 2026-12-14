# Plan: interactive animations for the NPTEL IIT Kanpur fluid mechanics notes

Date: 2026-12-14. Source: `az9713/nptel-fluid-mechanics-kanpur-notes`, branch `main`, commit `726ee00`.
Status: plan only. No animation is built.

## 1. Result

- The plan has **37 animations**: 33 primary animations (one for each numbered lecture) and 4 extra animations.
- Each of the 17 chapters has at least one animation.
- Each primary animation sits in a section whose heading carries the tag of that lecture.
- The plan keeps 7 of the 8 draft topics. It replaces the eighth (pipe transition). Section 3 gives the reason.
- The plan does not edit the reviewed chapter text. A script inserts each figure when the page loads.

### Decisions for the project owner

| # | Decision | Recommendation | Alternative |
|---|---|---|---|
| 1 | How do figures enter the chapters? | A script inserts them at page load. The 17 accepted chapter bodies do not change. | Write the figures into the bodies. This changes all 17 content digests. The scientific review of each chapter must then be repeated. |
| 2 | What represents pipe transition (draft item 8)? | Show the computed laminar entrance flow. | Add a schematic dye illustration at chapter 11 `#transition`, after a primary source is read. |
| 3 | Is the cylinder wake computed live? | Decide after the pilot gate in section 8. | Play precomputed frames. |

The build can start with the recommendations. Decision 1 is the only one that changes the architecture.

## 2. Constraint that the draft did not include

Each chapter body sits between `<!-- BOOK-CONTENT-START -->` and `<!-- BOOK-CONTENT-END -->`.
The page head holds the SHA-256 of that body in `<meta name="book-content-sha256">`.
`original_body()` in `tools/build_book.py` raises an error when the body and the digest differ.
The acceptance records (for example `completion.json` and `chapter-code-validation.json`) hold the same digests.

Thus one added `<canvas>` in a body cancels the recorded acceptance of that chapter.

A test on a scratch copy of chapter 3 gave these results, at 1280 px and 390 px, from `file://`:

| Test | Result |
|---|---|
| The script inserts a figure. The script loads before MathJax. | Pass. Two caption formulas were typeset. The body digest did not change. The page had no overflow and no script error. |
| The same script loads after MathJax. | Fail. No caption formula was typeset. Raw TeX was visible. |
| The figure code is an ES module. | Fail. The module did not load from `file://`. |
| The figure code uses `fetch()`. | Fail. The call failed from `file://`. |

**Cost of the recommended method.** A reader without JavaScript sees no animation. The existing static figures stay.
The captions are also outside the reviewed body, so they need their own scientific review (section 7).

## 3. Changes to the draft

### Topics

| Draft item | Result in this plan |
|---|---|
| 1. Lagrangian and Eulerian, material derivative (ch 3) | Kept: **L05**. It uses the nozzle that the chapter already computes. |
| 2. Streamlines, pathlines, streaklines (ch 3) | Kept: **X05**. It uses the wind-shift example of the chapter. |
| 3. Reynolds transport theorem (ch 4) | Kept: **L07**. |
| 4. Velocity gradient into strain and rotation (ch 3) | Kept: **L06**. |
| 5. Cylinder flow with circulation (ch 15) | Kept and split: **L30** (pressure, no circulation) and **L31** (circulation and lift). Chapter 14 gets its own two: **L28**, **L29**. |
| 6. Blasius layer and separation (ch 16) | Kept and split: **L32** (exact similarity solution) and **X32** (separation, an assumed profile). |
| 7. Vorticity and Kelvin's theorem (ch 13) | Kept and split: **L26** and **X26**. |
| 8. Laminar-to-turbulent pipe transition (ch 11) | Replaced: **L22**, entrance flow. |

**Reason for item 8.** Chapter 11 `#transition` says that transition depends on disturbances.
A dye line that becomes turbulent at one fixed Reynolds number contradicts that text.
An honest simulation of transition is three-dimensional. It is not practical in a browser page.

The draft covered chapters 3, 4, 11, 13, 14, 15 and 16. Chapters 1, 2, 5 to 10, 12 and 17 had no animation.

### Technology

| Draft | This plan | Reason |
|---|---|---|
| Canvas 2D, plain JavaScript | Keep | No change. |
| D3 for plots and sliders | Remove | The plots need only axes, lines and points. The sliders are native `<input type="range">`. D3 is not bundled now. |
| WebGL if needed | Remove | No animation in this plan needs it. |
| Bundled offline MathJax | Keep | The figure scripts must load before it. |
| No build step | Keep, with one condition | The repository already has a generator, `tools/build_book.py`. A hand edit to a chapter head is lost at the next run. Put the script tags in the generator. |
| Match theme and print | Keep | Section 5 gives the rules. |
| Exact solutions where they exist | Keep, and label the others | Each figure shows one evidence label. |

## 4. Files

| File | Change |
|---|---|
| `assets/viz/core.js` | New. It inserts the figures. It supplies the controls, axes, animation clock, theme colours and print frame. |
| `assets/viz/ch01.js` to `assets/viz/ch17.js` | New. One file for each chapter. A page loads only `core.js` and its own file. |
| `assets/book.css` | Add the `.viz` rules. |
| `tools/build_book.py`, `page()` | For chapter pages only, put two `<script defer>` tags before the MathJax tag: the chapter file first, then `core.js`. |
| `tools/build_book.py`, `install_assets()` | Add the new files to the `required` tuple. |
| `tools/check_viz.py` | New. One Playwright check (section 7). |
| `.github/workflows/publish.yml` | Add one step that runs `tools/check_viz.py`. |

Use classic scripts only. Do not use modules, `fetch()` or a CDN.

`core.js` inserts every figure immediately when it runs, not in a later callback. MathJax then finds the captions.
Each chapter file registers its figures by section id, so it must load before `core.js`. `core.js` puts each figure at the end of that section, before the next `<h2>`.
Do not insert an `<h2>`, because `<h2>` elements make the table of contents.
Do not insert a `<details>` element, because the solutions button and the print check act on `<details>`.

`publication-validation.json` holds whole-file digests of the 17 chapter pages, `tools/build_book.py`, `assets/book.css` and `assets/book.js`. The build changes all of these except `book.js`, so that record becomes out of date. Make it again after publication. A digest search found no other JSON record that holds whole-file digests of the chapter pages. The review records hold body digests, which do not change.

## 5. Rules for every figure

1. **Start:** the figure is paused and shows a useful first frame. The reader starts it with a Play button.
2. **Controls:** native buttons and sliders with visible labels. All controls work from the keyboard. Limit each figure to three controls where possible.
3. **Values:** show the live numbers as plain text below the canvas. Do not use MathJax for a number that changes.
4. **Reduced motion:** when the system requests reduced motion, use a step control in place of continuous motion.
5. **Off screen:** an `IntersectionObserver` stops the animation clock.
6. **Theme:** read `--bg`, `--panel`, `--ink`, `--muted`, `--line` and `--accent`. Draw again when `body.light` or `body.large-text` changes.
7. **Colour:** do not use colour as the only difference. Add a line style or a text label.
8. **Print:** before printing, draw one fixed light frame. Hide the controls.
9. **Width:** the measured figure width is 831 px in a 1280 px window and 278 px in a 390 px window. Design for 278 px first.
10. **Layout:** reserve the canvas height at insertion, so that the text does not move later.
11. **Text:** give each canvas a text description. State the question, the model and its limit in the caption.

### Evidence labels

| Label | Meaning |
|---|---|
| Exact | The picture evaluates a closed formula in the chapter. If the formula is not in the chapter, the caption cites its source. |
| Computed | A numerical method solves the stated equation. The caption gives the method and a checked error. |
| Correlation | The picture uses an empirical formula, such as Colebrook. |
| Constructed | The values or the profile are chosen for teaching. They are not data. |

## 6. Map

"Tag" is the lecture tag and timestamp in the section heading. A dash means that the heading has no tag.
Effort: S is a formula and one drawing. M is several linked views or a small solver. L is a flow solver.

<!-- MAP-START -->
| ID | Ch | Tag | Section | Section heading | Animation | Equations | Label | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| L01 | 1 | L1 19:37 | `#cylinder` | Flow past a cylinder: the Reynolds number and what the flow does | Wake of a cylinder at fixed Reynolds numbers | 1.1 | Computed | L |
| L02 | 1 | L2 30:10 | `#startup` | How fast the plate drags the fluid: a diffusion equation | Momentum diffuses from a moving plate | 1.11, 1.12 | Exact | S |
| L03 | 2 | L3 37:20 | `#symmetry` | The stress tensor is symmetric | Unequal shears spin a shrinking element | 2.7 | Exact | S |
| X03 | 2 | - | `#cauchy` | The traction on an arbitrary plane | Traction on a rotating cut | 2.6 | Exact | M |
| L04 | 2 | L4 0:14 | `#pascal` | Pressure in a fluid at rest is the same in all directions | A shrinking wedge gives equal pressures | 2.8 | Exact | S |
| L05 | 3 | L5 7:30 | `#material-derivative` | The material derivative | Two observers in a steady nozzle | 3.3, 3.4, 3.5 | Exact | M |
| X05 | 3 | L5 44:30 | `#wind-shift` | A flow in which the three lines differ | Streamline, pathline and streakline | 3.17, 3.18 | Exact | M |
| L06 | 3 | L6B 0:17 | `#split` | The velocity gradient splits into a strain rate and a rotation | Total motion, strain only, rotation only | 3.32 to 3.38 | Exact | M |
| L07 | 4 | L7 15:46 | `#ports` | The accumulation balance for a control volume with ports | System and control volume | 4.3, 4.4, 4.5 | Exact | M |
| L08 | 4 | L8B 14:50 | `#special` | Steady, incompressible and divergence-free flow | Steady, incompressible and uniform are different | 4.17, 4.18 | Exact | M |
| L09 | 5 | L9 18:42 | `#vane` | A jet turned through 60 degrees | Momentum vectors of a turned jet | 5.7, 5.8 | Exact | S |
| L10 | 5 | L10 3:13 | `#element` | Differential momentum from opposing face stresses | Stress differences accelerate an element | 5.11, 5.12 | Exact | S |
| L11 | 6 | L11 30:51 | `#cylindrical-momentum` | Turning basis vectors, material acceleration and viscous force | Turning basis vectors | 6.13 to 6.18 | Exact | S |
| L12 | 6 | L12 18:52 | `#flat-interface` | The flat-interface reduction and a two-layer check | Two liquids, one shear stress | 6.25, 6.26, 6.27 | Exact | S |
| L13 | 7 | L13 23:48 | `#combined` | Combined flow: favourable and adverse pressure gradients | Plate motion and pressure gradient together | none tagged | Exact | S |
| L14 | 7 | L14 36:10 | `#pipe-flow-rate` | Mean velocity, flow rate and the fourth-power law | Dye front and the fourth-power law | 7.21, 7.22 | Exact | M |
| L15 | 8 | L15 36:32 | `#enthalpy` | Pressure work and the appearance of enthalpy | Flow work becomes part of enthalpy | 8.6, 8.7 | Exact | M |
| L16 | 8 | L16 8:07 | `#profiles` | What a mean speed misses | Equal mean speed, different kinetic energy | 8.11, 8.12 | Exact | S |
| L17 | 8 | L17 0:29 | `#fan` | A ducted fan: power, speed and suction | Fan power, speed and suction | 8.18 | Exact | S |
| L18 | 9 | L18A 15:13 | `#venturi` | The Venturi meter: turning pressure into flow | Pressure head changes to velocity head | 9.9 | Exact | S |
| L19 | 10 | L19 13:16 | `#repeating` | Constructing groups and choosing their normalization | Choose exponents until the units cancel | 10.5 | Constructed | M |
| L20 | 10 | L20 35:43 | `#similarity` | Geometric, kinematic and dynamic similarity | Two vortex flows at two sizes | 10.11 | Exact (outside source) | M |
| L21 | 10 | L21B 16:45 | `#incomplete` | Incomplete similarity and the evidence needed for extrapolation | Two fits agree in the test range only | 10.19 | Constructed | S |
| L22 | 11 | L22 12:24 | `#entrance` | Entrance length is part of the model | A flat profile becomes a parabola | 11.2, 11.3 | Computed | M |
| L23 | 11 | L23B 0:13 | `#reservoirs` | The two-reservoir calculation | Energy line and hydraulic grade line | 11.12 | Correlation | M |
| L24 | 12 | L24 29:42 | `#sphere-field` | The sphere field: coordinates, construction and checks | Stokes flow in two reference frames | 12.6 | Exact | M |
| L25 | 12 | L25 16:23 | `#inner-outer` | A thin layer reconciles the wall with the outer flow | The same layer at two scales | none tagged | Computed | S |
| L26 | 13 | L26 6:08 | `#rotation` | Local rotation is different from streamline curvature | Small crosses in curved and straight flow | 13.3, 13.4 | Exact | S |
| X26 | 13 | L26 38:40 | `#kelvin` | Why initially irrotational fluid can stay irrotational | Circulation on a moving material loop | 13.7 | Computed | M |
| L27 | 13 | L27 24:41 | `#orthogonality` | Orthogonal level curves and a consistent complex convention | A square grid maps to a corner flow | 13.19, 13.20 | Exact | M |
| L28 | 14 | L28 45:15 | `#vortex` | A free vortex and circulation around a hole | Move a loop around a singular point | 14.9 | Exact | M |
| L29 | 14 | L29 28:06 | `#doublet-limit` | The source–sink limit at fixed moment | A source and a sink approach each other | 14.16, 14.17, 14.18 | Exact | S |
| L30 | 15 | L30A 24:19 | `#pressure` | Surface pressure and the favourable and adverse gradients | Pressure on an ideal cylinder | 15.4, 15.5 | Exact | S |
| L31 | 15 | L31 13:46 | `#stagnation` | Stagnation points merge and then move off the surface | Circulation moves the stagnation points | 15.10, 15.11 | Exact | M |
| L32 | 16 | L32A 36:58 | `#similarity` | A flat plate: derive the similarity problem | Blasius profiles fall on one curve | 16.6, 16.7 | Computed | M |
| X32 | 16 | L32B 13:49 | `#separation` | Adverse pressure gradients and the onset of reverse flow | Wall slope reaches zero, then reverses | 16.15 | Constructed | S |
| L33 | 17 | L33 51:13 | `#trajectory` | Force histories, flight time, and the required deflection | Force history sets the late swing | 17.6, 17.7 | Constructed | S |
<!-- MAP-END -->

### Coverage

| Chapter | IDs | Chapter | IDs |
|---|---|---|---|
| 1 | L01, L02 | 10 | L19, L20, L21 |
| 2 | L03, X03, L04 | 11 | L22, L23 |
| 3 | L05, X05, L06 | 12 | L24, L25 |
| 4 | L07, L08 | 13 | L26, X26, L27 |
| 5 | L09, L10 | 14 | L28, L29 |
| 6 | L11, L12 | 15 | L30, L31 |
| 7 | L13, L14 | 16 | L32, X32 |
| 8 | L15, L16, L17 | 17 | L33 |
| 9 | L18 | | |

Seven lectures have two recordings: 6, 8, 18, 21, 23, 30 and 32. The map gives each of these lectures an animation.
For six of them, only one recording has an animation. Recordings 6A, 8A, 18B, 21A, 23A and 30B have none. Lecture 32 has an animation in both recordings.

## 6.1 Details of each animation

"Check" is a number that the figure must show. A chapter number comes from the notes. "Derived" means that this plan calculated the number from the chapter equations.

### Chapter 1

**L01 Wake of a cylinder.**
- Moves: dye and vorticity behind a cylinder.
- Controls: fixed buttons for Re 20, 26, 60 and 100. The lecture slides include Re 26. Do not use a value in the range 40 to 47, because the chapter gives the change only as "about 40 to 47".
- Check: the wake is steady at Re 20 and Re 26, and periodic at Re 60 and Re 100.
- Limit: label it as a coarse two-dimensional solution in a small domain. Do not simulate Re 2000 or Re 10,000, which the lecture slides show.

**L02 Plate start-up.**
- Moves: the velocity profile spreads from the moving plate to the fixed plate.
- Controls: time; water or air; gap.
- Check: the mid-plane speed reaches 99% of its steady value at dimensionless time 0.4911. For a 1 mm gap this is 0.573 s in water and 0.0313 s in air.

### Chapter 2

**L03 Symmetric stress.**
- Moves: a square element turns because `T_xy` and `T_yx` differ. The element then shrinks.
- Controls: side length; stress difference.
- Check: for water and a difference of 10⁻³ Pa, the angular acceleration is 6.0 rad/s² at 1 mm, 602 rad/s² at 0.1 mm and 6.0×10⁴ rad/s² at 10 µm.
- Point: only a zero difference keeps the acceleration bounded.

**X03 Traction on a cut.**
- Moves: a cut plane turns. The traction arrow divides into a normal part and a shear part. A point moves on the Mohr circle.
- Controls: cut angle; stress components.
- Check: the preset `n = (1,2,2)/3` gives t = (−20, −36.67, −60) Pa, normal stress −71.11 Pa and shear 16.96 Pa.
- Limit: the moving view uses a two-dimensional stress state. The preset uses the three-dimensional chapter tensor.

**L04 Pressure in all directions.**
- Moves: a wedge of fluid shrinks. The weight term becomes small against the pressure terms.
- Controls: wedge angle; size.
- Check (derived, ρ = 1000 kg/m³, g = 9.81 m/s²): the vertical pressure difference is 4905 Pa at 1 m and 4.905 Pa at 1 mm.

### Chapter 3

**L05 Material derivative.**
- Moves: a fluid element goes through the nozzle. One gauge is fixed in space. One gauge moves with the element.
- Controls: time; gauge position.
- Check: speed goes from 0.995 to 15.915 m/s in 13.19 ms. The exit acceleration is 50661 m/s². The fixed gauge reads a zero time derivative.

**X05 Three flow lines.**
- Moves: smoke puffs leave one point. The wind direction then changes.
- Controls: time; three line switches.
- Check: at t = 10 s the first puff is at (8.54, 3.54). The pathline bends at (5, 0). The streakline bends at (3.54, 3.54).

**L06 Strain and rotation.**
- Moves: three copies of one element. They show the total motion, strain only and rotation only.
- Controls: the velocity-gradient components; time.
- Check: for shear 0.1 s⁻¹ during 10 s, the side edge goes to (1, 1) with length √2. The area stays 1. The rotation rate is −0.05 s⁻¹ and the vorticity is −0.10 s⁻¹.
- Limit: the rates add. The finite motions do not combine in the same simple way. The caption must say this.

### Chapter 4

**L07 Transport theorem.**
- Moves: a system leaves a fixed control volume during Δt. The inlet and outlet slabs have length VΔt.
- Controls: Δt; inlet and outlet speeds.
- Check: the storage and flux columns balance as Δt goes to zero. With the tank values, the level rises at 9.12×10⁻⁴ m/s.

**L08 Three different properties.**
- Moves: particles coloured by density in the three example fields of the chapter.
- Controls: example; time.
- Check: the steady field has divergence 0.4 s⁻¹ and Dρ/Dt = −0.300 kg/(m³·s) at x = 3 m. The moving front has densities 850 and 998 kg/m³. The air tank has divergence −3.55×10⁻³ s⁻¹ at the start.

### Chapter 5

**L09 Turned jet.**
- Moves: the inlet and outlet momentum arrows form a triangle. The third side gives the force.
- Controls: angle; speed; jet diameter.
- Check: at 60°, 10 m/s and 1 cm, the force is (−3.927, +6.802) N with magnitude 7.854 N.

**L10 Force on an element.**
- Moves: face-force arrows change as the stress field changes. The element accelerates.
- Controls: uniform stress; stress gradient.
- Check: a uniform stress of any size gives zero net force. Only the gradient changes the acceleration.

### Chapter 6

**L11 Turning basis vectors.**
- Moves: a particle goes around a circle. The radial and tangential unit vectors turn with it.
- Controls: angular speed; radius; angle step.
- Check: for 10 rad/s and 0.1 m, the radial acceleration is −10 m/s² while the tangential speed stays constant.

**L12 Two liquid layers.**
- Moves: particles in two sheared liquids. The velocity slope changes at the interface.
- Controls: the two viscosities; the interface position.
- Check: the stress is 0.857143 Pa in both layers. The interface speed is 0.042857 m/s. The slopes are 42.857 and 8.571 s⁻¹.

### Chapter 7

**L13 Combined plate flow.**
- Moves: a line of particles changes shape between the plates.
- Controls: the dimensionless pressure parameter Π.
- Check: at Π = 0.5 the maximum speed is 1.125U at η = 0.5. Reverse flow starts below Π = −1/4. The net flow is zero at Π = −0.75.

**L14 Pipe flow.**
- Moves: a flat dye disk becomes a paraboloid. Four containers fill at different rates.
- Controls: diameter 1, 2, 4 or 8 mm.
- Check: the formula gives 0.0017, 0.028, 0.44 and 7.1 L/min. The Reynolds numbers are 43, 342, 2735 and 21878.
- Limit: show a warning when the laminar formula is not valid. For 8 mm the chapter gives 2.0 L/min from a measured friction law, not 7.1 L/min.

### Chapter 8

**L15 Enthalpy.**
- Moves: a slug of fluid pushes through a boundary. Its flow work goes into an energy table.
- Controls: use internal energy or enthalpy; pressure.
- Check: shaft 3.507 kW, heat 0.200 kW, mechanical 3.007 kW and remainder 0.700 kW. If flow work is counted twice, the error is 1000 W.

**L16 Kinetic-energy factor.**
- Moves: three curves show v, v² and v³ across a pipe.
- Controls: profile exponent n.
- Check: α = 2 at n = 2. Derived: α = 1.3207 at n = 7 and 1.0464 at n = 50.

**L17 Ducted fan.**
- Moves: air moves through the duct. Gauges show speed and suction.
- Controls: fan power.
- Check: 500 W gives 18.8207 m/s and −265.665 Pa. Power eight times larger gives speed two times larger.

### Chapter 9

**L18 Venturi meter.**
- Moves: particles speed up in the throat. Bars show pressure head and velocity head with a constant total.
- Controls: throat diameter; flow rate.
- Check: for diameters 0.100 m and 0.050 m and a difference of 15000 Pa, the head falls by 1.52905 m.
- Limit: the model has no loss. Say that a real diffuser does not recover all of the pressure.

### Chapter 10

**L19 Dimensionless groups.**
- Moves: three unit bars (mass, length, time) go to zero. Scattered points move to one curve.
- Controls: three exponents.
- Check: the units cancel at (−1, −2, −2) and at (−1, −1, −1) for the two groups.
- Limit: the points are synthetic. Show the word "synthetic" in the plot.

**L20 Dynamic similarity.**
- Moves: tracers in two decaying vortex arrays of different size. The flow is the exact Taylor–Green solution.
- Controls: length ratio; speed ratio; viscosity ratio.
- Check: the tracers match at equal dimensionless time only when the Reynolds numbers match. The time ratio is λ_L/λ_U.
- Limit: the Taylor–Green example is not in the notes. It needs scientific review.

**L21 Extrapolation.**
- Moves: two curves agree in the model range. They separate outside it.
- Controls: cubic coefficient; prototype Reynolds number.
- Check: the two predictions are 0.020800 and 0.036885.
- Limit: the curves are synthetic.

### Chapter 11

**L22 Entrance flow.**
- Moves: the velocity profile develops along the pipe.
- Controls: position; Reynolds number.
- Check: the spike gave entrance length / (D·Re) = 0.05601. The large-Re limit of the chapter formula is 0.055935. The difference is about 0.13%. The spike used 200 radial cells and took 0.17 s in Python.
- Limit: the method ignores axial diffusion. It is not valid at low Reynolds number.

**L23 Two reservoirs.**
- Moves: the energy line and the hydraulic grade line change as a valve closes.
- Controls: valve loss; roughness.
- Check: V = 2.330632 m/s, Q = 4.576185 L/s, Re = 136032 and f = 0.0271428. Pipe loss 30.0582 m plus local loss 4.9418 m equals 35 m.

### Chapter 12

**L24 Stokes sphere.**
- Moves: particles pass a sphere. A switch changes between the sphere frame and the laboratory frame.
- Controls: frame; pressure or shear view.
- Check: the settling speed is 0.08175 mm/s. The drag is 1/3 pressure and 2/3 shear.

**L25 Inner and outer scale.**
- Moves: the layer becomes thin on the outer scale. It stays the same on the stretched scale.
- Controls: Reynolds number.
- Check (derived): the scale ratio Re^(−1/2) is 0.0316 at Re = 1000.
- Limit: the profile comes from the Blasius table of L32. The caption must refer to chapter 16.

### Chapter 13

**L26 Local rotation.**
- Moves: small crosses move in a forced vortex, a free vortex and a shear flow.
- Controls: flow type; start radius.
- Check: in the free vortex the cross goes around the centre but has zero mean rotation. In the straight shear flow the cross turns.

**X26 Kelvin's theorem.**
- Moves: a loop of marked fluid changes shape. A meter shows its circulation.
- Controls: ideal flow or viscous vortex; time.
- Check: in the ideal free vortex the circulation stays 2π for a loop around the centre, with c = 1. In the viscous vortex it decreases.
- Limit: the viscous comparison (Lamb–Oseen) is not in the notes. It needs scientific review.

**L27 Orthogonal curves.**
- Moves: a square grid changes to the streamlines and potential lines of a corner flow.
- Controls: map progress; position of one grid crossing.
- Check: with a = 0.50, the slopes at (1, 0.50) are −0.50 and 2. Their product is −1. The flux is 1.00 m²/s.
- Limit: the right angle is lost at the corner, because the derivative is zero there.

### Chapter 14

**L28 Vortex and source.**
- Moves: the reader drags a loop. Two meters show flux and circulation.
- Controls: source or vortex; loop position; loop size.
- Check: with unit strength, the applicable meter shows 2π when the loop encloses the point. It shows 0 when the loop does not.

**L29 Doublet limit.**
- Moves: a source and a sink approach each other. The streamlines change to circles.
- Controls: distance; fixed moment or fixed strength.
- Check: at (2, 1) the successive errors are 0.032615, 0.008038, 0.002002 and 0.000500. Each halving of the distance divides the error by about 4. With fixed strength, the flow goes to zero.

### Chapter 15

**L30 Surface pressure.**
- Moves: a fluid parcel follows the surface. A marker moves on the pressure curve.
- Controls: surface angle.
- Check: Cp = 1 at the stagnation points, −3 at the shoulders and 0 at 30°. The total drag is zero.
- Limit: refer to `#real-flow` for the separated flow of a real fluid.

**L31 Circulation.**
- Moves: streamlines change as the circulation increases. The stagnation points meet and leave the surface.
- Controls: circulation parameter β.
- Check: at β = 0.5 the points are at 30° and 150°. At β = 1.5 the outer point is at 2.618R. The chapter's lift example gives −75.40 N/m.

### Chapter 16

**L32 Blasius similarity.**
- Moves: profiles at several positions stretch until they lie on one curve.
- Controls: position; stretch amount.
- Check: F''(0) = 0.332057, A = 1.72079 and B = 0.664115.

**X32 Separation.**
- Moves: the near-wall profile changes from forward flow to reverse flow.
- Controls: pressure-gradient parameter Λ.
- Check (derived): the wall slope is 2 + Λ/6. It is zero at Λ = −12.
- Limit: this is an assumed quartic profile (Pohlhausen). It is not a solution of the flow after separation, and it is not in the notes. It needs scientific review.

### Chapter 17

**L33 Ball swing.**
- Moves: a ball flies while the side force changes with time. Balls with constant, reversed and cosine force histories fly together, as in Figure 17.2.
- Controls: force history; force size.
- Check: a constant force of 0.260 N during 0.600 s gives 0.30 m. The force coefficient is 0.1216. The cosine history gives 4/π² × 0.30 = 0.12159 m, with zero final lateral velocity. The coefficient 0.1216 and the distance 0.12159 m are different quantities.

## 7. Checks

`tools/check_viz.py` opens all 17 chapters from `file://`, with network access off, at 1280 px and 390 px. It must confirm these items:

1. Each of the 37 figures is in its planned section.
2. Each body digest is unchanged.
3. Each "Check" number in section 6.1 appears in the figure values, with a stated tolerance.
4. The page has no raw TeX, no horizontal overflow and no script error.
5. Each figure is paused at load. Play, pause and reset work from the keyboard.
6. The theme button changes the canvas colours.
7. Reduced motion stops continuous motion. Print output contains the fixed frame.

Run the existing checks also: `tools/validate_books.py`, `tools/check_chapter_code.py` and `.github/scripts/check_math_layout.py`.
`validate_books.py --browser` writes `reader-validation.json` and the preview images again. Examine those changes before a commit.

`WORKFLOW.md` requires independent scientific review of new content. Review every caption. Give special attention to L20, X26 and X32, because their examples are not in the notes.

## 8. Build order

| Phase | Work | Condition to continue |
|---|---|---|
| 0. Prepare | Make a branch. Correct the line-ending problem (section 9). Run the existing checks. | The existing checks pass before any change. |
| 1. Pilot | `core.js`, the generator change, `check_viz.py`, L31 and L02. Make a prototype of the L01 solver. | L31 and L02 pass all checks. The project owner accepts the appearance. The L01 decision is made. |
| 2. Abstract concepts | L03, X03, L05, X05, L06, L07, L08, L20, L26, X26, L27, L28, L29, L32, X32 | All checks pass. Scientific review passes. |
| 3. Other lectures | L04, L09 to L19, L21 to L25, L30, L33 | The same. |
| 4. Wake | L01 in its selected form | The same. |
| 5. Publication | The project owner merges. Then make the publication record again. | The public pages pass the same checks. |

Phase 2 comes before phase 3 because you asked for the abstract concepts first.

### Pilot gate for L01

A test solver (lattice Boltzmann, 320×160 cells, cylinder 16 cells wide, Node 22) gave these results:

| Re | Wake | Eddy length / D | Shedding number (St) | Time per step |
|---|---|---|---|---|
| 20 | Steady | 0.88 | - | 6.44 ms |
| 40 | Almost steady (amplitude 3.1×10⁻³) | 2.19 | - | 8.42 ms |
| 60 | Periodic | not applicable | 0.1517 | 8.17 ms |
| 100 | Periodic | not applicable | 0.1778 | 8.14 ms |

The test did not include Re 26. The prototype must show that Re 26 becomes steady. I stopped the Re 150 run before it finished. These values are not compared with a published source. Find a primary source before you use St as a check.

Each run had 24,000 steps. At about 8 ms per step, that is more than 3 minutes. The test did not measure how many steps the wake needs to become periodic.

Use live computation only if the prototype meets both limits on your PC:
- The reader sees a developed wake less than 5 s after Play.
- The page keeps at least 30 frames per second.

If the prototype fails, play precomputed frames from the same solver. Store the frames in a classic script, because `fetch()` fails from `file://`. Limit them to 2 MB. These three limits are proposals. They are not measurements.

## 9. Risks

| Risk | Action |
|---|---|
| A push to `main` publishes the site. The workflow publishes every committed file. | Build on a branch. This plan also goes on the public site when it is merged to `main`. |
| Git shows `assets/book.css` and `chapter-02-the-stress-tensor-and-fluid-statics.meta.json` as modified immediately after the clone. The only difference is line endings. | Do not use `git add -A`. Correct the line endings in a separate commit, because the build also changes `book.css`. |
| A future chapter edit changes a section id. The figure then has no location. | `check_viz.py` fails when a planned section is missing. |
| A reader accepts a constructed picture as data. | Show the evidence label on the figure, not only in the caption. |
| Too many animations on a page slow the reader. | Only visible figures run. No chapter has more than three. |

## 10. What was not checked

- The repository's own validators and CI checks were not run.
- The insertion test used chapter 3 only. The other 16 chapters were not tested.
- The D3 file size and the Web Worker behaviour from `file://` were not measured.
- No effort value is a time estimate.
