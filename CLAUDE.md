# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Badminton V2 — Project Instructions

Inherits all rules from global `~/.claude/CLAUDE.md`.

## Task Management

- Plans go in `tasks/todo.md`
- Lessons learned go in `tasks/lessons.md`

## Bug & Resolution Log

After every bug fixed or issue resolved, add an entry to `tasks/lessons.md` with:
- What the symptom was
- Root cause
- Fix applied

This applies to both code bugs and infrastructure issues (RLS, Realtime, migrations, etc).

## Documentation Standards

- Use CommonMark markdown
- Mermaid diagrams use v10+ syntax
- Do not include time estimates in documentation

<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan
at `specs/008-podium-celebration/plan.md`.
<!-- SPECKIT END -->


## Scheduling by prompt

When asked to make or discuss a session's match schedule, use `npm run schedule -- ...` in `badminton-v2/`
(usage in the header of `scripts/schedule/schedule.ts`): `sessions` → `show <session>` → `generate <session>
[--set k=v] [--pin "A,B v C,D"] [--wish "a-b"]` → `save <session> --confirm`. Default target is Neon dev; add
`--prod` for the live site. Always ask before any `save --prod`. Connection strings are in
`badminton-v2/.env.schedule` — never read it.

## Testing on localhost
- there is dev only button at the lower right where you can login as admin
- Start the `badminton-v2-dev` launcher: data and live updates come from Neon branch `dev`, sign-in from Supabase DEV. Reset dev's data with `scripts/neon/seed-dev.sql` via `scripts/neon/run-dev.mjs`, which only runs against dev. Schema changes go to Neon only: dev first, then production with my OK.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).


## Q&A log: `docs/qa-log.html`

Whenever I ask a question about how the code works, why something is designed the way it is, or you
explain project logic to me — **append it to `docs/qa-log.html`** before finishing your turn. It is a
single self-contained HTML file, grouped by topic (not chronological), and it is the reference I use
when explaining this project to other people.

- Add the question in my words, and a **short** answer — a few sentences, not the full chat reply.
  Include a concrete example, file path or measured number wherever one exists.
- Put it under the existing topic heading it belongs to; add a new heading only if none fits, and
  update the table of contents when you do.
- **Record corrections prominently.** If an earlier answer of mine turns out to be wrong, do not
  quietly replace it — mark it as a correction and say what was wrong, in the amber callout style
  already used. Those entries are the most valuable ones in the file: they stop the same wrong
  conclusion being reached twice.
- Skip purely mechanical exchanges ("run this command", "what did that error say") — the file is for
  explanations that would otherwise have to be re-derived, not a transcript.

## Self-learning

When I correct you or you catch yourself making a mistake, before continuing, add the lesson as a one-line rule under #LESSONS so it never happens again.

## LESSONS

