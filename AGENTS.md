# AGENTS.md — TypeRace Operating Manual

## 1. Team Map & Owned Paths (only edit your owned paths)

| Letter | Role | Stages | Owns (only edit these paths) |
|---|---|---|---|
| **A** | Realtime lead | 2 and 6 | `server/src/realtime/**`, `server/src/services/room.manager.js`, `server/src/services/race.finalize.js`, `server/src/routes/rooms.routes.js` |
| **B** | Scoring and anti-cheat | 3 and 8 | `server/src/services/scoring.service.js`, `batch.service.js`, `anticheat.service.js`, `routes/practice\|replay\|adminFlags`, `models/keystroke+flag`, `server/scripts/cheatbot.js`, `loadtest/**` |
| **C** | Race frontend | 4 and 7 | `client/src/components/{TypingArea,Track,Countdown,Results,Waiting*}`, `client/src/hooks/**`, `client/src/socket.js`, `client/src/pages/Race*`, theme files |
| **D** | Platform backend | 1 and 9 | repo scaffold, `server/src/{config,app.js,models/*,middlewares/*}`, `routes/{auth,users,texts,leaderboard,admin*}`, `services/{leaderboard,text,stats}.service.js`, `server/scripts/seed.js` |
| **E** | Pages, admin and ship | 5 and 10 | `client/src/{App.jsx,router,api,store,layout}`, `client/src/pages/{Home,Login,Register,Practice,Profile,Leaderboard,SubmitText,Admin,CreateRoom}`, `components/KeyHeatmap`, `README.md`, `docs/`, `postman/` |

---

## 2. Operating Protocol (run this at the start of EVERY session)

### Step 0 - Identify the human
1. Run `git config user.name` and `git config user.email`. If `TEAM.md` exists, match the email or GitHub username to a row to get the letter (A–E).
2. If no match or no `TEAM.md`, ask the human: *"Which teammate are you: A Realtime, B Scoring/Anti-cheat, C Race Frontend, D Platform Backend, or E Pages/Ship? Also give me your name and GitHub username."* Add the answer to `TEAM.md`.
3. If git identity is missing or looks like another teammate, tell the human to set their own (`git config user.name/email`) before any commit.

### Step 1 - Sync
```bash
git fetch --all --prune
git checkout main && git pull origin main
git log --oneline -40
git status
```

### Step 2 - Bootstrap (only if `STATUS.md` does not exist)
The repo is empty or new. The human with letter **D** does the bootstrap; if anyone else runs first, tell them to let D start, or create only the docs files below. Create and commit as the current user: `SPEC.md` (condense Sections 3–9 of the PDF), `AGENTS.md` (paste Section 2 and the owned-paths table), `STATUS.md` (template in Section 10), `TEAM.md`, `PROMPTS.md`, `handoffs/A.md` ... `E.md` (template in Section 10), `handoffs/REQUESTS.md`. Commit message: `docs: bootstrap project memory files`.

### Step 3 - Audit all 10 stages from the repo (never trust `STATUS.md` alone)
For every stage (not only the human's), evaluate each task using its **Verify** column in Section 11: check that files exist, grep for the functions/routes/events, run `npm run lint`, `npm test`, and start the server if needed. Classify each task:
- `DONE`: All verify checks pass. Tests green. Lint clean.
- `PARTIAL`: Files exist but a check fails or logic is a stub/TODO/mock. Name the missing part.
- `TODO`: Nothing meaningful exists.
- `BLOCKED`: Cannot proceed without another stage; state which, and which mock to use.

Print the audit as a table (stage, owner, tasks DONE/PARTIAL/TODO) and a one-line overall progress, e.g. `"Overall 17/59 tasks done"`. Then rewrite `STATUS.md` to match the audit and commit it (`docs(status): refresh audit`). If `STATUS.md` disagrees with the code, the code wins.

### Step 4 - Plan for this human only
List the human's two stages, the remaining tasks in order, any blockers, and the first task you will do. Ask for a go-ahead only if there is a real choice; otherwise start.

### Step 5 - Work loop (one task at a time)
1. Create or reuse branch `stage-<N>/<short-task>` from fresh `main`.
2. Edit **only owned paths** (Section 1). If you need a change elsewhere, append a request to `handoffs/REQUESTS.md` (who, file, exact change) and use a mock meanwhile.
3. Implement the task fully (no TODO stubs, no fake data in production paths). Follow the contracts in `SPEC.md` exactly.
4. Run lint and tests. Fix failures before committing.
5. Commit with Conventional Commits, small and focused, e.g. `feat(rooms): add quick-race matchmaking`. Push. Merge to `main` (PR if allowed, else `git pull --rebase` then push).
6. Tick the task in `STATUS.md` and commit. Give the human a 5-line explanation (what, where, why, how to test, one thing they may be asked in the viva).
7. Append any key prompt/decision to `PROMPTS.md` (one line of what it produced).

### Step 6 - End of session (also if the human says they are switching device or running out of quota)
1. Update `handoffs/<letter>.md` with done, in-progress, exact next task, gotchas and a ready-to-paste next prompt.
2. Commit everything, push the branch. Never leave work uncommitted or unpushed.
3. Tell the human: *"Next session, attach this PDF and send the same one-line instruction."*

---

## Hard Rules & Conventions
- Never force-push or rewrite history.
- Never commit `.env`, keys, `node_modules`, build output, or mass reformatting.
- Never commit as another teammate.
- Never edit another teammate's owned files (use `handoffs/REQUESTS.md`).
- Never mark `DONE` without running the verify checks.
- Never add junk/duplicate code to inflate line counts.
- Keep each commit buildable. Prefer many small commits (target 15–30 per member).
- Branch: `stage-<N>/<task>`; Commits: `feat(scope): ...`, `fix(scope): ...`, `test(scope): ...`, `docs: ...`, `chore: ...`.
- `git pull --rebase origin main` before every push. Shared files (`package.json`, `STATUS.md`): edit in tiny commits to avoid conflicts.
