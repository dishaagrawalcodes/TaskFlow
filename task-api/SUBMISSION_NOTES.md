# Submission Notes

## What I'd test next with more time

- **Concurrent/rapid requests against the in-memory store.** Everything here
  is synchronous and single-process, but if this ever moves to a real
  datastore or gets load-tested, I'd want tests around double-completing a
  task, or two PUTs racing on the same id, to lock in the intended
  last-write-wins (or reject-conflict) behavior explicitly rather than by
  accident.
- **Input fuzzing on `page`/`limit`.** I covered `0`, missing values, and
  normal values, but not negative numbers, floats (`page=1.5`), or huge
  values (`limit=999999`) — `parseInt` and `Array.slice` are forgiving, but
  I haven't pinned down the intended behavior for degenerate input with a
  test.
- **The global error middleware in `app.js`.** Nothing in the current routes
  calls `next(err)`, so the 500 handler is dead code as far as tests can
  reach — I'd add a way to trigger it (or a deliberately-throwing test
  route) to confirm it actually returns `{ error: 'Internal server error' }`
  and doesn't leak stack traces.
- **`assignee` validation depth.** Right now any non-empty string is
  accepted — no length cap, no format check. Whether that's fine depends on
  whether `assignee` is meant to be a free-text name or should eventually
  reference a real user/account; I'd want an answer to that before adding
  more validation than the task asked for.
- **Bugs #1 and #3 from `BUGS.md`**, once someone signs off on the intended
  fix — right now they're documented as intentionally-failing tests so the
  suite calls them out without silently hiding them.

## What surprised me in the codebase

- **The `update()` mass-assignment issue (Bug #4).** It's an easy pattern to
  write (`{...existing, ...body}`) and an easy one to miss in review, and it
  quietly lets a client rewrite a record's `id`. Nothing else in the code
  suggested carelessness — the rest is fairly clean and small — so this one
  stood out as the kind of bug that survives code review because the happy
  path always looks fine.
- **`completeTask` resetting `priority` to `'medium'`.** It's such a
  specific, oddly-placed line that I initially assumed it must be
  intentional (maybe "completed tasks are archived at medium priority" was
  a real business rule somewhere), but nothing in the README or task shape
  doc supports that, and it silently destroys data the user entered. Worth
  a two-line Slack message to whoever wrote it before assuming either way.
- **How small the surface area actually is.** Once `taskService.js` and
  `validators.js` were read once, the rest of the routes followed a very
  consistent pattern (validate → call service → 404 or 200/201/204), which
  made writing the `assign` endpoint mostly a copy of the existing
  `complete` endpoint's shape plus a validator. Consistent codebases are
  much faster to extend safely.

## Questions I'd ask before shipping this to production

1. **Is the in-memory store intentional for this stage, or is a real
   datastore coming?** Changes what's worth hardening now (e.g., concurrency
   handling) vs. later.
2. **Was `completeTask`'s priority reset intentional?** (Bug #3 above) —
   I don't want to "fix" a real business rule by mistake.
3. **What should happen on reassignment of an already-assigned task —
   silent overwrite (what I implemented) or should it be rejected/require
   an explicit "unassign" step first?** I picked overwrite because it
   matches the pattern of every other mutating endpoint in this API (PUT,
   complete) not requiring a "clean slate" precondition, but it's a genuine
   product decision, not just an engineering one.
4. **Does `assignee` need to reference a real user/account eventually**, or
   is free-text always fine? Affects whether more validation is worth adding
   now versus over-engineering a field that might get replaced.
5. **What's the authority on the task-shape docs** — `README.md`'s status
   enum (`pending | in-progress | completed`) doesn't match what the code
   and validators actually enforce (`todo | in_progress | done`). Someone
   integrating against the README would get 400s immediately.
