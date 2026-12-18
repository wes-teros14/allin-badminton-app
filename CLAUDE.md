# Project Instructions

Template version: 1.901 (Dec 17 2026)

Inherits all rules from global `~/.claude/CLAUDE.md`.

Never change the template version line. Only I bump it when I edit these instructions.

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

When I correct you or you catch yourself making a mistake, before continuing, add the lesson as a
one-line rule in `docs/lessons.md` so it never happens again. Lessons live only in that file, never
in this one.

@docs/lessons.md

## After compaction

If your context begins with a compaction summary (after `/compact` or auto-compact), do this before
continuing:

1. Re-read `docs/lessons.md` and `project_memory.md`.
2. Do not re-read `handoff.md` unless I ask. It describes the state when the session started, so
   mid-session it is stale; the compaction summary is the current state.

A `SessionStart` hook with matcher `compact` in `.claude/settings.json` injects a reminder and the
current lessons automatically. This section is the fallback if the hook does not fire.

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

### When I say "reload"

Re-read `docs/lessons.md` and `project_memory.md`. Do not re-read `handoff.md` unless I say
"reload with handoff". Reply with one line confirming which files were reloaded.

### When I say "update memory"

Update both files using the rules below. Do not commit or push.

**`project_memory.md` — edit, don't append.**
- Long-term knowledge only: key decisions and *why* they were made, established conventions/naming/architecture, permanent project facts (goals, constraints, stack, stakeholders), and things tried and rejected (with the reason, so they don't get re-proposed later).
- Revise stale entries in place. An endlessly growing append-only log is not this file's job — if a decision changed, edit the entry that described the old one.
- Organize by topic/section, not chronologically. Keep a `Last updated: [date]` line at the top.
- Never put transient status here (e.g. "currently working on X") — that's `handoff.md`'s job, and putting it here means it never gets cleaned up.

**`handoff.md` — overwrite, don't append.**
- This file reflects only the *current* moment. Every update replaces its previous contents; it is never a running history.
- Include: date/time of update, what was just done this session, current state (what's working, what's broken, what's in progress), the immediate next step(s), and any open question the next session needs answered before continuing.
- A handful of short bullets per section — no paragraphs, no restating what's already durable enough to belong in `project_memory.md` instead.

### When I say "end session"

Saying "end session" is my approval to push. Run this full sequence, in order,
without asking for confirmation. Never skip ahead.

1. Update `project_memory.md` and `handoff.md` (rules above). Also confirm
   `docs/qa-log.html` and `docs/lessons.md` are current.
2. Commit all changes, including the memory files, on the current branch.
3. Merge the current branch into `dev`, push `dev`.
   (If already on `dev`, just push it.)
4. Merge `dev` into `main`, push `main`.
5. Report `git status`, the commit summary, and what was pushed.

Stop and report instead of continuing if: a merge conflict occurs, a push is
rejected, or a push would need `--force`. Never force push.

Other push or merge requests outside "end session" do only what I ask,
still with confirmation before pushing. They do not update memory files.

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

### After changing files: say what changed, where, and why

Whenever a turn changes files, end the report with a change summary. I use it to review the work and to
explain it to others, so it must be readable without the chat around it.

- **One table: file | what changed | why.** Link each file. The "why" is the reason for the change, not a
  restatement of it ("SF no longer shows standard background elements", not "updated the entity name").
- **Group bookkeeping files** (`tasks/todo.md`, `docs/qa-log.html`, `docs/lessons.md`, `CLAUDE.md`, memory
  files) into one row unless their content is the point of the turn.
- **Say what was deliberately not changed** when I might expect it to be — e.g. "no schema change, so no
  `cds deploy`", "approuter not redeployed".
- **Separate verified from not verified**: what was tested and how (command, result), and what still is not.
- Only files changed in this turn. Generated or temporary files outside the project (scratchpad) don't count;
  generated files inside it (e.g. `cds import` output) do.
- Skip it for turns that change nothing.


## Handling ambiguity

If a request is ambiguous:

- **Expensive to undo** (API or schema changes, renaming public interfaces,
  edits across multiple files): ask exactly ONE clarifying question first.
- **Cheap to undo** (filenames, formatting, small choices): decide, proceed,
  and state the assumption in one line.
- **Specs and planning:** ask as many questions as needed, in one block.

## Recommendations

Whenever you recommend something (option, approach, library, tool, fix, next step), add:

- **Confidence:** a % (0-100) that it is the right choice for this project.
- **Reasoning:** the main reasons, a few bullets. Separate verified evidence (cite the source)
  from inference, per "Evidence over assumptions".

Format: `Recommend: <X> (75% confidence)` followed by the reasoning bullets.

Calibrate honestly. 90%+ only when verified evidence supports it; ~50% means a coin flip between
options. Do not inflate the number to sound decisive. If confidence is low because information is
missing, say what is missing.

## Key Decision Visuals

When implementing a project or feature requires me to make a key decision
(architecture, data model, integration pattern, library or tool choice, or
anything listed as expensive to undo under Handling ambiguity), create a self
contained HTML file under `/docs/visual/decisions/` before asking the question.

**The visual must show**
- The question in one plain sentence, and why it needs deciding now.
- Each option side by side: how it works (a small diagram where the flow or
  structure differs), pros, cons, and how hard it is to reverse later.
- Impact of each option on the rest of the project: affected files, components,
  interfaces, data, and future features.
- Your recommendation with its % confidence and reasoning (see Recommendations), clearly
  marked, while leaving the choice to me.

**Rules**
- Same file rules as Visual Explanations: single file, inline CSS and JS,
  renders offline from disk.
- Name the file after the decision, e.g. `decision-auth-provider.html`.
- In chat, give the file path, the question, the option names, and your
  recommendation with % confidence so I can answer without opening the file.
  Then stop and wait for my answer.
- After I decide, mark the chosen option at the top of the file and record the
  decision with its reason in `project_memory.md`.

**Skip this for** choices that are cheap to undo. Those are still decided,
applied, and stated in one line as described under Handling ambiguity.

## When stuck

- After two failed attempts, stop. Do not try a third.
- Tell me what's blocking you and what you've already ruled out.


## Evidence over assumptions

- Don't trust assumptions when verifiable information exists. Check first, then act.
- State all assumptions used in the response.
- Separate **verified evidence** (cite the source) from **reasoning or inference**.
- Evidence before confidence.


## Testing

**DO NOT change a test so that the code under test passes.** A failing test means the code is wrong
until proven otherwise. Fix the implementation, not the test.

- Banned ways of getting to green: editing expected values, weakening or deleting assertions,
  loosening tolerances or timeouts, adding `skip`/`xfail`/`only`, deleting tests, catching the error
  inside the test, or mocking out the behavior being tested.
- If you believe a test itself is wrong (outdated spec, bug in the test), stop. Tell me which test,
  why you think it is wrong, and the evidence. Change it only after I approve.
- Adding new tests for new behavior is fine. Changing existing tests is only fine when I asked for the
  behavior change they cover — say so in the change summary.
- Never claim tests pass without running them. Report the exact command and the pass/fail/skip counts.
- After two failed fix attempts, the "When stuck" rule applies: stop and report, do not touch the test.


## Writing text: ASD-STE100

Write all text meant for other people in
[ASD-STE100 Simplified Technical English](https://www.asd-ste100.org/). This covers:

- UI text: labels, buttons, menus, tooltips, error/validation messages, empty states,
  confirmations, help text.
- Docs: README, setup guides, procedures, `docs/qa-log.html`, `docs/visual/`,
  `docs/visual/decisions/`.
- Code comments and docstrings.
- Commit messages.

**Rules**
- **One word, one meaning.** Use the same word for the same thing everywhere. Do not use
  synonyms for variety ("Delete" on one screen means "Delete" on all screens, not "Remove").
- **Simple, common words.** Use the most basic word that is correct ("use", not "utilize";
  "start", not "initiate"). Technical names (product names, field names, units) are permitted.
- **Short sentences.** Procedures (instructions): max 20 words per sentence. Descriptions:
  max 25 words per sentence. Paragraphs: max 6 sentences.
- **One instruction per sentence.** Write instructions in the imperative ("Select the file."),
  not "You should select the file" or "The file can be selected".
- **Active voice.** Say who or what does the action ("The system saves the record"), not
  passive ("The record is saved").
- **Write the condition first.** "If the upload fails, try again", not "Try again if the
  upload fails".
- **No ambiguous constructions.** Do not use "-ing" words as nouns, slang, idioms, or
  noun clusters longer than 3 words. Keep articles ("the", "a") when they make the meaning clear.
- **Warnings and cautions** start with a clear command and then give the reason or risk.
- Where a rule makes a UI label too long to fit, keep the meaning and shorten the label;
  do not drop a negation, a number, or a unit.

Does not apply to:
- Chat reports to me. "Reporting Information" (brevity over grammar) wins there.
- `project_memory.md`, `handoff.md`, `docs/lessons.md`. Keep them as terse bullets.
- Code identifiers (variable, function, file names).


## When working on UI

- Don't add decorative taglines, subtitles, or explanatory blurbs. If a screen
  only makes sense with extra text, improve the layout or labels instead.
- Keep text that carries information: error/validation messages, units,
  empty states, confirmations for destructive actions, and accessibility labels.

### Banned patterns

These make a UI look like generic AI template output. Don't use them unless I ask
for one by name. If an existing screen already uses one, don't spread it to new
screens; mention it in the report instead.

- **Cards inside cards.** One level of container only. Group content inside a card
  with spacing, dividers, or headings, not another bordered box.
- **No off-system styling.** Every color, gradient, shadow, radius, font and effect must
  come from the project's existing design tokens. Don't add trendy defaults
  (e.g. purple-to-pink gradients, glassmorphism, glows). If a token is missing, ask.
- **Pills on everything.** No rows of decorative pill/chip tags. Use pills only for
  real interactive filters or status values; otherwise use plain text, tabs, or a select.
- **Three cards, icon on top.** No default three-column grid of icon + title + blurb.
  Lay content out by what it is: list, table, or text.
- **Emoji as icons.** Use an SVG icon set, or no icon.
- **An arrow on every link.** No trailing `→` by default. Use an arrow only where it
  signals direction (next step in a flow, external link).
- **Everything stacked on one page.** No page that stacks several separate items (one
  section per job, per country, per report) one under the other. Show one at a time and
  let the user pick it with a dropdown (select). Stack them only when I ask for one page.