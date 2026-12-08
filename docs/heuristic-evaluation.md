# MoveMates — Heuristic Evaluation

This document records our heuristic evaluation of the **deployed** MoveMates app, the issues we found, and what we changed. It feeds the "design decisions and heuristic evaluation" deliverable (summarised in [`DESIGN.md`](DESIGN.md)) and the before/after section of the video.

> **Status:** template. Fill in every `TODO` and table below. Put screenshots in `docs/heuristic-evaluation/` and link them as `heuristic-evaluation/<file>.png`.

---

## 1. Method

|                    |                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| **App evaluated**  | Deployed site: `TODO: Render URL` (with seed data)                                                                        |
| **Date(s)**        | `TODO`                                                                                                                    |
| **Evaluators**     | 5 team members, each working **independently** (no discussion until all logs are in)                                      |
| **Time box**       | 30 minutes per evaluator                                                                                                  |
| **Devices**        | Each evaluator runs every task on **desktop (1280px)** and **phone (375px)**: a real phone or Chrome DevTools device mode |
| **Heuristics**     | Nielsen's 10 usability heuristics (H1–H10 below)                                                                          |
| **Severity scale** | Nielsen 0–4 (below)                                                                                                       |

### Tasks (the 4 prototype tasks)

1. **Sign up:** sign in with Google and complete onboarding (role, skills, vehicle, rate, availability).
2. **Find & apply:** as a helper, filter for this week's jobs that need a vehicle, open one, and propose a different price.
3. **Post a job:** as a poster, post a job with two addresses, items, photos and the suggested price.
4. **Accept, track, review:** as the poster, accept helpers until the job auto-fills, start it, mark it complete, and leave reviews on both sides.

### Nielsen's 10 heuristics

| ID  | Heuristic                                               |
| --- | ------------------------------------------------------- |
| H1  | Visibility of system status                             |
| H2  | Match between system and the real world                 |
| H3  | User control and freedom                                |
| H4  | Consistency and standards                               |
| H5  | Error prevention                                        |
| H6  | Recognition rather than recall                          |
| H7  | Flexibility and efficiency of use                       |
| H8  | Aesthetic and minimalist design                         |
| H9  | Help users recognize, diagnose, and recover from errors |
| H10 | Help and documentation                                  |

### Severity scale

| Rating | Meaning                 | What we do                  |
| ------ | ----------------------- | --------------------------- |
| 0      | Not a usability problem | Drop it                     |
| 1      | Cosmetic only           | Fix if time allows          |
| 2      | Minor usability problem | Fix as many as time allows  |
| 3      | Major usability problem | **Must fix**                |
| 4      | Usability catastrophe   | **Must fix before release** |

### Instructions for evaluators

1. Open the deployed site in a private window. Do the 4 tasks on desktop, then on a phone-sized screen.
2. Every time something confuses you, slows you down, or looks wrong, add a row to **your own** section of the raw log (§3). Take a screenshot.
3. One issue per row. Name the screen, the heuristic it breaks, and a severity 0–4.
4. Don't fix anything yet and don't compare notes until everyone is done.

---

## 2. Prototype evaluation (Part B) and what changed in the build

Findings from evaluating our clickable prototype (`MoveMates_Prototype.pptx`) earlier in the project, and how the built app addressed them.

| #   | Prototype finding | Heuristic | Severity | What we changed in the build |
| --- | ----------------- | --------- | -------- | ---------------------------- |
| P1  | `TODO`            |           |          |                              |
| P2  | `TODO`            |           |          |                              |
| P3  | `TODO`            |           |          |                              |

---

## 3. Raw issue log

Each evaluator logs their own issues. Merge duplicates in §4, not here.

| #   | Evaluator | Issue                                                                                                                       | Screen / URL              | Device | Heuristic | Severity | Screenshot |
| --- | --------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------ | --------- | -------- | ---------- |
| R1  | Krishna   | At 375px, page content (e.g. **Find jobs**, **Move-out week**) sits flush against the left screen edge with no side padding | `/jobs`, `/move-out-week` | Phone  | H8 / H4   | `TODO`   | `TODO`     |
| R2  | `TODO`    |                                                                                                                             |                           |        |           |          |            |
| R3  | `TODO`    |                                                                                                                             |                           |        |           |          |            |

_R1 was noticed during development; evaluators should confirm it and give it a severity._

---

## 4. Consolidated findings (duplicates merged, ranked by severity)

| #   | Issue  | Screen | Heuristic | Severity | Found by (of 5) | Fix?             |
| --- | ------ | ------ | --------- | -------- | --------------- | ---------------- |
| F1  | `TODO` |        |           |          |                 | Yes / Later / No |
| F2  | `TODO` |        |           |          |                 |                  |

**Totals:** `TODO` raw issues → `TODO` unique issues. Severity 4: `TODO` · 3: `TODO` · 2: `TODO` · 1: `TODO` · 0: `TODO`.

---

## 5. Revisions: before / after

Every severity 3–4 issue and as many 2s as time allowed. Pick the 2–3 most visual rows for the video.

| #   | Issue  | Heuristic | Sev. | Change made | Before                                        | After                                       |
| --- | ------ | --------- | ---- | ----------- | --------------------------------------------- | ------------------------------------------- |
| F1  | `TODO` |           |      |             | ![before](heuristic-evaluation/f1-before.png) | ![after](heuristic-evaluation/f1-after.png) |
| F2  | `TODO` |           |      |             |                                               |                                             |

### Not fixed (and why)

| #      | Issue | Severity | Reason |
| ------ | ----- | -------- | ------ |
| `TODO` |       |          |        |

---

## 6. Summary

`TODO: 3–5 sentences.` How many issues we found, which heuristics came up most often, the most important changes we made, and what we'd do next with more time. Copy this into `DESIGN.md`.
