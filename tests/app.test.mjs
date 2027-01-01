// التطبيق كاملاً في متصفح حقيقي: الدخول والتفعيل والرسوم والحضور والصلاحيات وفتح كل الصفحات
import a from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, test } from "node:test";
import { open, start, stop, wait } from "./lib/app.mjs";

before(start);
after(stop);
// كل فحص يفتح نسخة جديدة، وفي نهايته: لا أخطاء، ولا عملية ترفضها القواعد
const it = (name, opt, f, { denied = true } = {}) =>
  test(name, { timeout: 90000 }, async () => {
    const p = await open(opt);
    try {
      await f(p);
      a.deepEqual(p.errors, [], "أخطاء في الصفحة");
      if (denied) a.deepEqual(await p.denied(), [], "عمليات ترفضها قواعد الحماية");
    } finally {
      await p.close();
    }
  });
const seen = (p, s, re) => p.until((s, re) => new RegExp(re).test(document.querySelector(s)?.innerText || ""), `ظهور «${re}» في ${s}`, s, re);
const fund = p =>
  p.run(() =>
    Object.keys(__DB)
      .filter(k => /^fund\/[^/]+$/.test(k))
      .reduce((n, k) => n + (__DB[k].type === "in" ? 1 : -1) * __DB[k].amount, 0),
  );

