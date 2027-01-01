// طلبات الانتساب وإنشاء العضو
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE, RANKS, RESERVED, ROLES } from "../core/constants.js";
import { ask, toast } from "../core/dialogs.js";
import {
  audit,
  collection,
  db,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { go } from "../core/navigation.js";
import { hold } from "../core/page.js";
import { S, myName } from "../core/state.js";
import { $, activationKey, dayName, esc, fmtMoney, pad4, statusKey, t12, today } from "../core/utils.js";
import { ivMeta } from "../member/interview.js";
import { allMembers } from "../shared/data.js";
import { eduOf, eduText } from "../shared/education.js";
import { joinDue } from "../shared/fees.js";
import { fl } from "../shared/foulard.js";
import { LEADS } from "../shared/groups.js";
import { IV_K, IV_N, IV_R, TRIAL, ageAt, appsBy, dayGap, dmy, ivAllIn, ivDecided, openInterviews, pastInterviews, trialOver } from "../shared/interviews.js";
import { noNid } from "../shared/national-id.js";
import { activationMsg, waPhone } from "../shared/whatsapp.js";
import { LEAD } from "./registry.js";

// سجل البحث في «متابعة طلبي»: لكل عضو، سواء قدّم طلباً أو أضافه أمين السر مباشرة
export async function memberStatus(b, num, d) {
  if (d.nationalId && d.dob) b.set(doc(db, "applicationStatus", await statusKey(d.nationalId, d.dob)), { status: "approved", number: num });
}
// الأعضاء المضافون قبل هذه الميزة: يُجهَّز سجلهم مرة واحدة عند فتح أمين السر أو مدير النظام صفحة القيادة
export async function backfillStatus() {
  if (localStorage.getItem("nz-sk1")) return;
  const [m, p] = await Promise.all([getDocs(collection(db, "members")), getDocs(collection(db, "private"))]);
  const nid = Object.fromEntries(p.docs.map(d => [d.id, d.data().nationalId]));
  const need = [];
  for (const d of m.docs) {
    const x = { dob: d.data().dob, nationalId: nid[d.id] };
    if (!x.dob || !x.nationalId) continue;
    const s = await getDoc(doc(db, "applicationStatus", await statusKey(x.nationalId, x.dob)));
    if (s.data()?.number !== d.id) need.push([d.id, x]);
  }
  for (let i = 0; i < need.length; i += 400) {
    const b = writeBatch(db);
    for (const [n, x] of need.slice(i, i + 400)) await memberStatus(b, n, x);
    await b.commit();
  }
  localStorage.setItem("nz-sk1", "1");
}
// توليد الرقم التالي وإنشاء العضو ومفتاح تفعيله
export async function createMember(data, fixedNum) {
  if (fixedNum) {
    const ex = await getDoc(doc(db, "members", fixedNum));
    if (ex.exists()) throw new Error("الرقم مستخدم");
    const key = await activationKey(fixedNum, data.phone, data.dob, data.nationalId);
    const b = writeBatch(db);
    b.set(doc(db, "members", fixedNum), { joinDate: today(), ...noNid(data), createdAt: serverTimestamp() });
    b.set(doc(db, "private", fixedNum), { nationalId: data.nationalId || "" });
    b.set(doc(db, "activations", key), { number: fixedNum, name: data.name });
    b.set(doc(db, "numbers", fixedNum), { state: "new", gen: 0, at: serverTimestamp() });
    await memberStatus(b, fixedNum, data);
    await b.commit();
    return fixedNum;
  }
  const num = await runTransaction(db, async tx => {
    const ref = doc(db, "meta", "counters");
    const c = await tx.get(ref);
    const next = Math.max(RESERVED, c.exists() ? c.data().lastNumber || 0 : 0) + 1;
    tx.set(ref, { lastNumber: next }, { merge: true });
    return pad4(next);
  });
  const key = await activationKey(num, data.phone, data.dob, data.nationalId);
  const batch = writeBatch(db);
  batch.set(doc(db, "members", num), { joinDate: today(), ...noNid(data), createdAt: serverTimestamp() });
  batch.set(doc(db, "private", num), { nationalId: data.nationalId || "" });
  batch.set(doc(db, "activations", key), { number: num, name: data.name });
  batch.set(doc(db, "numbers", num), { state: "new", gen: 0, at: serverTimestamp() });
  await memberStatus(batch, num, data);
  await batch.commit();
  return num;
}
const wa = (phone, text, label) => {
  const p = waPhone(phone);
  return p ? `<a class="btn wasend" href="https://wa.me/${p}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${ICONS.wa.replace("<svg", '<svg class="wai"')}<span>${label}</span></a>` : "";
};
const hi = a => `السلام عليكم ${(a.name || "").split(" ")[0]}،\nتحية كشفية طيبة\n\n`,
  bye = () => `\n\nمع التحية،\n${myName()}\nعشيرة الجوالة – مجموعة الوفاق الكشفية`;
const callText = (a, v) =>
  `${hi(a)}يسعدنا دعوتك إلى مقابلة الانتساب لعشيرة الجوالة:\n\nاليوم: ${dayName(v.date)} ${dmy(v.date)}\nالساعة: ${t12(v.start, "", "ar")}\nالمكان: ${v.place}\nالمدة: 25 دقيقة تقريباً\n\nإذا لم يناسبك الموعد فأخبرنا لنحدد غيره. ويمكنك متابعة طلبك من هنا:\n${location.origin}${bye()}`;
const WORD = {
  no: a => `${hi(a)}نشكرك على اهتمامك بالانضمام إلى عشيرة الجوالة، وعلى وقتك في المقابلة.\nنعتذر عن قبول طلبك في هذه المرحلة، ويسعدنا أن تتقدم مرة أخرى مستقبلاً.\n\nنتمنى لك التوفيق.${bye()}`,
  wait: a => `${hi(a)}نشكرك على وقتك في المقابلة. وضعنا طلبك على قائمة الانتظار، وسنتواصل معك حين يتوفر مكان.${bye()}`,
};
const PUB = { pending: "pending", interview: "interview", waitlist: "waitlist" };
// نقل الطلب من مرحلة إلى أخرى، ومعه ما يراه المتقدم في «متابعة طلبي»
function stage(b, a, status, pub = {}) {
  b.update(doc(db, "applications", a.id), { status, ...(pub.iv ? { iv: pub.iv } : {}) });
  if (a.statusKey?.length === 64) {
    const { iv, ...p } = pub;
    b.set(doc(db, "applicationStatus", a.statusKey), { status: PUB[status] || status, ...p, at: serverTimestamp() });
  }
}
const closeIv = (b, v, result, x = {}) => v && b.update(doc(db, "interviews", v.id), { state: "closed", open: [], result, closedAt: serverTimestamp(), ...x });
async function approve(a, v, f) {
  const old = f.status === "مستمر";
  const dup = (await getDoc(doc(db, "applicationStatus", a.statusKey)).catch(() => null))?.data?.()?.number;
  if (dup) {
    toast(`هذا الشخص عضو مسجّل برقم #${dup}. ارفض الطلب المكرر`);
    return false;
  }
  const num = await createMember({
    name: a.name,
    phone: a.phone,
    dob: a.dob,
    nationalId: a.nationalId || "",
    eduStatus: eduOf(a),
    university: a.university || "",
    major: a.major || "",
    studyYear: a.studyYear || "",
    job: a.job || "",
    city: a.city || "",
    skill1: a.skill1 || "",
    skill2: a.skill2 || "",
    raht: f.raht,
    rank: f.rank,
    lead: f.lead,
    status: f.status,
    joinFee: !old,
    joinDate: old ? f.joinDate || today() : today(),
  });
  const b = writeBatch(db);
  b.update(doc(db, "applications", a.id), { status: "approved", number: num });
  b.set(doc(db, "applicationStatus", a.statusKey), { status: "approved", number: num });
  if (v?.state === "open") closeIv(b, v, "yes", { number: num });
  else if (v) b.update(doc(db, "interviews", v.id), { number: num });
  await b.commit();
  audit("اعتماد انتساب", `${num} ${a.name}`);
  toast(`تم الاعتماد: #${num}`);
  return num;
}
async function reject(a, v) {
  const b = writeBatch(db);
  b.update(doc(db, "applications", a.id), { status: "rejected" });
  // رفض طلب مكرر لعضو مسجّل لا يغيّر حالته
  if (!(await getDoc(doc(db, "applicationStatus", a.statusKey))).data()?.number) b.set(doc(db, "applicationStatus", a.statusKey), { status: "rejected" });
  if (v?.state === "open") closeIv(b, v, ivDecided(v) ? "no" : "cancel");
  await b.commit();
  audit("رفض انتساب", a.name);
}
// خانات الاعتماد: الصفة والرهط والحالة
const formHTML = (a, status) => `<div data-form="${esc(a.id)}" class="${status ? "" : "hidden"}"><div class="row wrap"><div><label>الصفة</label><select data-rank>${RANKS.map(r => `<option>${r}</option>`).join("")}</select></div>
    <div data-rw><label>الرهط</label><select data-raht><option value="">بدون رهط</option>${S.settings.rahts.map(r => `<option>${esc(r)}</option>`).join("")}</select></div></div>
    <div class="hidden" data-lw><label>تابع لـ</label><select data-lead><option value="">— اختر —</option>${LEADS.map(l => `<option>${l}</option>`).join("")}</select></div>
    <div class="row wrap ${status ? "hidden" : ""}"><div><label>الحالة</label><select data-st><option ${status ? "" : "selected"}>مستمر</option><option ${status === "مستجد" ? "selected" : ""}>مستجد</option></select></div>
    <div data-jdw><label>تاريخ الانضمام للمجموعة</label><input type="date" data-jd max="${today()}" value="${today()}"></div></div>
    <p class="muted" style="margin:6px 0 0;font-size:13px" data-jfn></p><button class="btn block" style="margin-top:10px" data-ok>اعتماد</button></div>`;
const jobText = a => eduText(a).replace(" · ", "، ");

// تحديد موعد المقابلة ولجنتها، أو تعديلهما
async function schedule(a, v, back) {
  S.inner = true;
  S.backFn = back;
  hold();
  $("#h-title").textContent = v ? "تعديل المقابلة" : "تحديد مقابلة";
  const [us, mem] = await Promise.all([getDocs(collection(db, "users")), allMembers()]);
  const M = Object.fromEntries(mem.map(m => [m.num, m]));
  const L = us.docs
    .map(d => d.data())
    .filter(u => M[u.memberNumber] && !INACTIVE.has(M[u.memberNumber].status))
    .map(u => {
      const m = M[u.memberNumber],
        r = (u.roles || []).filter(k => ROLES[k] && !["follower", "senior"].includes(k));
      return { n: m.num, m, name: m.name, sub: [m.rank === "فرد رهط" ? "" : m.rank, ...r.map(k => ROLES[k].t)].filter(Boolean), w: r.length + (m.rank && m.rank !== "فرد رهط" ? 1 : 0) };
    })
    .sort((x, y) => !!y.w - !!x.w || x.name.localeCompare(y.name, "ar"));
  let pick = (v?.panel || []).filter(n => L.some(x => x.n === n)),
    scribe = pick.includes(v?.scribe) ? v.scribe : pick[0] || "";
  $("#main").innerHTML = `<div class="ivw0"><div class="card"><h3 data-notr>${esc(a.name)}</h3><p class="muted">${esc(jobText(a))}</p>
    <div class="row"><div><label for="iv-d">التاريخ</label><input id="iv-d" type="date" min="${v ? "" : today()}" value="${esc(v?.date || "")}"></div><div><label for="iv-s">الساعة</label><input id="iv-s" type="time" value="${esc(v?.start || S.settings.defaultStart || "17:00")}"></div></div>
    <label for="iv-p">المكان</label><input id="iv-p" maxlength="80" value="${esc(v?.place || "مقر المجموعة")}"></div>
    <div class="card"><div class="between"><h3>لجنة المقابلة</h3><span class="muted" id="iv-c"></span></div><p class="muted ivh">اختر 2 أو 3. الكاتب يكتب الإجابات، والكل يقيّم. تظهر الحسابات المفعّلة فقط.</p>
    ${L.length > 8 ? '<input id="iv-q" placeholder="ابحث بالاسم أو الرقم" autocomplete="off" aria-label="بحث">' : ""}<div id="iv-l"></div></div>
    <button class="btn block" id="iv-save">حفظ الموعد</button>${v ? '<button class="btn block danger" id="iv-no" style="margin-top:10px">إلغاء المقابلة وإرجاع الطلب</button>' : ""}</div>`;
  const list = () => {
    const q = ($("#iv-q")?.value || "").trim().replace(/^#/, "");
    $("#iv-c").innerHTML = `<b>${pick.length}</b> من 3`;
    $("#iv-l").innerHTML = L.filter(x => (q ? x.name.includes(q) || x.n.includes(q) : L.length <= 8 || x.w || pick.includes(x.n)))
      .map(x => {
        const y = pick.includes(x.n);
        return `<div class="ivpk"><button class="ivpb" data-n="${x.n}" role="checkbox" aria-checked="${y}">${fl(x.m, 32)}<span class="grow"><b data-notr>${esc(x.name)}</b><small>${x.sub.length ? x.sub.map(s => `<span>${esc(s)}</span>`).join("، ") : ltrNum(x.n)}</small></span><i>${y ? ICONS.check : ""}</i></button>${y ? `<button class="ivsb ${scribe === x.n ? "on" : ""}" data-s="${x.n}">${scribe === x.n ? "الكاتب" : "اجعله كاتباً"}</button>` : ""}</div>`;
      })
      .join("") || '<p class="muted">لا نتائج.</p>';
    $("#iv-l").querySelectorAll("[data-n]").forEach(b => (b.onclick = () => {
      const n = b.dataset.n;
      if (pick.includes(n)) pick = pick.filter(z => z !== n);
      else if (pick.length === 3) return toast("اللجنة 3 أعضاء على الأكثر");
      else pick.push(n);
      if (!pick.includes(scribe)) scribe = pick[0] || "";
      list();
    }));
    $("#iv-l").querySelectorAll("[data-s]").forEach(b => (b.onclick = () => ((scribe = b.dataset.s), list())));
  };
  list();
  if ($("#iv-q")) $("#iv-q").oninput = list;
  $("#iv-save").onclick = async e => {
    const date = $("#iv-d").value,
      start = $("#iv-s").value,
      place = $("#iv-p").value.trim();
    if (!date || !start || !place) return toast("حدّد التاريخ والساعة والمكان");
    if (pick.length < 2) return toast("اختر عضوين على الأقل للجنة");
    const same = v && JSON.stringify([...pick].sort()) === JSON.stringify([...v.panel].sort());
    if (v && !same && v.dec && !(await ask("تغيير اللجنة يلغي القرار المسجّل. متابعة؟", "متابعة"))) return;
    e.target.disabled = true;
    try {
      const names = Object.fromEntries(pick.map(n => [n, L.find(x => x.n === n).name]));
      const D = { date, start, place, panel: pick, open: pick, names, scribe };
      let id = v?.id,
        no = v?.no;
      const b0 = async () => {
        if (id) return;
        id = [...crypto.getRandomValues(new Uint8Array(20))].map(n => "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"[n % 56]).join("");
        no = await runTransaction(db, async tx => {
          const ref = doc(db, "meta", "counters"),
            c = await tx.get(ref),
            n = (c.exists() ? c.data().lastApp || 0 : 0) + 1;
          tx.set(ref, { lastApp: n }, { merge: true });
          return n;
        });
      };
      await b0();
      const b = writeBatch(db);
      if (v) b.update(doc(db, "interviews", id), { ...D, done: v.done.filter(n => pick.includes(n)), ...(same ? {} : { dec: null }) });
      else
        b.set(doc(db, "interviews", id), {
          ...D,
          no,
          app: a.id,
          statusKey: a.statusKey || "",
          name: a.name,
          age: ageAt(a.dob, date),
          edu: jobText(a),
          skills: [a.skill1, a.skill2].filter(Boolean).join("، "),
          done: [],
          ans: Array(IV_N).fill(""),
          dec: null,
          state: "open",
          result: "",
          at: serverTimestamp(),
        });
      stage(b, a, "interview", { iv: id, date, start, place });
      await b.commit();
      audit(v ? "تعديل مقابلة" : "تحديد مقابلة", `طلب رقم ${no}: ${a.name}`);
      toast("حُفظ الموعد", true);
      S.appsTab = "iv";
      LEAD.apps();
    } catch (x) {
      e.target.disabled = false;
      toast("تعذّر الحفظ: " + x.message);
    }
  };
  if ($("#iv-no"))
    $("#iv-no").onclick = async () => {
      if (!(await ask("إلغاء المقابلة وإرجاع الطلب إلى الطلبات الجديدة؟ تبقى الإجابات والتقييمات محفوظة.", "إلغاء المقابلة"))) return;
      const b = writeBatch(db);
      closeIv(b, v, "cancel");
      stage(b, a, "pending");
      await b.commit();
      S.appsTab = "new";
      LEAD.apps();
    };
}
const ltrNum = n => `<span dir="ltr">#${esc(n)}</span>`;

Object.assign(LEAD, {
  async apps() {
    S.inner = false;
    S.backFn = null;
    $("#h-title").textContent = "طلبات الانتساب";
    const [P, I, Wt, V, mem] = await Promise.all([appsBy("pending"), appsBy("interview"), appsBy("waitlist"), openInterviews().catch(() => []), allMembers().catch(() => [])]);
    const okId = a => /^[A-Za-z0-9]{1,40}$/.test(a.id); // المعرّف يختاره المُرسل، فلا يُعرض إلا السليم
    const ivOf = Object.fromEntries(V.map(v => [v.app, v]));
    const G = {
      new: P.filter(okId),
      iv: I.filter(a => okId(a) && !(ivOf[a.id] && ivDecided(ivOf[a.id]))).sort((a, b) => (ivOf[a.id]?.date || "").localeCompare(ivOf[b.id]?.date || "")),
      dec: I.filter(a => okId(a) && ivOf[a.id] && ivDecided(ivOf[a.id])),
      wait: Wt.filter(okId),
    };
    const T = { new: "جديد", iv: "المقابلات", dec: "القرار", wait: "قائمة الانتظار" };
    if (!T[S.appsTab] || !G[S.appsTab].length) S.appsTab = G.dec.length ? "dec" : ["new", "iv", "wait"].find(k => G[k].length) || "new";
    const trial = mem.filter(trialOver);
    // من تقدّم في سنة سابقة: مقابلته وقرارها يظهران مع طلبه الجديد
    const past = Object.fromEntries(await Promise.all([...G.new, ...G.iv].map(async a => [a.id, (await pastInterviews(a.statusKey).catch(() => [])).sort((x, y) => y.date.localeCompare(x.date))])));
    const age = a => ageAt(a.dob);
    const about = a =>
      `${ivMeta([
        age(a) && ["user", `<span>${age(a)}</span> <span>سنة</span>`],
        ivOf[a.id] && ["apps", `<span>طلب رقم</span> <span>${ivOf[a.id].no}</span>`],
        a.city && ["pin", esc(a.city)],
        ["phone", `<span dir="ltr">${esc(a.phone)}</span>`],
      ])}<p class="muted ivab">${esc(jobText(a))}${a.skill1 ? `<br><span>المهارات</span>: ${esc([a.skill1, a.skill2].filter(Boolean).join("، "))}` : ""}<br><span>الرقم الوطني</span>: <span dir="ltr">${esc(a.nationalId || "—")}</span> · <span>تاريخ الميلاد</span>: <span dir="ltr">${esc(dmy(a.dob))}</span></p>${(past[a.id] || [])
        .map(v => `<button class="it rowbtn ivpast" data-see="${esc(v.id)}">${ICONS.clock}<span class="grow"><b>قابلناه سابقاً</b><small class="muted"><span dir="ltr">${esc(dmy(v.date))}</span> · <span>${IV_R[v.result] || ""}</span></small></span>${ICONS.chev}</button>`)
        .join("")}`;
    const card = {
      new: a =>
        `<div class="between"><h3 data-notr>${esc(a.name)}</h3><span class="badge wait">جديد</span></div>${about(a)}<button class="btn block" data-plan>تحديد مقابلة</button><div class="row" style="margin-top:10px"><button class="btn ghost" data-old>عضو قديم: اعتماد</button><button class="btn danger" data-no>رفض</button></div>${formHTML(a)}`,
      iv(a) {
        const v = ivOf[a.id];
        if (!v) return `<h3 data-notr>${esc(a.name)}</h3>${about(a)}<button class="btn block" data-plan>تحديد مقابلة</button>`;
        const n = dayGap(v.date),
          st = ivAllIn(v) ? (v.dec ? "بانتظار موافقة اللجنة" : "بانتظار قرار اللجنة") : v.done.length ? `سلّم ${v.done.length} من ${v.panel.length}` : n > 0 ? "بانتظار المقابلة" : n === 0 ? "المقابلة اليوم" : "بانتظار التقييم";
        return `<div class="between"><h3 data-notr>${esc(a.name)}</h3><span class="badge wait">${st}</span></div>${ivMeta([
          ["apps", `<span>طلب رقم</span> <span>${v.no}</span>`],
          ["cal", `<span>${dayName(v.date)}</span> <span dir="ltr">${esc(dmy(v.date))}</span>`],
          ["clock", `<span data-notr>${t12(v.start)}</span>`],
          ["pin", `<span data-notr>${esc(v.place)}</span>`],
        ])}<p class="muted ivab"><span>اللجنة</span>: <span data-notr>${v.panel.map(x => esc(v.names[x])).join("، ")}</span></p>${(past[a.id] || []).length ? about(a).slice(about(a).indexOf("<button")) : ""}
        <button class="btn block" data-see="${esc(v.id)}">متابعة المقابلة</button><div class="row" style="margin-top:10px"><button class="btn ghost" data-plan>تعديل</button><button class="btn danger" data-no>إغلاق الطلب</button></div>${v.done.length ? "" : wa(a.phone, callText(a, v), "إرسال الموعد للمتقدم")}`;
      },
      dec(a) {
        const v = ivOf[a.id],
          k = v.dec.v;
        return `<div class="between"><h3 data-notr>${esc(a.name)}</h3><span class="badge ${IV_K[k]}">${IV_R[k]}</span></div>${about(a)}<button class="btn block ghost" data-see="${esc(v.id)}">تقييم اللجنة وقرارها</button>${
          k === "yes"
            ? formHTML(a, "مستجد")
            : `${wa(a.phone, WORD[k](a), k === "no" ? "إرسال الاعتذار" : "إبلاغ المتقدم")}<button class="btn block" style="margin-top:10px" data-end="${k}">${k === "no" ? "إغلاق الطلب بالاعتذار" : "نقل إلى قائمة الانتظار"}</button>`
        }`;
      },
      wait: a =>
        `<div class="between"><h3 data-notr>${esc(a.name)}</h3><span class="badge">قائمة الانتظار</span></div>${about(a)}${a.iv ? `<button class="btn block ghost" data-see="${esc(a.iv)}">تقييم اللجنة وقرارها</button>` : ""}<button class="btn block" style="margin-top:10px" data-new>قبوله الآن</button><div class="row" style="margin-top:10px"><button class="btn ghost" data-plan>مقابلة جديدة</button><button class="btn danger" data-no>اعتذار</button></div><div class="hidden" data-box>${formHTML(a, "مستجد")}</div>`,
    };
    const tab = S.appsTab;
    $("#main").innerHTML = `<div class="ivw0">${
      trial.length
        ? `<div class="card"><h3>انتهت الفترة التجريبية</h3><p class="muted ivh">مضى ${TRIAL} أشهر على انضمامهم. راجع حضورهم ثم ثبّتهم.</p>${trial
            .map(m => `<div class="ivtr">${fl(m, 32)}<span class="grow"><b data-notr>${esc(m.name)}</b><small class="muted"><span>انضم في</span> <span dir="ltr">${esc(dmy(m.joinDate))}</span></small></span><button class="btn ghost" data-prof-open="${esc(m.num)}">الملف</button><button class="btn" data-fix="${esc(m.num)}">تثبيت</button></div>`)
            .join("")}</div>`
        : ""
    }<div class="ivst" role="tablist">${Object.entries(T).map(([k, t]) => `<button role="tab" aria-selected="${k === tab}" data-tb="${k}"><span>${t}</span>${G[k].length ? ` <b>${G[k].length}</b>` : ""}</button>`).join("")}</div>${
      G[tab].map(a => `<div class="card ivapp" data-a="${esc(a.id)}">${card[tab](a)}</div>`).join("") || '<p class="empty">لا طلبات جديدة.</p>'
    }</div>`;
    const main = $("#main");
    main.querySelectorAll("[data-tb]").forEach(b => (b.onclick = () => ((S.appsTab = b.dataset.tb), G[b.dataset.tb].length ? LEAD.apps() : toast("لا طلبات في هذا القسم"))));
    main.querySelectorAll("[data-see]").forEach(b => (b.onclick = () => go("clan", "iv_" + b.dataset.see)));
    main.querySelectorAll("[data-prof-open]").forEach(b => (b.onclick = () => ((S.openProf = b.dataset.profOpen), (S.profGo = b.dataset.profOpen), go("lead", "members"))));
    main.querySelectorAll("[data-fix]").forEach(
      b =>
        (b.onclick = async () => {
          const m = trial.find(x => x.num === b.dataset.fix);
          if (!(await ask(`تثبيت ${m.name} عضواً مستمراً؟`, "تثبيت"))) return;
          await updateDoc(doc(db, "members", m.num), { status: "مستمر", joinFee: joinDue(m) });
          audit("تثبيت عضو", `${m.num} ${m.name}`);
          toast("تم التثبيت", true);
          LEAD.apps();
        }),
    );
    main.querySelectorAll("[data-a]").forEach(c => {
      const a = G[tab].find(x => x.id === c.dataset.a),
        v = ivOf[a.id],
        q = s => c.querySelector(s),
        on = (s, f) => q(s) && (q(s).onclick = f);
      const f = q("[data-form]");
      if (f) {
        const g = s => f.querySelector(s),
          sync = () => {
            const old = g("[data-st]").value === "مستمر",
              r = g("[data-rank]").value;
            g("[data-lw]").classList.toggle("hidden", r !== "قائد");
            g("[data-rw]").classList.toggle("hidden", r === "رائد أكبر");
            g("[data-jdw]").classList.toggle("hidden", !old);
            // المستمر: تاريخ انضمامه الحقيقي وبدون رسوم انتساب. المستجد: اليوم ومع رسوم انتساب
            g("[data-jfn]").textContent = old ? "بدون رسوم انتساب (عضو مستمر)." : `عليه رسوم انتساب ${fmtMoney(+S.settings.joinFee || 0)}.`;
          };
        g("[data-st]").onchange = g("[data-rank]").onchange = sync;
        sync();
        g("[data-ok]").onclick = async e => {
          const rank = g("[data-rank]").value,
            lead = rank === "قائد" ? g("[data-lead]").value : "";
          if (rank === "قائد" && !lead) return toast("حدّد القائد: مجلس قيادة الجوالة أم قادة المجموعة");
          e.target.disabled = true;
          try {
            const num = await approve(a, v || (a.iv ? { id: a.iv, state: "closed" } : null), { rank, lead, raht: rank === "رائد أكبر" ? "" : g("[data-raht]").value, status: g("[data-st]").value, joinDate: g("[data-jd]").value });
            if (num) {
              const w = wa(a.phone, activationMsg(a, num), "إرسال رقم العضوية");
              if (w) {
                const x = document.createElement("div");
                x.className = "mdl center";
                x.innerHTML = `<div class="box pop" role="dialog" aria-modal="true"><h3>صار عضواً برقم ${ltrNum(num)}</h3><p class="muted">أرسل له رقمه وطريقة تفعيل حسابه.</p>${w}<button class="btn block ghost" data-x style="margin-top:10px">إغلاق</button></div>`;
                x.onclick = y => (y.target === x || y.target.closest("[data-x]")) && x.remove();
                document.body.append(x);
              }
              return LEAD.apps();
            }
          } catch (x) {
            toast("تعذّر الاعتماد: " + x.message);
          }
          e.target.disabled = false;
        };
      }
      on("[data-plan]", () => schedule(a, tab === "iv" ? v : null, () => LEAD.apps()));
      on("[data-old]", () => {
        f.classList.toggle("hidden");
        f.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      on("[data-new]", () => {
        q("[data-box]").classList.toggle("hidden");
        f.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      on("[data-no]", async () => {
        if (!(await ask(tab === "iv" ? "إغلاق الطلب دون قرار من اللجنة؟ يظهر للمتقدم أن طلبه لم يُقبل." : "رفض طلب الانتساب؟", tab === "iv" ? "إغلاق" : "رفض"))) return;
        await reject(a, v);
        LEAD.apps();
      });
      on("[data-end]", async e => {
        const k = e.currentTarget.dataset.end;
        if (!(await ask(k === "no" ? "إغلاق الطلب بالاعتذار؟ يبقى التقييم محفوظاً إذا تقدّم مرة أخرى." : "نقل الطلب إلى قائمة الانتظار؟", "متابعة"))) return;
        if (k === "no") await reject(a, v);
        else {
          const b = writeBatch(db);
          closeIv(b, v, "wait");
          stage(b, a, "waitlist");
          await b.commit();
        }
        LEAD.apps();
      });
    });
  },
});
