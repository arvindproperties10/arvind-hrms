# Notes for Claude

Srigandha / Arvind Properties staff app (HRMS + Plot Register), used daily by real staff. The people you talk to are usually not technical: use simple words, say what will change and whether you recommend it.

Read `README.md` (what it does), `HANDOVER.md` (ownership) and `GO-LIVE.md` (publishing the safety fixes) first.

## Never do these without a clear yes
- Push or merge to `main`: GitHub Pages publishes it to all staff.
- Publish `firestore.rules`, or change live data or anyone's access.
- Put customer data, backups, passwords or keys in this repository. It is public.

## How it is built
- Plain HTML and JavaScript, no build step. `index.html` is the HRMS, `plots/` the Plot Register, `face/` face check-in, `fb.js` the Firebase wrapper, `notify/` phone notifications run by GitHub Actions (secret `FIREBASE_SA`).
- `firestore.rules` is the real security. Hiding something on screen is not enough. Rules are pasted into the Firebase console by hand, so the live copy can differ from this file: compare before replacing.
- Roles are in `users/{uid}`: `role` is `owner` (shown as Administrator), `staff` or `employee`; `perms` per section; `plotAccess` none/view/edit/admin. There can be several administrators.
- Plot Register collections start with `pr_`; the wrapper in `plots/index.html` adds the prefix.
- Save related records together with `db.commit(checks, ops)`, which also detects two people editing at once. `pr_log` and `paylog` are permanent logs.

## Each release
- Work on a branch and test. Rules tests: `tests/README.md`. Add a test for every new rule.
- Change `APP_VERSION` in `index.html` and `version.json` together. Change the cache names in `sw.js` and `plots/sw.js`, and the `?v=` numbers of any changed file, or phones keep the old version.
- Commit often and get the owner's yes to push, so no work exists on only one laptop. Update this file when a decision changes.

## Next: Accounts (agreed, not built)
- A separate page like `plots/`, not more code in `index.html`.
- Access is its own permission, off for everyone by default. Only the accounts executive (records) and Akhilesh (sees all, approves). Other administrators do **not** get it automatically; two more may be added later and must be addable from the app, never by user ID in code.
- Order: money received and receipts; customer balances and due dates; money paid out; agreements and registrations linked to plots; reports.
- Posted entries are never edited or deleted; correct them with a reversal that records who and when. Calculations need tests. Store money in paise as whole numbers.
- Records are in paper books today. Old books stay on paper, so opening balances must be entered for running customers, cash and bank.
- The app records money. It never moves it.
