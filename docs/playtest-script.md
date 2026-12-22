# Real-user playtest script — one student, one teacher (≈35 minutes)

Purpose: the human counterpart to `docs/regression-matrix.md`. The
matrix proves the software behaves; this script proves a person can
operate it and learn from it. **Not yet performed by humans** — run it
on the weakest real device available, with no developer in the room,
and record what actually happens (including every hesitation).

You need: two devices (or two browser profiles), the app opened once
online (PWA) or the portable HTML file, and whatever real method the
school uses to move files (USB, LMS, shared drive). Be honest about
that method — if there isn't one, stop and write that down: it is a
finding, not a prep failure.

## Student (device/profile B, ≈20 min)

1. **Get in.** Import the teacher's class pack (teacher prepared it
   below, or first use). Choose your nickname. *Pass:* you are in your
   own profile, and you can say which work is yours vs "Explore".
2. **Predict before you peek.** Open Experiment 2 (Mr. Copper and Miss
   Sulfate). Pick magnesium. Before running, say out loud what you
   expect to see and why. *Pass:* the app makes you commit before any
   result shows.
3. **Run and record.** Run the trial. In "Record what you saw", type
   one sentence in your own words about what changed. *Pass:* your
   sentence is kept and visible in the evidence.
4. **Explain the concept.** Go to Explain. Answer until complete.
   Then, out loud to the observer: "Why did a reddish coating appear
   on the magnesium?" *Pass:* you can explain it using the app's
   feedback ("magnesium loses electrons; copper ions gain them and
   deposit") — not just "because it's reactive".
5. **Resume.** Halfway through another lab, close and reopen the app.
   *Pass:* you land back in your lab with your trial intact.
6. **Send results back.** Export your results file by the school's
   file-transfer method. *Pass:* the file leaves the device and the
   teacher receives it (step T3).

## Teacher (device/profile A, ≈15 min)

1. **Set up solo.** Set the 4-digit PIN. Create a class (name + 3–5
   nicknames/initials, one mission). Save the class pack file and
   move it to the student device. *Pass:* no help needed; note the
   time and every confusing label verbatim.
2. **Read before they run (optional, 2 min).** Open any Lab preview /
   lesson plan; print it. *Pass:* you could teach the lesson from the
   printout without opening the app.
3. **Receive evidence.** Import the student's results file. *Pass:*
   you can answer, from the dashboard alone: Did they finish? What
   was their first prediction? Which idea did they miss first, and
   what will you reteach tomorrow?
4. **Backup round-trip.** On the student device, export a `.rustcoast`
   backup (Your data → Back up). On a fresh profile/device, restore
   it. *Pass:* progress, class and results are all back; nothing was
   uploaded anywhere.
5. **Offline reopen.** Enable airplane mode (PWA) or open the portable
   HTML from its folder. *Pass:* the app opens and your lab/profile
   is there. (On `file://`, storage may legitimately warn — record
   exactly what it says.)

## Record sheet (fill one per playtest)

| Field | Entry |
|---|---|
| Date / tester initials | |
| Student device + browser + version | |
| Teacher device + browser + version | |
| App form (installed PWA / portable HTML) + build date | |
| File-transfer method actually used | |
| Student steps 1–6 (pass/fail + note) | |
| Teacher steps 1–5 (pass/fail + note) | |
| Concept explained back correctly? (Y/N + their words) | |
| Anything you wanted a developer for | |

Automated evidence (what machines already proved) lives in
`docs/regression-matrix.md`; do not copy its PASS marks into this
sheet — only what a human observed.