- (Claude adds rules here)
- Never write `(data || [])` on a Supabase query when diagnosing — destructure `{ data, error }` and surface the error. A rejected request and an empty result are opposite findings, and `||` makes them look identical.
- A route tells you what mounts, not what it does on mount. Before calling navigation broken, open the component and look for redirect effects — don't conclude from the route table alone.
- Never parse `getComputedStyle(...).color` with a digit regex; Chromium returns `oklch()`/`oklab()`. Paint it into a 1x1 canvas and read `getImageData`.
- When auditing colours, sweep Tailwind arbitrary values too: `grep -rEo "(text|bg|border|fill|stroke|ring)-\[#[0-9A-Fa-f]{3,8}\]"`.
- Never nest a `<button>` inside a `<button>` — the HTML parser closes the outer one and silently truncates its contents. Use `<div role="radio|button" tabindex="0">` for a clickable row that contains controls.
- Write large file payloads with the Write tool, not a bash heredoc; heredocs over ~80 lines fail in this shell with `unexpected EOF`.
- When asked where something should go in the app, give a way to choose (an interactive mock) rather than a single prescription, unless only one option is actually viable.
- Never colour an <option> without first pinning color-scheme on the select. Chromium takes the popup background from the used color-scheme, which is light unless declared — so a dark-theme colour lands on a white popup. Safer still: set the option background too, so contrast holds whatever the popup does.
- An audit counter must never live inside its own `if (weight > 0)` guard — penalise conditionally, count unconditionally. A disabled weight then still reports the truth instead of a silent zero. (Made this mistake twice in one session.)
- When threading a new parameter through a scoring path, grep every call site. A "re-score at the end for display" sits outside the loop you are editing and defaults silently — the returned artifact was court-aware while the number describing it was not.
- Before changing a default weight because it "loses every trade", sweep it and measure. Near a physical ceiling the gradient is flat, and extra weight buys noise at the cost of every metric it outranks.
- Never stop at a checkpoint I chose myself. If the user asked for a feature and I split it into stages, finishing stage two and reporting done is me deciding the scope was smaller than they asked for. Either build all of it, or say up front which stages I am doing and why before starting.
- `npx tsc --noEmit` checks nothing in `badminton-v2` — `tsconfig.json` is a solution file with `"files": []`. Use `tsc -b`, which is what `npm run build` runs.
- An emoji sizes from `font-size` and an `<img>` from `height`. Put them in the same row without sizing both explicitly and one ends up half the other.
- A whole e2e suite failing at `page.goto` is a dead dev server, not a regression. Check the server is up before reading six red tests as six broken things.
- A test that hard-asserts an invariant the engine only satisfies probabilistically is passing by luck. Before "fixing" one that your change broke, measure the pre-change failure rate on the same seeds — identical rate means you exposed a latent flake, not caused a regression.
- A UI that loads a list must render a failed load as an error, never as the empty state. "Nobody yet" on a query that errored tells the user the opposite of the truth.
- In a POC's top-level `<script>`, never name a `const`/`let` after a window global (`top`, `name`, `status`, `parent`, `self`, `length`). It kills the whole script with "already been declared". Verifying via `eval` hides this — inject a real `<script>` element instead.
- Load the bencium skill (plus `ui-typography`) before any UI mockup or UI change, however quick. "It's only a POC" is not an exemption — the POC is where the design is decided.
- When a ranking excludes people (organisers, inactive players), filter them out before assigning positions, never after — otherwise they still occupy places and everyone behind them is scored too low.
- An empty queue or table proves nothing is pending, not that a feature is unused. Before calling an extension unused, grep migrations and check live functions/triggers/cron that call it.
- A POC's first screen must already show each option's effect. Never hide the sample behind a "press this to see it" step, and send the file with SendUserFile so it actually reaches the user.
- When asking the user to decide something, describe the thing in plain words (what it looks like, when it appears) and give an example. An internal name like "the celebration" or "the hold" means nothing to them.
- Before proposing a cheer-based award or stat, run it against the compulsory-cheering rule: each match everyone cheers the other three (1 partner, 2 opponents), so anything counting who cheers, how many, or opponent-vs-partner share is a constant. Also check the session Leaderboard tab and `TodayView` before proposing a per-session ranking.
- Before proposing a stats-based award, check the counting unit the existing board uses (`player_stats` counts games, not matches) and run the formula on prod data. Two of four award formulas I proposed from reasoning alone were noise or biased once measured.
- A player's level is `profiles.level` (no history); `session_registrations.level` is only a per-session override and is mostly NULL. Use override ?? profile level, as `useRoster` does, never the registration column alone.
- Player levels are private to the owner. Never propose or build anything player-facing that shows or implies a level, including "beat a higher-rated pair".
- When a query's answer contradicts a simpler sanity check, suspect the query first. I swapped which team won (`t1 = 0` means team 1 took no games) and nearly reported that weaker pairs win 79%.
- An expandable panel in a list row goes below the row as a full-width sibling, never inside the row's `flex-1` text column — at 390 px that column is ~60 px wide.
- Game numbers in the app are `matches.queue_position` and can have gaps (a removed game). Never derive "which games start together" from the number; use the position in the ordered queue.
- When a POC switches theme with `data-theme` on a wrapper, set `color` and `background` on that wrapper, not on `body` — `body` sits outside the switch and keeps the other theme's text colour. Screenshot both themes before calling it done.
- Never call a gate "the single gate" from memory notes. Grep for copies of its constants first — the Wins board had a private copy of `fetchEligiblePlayerIds` that memory said was gone.
- Under browser-pane viewport emulation, screenshot coordinates do not map to the page — click by `ref` from `find`, never by pixel. A missed click on a card that navigates looks exactly like a stopPropagation bug.
- vite-node takes `import.meta.env` from the repo's `.env*` files, not from `process.env` set in the script, so a script can silently hit DEV. Print the project ref before trusting any number from a prod script.
- When an export path differs from the preview path (masks, clips, a second SVG), verify by diffing the exported pixels against the preview render over the whole affected area — sampling a few edge pixels missed a mask that clipped shuttles only in the PNG.
- Never test in a browser tab the user may be using — open a new tab. Pressing Reset in the owner's tuner tab both wiped their work and exposed a bug they then hit.
- A Reset that reassigns state objects (`CARD = saved.CARD`) kills every control that captured the old object. Refill in place (clear keys, `Object.assign`).
- A retry inside a hook that every phone mounts multiplies by the device count. Back off (5/10/20/30 s), never a flat short interval — a flat 5 s retry during a DB stall recreates the Oct 4 outage load.
- Never recommend a mitigation (e.g. "restart clears swap") from reasoning alone. Measure it once first: a Supabase dashboard restart restarts Postgres, not the VM, and swap refilled within an hour.
- Never quote a cloud free-tier limit from memory, even flagged as unchecked — search it first. I said Oracle gives 24 GB; it was halved to 12 GB in June 2026.
- Count schema objects (FKs, policies, grants) with a `count(*)` query, never by eyeballing a listed result. I reported 22 FKs to `auth.users`; there were 24, plus 2 to `profiles`.
- A migration plan using `pg_restore --no-acl` must re-create grants explicitly. Dropping ACLs re-grants EXECUTE to PUBLIC on SECURITY DEFINER functions whose PUBLIC access was revoked.
- Never probe whether a server-side guard works with a destructive write. Test the guard with a harmless write first (or inside a branch snapshot) — I tested Neon `max-affected` with a DELETE, the guard was ignored, and it wiped the parity fixtures.
- When checking a deployed Vite bundle for a value (env var, URL), search every script the page loads, not just `index-*.js` — shared code (e.g. `supabase.ts`) lands in other chunks. Checking only the index file, I told the owner 2 of 4 Neon settings were missing mid-cutover; the real fault was a wrong token value.
- When a feature already exists in the app (e.g. the Subs panel), a copy on another surface (backup file, kiosk) reuses the app's logic and layout. Don't invent a new format: my one-line "Cris L3 (1 played, plays next) · …" list was unreadable, and its own sub rules disagreed with the app's.
- Never tell the user a control "is in use" or "works" from reading its markup — tap it first. I called the backup file's `#` jump links working; in a downloaded file they don't scroll at all.
- A "year" or "season" here is the owner's, not the calendar's. Ask for the last and first session of the boundary before designing around 1 January — the 2026 season ended Nov 15, not Dec 31.
- When offering how a minimum is counted, offer a rolling window ("past 12 months") alongside lifetime and this-season. I offered only lifetime vs this season; the owner's pick was the rolling window.
- A POC comparing two options must keep both readable at the pane's width (~440–660 px). Side-by-side phones stack or shrink to half size there; give a big A/B flip plus a one-line diff instead.
- When the user names a session, match that exact name in `schedule -- sessions` before generating. "Xmas party games placeholder" is not "🎁 Xmas Party 🎁" — I ran three drafts on the wrong session.
- Load a design skill (`journey` for navigation/flows, `impeccable` for visuals) before answering any UX question, not only before a mockup — and read what the affected pages already show first. My "logo + page title" top bar duplicated the H1 every page already has.
- Memory commitment (Committed_AS) is memory promised, not used. Report usage as RAM used + swap, and read chart totals from the tooltip, never from an axis tick.
- Before saying why a session is missing from a list, check which list: the player Sessions page shows only sessions the viewer registered for (plus open ones); the Admin page shows all. I blamed `closed_at` for Nov 22 when the viewer just wasn't registered.
- A redesign must keep what the old control already did well. Never turn a control that fits on screen into a horizontal scroller; if the new labels are wider, keep the old grid and short labels.

