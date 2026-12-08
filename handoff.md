# Handoff — current snapshot

Updated: 2026-12-08 Manila. Overwrite this file on every update; it is never a running history.

## Done this session
- Outage check (owner's ~5 min unreachable): no Supabase errors, no failed Neon operations in 24 h. Cause unknown.
- AWS migration researched (official Singapore price list): as-is $25–40/month; serverless rewrite (Lambda + DSQL +
  Cognito + AppSync Events) ≈ $0–1/month. Draft plan `tasks/aws-migration-plan.md`. **Not decided, nothing built.**
- Shuttle inventory query: no entries before 2026-05-08 (none from 2025); Dmantis entries listed for the owner.
- Q&A log: outage, AWS cost + correction. Lesson: AWS prices from Price List CSVs only.

## Current state
- Earlier: awards URL not found in live bundle (before a rebuild). Not rechecked.
- Court count: NOT verified on Sessions-page cards, light theme, 390 px, prod. Owner doing the visual test.
- NOT verified: prod winner edit on `/data`; Finish Session awards ping; a real `awards-daily` run.
- Untracked, left alone: skill folders, xmas reports, `temporary_files` mocks, `new gc logo.png`, `temp/`, `agent/`, `.codex/`.
- Neon CLI current branch is `production` — always pass `--branch dev` for dev work.

## Next steps
1. Search the live bundle (every script) for `aoa3nyat-awards`; if missing, redeploy prod without build cache.
2. Owner feedback on the court icon.
3. Owner: one winner edit on prod `/data`, then revert.
4. After the next Finish Session: check prod `notifications` where `type = 'award'` and the function's logs.

## Open questions
- Outage: what time (Manila) and what did the screen show?
- Shuttles: what did "1 day 5 to 9 Dmantis" mean (a date, a model, a quantity)?
- AWS: why migrate (reliability, one platform, learning)? Only then a decision visual + prototype.
- Carried over: Supabase 500/52x token-refresh retry; iPhone Safari WebP; kiosk insert rule; offline-backup phone check;
  Nov 1 session not closed; prod `service_role` not rotated; old Neon branches; migration 092 comment still says 1280.
