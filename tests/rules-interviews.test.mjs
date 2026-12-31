// قواعد المقابلات: سرية التقييم، والقرار من اللجنة نفسها
import a from "node:assert/strict";
import { test } from "node:test";
import { check, load } from "./lib/rules.mjs";

const R = load(new URL("../firestore.rules", import.meta.url));
const IV = { no: 1, name: "x", panel: ["0003", "0004", "0005"], open: ["0003", "0004", "0005"], names: {}, scribe: "0004", done: ["0004"], ans: Array(10).fill(""), dec: null, state: "open", result: "", date: "2027-01-07", statusKey: "k" };
const EV = { m: [5, 4, 4, 4, 3], rec: "yes", why: "x", plus: "", minus: "", sub: true };
const U = { admin: "0001", sec: "0002", panSec: "0003", scr: "0004", pan: "0005", oth: "0009" };
const base = (iv = {}) => ({
  ...Object.fromEntries(Object.entries(U).map(([u, n]) => ["users/" + u, { memberNumber: n, roles: { admin: ["admin"], sec: ["secretary"], panSec: ["secretary"] }[u] || [] }])),
  "interviews/V": { ...IV, ...iv },
  "interviews/V/evals/0004": EV,
});
const ok = (u, op, path, after, iv, more = {}) => {
  const DB = { ...base(iv), ...more },
    before = DB[path],
    next = after ? { ...before, ...after } : undefined;
  return check(R, DB, u, u && `m${U[u]}@wefaq-rovers.app`, { op, path, before, after: next, dbAfter: { ...DB, ...(next ? { [path]: next } : {}), ...(more.after || {}) } }).ok;
};
const t = (title, yes, ...x) => test(title, () => a.equal(ok(...x), yes));
const V = "interviews/V",
  E = V + "/evals/",
  all = { done: ["0004", "0003", "0005"] },
  dec = (v, by, okl, note = "") => ({ dec: { v, by, ok: okl, note } });

t("اللجنة تقرأ المقابلة", true, "pan", "get", V);
t("عضو خارج اللجنة لا يقرأها", false, "oth", "get", V);
t("زائر لا يقرأها", false, null, "get", V);
t("بعد الإغلاق لا اطلاع للجنة", false, "pan", "get", V, null, { open: [], state: "closed" });
t("أمين السر خارج اللجنة يقرأ التقييم", true, "sec", "get", E + "0004");
t("مقيّم لم يسلّم لا يقرأ تقييم غيره", false, "pan", "get", E + "0004");
t("أمين السر المقيّم لا يقرأه قبل أن يسلّم", false, "panSec", "get", E + "0004");
t("من سلّم يقرأ تقييم غيره", true, "pan", "get", E + "0004", null, all);
t("عضو خارج اللجنة لا يقرأ التقييم", false, "oth", "get", E + "0004", null, all);
t("المقيّم يسلّم تقييمه", true, "pan", "create", E + "0005", EV);
t("لا يكتب تقييماً باسم غيره", false, "pan", "create", E + "0003", EV);
t("علامة خارج 1 إلى 5 مرفوضة", false, "pan", "create", E + "0005", { ...EV, m: [9, 4, 4, 4, 3] });
t("لا يعدّل بعد التسليم", false, "scr", "update", E + "0004", { m: [5, 5, 5, 5, 5] });
t("يعدّل إذا أُعيد إليه", true, "scr", "update", E + "0004", { m: [5, 5, 5, 5, 5], sub: true }, { done: [] }, { [E + "0004"]: { ...EV, sub: false } });
t("أمين السر يعيد التقييم", true, "sec", "update", E + "0004", { sub: false });
t("أمين السر لا يغيّر العلامات", false, "sec", "update", E + "0004", { sub: false, m: [1, 1, 1, 1, 1] });
t("الكاتب يكتب الإجابات", true, "scr", "update", V, { ans: Array(10).fill("أ") });
t("غير الكاتب لا يكتبها", false, "pan", "update", V, { ans: Array(10).fill("أ") });
t("أمين السر لا يكتبها", false, "sec", "update", V, { ans: Array(10).fill("أ") });
t("لا تسليم بلا تقييم", false, "pan", "update", V, { done: ["0004", "0005"] });
t("التسليم مع التقييم", true, "pan", "update", V, { done: ["0004", "0005"] }, {}, { after: { [E + "0005"]: EV } });
t("لا قرار قبل أن يسلّم الجميع", false, "scr", "update", V, dec("yes", "0004", ["0004"]));
t("عضو اللجنة يسجّل القرار", true, "scr", "update", V, dec("yes", "0004", ["0004"]), all);
t("لا يوافق بدل غيره", false, "scr", "update", V, dec("yes", "0004", ["0004", "0005", "0003"]), all);
t("أمين السر خارج اللجنة لا يقرر", false, "sec", "update", V, dec("yes", "0002", ["0002"]), all);
t("الموافقة على القرار", true, "pan", "update", V, dec("yes", "0004", ["0004", "0005"]), { ...all, ...dec("yes", "0004", ["0004"]) });
t("الموافقة لا تغيّر القرار", false, "pan", "update", V, dec("no", "0004", ["0004", "0005"]), { ...all, ...dec("yes", "0004", ["0004"]) });
t("القرار النهائي لا يتغيّر", false, "pan", "update", V, dec("no", "0005", ["0005"]), { ...all, ...dec("yes", "0004", ["0004", "0003", "0005"]) });
t("أمين السر يغلق الطلب بقرار اللجنة", true, "sec", "update", V, { state: "closed", open: [], result: "yes" }, { ...all, ...dec("yes", "0004", ["0004", "0003", "0005"]) });
t("ولا يغلقه بغير قرارها", false, "sec", "update", V, { state: "closed", open: [], result: "yes" }, { ...all, ...dec("no", "0004", ["0004", "0003", "0005"]) });
t("ولا قبل موافقة الجميع", false, "sec", "update", V, { state: "closed", open: [], result: "yes" }, { ...all, ...dec("yes", "0004", ["0004"]) });