## .env Files

Never read `.env` files directly. Assume they contain sensitive credentials.

If you need configuration information, use another approach first, such as inspecting the application's configuration code, identifying the expected environment variable names, or asking me for the required value instead of accessing the `.env` file.

## Deciding the Code Approach

When choosing an implementation, prioritize correctness, maintainability, readability, and long term quality over execution time or development effort. Do not reject a better solution solely because it is more complex or would take longer to implement. Since you are an AI, do not use human effort estimates as a deciding factor unless I explicitly ask you to optimize for development time or implementation cost.

## Session memory: `project_memory.md` and `handoff.md`

Both live in project root folder. Always read and write them there — don't create copies elsewhere. Together they replace re-explaining project history at the start of every session.

**`project_memory.md`** is the durable record. **`handoff.md`** is the current snapshot. They're not interchangeable: something belongs in one or the other, never both, and never neither.

### At the start of every session

1. Read `project_memory.md` and `handoff.md` before doing anything else — before opening any code, before answering the user's request.
2. Treat `handoff.md` as the most recent snapshot — pick up exactly where it says work left off, don't re-derive it from git log or guesswork.
3. If something in the handoff is unclear, stale, or conflicts with the new request, ask before proceeding rather than silently picking an interpretation.


### At the end of every session — or whenever asked to "update memory" / "wrap up"