// ---------- الدخول ----------
const ACC = `window.__ACC = { "m0003@wefaq-rovers.app": { uid: "u3", pass: "Test1234!" } }; D["users/u3"] = { memberNumber: "0003", name: "ليث سامر النعيمي", roles: [] };`;
const loginPage = p => p.until(() => document.querySelector("#boot").hidden && document.querySelector("#l-num").offsetParent, "صفحة الدخول");
const type = (p, s, v) => p.page.$eval(s, (e, v) => ((e.value = v), e.dispatchEvent(new Event("input", { bubbles: true })), e.dispatchEvent(new Event("change", { bubbles: true }))), v);
it("الدخول: كلمة سر خاطئة ثم صحيحة ثم خروج", { num: "", prep: ACC }, async p => {
  await loginPage(p);
  await type(p, "#l-num", "0003");
  await type(p, "#l-pass", "wrong");
  await p.click("#b-login");
  await seen(p, "#m-login", "كلمة السر غير صحيحة");
  await type(p, "#l-pass", "Test1234!");
  await p.click("#b-login");
  await p.ready();
  a.match(await p.text("#main"), /#0003/);
});
it("الدخول: رقم لم يُفعّل بعد", { num: "", prep: ACC }, async p => {
  await loginPage(p);
  await type(p, "#l-num", "0010");
  await type(p, "#l-pass", "x");
  await p.click("#b-login");
  await seen(p, "#m-login", "غير مفعّل");
});
// المفتاح: الرقم، وآخر 9 أرقام من الهاتف، وتاريخ الميلاد، والرقم الوطني
const key = crypto.createHash("sha256").update("0010|790000019|2004-05-10|2000000109").digest("hex");
it("التفعيل: ينشئ الحساب، ثم شاشة الترحيب، ثم بطاقتي", { num: "", prep: `D["activations/${key}"] = { number: "0010", name: D["members/0010"].name };` }, async p => {
  await loginPage(p);
  await p.click('[data-go="v-activate"]');
  await type(p, "#a-num", "0010");
  await type(p, "#a-phone", "0790000019");
  await type(p, "#a-dob", "2004-05-10");
  await type(p, "#a-nid", "2000000109");
  await p.page.$$eval("#v-activate [data-next]", b => b[0].click());
  await p.until(() => document.querySelector("#a-pass").offsetParent, "خطوة كلمة السر");
  await type(p, "#a-pass", "Test1234!");
  await type(p, "#a-pass2", "Test1234!");
  await p.click("#b-activate");
  await seen(p, ".wl", "تم تفعيل حسابك");
  await p.click(".wl .go");
  await p.ready();
  a.match(await p.text("#main"), /#0010/);
  a.equal((await p.db("numbers/0010")).state, "active");
});

// ---------- الرسوم والصندوق ----------
const pay = async (p, laptop) => {
  await p.go("lead/fees");
  await p.page.select("#f-show", "all");
  await p.click('[data-fm="0004"]');
  const before = await fund(p);
  await type(p, "#fm-amt", "2");
  await p.click("#fm-pay");
  await p.confirm();
  await p.until(() => __DB["payments/2027-06-0004"], "حفظ الدفعة");
  // المتأخر: 5 و6 و7. دفع دينارين يغطي 5 و6 فقط
  a.equal((await p.db("payments/2027-05-0004")).amount, 1);
  a.equal(await p.db("payments/2027-07-0004"), null, "غطّى شهراً أكثر من المبلغ");
  a.equal(await fund(p), before + 2, "الصندوق لم يزد بقيمة الدفعة");
  if (laptop) a.ok(await p.run(() => !!document.querySelector("#pane #fm-amt") && !!document.querySelector("#f-list")), "القائمة بجانب التفاصيل");
};
it("الرسوم: دفعة تصل إلى الصندوق (هاتف)", { roles: ["finance"] }, p => pay(p));
it("الرسوم: دفعة تصل إلى الصندوق (لابتوب)", { roles: ["finance"], laptop: true }, p => pay(p, true));
it("الرسوم: إلغاء شهر يرجعه من الصندوق", { roles: ["finance"], prep: `D["payments/2027-05-0004"] = { num: "0004", ym: "2027-05", amount: 1, date: "2027-05-05" }; D["fund/fee-2027-05-0004"] = { type: "in", amount: 1, date: "2027-05-05", source: "fees", num: "0004", ym: "2027-05" };` }, async p => {
  await p.go("lead/fees");
  await p.page.select("#f-show", "all");
  await p.click('[data-fm="0004"]');
  const before = await fund(p);
  await p.run(() => [...document.querySelectorAll("#main button")].find(b => /شهر 5/.test(b.innerText)).click());
  await p.confirm();
  await p.until(() => !__DB["payments/2027-05-0004"], "حذف الدفعة");
  a.equal(await fund(p), before - 1);
});
it("الصندوق: حركة صادر", { roles: ["finance"] }, async p => {
  await p.go("lead/fund");
  const before = await fund(p);
  await p.click("#fd-new");
  await p.click('#fd-type [data-t="out"]');
  await type(p, "#fd-a", "7.5");
  await type(p, "#fd-i", "قرطاسية");
  await p.click("#fd-save");
  await p.until(n => Object.values(__DB).filter(x => x?.item === "قرطاسية").length === n, "حفظ الحركة", 1);
  a.equal(await fund(p), before - 7.5);
});

// ---------- الحضور ----------
it("الحضور: تسجيل يدوي ثم تأكيد اللقاء", { roles: ["attendance"] }, async p => {
  await p.go("lead/attendance");
  await p.click('[data-mt="2027-07"]');
  await p.click('[data-ar="0001"]');
  await p.click('.mdl [data-s="حاضر"]');
  await p.click('.mdl [data-a="ok"]');
  await p.until(() => __DB["attendance/2027-07/records/0001"], "حفظ الحضور");
  a.equal((await p.db("attendance/2027-07/records/0001")).status, "حاضر");
  await p.click("#at-close");
  await p.confirm();
  await p.until(() => __DB["attendance/2027-07"].closed, "تأكيد اللقاء");
  a.equal((await p.db("attendance/2027-07/records/0001")).status, "حاضر", "التأكيد غيّر من سُجّل حضوره");
  a.equal((await p.db("attendance/2027-07/records/0005")).status, "غائب بعذر", "المعتذر");
  a.equal((await p.db("attendance/2027-07/records/0002")).status, "غائب");
});
it("العضو: الرد على اللقاء القادم", {}, async p => {
  await p.ready();
  await p.until(() => [...document.querySelectorAll("#main button")].some(b => b.innerText.trim() === "سأحضر"), "أزرار الرد");
  await p.run(() => [...document.querySelectorAll("#main button")].find(b => b.innerText.trim() === "سأحضر").click());
  await p.until(() => __DB["attendance/2027-08/rsvp/0003"], "حفظ الرد");
  a.equal((await p.db("attendance/2027-08/rsvp/0003")).status, "حاضر");
});

const AXES = `D["plan/p1"].title = "بوصلة العام"; D["plan/p1"].axes = ["البروتوكولات العامة", "حصاد العام"];`,
  H24 = /(^|[^\d:])(1[3-9]|2[0-3]):\d\d/;
it("اللقاء القادم: المحاور مرقّمة، والموعد والمكان والتفاصيل كل واحد في سطر", { prep: AXES + `Object.assign(D["attendance/2027-08"], { start: "11:30", end: "14:00", place: "المقر", details: "الزي الكامل" });` }, async p => {
  await p.ready();
  await seen(p, "#mt-card", "هل ستحضر");
  const rows = await p.run(() => [...document.querySelectorAll("#mt-card .card:first-child .evr")].map(e => e.innerText.replace(/\s+/g, " ").trim()));
  a.deepEqual(rows, ["1 البروتوكولات العامة", "2 حصاد العام", "الخميس، 11:30 صباحاً – 2:00 مساءً", "المقر", "الزي الكامل"]);
  a.match(await p.text("#mt-card h3"), /بوصلة العام/);
});
it("اللقاء القادم باسم مكتوب: الاسم من الموعد، والمحاور من الخطة", { prep: AXES + `D["attendance/2027-08"].title = "لقاء مميز";` }, async p => {
  await p.ready();
  await seen(p, "#mt-card", "هل ستحضر");
  a.match(await p.text("#mt-card"), /لقاء مميز[\s\S]*محاور اللقاء[\s\S]*البروتوكولات العامة[\s\S]*حصاد العام/);
});
it("يوم اللقاء باسم مكتوب: برنامج اليوم من محاور الخطة", { prep: AXES + `D["plan/p1"].date = "2027-07-18"; Object.assign(D["attendance/2027-07"], { date: "2027-07-18", start: "20:00", end: "22:00", title: "لقاء مميز" });` }, async p => {
  await p.ready();
  await seen(p, "#main", "برنامج اليوم[\\s\\S]*البروتوكولات العامة");
  a.match(await p.text("#main"), /لقاء مميز/);
});
it("اللقاء القادم قبل تحديد الموعد: المحاور ظاهرة، والوقت يُحدَّد قريباً", { prep: AXES + `delete D["attendance/2027-08"];` }, async p => {
  await p.ready();
  await seen(p, "#mt-card", "الوقت والمكان يُحدَّدان قريباً");
  a.match(await p.text("#mt-card"), /محاور اللقاء[\s\S]*1[\s\S]*البروتوكولات العامة[\s\S]*2[\s\S]*حصاد العام/);
});
for (const lang of ["ar", "en"])
  it("الوقت بنظام 12 ساعة في كل الصفحات: " + lang, { num: "0001", lang, roles: ["admin"], prep: `D["attendance/2027-05/records/0001"] = { status: "متأخر", time: "17:14", leave: "18:20" };` }, async p => {
    await p.ready();
    for (const h of ["home", "rec", "ann", "lead", "lead/attendance", "lead/meetings", "lead/overview", "lead/report", "lead/comps", "lead/announce", "lead/plan"]) {
      await p.go(h);
      await wait(250);
      a.doesNotMatch(await p.text("#main"), H24, h);
    }
    await p.go("rec");
    await p.run(() => document.querySelectorAll("#main details").forEach(d => (d.open = true)));
    await seen(p, "#main", lang === "en" ? "5:14 – 6:20.PM" : "5:14 – 6:20.مساءً");
    await p.go("lead/attendance");
    await p.click(".mtr:last-of-type");
    await p.until(() => document.querySelector("#at-list"), "صفحة الموعد");
    a.doesNotMatch(await p.text("#main"), H24, "صفحة الموعد");
  });

// ---------- الصلاحيات: كل دور يرى صفحاته فقط ----------
const PAGES = {
  "": null,
  attendance: "attendance meetings overview report notes skills members",
  finance: "meetings overview report notes skills members fees fund",
  secretary: "overview report notes skills apps members",
  media: "overview report notes skills members announce",
  comps: "comps",
};
for (const r in PAGES)
  it(`الصلاحيات: ${r || "عضو بلا دور"}`, { roles: r ? [r] : [], laptop: true }, async p => {
    await p.ready();
    const l = await p.run(() => [...document.querySelectorAll('#side [data-side^="lead/"]')].map(b => b.dataset.side.slice(5)).join(" "));
    a.equal(l, PAGES[r] || "");
    a.equal(await p.run(() => !!document.querySelector('#tabs [data-tab="lead"]')), !!r);
    for (const s of l.split(" ").filter(Boolean)) {
      await p.go("lead/" + s);
      a.doesNotMatch(await p.text("#main"), /تعذّر التحميل/, s);
    }
    if (!r) {
      await p.go("lead/fees");
      a.equal(await p.run(() => !!document.querySelector("#f-list")), false, "عضو عادي فتح صفحة الرسوم");
    }
  });
it("الصلاحيات: رائد الرهط يرى رهطه فقط", { member: { rank: "رائد رهط" } }, async p => {
  await p.go("lead/members");
  a.deepEqual(await p.run(() => [...document.querySelectorAll("[data-prof]")].map(b => b.dataset.prof)), ["0003", "0008"]);
});

const heads = p => p.run(() => [...document.querySelectorAll("#main .card h3")].map(h => h.innerText));
it("لوحة القيادة: حركات الصندوق لقائد المالية فقط، والالتزام الشهري صحيح", { roles: ["finance"], laptop: true }, async p => {
  await p.go("lead");
  await p.until(() => document.querySelector(".mch"), "الرسم الشهري");
  a.ok((await heads(p)).includes("آخر حركات الصندوق"));
  const [bars, want] = await p.run(() => {
    const st = {};
    for (const k in __DB) {
      const x = k.match(/^attendance\/2027-(\d\d)\/records\/(\d+)$/);
      if (x && !["منقطع", "منسحب"].includes(__DB["members/" + x[2]]?.status)) (st[+x[1]] = st[+x[1]] || []).push(__DB[k].status);
    }
    return [
      Object.fromEntries([...document.querySelectorAll(".mch > div:not(.na)")].map(d => [d.querySelector("b").innerText, parseInt(d.querySelector("span").innerText)])),
      Object.fromEntries(Object.entries(st).map(([m, l]) => [m, Math.round((l.filter(s => !s.startsWith("غائب")).length / l.length) * 100)])),
    ];
  });
  a.deepEqual(bars, want);
});
it("لوحة القيادة: بلا دور مالي لا يظهر الصندوق", { roles: ["attendance"], laptop: true }, async p => {
  await p.go("lead");
  await p.until(() => document.querySelector(".mch"), "الرسم الشهري");
  a.ok(!(await heads(p)).includes("آخر حركات الصندوق"));
});
it("القائمة الجانبية: مجموعة واحدة مفتوحة، ورقم التنبيه يبقى ظاهراً", { roles: ["admin"], laptop: true, prep: `D["applications/z1"] = { name: "زيد عمر الفارس", status: "pending", phone: "0790000055", dob: "2006-03-03" };` }, async p => {
  const openG = () => p.run(() => [...document.querySelectorAll('#side .sgr[aria-expanded="true"]')].map(b => b.dataset.grp));
  await p.go("lead");
  a.deepEqual(await openG(), []);
  await p.until(() => document.querySelector('#side [data-grp="الأعضاء"] em')?.offsetParent, "رقم التنبيه على المجموعة المغلقة");
  await p.click('#side [data-grp="المالية"]');
  a.deepEqual(await openG(), ["المالية"]);
  await p.click('#side [data-grp="المحتوى"]');
  a.deepEqual(await openG(), ["المحتوى"]);
  await p.go("lead/members");
  a.deepEqual(await openG(), ["الأعضاء"]);
});
it("اللابتوب: الأسماء والصفات الطويلة تظهر كاملة", { roles: ["admin"], laptop: true, mode: "dark", member: { name: "عبد الرحمن محمد إبراهيم الخطيب التميمي", rank: "قائد", lead: "مجلس قيادة الجوالة" } }, async p => {
  for (const [s, l] of [["members", "#mb-list"], ["fees", "#f-list"]]) {
    await p.go("lead/" + s);
    if (s === "fees") await p.page.select("#f-show", "all");
    a.ok(await p.run(l => [...document.querySelectorAll(l + " .trow > :first-child")].every(e => Math.abs(e.offsetWidth - e.offsetHeight) <= 1), l), "دائرة الفولار مضغوطة");
    a.deepEqual(await p.run(l => [...document.querySelectorAll(l + " .nm b," + l + " .rl")].filter(e => e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === "ellipsis").map(e => e.innerText), l), []);
  }
});

// ---------- شاشة الافتتاح ----------
it("الافتتاح: البوصلة تظهر بالتدريج، والصفحة تنفتح دون انتظار طويل", { prep: `const A = Element.prototype.animate; window.__an = []; Element.prototype.animate = function (k, o) { __an.push([this.getAttribute("class"), k[0].opacity]); return A.call(this, k, o); };
  let B; Object.defineProperty(window, "__boot", { configurable: true, get: () => B, set: v => { const e = v.end; v.end = async (...a) => { const t = performance.now(); await e(...a); window.__took = performance.now() - t; }; B = v; } });` }, async p => {
  await p.ready();
  await p.until(() => window.__took, "نهاية الافتتاح");
  a.deepEqual(await p.run(() => __an.find(x => x[0] === "cin")), ["cin", 0]);
  const took = await p.run(() => __took);
  a.ok(took < 1600, `من جاهزية البيانات إلى ظهور الصفحة ${Math.round(took)}`);
});

// ---------- مقابلات الانتساب ----------
const KEY = "a".repeat(64),
  APP = "A0000000000000000001",
  PANEL = `D["applications/${APP}"] = { name: "زيد عمر الفارس", phone: "0790000099", dob: "2006-03-03", nationalId: "2000000999", eduStatus: "طالب جامعي", university: "الجامعة الأردنية", major: "هندسة", studyYear: "الثانية", city: "عمّان", skill1: "تصوير", skill2: "", status: "pending", statusKey: "${KEY}" };
    D["applicationStatus/${KEY}"] = { status: "pending" };
    for (const n of ["0002", "0003", "0004", "0005"]) D["users/x" + n] = { memberNumber: n, name: D["members/" + n].name, roles: n === "0002" ? ["secretary"] : [] };`,
  IVD = (x = {}) => {
    const v = { no: 1, app: APP, statusKey: KEY, name: "زيد عمر الفارس", age: 21, edu: "طالب جامعي", skills: "تصوير", date: "2027-07-18", start: "17:30", place: "مقر المجموعة", panel: ["0003", "0004", "0005"], open: ["0003", "0004", "0005"], names: { "0003": "ليث سامر النعيمي", "0004": "رامي فادي السعدي", "0005": "كريم نادر الحسن" }, scribe: "0003", done: [], ans: Array(10).fill(""), dec: null, state: "open", result: "", ...x };
    return `${PANEL} D["interviews/V1"] = ${JSON.stringify(v)}; D["applications/${APP}"].status = "interview"; D["applications/${APP}"].iv = "V1";`;
  },
  EV = (m, rec = "yes") => JSON.stringify({ m, rec, why: "دافعه واضح", plus: "", minus: "", sub: true });
const as = async (p, uid, num) => {
  await p.run((uid, num) => {
    localStorage.setItem("t_user", JSON.stringify({ uid, email: `m${num}@wefaq-rovers.app` }));
    ["nz_tour_" + num, "nz_inst"].forEach(k => localStorage.setItem(k, "1"));
    location.hash = "home";
  }, uid, num);
  await p.page.reload();
  await p.ready();
};
const evaluate = async (p, marks, rec) => {
  await p.click('[data-t="mine"]');
  await p.click("#ie-go"); // ناقص: لا يُسلَّم
  for (const [i, n] of marks.entries()) await p.click(`[data-c="${i}"][data-n="${n}"]`);
  await p.click(`[data-rec="${rec}"]`);
  await type(p, "#ie-why", "متعاون");
  await p.click("#ie-go");
  await p.confirm();
};
it("المقابلة كاملة: موعد ولجنة، إجابات وتقييم، قرار بموافقة الجميع، ثم عضوية", { num: "0001", roles: ["secretary"], prep: PANEL }, async p => {
  await p.ready();
  await p.go("lead/apps");
  await p.click("[data-plan]");
  await p.until(() => document.querySelector("#iv-d"), "صفحة الموعد");
  await type(p, "#iv-d", "2027-07-18");
  await type(p, "#iv-s", "17:30");
  for (const n of ["0003", "0004", "0005"]) await p.click(`#iv-l [data-n="${n}"]`);
  await p.click('#iv-l [data-n="0002"]'); // الرابع مرفوض
  await p.click('#iv-l [data-s="0004"]');
  await p.click("#iv-save");
  await seen(p, "#main", "إرسال الموعد للمتقدم");
  const id = await p.run(() => Object.keys(__DB).find(k => /^interviews\/[^/]+$/.test(k)).split("/")[1]);
  let v = await p.db("interviews/" + id);
  a.deepEqual([v.no, v.panel, v.scribe, v.age, v.state], [1, ["0003", "0004", "0005"], "0004", 21, "open"]);
  a.ok(!JSON.stringify(v).includes("0790000099") && !JSON.stringify(v).includes("2000000999"), "بلا هاتف ولا رقم وطني عند اللجنة");
  a.deepEqual((await p.db("applicationStatus/" + KEY)).date, "2027-07-18");
  // الكاتب
  await as(p, "x0004", "0004");
  await seen(p, "#iv-card", "زيد عمر الفارس");
  await p.click("[data-iv]");
  await p.until(() => document.querySelector("#iq-0"), "خانات الإجابات");
  await type(p, "#iq-0", "يحب التصوير");
  await p.until(id => __DB["interviews/" + id].ans[0] === "يحب التصوير", "حفظ الإجابة", id);
  await evaluate(p, [5, 4, 4, 5, 3], "yes");
  await seen(p, "#iv-b", "المعدل حتى الآن");
  a.deepEqual((await p.db("interviews/" + id)).done, ["0004"]);
  // عضو ثانٍ: لا يرى تقييم الكاتب قبل أن يسلّم
  await as(p, "x0003", "0003");
  await p.go("clan/iv_" + id);
  await p.click('[data-t="dec"]');
  await seen(p, "#iv-b", "سلّم تقييمك أولاً");
  await p.click('[data-t="ans"]');
  a.match(await p.text("#iv-b"), /يحب التصوير/);
  await evaluate(p, [5, 4, 4, 4, 3], "yes");
  await seen(p, "#iv-b", "21 / 25");
  await as(p, "x0005", "0005");
  await p.go("clan/iv_" + id);
  await evaluate(p, [4, 3, 4, 4, 4], "wait");
  await seen(p, "#iv-b", "معدل اللجنة");
  a.match(await p.text(".ivt.top"), /20 \/ 25/);
  await p.click('[data-dec="yes"]');
  await p.click("#iv-dec");
  await seen(p, ".ivok", "بانتظار موافقته");
  for (const n of ["0003", "0004"]) {
    await as(p, "x" + n, n);
    await seen(p, "#iv-card", "بانتظار موافقتك على القرار");
    await p.go("clan/iv_" + id);
    await p.click("#iv-ok");
    await wait(400);
  }
  await seen(p, "#iv-b", "القرار نهائي");
  // أمين السر يكمل
  await as(p, "u1", "0001");
  await p.go("lead/apps");
  await seen(p, ".ivapp", "قبول لفترة تجريبية");
  await p.click("[data-ok]");
  await seen(p, ".mdl", "صار عضواً برقم");
  v = await p.db("interviews/" + id);
  a.deepEqual([v.state, v.result, v.open.length], ["closed", "yes", 0]);
  const m = await p.db("members/" + v.number);
  a.deepEqual([m.status, m.joinFee, m.name], ["مستجد", true, "زيد عمر الفارس"]);
  a.equal((await p.db("applications/" + APP)).status, "approved");
});
it("أمين السر عضو في اللجنة: لا يرى تقييم غيره قبل أن يسلّم", { num: "0003", roles: ["secretary"], prep: IVD({ done: ["0004"] }) + `D["interviews/V1/evals/0004"] = ${EV([5, 5, 5, 5, 5])};` }, async p => {
  await p.ready();
  await p.go("clan/iv_V1");
  await p.click('[data-t="dec"]');
  await seen(p, "#iv-b", "سلّم تقييمك أولاً");
  a.doesNotMatch(await p.text("#main"), /25 \/ 25|دافعه واضح/);
});
const FULL = (v, rec = "yes") => IVD({ done: ["0003", "0004", "0005"], dec: { v, by: "0003", ok: ["0003", "0004", "0005"], note: "" } }) + ["0003", "0004", "0005"].map((n, i) => `D["interviews/V1/evals/${n}"] = ${EV([5, 4, 4, 4 - i, 3], rec)};`).join("");
it("الاعتذار يحفظ التقييم، ويظهر لأمين السر إذا تقدّم مرة أخرى", { num: "0001", roles: ["secretary", "finance"], prep: FULL("no") }, async p => {
  await p.ready();
  await p.go("lead/apps");
  await p.click('[data-end="no"]');
  await p.confirm();
  await p.until(() => __DB["interviews/V1"].state === "closed", "إغلاق الطلب");
  a.deepEqual([(await p.db("interviews/V1")).result, (await p.db("applications/" + APP)).status, (await p.db("applicationStatus/" + KEY)).status], ["no", "rejected", "rejected"]);
  a.ok(await p.db("interviews/V1/evals/0005"));
  await p.run((KEY, APP) => ((__DB["applications/B0000000000000000001"] = { ...__DB["applications/" + APP], status: "pending" }), (__DB["meta/version"] = { v: 50 })), KEY, APP);
  await p.go("home");
  await wait(8200);
  await p.go("lead/apps");
  await seen(p, "#main", "قابلناه سابقاً");
  await p.click("[data-see]");
  await seen(p, "#iv-b", "تقييم اللجنة");
});
it("قائمة الانتظار، ثم قبول منها، ومتابعة المتقدم", { num: "0001", roles: ["secretary"], prep: FULL("wait") }, async p => {
  await p.ready();
  await p.go("lead/apps");
  await p.click('[data-end="wait"]');
  await p.confirm();
  await seen(p, ".ivapp", "قبوله الآن");
  a.equal((await p.db("applicationStatus/" + KEY)).status, "waitlist");
  await p.click("[data-new]");
  await p.click("[data-ok]");
  await seen(p, ".mdl", "صار عضواً برقم");
  a.ok((await p.db("interviews/V1")).number);
});
it("ملفات PDF: تقييم المقيّم صفحتان وملخص اللجنة صفحة", { num: "0001", roles: ["secretary"], prep: FULL("yes") }, async p => {
  await p.ready();
  await p.go("clan/iv_V1");
  await p.run(() => {
    window.__PDF = [];
    const C = URL.createObjectURL;
    URL.createObjectURL = b => (b.type === "application/pdf" && __PDF.push(b), C.call(URL, b));
  });
  for (const s of ["[data-pdf]", "#iv-pdf"]) {
    await p.click(s);
    await p.until(() => document.querySelector(".mdl .pdfs img")?.naturalWidth > 1000, "معاينة الملف");
    await p.run(() => document.querySelector(".mdl").remove());
  }
  const r = await p.run(async () => Promise.all(__PDF.map(async b => { const t = new TextDecoder("latin1").decode(await b.arrayBuffer()); return [t.slice(0, 5), +/\/Count (\d+)/.exec(t)[1], t.trimEnd().endsWith("%%EOF")]; })));
  a.deepEqual(r, [["%PDF-", 2, true], ["%PDF-", 1, true]]);
});
it("الفترة التجريبية: تنبيه بعد ثلاثة أشهر، ثم تثبيت", { num: "0001", roles: ["secretary"], prep: `D["members/0006"].status = "مستجد"; D["members/0006"].joinDate = "2027-04-18"; D["members/0007"].status = "مستجد"; D["members/0007"].joinDate = "2027-04-19";` }, async p => {
  await p.ready();
  await p.go("lead/apps");
  await seen(p, ".ivtr", "جاد ماهر العلي");
  a.equal(await p.run(() => document.querySelectorAll(".ivtr").length), 1);
  await p.click('[data-fix="0006"]');
  await p.confirm();
  await p.until(() => __DB["members/0006"].status === "مستمر", "التثبيت");
});

// ---------- تصدير PDF ----------
const PDF = [
  ["كشف الرسوم", ["finance"], "lead/fees", "#f-pdf"],
  ["كشف الصندوق", ["finance"], "lead/fund", "#fd-pdf"],
  ["قائمة الأعضاء", ["secretary"], "lead/members", "#mb-pdf"],
  ["التقرير الشهري", ["admin"], "lead/report", "#rp-pdf"],
];
const pdfOut = async (p, sel) => {
  await p.until(s => document.querySelector(s), "كبسة التصدير", sel);
  await p.run(() => {
    window.__PDF = [];
    const C = URL.createObjectURL;
    URL.createObjectURL = b => (b.type === "application/pdf" && __PDF.push(b), C.call(URL, b));
  });
  const before = await p.run(() => JSON.stringify(__DB));
  await p.click(sel);
  await p.until(() => document.querySelector(".mdl .pdfs img")?.naturalWidth > 1000, "معاينة الملف");
  a.ok(await p.run(async () => (await __PDF[0].slice(0, 5).text()) === "%PDF-" && __PDF[0].size > 40000));
  a.equal(await p.run(() => JSON.stringify(__DB)), before, "التصدير قراءة فقط");
  await p.run(() => document.querySelector(".mdl").remove());
};
for (const [n, roles, page, sel] of PDF)
  it(`تصدير PDF: ${n}`, { num: "0001", roles }, async p => {
    await p.ready();
    await p.go(page);
    await pdfOut(p, sel);
  });
it("تصدير PDF: سند قبض وملف عضو وكشف حضور", { num: "0001", roles: ["admin"] }, async p => {
  await p.ready();
  await p.go("lead/fees");
  await p.run(() => {
    const s = document.querySelector("#f-show");
    s.value = "all";
    s.onchange({ target: s });
  });
  const num = await p.run(() => Object.values(__DB).find(x => x?.ym && x.num && x.amount)?.num);
  await p.click(`[data-fm="${num}"]`);
  await pdfOut(p, "[data-rc]");
  await p.go("home");
  await p.go("lead/members");
  await p.click(`[data-prof="${num}"]`);
  await pdfOut(p, "#pf-pdf");
  await p.go("home");
  await p.go("lead/attendance");
  await p.click(".mtr:last-of-type");
  await p.until(() => document.querySelector("#at-list"), "صفحة الموعد");
  if (await p.run(() => !!document.querySelector("#at-pdf"))) await pdfOut(p, "#at-pdf");
});
it("السند لا يظهر لغير المالية", { num: "0001", prep: `D["members/0001"].rank = "رائد أكبر"; D["members/0001"].raht = "";` }, async p => {
  await p.ready();
  await p.go("lead/fees");
  await p.run(() => {
    const s = document.querySelector("#f-show");
    s.value = "all";
    s.onchange({ target: s });
  });
  await p.click("[data-fm]");
  await wait(300);
  a.equal(await p.run(() => document.querySelectorAll("[data-rc]").length), 0);
});

// ---------- عين كلمة السر ----------
it("عين كلمة السر: مشطوبة وهي مخفية، ومفتوحة وهي ظاهرة", {}, async p => {
  await p.ready();
  await p.go("account");
  const eyes = () => p.run(() => [...document.querySelectorAll(".pw")].map(w => [w.querySelector("input").type, w.querySelector("svg circle") ? "مفتوحة" : "مشطوبة"].join(" ")));
  const tap = () => p.run(() => document.querySelectorAll(".pw .eye").forEach(b => b.click()));
  const hidden = await eyes();
  a.ok(hidden.length >= 3);
  a.deepEqual([...new Set(hidden)], ["password مشطوبة"]);
  await tap();
  a.deepEqual([...new Set(await eyes())], ["text مفتوحة"]);
  await tap();
  a.deepEqual(await eyes(), hidden);
});

// ---------- سرعة الفتح ----------
it("الفتح الثاني يطلب كل شيء معاً، والخروج يمسح القائمة", {}, async p => {
  await p.ready();
  await p.until(() => localStorage.getItem("nz_warm_u1"), "حفظ القائمة");
  const saved = await p.run(() => localStorage.getItem("nz_warm_u1"));
  a.match(saved, /@day/); // تاريخ اليوم يتبدّل كل يوم
  a.doesNotMatch(saved, /2027-07-18|ليث|079/); // عناوين فقط، بلا أسماء ولا هواتف
  const before = await p.text("#main");
  await p.page.evaluateOnNewDocument(() => {
    window.__L = [];
    window.__lag = async k => {
      __L.push([performance.now(), k]);
      await new Promise(r => setTimeout(r, 250));
    };
  });
  await p.page.reload();
  await p.ready();
  // الإعلانات والعهدة تُقرأ بعد ظهور الصفحة عمداً
  const late = await p.run(() => __L.filter(([t, k]) => t - __L[0][0] > 150 && !["[loans]", "[announcements]"].includes(k)).map(x => x[1]));
  a.deepEqual(late, [], "قراءات انتظرت غيرها");
  await wait(300);
  a.equal(await p.text("#main"), before, "الصفحة نفسها");
  await p.go("account");
  await p.run(() => [...document.querySelectorAll("#main button")].find(b => b.id === "acc-out").click());
  await p.until(() => document.querySelector('.mdl [data-a="1"]') || !localStorage.getItem("nz_warm_u1"), "الخروج");
  await p.run(() => document.querySelector('.mdl [data-a="1"]')?.click());
  await p.until(() => !localStorage.getItem("nz_warm_u1"), "مسح القائمة");
});

// ---------- المكان خلف الساعة ----------
const ALL = ["home", "rec", "clan", "ann", "account", "lead", ..."attendance meetings overview report notes skills apps members fees fund custody announce plan tasks comps roles settings".split(" ").map(x => "lead/" + x)];
const bar = (p, c) => p.until(c => document.querySelector('meta[name="theme-color"]').content === c, "لون أعلى الشاشة " + c, c);
const card = p => p.run(() => [...document.querySelectorAll("#main button")].find(b => b.innerText.includes("البطاقة")).click());
for (const [mode, base, dim] of [["light", "#f8f5f4", "#8e8888"], ["dark", "#0f0b0c", "#100a0b"]])
  it("أندرويد: لون أعلى الشاشة مثل الصفحة، ويغمق مع النافذة: " + mode, { mode }, async p => {
    await p.ready();
    await bar(p, base);
    await card(p);
    await bar(p, dim);
    await p.run(() => [...document.querySelectorAll(".mdl button")].find(b => b.innerText.includes("إغلاق")).click());
    await bar(p, base);
  });
it("أندرويد: صفحة الدخول بالأحمر نفسه", { num: "" }, async p => {
  await loginPage(p);
  await bar(p, "#b21930");
});
it("آيفون: لا زر ولا عنوان تحت الساعة في أي صفحة", { ios: true, roles: ["admin"] }, async p => {
  await p.ready();
  const under = () => p.run(() => [...document.querySelectorAll("button,a,input,select,h1,h2,h3")].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < 54 && e.contains(document.elementFromPoint(r.x + r.width / 2, Math.max(1, r.y + r.height / 2))); }).map(e => e.innerText || e.id));
  // آيفون حديث: الساعة تأخذ لونها وحدها فلا ظل. القديم: ساعته بيضاء فيظهر الظل
  a.equal(await p.run(() => document.querySelector(".clk").offsetHeight), 0);
  a.ok(await p.run(() => (document.documentElement.classList.add("clkw"), document.querySelector(".clk").offsetHeight > 59)), "الظل خلف الساعة البيضاء");
  for (const h of ALL) {
    await p.go(h);
    a.deepEqual(await under(), [], h);
  }
  await p.go("home");
  await card(p);
  await p.until(() => document.querySelector(".mdl"), "النافذة");
  a.deepEqual(await under(), []);
});

