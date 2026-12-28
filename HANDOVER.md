# Handing this project to someone else

The app does not run on anyone's laptop or Claude account. It lives in two places:

| Place | What it holds |
|---|---|
| **GitHub** (`arvindproperties10/arvind-hrms`) | The app itself, and every saved version |
| **Firebase** (project `arvind-hrms`) | Staff, attendance, salaries, plots, logins and the safety rules |

If the old laptop or old Claude account is gone, the app keeps working.

## Before the old person leaves

1. **Save all work to GitHub.** Ask Claude: "Is everything saved to GitHub? List every branch and anything unsaved." Work that is only on a laptop is lost with the laptop.
2. **Give the new person the GitHub account.** Best: the company owns the `arvindproperties10` account, its email address, its phone number and its recovery codes. Do not rename the account: the app's web address contains its name.
3. **Add the new person to Firebase.** Firebase console → Project settings → Users and permissions → Add member → role **Owner**. Have at least two company people as Owner. Check who pays, if billing is on.
4. **Add the new administrator in the app** (see below) and have them sign in once.
5. **Take a full backup** and give it to the company privately. Never put it in GitHub: this repository is public.

## The new person starts

1. Install the Claude app and sign in with their own account. Install Git from https://git-scm.com.
2. In Claude Code, say: "Clone https://github.com/arvindproperties10/arvind-hrms and read CLAUDE.md and HANDOVER.md."
3. Make one tiny change and publish it, to prove they can, **before** the old person is removed.

Old Claude chats do not move across. Everything Claude needs to know is in `CLAUDE.md`, so keep it up to date.

## Cutting off the old person

Do this only after the new person has published a change and opened Firebase.

1. GitHub: change the password, sign out other sessions, and remove old access tokens, SSH keys and authorized apps.
2. Firebase: remove the old person from Users and permissions.
3. Firebase service key: make a new key, put it in GitHub → Settings → Secrets and variables → Actions → `FIREBASE_SA`, check that phone notifications still work, then delete the old key.
4. App: switch off the old person's login, or remove their administrator access.

## Adding an administrator

Home screen → Access control → find the person → set the HRMS type to **Administrator** and choose it a second time to confirm. If they have no login yet, create one first in Users & access.

- It works straight away. No code change is needed.
- Administrators see **everything**, including salaries and logins.
- One exception: in the Plot Register, Registered plots can be edited only by Akhilesh. That is written in the code (`REG_EDITORS` in `plots/app.js`, and `regEditor` in `firestore.rules`).

## If something stops working

- **Notifications stopped:** GitHub can pause timed jobs in a public repository after about 60 days without changes. GitHub → Actions → open the job → Enable.
- **A bad update went out:** ask Claude to "revert the last change on main".