Update **both** files:

**`project_memory.md` — edit, don't append.**
- Long-term knowledge only: key decisions and *why* they were made, established conventions/naming/architecture, permanent project facts (goals, constraints, stack, stakeholders), and things tried and rejected (with the reason, so they don't get re-proposed later).
- Revise stale entries in place. An endlessly growing append-only log is not this file's job — if a decision changed, edit the entry that described the old one.
- Organize by topic/section, not chronologically. Keep a `Last updated: [date]` line at the top.
- Never put transient status here (e.g. "currently working on X") — that's `handoff.md`'s job, and putting it here means it never gets cleaned up.

**`handoff.md` — overwrite, don't append.**
- This file reflects only the *current* moment. Every update replaces its previous contents; it is never a running history.
- Include: date/time of update, what was just done this session, current state (what's working, what's broken, what's in progress), the immediate next step(s), and any open question the next session needs answered before continuing.
- A handful of short bullets per section — no paragraphs, no restating what's already durable enough to belong in `project_memory.md` instead.

### Git push at session end

After updating both memory files:
1. Push the current branch to dev.
2. Merge dev into main and push main too.
3. Always ask for confirmation before pushing. Never push automatically.

### Style rules for both

- Concise. No filler, no repeating content that already lives in the other file.
- Bullets and short headers, not prose.
- Never invent information to fill a gap — mark anything uncertain as "unclear" rather than guessing, since a wrong guess here compounds every session that reads it afterward.


## Visual Explanations

Create a self contained HTML file under `/docs/visual/` whenever an explanation
involves several moving parts, layered structure, a sequence of steps, or
relationships that are hard to follow as plain prose. Do this proactively
without waiting to be asked.

**Rules**
- One file per topic. Descriptive kebab case names, e.g.
  `auth-token-lifecycle.html`, `deployment-environments-compared.html`
- Single file only. Inline all CSS and JS. No external stylesheets, CDN links,
  build steps, or asset folders. The file must render correctly when opened
  directly from disk with no network access.
- The visual is the primary artifact. Keep supporting prose short and place it
  around the diagram.
- Overwrite the existing file when revisiting a topic rather than creating a
  versioned copy.
- Reply in chat with the file path plus a two or three sentence summary. Do not
  duplicate the full explanation in the chat response.

**Skip this for** single concept questions, quick syntax lookups, and anything
fully answerable in a short chat reply.

## Proof of Concept Files

POC HTML files go in `/temporary_files`, not in `docs/` or the app source tree.

## Reporting Information

- Report to me extremely concisely. Sacrifice grammar for brevity.
- Never drop negations, numbers, or warnings. "Not deployed" must not become "deployed".
- Keep code, commands, and error messages exact.


## Handling ambiguity

If a request is ambiguous:

- **Expensive to undo** (API or schema changes, renaming public interfaces,
  edits across multiple files): ask exactly ONE clarifying question first.
- **Cheap to undo** (filenames, formatting, small choices): decide, proceed,
  and state the assumption in one line.
- **Specs and planning:** ask as many questions as needed, in one block.

## When stuck

- After two failed attempts, stop. Do not try a third.
- Tell me what's blocking you and what you've already ruled out.



## Evidence over assumptions


- Don't trust assumptions when verifiable information exists. Check first, then act.
- State all assumptions used in the response.
- Separate **verified evidence** (cite the source) from **reasoning or inference**.
- Evidence before confidence.
