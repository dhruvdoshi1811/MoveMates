# MoveMates — Video Script & Shot List

**Target length:** 2:45 (hard limit 3:00) · **Voice-over:** ~410 words at a natural pace (~150 wpm)
**Record on:** the deployed Render site with seed data (`npm run seed -- --reset` against production right before recording), 1080p, 100–125% zoom, bookmarks/notifications hidden.
**Accounts:** two real Google accounts, one playing **Priya** (poster) and one playing **Arjun** (helper). Seeded users fill the rest of the marketplace.

> Text in **[brackets]** must be filled in after the heuristic evaluation is finished (see `docs/heuristic-evaluation.md`). Everything else is final pending team sign-off.

---

## Before recording

- [ ] Run `npm run seed -- --reset` against production so jobs are dated in the coming days.
- [ ] Open the Render URL ~1 minute early (free plan sleeps).
- [ ] Priya's account: onboarded as "Get help moving". Arjun's account: **not** onboarded yet (so Flow 1 shows onboarding) and set to an SUV.
- [ ] Pick a date for Priya's job inside a peak window if possible, so the peak-week hint and suggested-price reason show up. Otherwise show the hint in the before/after section.
- [ ] Have 2–3 before/after screenshot pairs exported from the heuristic evaluation, side by side.
- [ ] Mobile clips: DevTools device mode at 375px (iPhone SE/12) for Browse + filters drawer and the post-job wizard.

---

## Script

### 0:00–0:20 · Hook & problem (≈50 words)

**On screen:** A mock-up of a messy "anyone have a truck??" group post (names blurred) scrolling past buried comments → cut to the MoveMates Landing page.

**Voice-over:**

> Meet Priya. She's moving out on May 15th, she doesn't have a car, and movers cost hundreds of dollars and are booked solid. Meet Arjun. He has an SUV and free mornings, and he'd love a few gigs between classes. Right now they only find each other in buried group posts, with no pricing and no trust.

### 0:20–0:35 · Solution (≈40 words)

**On screen:** Landing hero ("Moving help from fellow students") and "This week on MoveMates" stats → click **Continue with Google** → signed in.

**Voice-over:**

> MoveMates is a marketplace for moving help, built for students. Signing in takes one click with Google, so there's no new password to make, and every profile shows a real name and photo. That keeps it easy to join and builds trust.

### 0:35–0:55 · Flow 1: Onboarding (≈45 words)

**On screen:** Arjun's onboarding: pick "Both", tap skill chips, choose **SUV**, hover the rate hint "Typical on MoveMates: $15–22/hr", tap availability days → **Save profile**.

**Voice-over:**

> Every student can post jobs and help with them. Arjun sets up his profile: his skills, his vehicle and when he's free. We show what helpers typically charge, so new helpers can pick a fair rate without guessing.

### 0:55–1:30 · Flow 2: Post a job — Priya (≈80 words)

**On screen:** Priya's three-step wizard.

1. **Job basics:** type cards, date, start time, hours and helper steppers; the peak-week hint appears.
2. **Place & items:** pickup on the 3rd floor with stairs, add items with quantities, check "A vehicle is needed", upload 2 photos.
3. **Budget & review:** suggested-price card ("💡 Suggested: $…") with its reason, summary with **Edit** links → **Post job** → toast.

_Mobile insert (2–3 s): the same wizard at 375px._

**Voice-over:**

> Priya posts a job in three short steps that are easy to finish on her phone. Instead of a free-text post, she fills in what helpers need to know: the floor, whether there are stairs, the items and whether a vehicle is needed. MoveMates suggests a fair price from the hours, the stairs, the vehicle and move-out-week demand, and explains how it got there. A review step lets her catch mistakes before she posts, which follows the error-prevention heuristic.

### 1:30–2:00 · Flow 3: Find & apply — Arjun (≈70 words)

**On screen:** Browse → tap **This week** + **Vehicle needed** (URL updates, filter chips appear, "N jobs match") → **Map** toggle with pins around campus → quick cut to **📅 Move-out week** (days with open spots highlighted) → open Priya's job → **Propose a different price** → message → **Send** → "Application sent!" screen.

_Mobile insert (3 s): Filters drawer opened with a thumb at 375px._

**Voice-over:**

> Arjun browses jobs using the filters helpers care about: when, how far, how much it pays, and whether a vehicle is needed. The filters live in the URL, so the Back button and shared links just work. A map shows where the jobs are around campus. During move-out week, a day-by-day view shows where helpers are still needed. He opens Priya's job and proposes a slightly higher price for the stairs. The app tells him he isn't committed until she accepts.

### 2:00–2:30 · Flow 4: Accept, track, review (≈75 words)

**On screen:** Priya's job page: applicant cards with ★ ratings and jobs-completed counts, Arjun's counter-offer highlighted → **Accept** two helpers → the job auto-confirms and the status timeline moves to "Helpers confirmed" → **Start job** → **Mark complete** (confirm modal) → review screen with stars from both sides → Arjun's public profile shows the updated rating.

**Voice-over:**

> Priya compares applicants by rating and completed jobs, then accepts two. The job fills automatically and the other applicants are told right away. A status timeline shows everyone on the job where it stands, from confirmed to in progress to complete, which keeps the system status visible. Afterwards, both sides rate each other. Over time, these two-way reviews and job histories build trust on both sides of the marketplace.

### 2:30–2:50 · Heuristic evaluation (≈45 words)

**On screen:** 2–3 before/after screenshot pairs side by side with a short label (heuristic + severity), then a quick phone-size montage.

**Voice-over:**

> Our five-person heuristic evaluation found **[X]** issues. For example, **[issue 1]** violated **[heuristic]**, so we **[change]**. **[Issue 2]** broke **[heuristic]**, so we **[change]**. And every screen works on a phone.

_Pick the most visual fixes, such as a missing loading state, an unclear error message or a mobile layout bug. Keep it to two examples so it fits in 20 seconds._

### 2:50–3:00 · Close (≈20 words)

**On screen:** MoveMates logo + live URL.

**Voice-over:**

> MoveMates: moving help that's cheaper, fits around student schedules, and comes from students you can trust.

---

## Production checklist (§9)

- [ ] Script signed off by the team in chat.
- [ ] Recorded on the deployed site with seed data; two real Google accounts.
- [ ] At least one flow (or a montage) in mobile view.
- [ ] Loading waits cut; the element being discussed zoomed or highlighted.
- [ ] Voice-over recorded separately in a quiet room; volume consistent; music (optional) well under the voice.
- [ ] Captions added.
- [ ] Final length ≤ 3:00, and it covers the users, problem, solution, flows, design decisions and heuristic-evaluation changes.
- [ ] Uploaded as Unlisted on YouTube (or Drive "anyone with link"), tested in incognito, link added to README.
