// Everyday staff requests must be accepted. Firebase refuses any request that needs more than 1,000 rule checks,
// so run this after every change to firestore.rules, including changes to the Plot Register part.
import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
let env, n = 0;
const day = (k = 0) => new Date(Date.now() + 19800000 - k * 864e5).toISOString().slice(0, 10), T = day();
const as = u => env.authenticatedContext(u).firestore(), seed = f => env.withSecurityRulesDisabled(c => f(c.firestore()));
const stamp = { t: serverTimestamp(), lat: 13.050315, lng: 77.393156, acc: 10, place: "so", dist: 5 };
const perm = (o = {}, e = "e1") => ({ empId: e, name: "N", type: "out", date: day(1), time: "18:00", place: "", reason: "Forgot", status: "pending", at: "x", appliedBy: "N", ...o });
const send = (u, p) => { const id = "p" + n++; return setDoc(doc(as(u), "perms/" + id), { id, ...p }); };
before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-staff", firestore: { rules: readFileSync(process.env.RULES || "../firestore.rules", "utf8"), host: "127.0.0.1", port: +(process.env.PORT || 8085) } });
  await seed(async f => {
    const U = { emp: { role: "employee", empId: "e1" }, empPlots: { role: "employee", empId: "e2", plotAccess: "edit" }, empOld: { role: "employee", empId: "e3", noPlots: true },
      staff: { role: "staff", empId: "e4", perms: { dashboard: "view" }, plotAccess: "view" }, manager: { role: "staff", manager: true, approveLeave: true, perms: { leave: "view", attendance: "view" } },
      hr: { role: "staff", perms: { leave: "edit", attendance: "edit" } }, sup: { role: "employee", empId: "e5" }, owner: { role: "owner" } };
    for (const [k, v] of Object.entries(U)) await setDoc(doc(f, "users/" + k), { active: true, name: k, ...v });
    for (const e of ["e1", "e2", "e3", "e4", "e5"]) await setDoc(doc(f, "employees/" + e), { status: "Active", ...(e === "e1" ? { supervisor: "e5" } : {}) });
  });
});
after(() => env?.cleanup());
const people = { emp: "e1", empPlots: "e2", empOld: "e3", staff: "e4" };
const kinds = { "forgot check-out": { type: "out" }, "forgot check-in": { type: "in", time: "10:00", place: "so" }, "backdate": { type: "back", time: "09:30", date: T, actual: "10:20" }, "late": { type: "late", time: "11:00", date: T }, "early leave": { type: "early", time: "16:30", date: T } };
for (const [k, o] of Object.entries(kinds)) test(`every login can ask for: ${k}`, async () => { for (const [u, e] of Object.entries(people)) await assertSucceeds(send(u, perm(o, e))); });
test("requests for the wrong day, person or time are refused", async () => {
  await assertSucceeds(send("emp", perm({ date: day(7) })));
  for (const o of [{ date: day(8) }, { date: T }, { empId: "e2" }, { status: "approved" }, { type: "forgive" }, { reason: "" }, { time: "09:00" }]) await assertFails(send("emp", perm(o)));
});
test("requests can be withdrawn, approved and added by HR", async () => {
  await seed(async f => { for (const k of ["a", "b", "c"]) await setDoc(doc(f, "perms/" + k), perm()); });
  await assertSucceeds(deleteDoc(doc(as("emp"), "perms/a")));
  for (const [u, k] of [["manager", "b"], ["hr", "c"], ["owner", "c"]]) await assertSucceeds(updateDoc(doc(as(u), "perms/" + k), { status: "approved", decidedOn: T, decidedBy: u }));
  await assertFails(updateDoc(doc(as("emp"), "perms/b"), { status: "approved" })); await assertSucceeds(send("hr", perm({ status: "approved" }))); await assertSucceeds(send("owner", perm({ type: "forgive", status: "approved" })));
});
test("check in, check out, photos and leave work for every login", async () => {
  for (const [u, e] of Object.entries(people)) {
    const c = doc(as(u), `checkins/${T}_${e}`);
    await assertSucceeds(setDoc(c, { empId: e, date: T, by: u, in: stamp })); await assertSucceeds(updateDoc(c, { out: stamp })); await assertFails(updateDoc(c, { out: stamp }));
    for (const k of ["in", "out"]) await assertSucceeds(setDoc(doc(as(u), `selfies/${T}_${e}_${k}`), { empId: e, date: T, kind: k, img: "x" }));
    await assertSucceeds(setDoc(doc(as(u), "leaves/" + e), { empId: e, status: "pending", from: T, to: T }));
  }
});
test("every check-in place works, up to the last one checked", async () => {
  const at = { ho: [12.97397, 77.51017], shivanpura: [13.056621, 77.426954] };
  for (const [place, [lat, lng]] of Object.entries(at)) { await seed(f => deleteDoc(doc(f, `checkins/${T}_e1`))); await assertSucceeds(setDoc(doc(as("emp"), `checkins/${T}_e1`), { empId: "e1", date: T, by: "emp", in: { ...stamp, place, lat, lng, note: "n" } })); }
});
test("a supervisor can approve a day", async () => {
  await assertSucceeds(setDoc(doc(as("sup"), `presence/${T}_e1`), { empId: "e1", date: T, status: "approved", by: "sup", byName: "S", at: "x" }));
});