// ---------- كل الصفحات: هاتف ولابتوب، وفاتح وداكن، وعربي وإنجليزي ----------
for (const [n, o] of [["هاتف", {}], ["لابتوب", { laptop: true }], ["هاتف داكن إنجليزي", { mode: "dark", lang: "en" }], ["لابتوب داكن إنجليزي", { laptop: true, mode: "dark", lang: "en" }]])
  it("كل الصفحات: " + n, { roles: ["admin"], ...o }, async p => {
    await p.ready();
    for (const h of ALL) {
      await p.go(h);
      const r = await p.run(() => ({ n: document.querySelector("#main").children.length, err: /تعذّر التحميل/.test(document.querySelector("#main").innerText), over: document.documentElement.scrollWidth - innerWidth, mains: document.querySelectorAll("#app > main").length }));
      a.ok(r.n > 0 && !r.err && r.over <= 0 && r.mains === 1, `${h}: ${JSON.stringify(r)}`);
    }
  });
it("التنقل السريع: آخر صفحة هي التي تظهر، والتحديث لا يتكرر", { roles: ["admin"] }, async p => {
  await p.ready();
  await p.run(() => ["lead", "rec", "ann", "clan", "rec"].forEach(t => document.querySelector(`#tabs [data-tab="${t}"]`).click()));
  await wait(1200);
  await p.ready();
  a.equal(await p.text("#h-title"), "سجلي");
  // تغيير من جهاز آخر: تحديث واحد فقط (كان يتكرر بلا نهاية)
  const n = await p.run(async () => {
    let n = 0;
    new MutationObserver(m => m.forEach(x => x.addedNodes.forEach(e => e.tagName === "MAIN" && n++))).observe(document.querySelector("#app"), { childList: true });
    const D = Date.now;
    Date.now = () => D() + 20000;
    __DB["meta/version"] = { v: 999 };
    location.hash = "clan";
    await new Promise(r => setTimeout(r, 1500));
    return n;
  });
  a.ok(n >= 1 && n <= 2, `عدد التحديثات ${n}`);
});
