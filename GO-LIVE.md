# Putting the safety fixes live

Do this in a quiet hour, not while payroll is being finalized. Steps 3 and 4 belong together.

1. **If `firestore.rules` has changed since it was last tested, test it again.** See `tests/README.md`. Every test must pass.
2. **Back up.** Users & access → Download backup. Plot Register → owner screen → Download all data. In the Firebase console → Firestore → Rules, copy the current rules into a file: that is your way back.
3. **Choose Plot Register access for everyone.** Access control → set everyone to **No access**, then set View, Edit or Admin for the people who need it. Do this even for people already shown as Edit: once the new rules are published, a login that was never set has no access.
4. **Publish the rules.** Paste all of `firestore.rules` into Firebase console → Firestore → Rules → Publish.
5. **Publish the app** straight afterwards, by merging this branch into `main`. Phones update themselves the next time the app opens.
6. **Check.** As an editor: edit a plot, and try to move an unapproved booking to Agreement (it must refuse). As a login with no access: the Plot Register must not open.

**Going back:** publish the rules you saved in step 2 and revert the merge.
