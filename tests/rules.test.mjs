// How to run: see tests/README.md. Uses the project name demo-hrms, which can't reach the real database.
import { test, before, beforeEach, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, collection, getDocs, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from "firebase/firestore";

let env;
const as = uid => env.authenticatedContext(uid).firestore();
const USERS = {
  owner: { role: "owner" }, editor: { role: "staff", plotAccess: "edit" }, viewer: { role: "staff", plotAccess: "view" },
  unset: { role: "employee", empId: "e1" }, pay: { role: "staff", perms: { payroll: "edit" }, plotAccess: "none" }
};
before(async () => { env = await initializeTestEnvironment({ projectId: "demo-hrms", firestore: { rules: readFileSync(process.env.RULES || "../firestore.rules", "utf8"), host: "127.0.0.1", port: +(process.env.PORT || 8085) } }); });
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore(), put = (p, d) => setDoc(doc(f, p), d);
    for (const [u, d] of Object.entries(USERS)) await put("users/" + u, { active: true, uid: u, ...d });
    await put("meta/owner", { uid: "owner" }); await put("employees/e1", { status: "Active" });
    await put("pr_plots/free", { status: "Available" }); await put("pr_details/free", { phone: "1" });
    await put("pr_plots/booked", { status: "Booked", dates: { Booked: "2026-12-01" } });
    await put("pr_plots/okd", { status: "Booked", dates: { Booked: "2026-12-01" } });
    await put("pr_paystatus/okd", { down: true, booked: "2026-12-01", reg: true, rbooked: "2026-12-01" });
    await put("pr_plots/stale", { status: "Booked", dates: { Booked: "2026-12-20" } });
    await put("pr_paystatus/stale", { down: true, booked: "2026-12-01" });
    await put("pr_plots/held", { status: "On hold", dates: { "On hold": "2026-12-01" } });
    await put("pr_plots/reg", { status: "Registered", buyer: "A" });
    await put("pr_log/old", { by: "editor" }); await put("paylog/old", { by: "pay" });
    await put("data/hr/payruns/2026-11", { status: "final", rows: { e1: { net: 1 } } }); await put("payslips/e1_2026-11", { ym: "2026-11", empId: "e1", net: 1 });
  });
});
const log = by => ({ by, at: serverTimestamp(), action: "edit" });

test("a login with no plot access set can't read or change plots", async () => {
  await assertFails(getDoc(doc(as("unset"), "pr_plots/free"))); await assertFails(getDoc(doc(as("unset"), "pr_details/free")));
  await assertFails(updateDoc(doc(as("unset"), "pr_plots/free"), { buyer: "x" }));
});
test("a viewer sees plots but not private details", async () => {
  await assertSucceeds(getDoc(doc(as("viewer"), "pr_plots/free"))); await assertFails(getDoc(doc(as("viewer"), "pr_details/free")));
  await assertFails(updateDoc(doc(as("viewer"), "pr_plots/free"), { buyer: "x" }));
});
test("an editor can book, with details and log saved together", async () => {
  const f = as("editor"), b = writeBatch(f);
  b.update(doc(f, "pr_plots/free"), { status: "Booked", buyer: "x", "dates.Booked": "2026-12-28" }); b.set(doc(f, "pr_details/free"), { phone: "2" }); b.set(doc(f, "pr_log/n1"), log("editor"));
  await assertSucceeds(b.commit());
});
test("Agreement and Registration need this booking's approval", async () => {
  const f = as("editor");
  await assertFails(updateDoc(doc(f, "pr_plots/booked"), { status: "Agreement" })); await assertFails(updateDoc(doc(f, "pr_plots/booked"), { status: "Registered" }));
  await assertFails(updateDoc(doc(f, "pr_plots/stale"), { status: "Agreement" }));
  await assertSucceeds(updateDoc(doc(f, "pr_plots/okd"), { status: "Agreement" })); await assertSucceeds(updateDoc(doc(f, "pr_plots/okd"), { status: "Registered" }));
});
test("held and registered plots are protected; administrators are not blocked", async () => {
  await assertFails(updateDoc(doc(as("editor"), "pr_plots/held"), { status: "Available" })); await assertFails(updateDoc(doc(as("editor"), "pr_plots/reg"), { buyer: "B" }));
  await assertSucceeds(updateDoc(doc(as("owner"), "pr_plots/held"), { status: "Available" })); await assertSucceeds(updateDoc(doc(as("owner"), "pr_plots/booked"), { status: "Agreement" }));
});
test("editors can't delete plots or details, or approve their own requests", async () => {
  await assertFails(deleteDoc(doc(as("editor"), "pr_plots/free"))); await assertFails(deleteDoc(doc(as("editor"), "pr_details/free")));
  await assertFails(setDoc(doc(as("editor"), "pr_paystatus/booked"), { down: true, booked: "2026-12-01" }));
});
test("permanent records can't be changed, deleted or faked, even by the owner", async () => {
  for (const p of ["pr_log/old", "paylog/old"]) { await assertFails(updateDoc(doc(as("owner"), p), { by: "x" })); await assertFails(deleteDoc(doc(as("owner"), p))); }
  await assertFails(setDoc(doc(as("editor"), "pr_log/n2"), log("owner"))); await assertFails(setDoc(doc(as("editor"), "pr_log/n3"), { by: "editor", at: new Date(0) }));
});
test("a finalized month is locked until reopened", async () => {
  for (const u of ["pay", "owner"]) { const f = as(u);
    await assertFails(updateDoc(doc(f, "data/hr/payruns/2026-11"), { "rows.e1.net": 9 })); await assertFails(updateDoc(doc(f, "payslips/e1_2026-11"), { net: 9 }));
    await assertFails(updateDoc(doc(f, "data/hr/payruns/2026-11"), { status: "reopened", "rows.e1.net": 9 })); }
  await assertFails(deleteDoc(doc(as("pay"), "payslips/e1_2026-11"))); await assertFails(deleteDoc(doc(as("pay"), "data/hr/payruns/2026-11")));
});
test("reopen, then finalize again, each as one save", async () => {
  const f = as("pay"); let b = writeBatch(f);
  b.update(doc(f, "data/hr/payruns/2026-11"), { status: "reopened", reopenedAt: "x", by: "pay" }); b.set(doc(f, "paylog/a"), log("pay")); b.delete(doc(f, "payslips/e1_2026-11")); b.delete(doc(f, "payslips/none_2026-11"));
  await assertSucceeds(b.commit());
  b = writeBatch(f); b.set(doc(f, "data/hr/payruns/2026-11"), { status: "final", rows: {} }); b.set(doc(f, "paylog/b"), log("pay")); b.set(doc(f, "payslips/e1_2026-11"), { ym: "2026-11", empId: "e1", net: 2 });
  await assertSucceeds(b.commit());
});
test("only an administrator can restore selfies", async () => {
  await assertSucceeds(setDoc(doc(as("owner"), "selfies/s"), { date: "2026-01-01" })); await assertFails(setDoc(doc(as("pay"), "selfies/s2"), { date: "2026-01-01" }));
});
test("an administrator can read everything the backup needs", async () => {
  const app = readFileSync(process.env.APP || "../index.html", "utf8");
  const cols = JSON.parse(app.match(/const BK_COLS = (\[.*?\]);/)[1]);
  const ref = ["users", "logins", "paylog", "pr_log", "pr_meta", "pr_people", ...["", "lakeview-", "vruksha-", "orchids-"].flatMap(p => ["plots", "details", "paystatus"].map(k => `pr_${p}${k}`))];
  for (const c of [...cols, ...ref]) await assertSucceeds(getDocs(collection(as("owner"), c)));
});
test("a backup with a finalized month can be restored into an empty database", async () => {
  const f = as("owner");
  let b = writeBatch(f); b.set(doc(f, "payslips/e1_2026-10"), { ym: "2026-10", empId: "e1" }); b.set(doc(f, "selfies/r"), { date: "2026-10-01" }); b.set(doc(f, "faces/e1"), { x: 1 }); b.set(doc(f, "presence/2026-10-01_e1"), { empId: "e1", status: "approved" });
  await assertSucceeds(b.commit());
  await assertSucceeds(setDoc(doc(f, "data/hr/payruns/2026-10"), { status: "final", rows: {} }));
});
test("an editor can cancel, re-book, undo and hold a plot, in every project", async () => {
  for (const pre of ["", "lakeview-", "vruksha-", "orchids-"]) {
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), `pr_${pre}plots/z`), { status: "Booked", dates: { Booked: "2026-12-01" } }));
    const d = doc(as("editor"), `pr_${pre}plots/z`), save = x => assertSucceeds(setDoc(d, x));
    await save({ status: "Available", dates: {} }); await save({ status: "Booked", dates: { Booked: "2026-12-01" } });
    await assertFails(updateDoc(d, { status: "Agreement" }));
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), `pr_${pre}paystatus/z`), { down: true, booked: "2026-12-01", hold: true, hdate: "2026-12-05" }));
    await assertSucceeds(updateDoc(d, { status: "Agreement" })); await save({ status: "On hold", dates: { "On hold": "2026-12-05" } }); await save({ status: "Available", dates: {} });
  }
});
