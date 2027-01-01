// بطاقات المواعيد القادمة: الرد والتسجيل
import { RSVP } from "../core/constants.js";
import { editSheet, toast } from "../core/dialogs.js";
import { collection, db, doc, getDoc, getDocs, limit, orderBy, query, where } from "../core/firebase.js";
import { LANG } from "../core/i18n.js";
import { ICONS } from "../core/icons.js";
import { S } from "../core/state.js";
import { $, dayName, dayTile, daysTo, esc, fmtDay, fmtMoney, t12, today } from "../core/utils.js";
import { calBtn } from "../shared/calendar.js";
import {
  UNREG,
  evKind,
  evLeft,
  evPos,
  evRegOpen,
  evStarted,
  freshEv,
  mtName,
  mtOver,
  regMember,
  sendReply,
} from "../shared/events.js";
import { planAxes } from "../shared/tasks.js";

// المواعيد القادمة كلها عند العضو، الأقرب أولاً، ولكل موعد رده أو تسجيله وزر تقويمه
async function eventsUp() {
  const s = await getDocs(query(collection(db, "attendance"), where("date", ">=", today()), orderBy("date"), limit(15)));
  return s.docs
    .map(x => ({ ...x.data(), id: x.id }))
    .filter(x => !mtOver(x))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || ""));
}
const calKey = () => "nz_cal_" + (S.profile?.memberNumber || "");
const calSaved = () => {
  try {
    return JSON.parse(localStorage.getItem(calKey()) || "{}");
  } catch (e) {
    return {};
  }
};
const calStamp = mt => `${mt.date} ${mt.start || ""}`;
// أجزاء البطاقة: العنوان، ثم المحاور مرقّمة، ثم الموعد والمكان، كل معلومة في سطر
const NEXT = { نشاط: "النشاط القادم", مؤتمر: "المؤتمر القادم" };
const evHead = (date, kind, when, title, next = true) =>
  `<div class="mt">${dayTile(date)}<div class="grow"><div class="muted"><span>${next ? NEXT[kind] || "اللقاء القادم" : esc(kind)}</span> · <span>${esc(when)}</span></div>${title}</div></div>`;
const evRow = (icon, html, cls = "") => `<div class="evr ${cls}">${ICONS[icon]}${html}</div>`;
const axesBox = (p, kind) => {
  const a = planAxes(p),
    one = a.length === 1;
  return a.length
    ? `<div class="evx"><small>${one ? "محور" : "محاور"} ${kind === "نشاط" ? "النشاط" : kind === "مؤتمر" ? "المؤتمر" : "اللقاء"}</small>${a.map((x, i) => `<div class="evr">${one ? ICONS.activities : `<b>${i + 1}</b>`}<span dir="auto" data-notr>${esc(x)}</span></div>`).join("")}</div>`
    : "";
};
export async function renderMeetingCard(plan, D) {
  const box = $("#mt-card");
  if (!box) return;
  let l = [];
  try {
    l = await eventsUp();
  } catch (e) {}
  if (!box.isConnected) return;
  // موعد اليوم الجاري معروض أعلى الصفحة
  if (D && !(D.k === "in" && D.over)) l = l.filter(m => m.id !== D.mt.id || (D.k !== "in" && !evStarted(m)));
  if (!l.length) {
    if (plan && !D)
      box.innerHTML = `<div class="card ev">${evHead(plan.date, evKind(plan), dayName(plan.date), `<h3 data-notr>${esc(plan.title)}</h3>`)}${axesBox(plan, evKind(plan))}<div class="evx">${evRow("clock", "<span>الوقت والمكان يُحدَّدان قريباً</span>", "muted")}</div></div>`;
    return;
  }
  const more = l.filter(m => m.id !== D?.mt.id).length > 1 || (D && l.some(m => m.id !== D.mt.id));
  box.innerHTML = l
    .map(
      (m, i) =>
        `${more && (D ? (l[0].id === D.mt.id ? i === 1 : i === 0) : i === 1) ? `<p class="grp">${D ? "المواعيد القادمة" : "مواعيد قادمة أخرى"}</p>` : ""}<div data-ev="${esc(m.id)}"></div>`,
    )
    .join("");
  await Promise.all(
    l.map((m, i) => eventCard(box.querySelector(`[data-ev="${CSS.escape(m.id)}"]`), m, { first: !i && !D, day: D?.mt.id === m.id, plan })),
  );
}
async function eventCard(el, mt, { first, day, plan }) {
  const num = S.profile.memberNumber,
    get = async (...p) => {
      try {
        const r = await getDoc(doc(db, "attendance", mt.id, ...p));
        return r.exists() ? r.data() : null;
      } catch (e) {
        return null;
      }
    };
  let [mine, paid] = await Promise.all([get("rsvp", num), mt.reg && +mt.fee ? get("fees", num) : null]);
  if (!el?.isConnected) return;
  const pl = !mt.title && !mt.extra && plan && plan.date === mt.date ? plan : null,
    name = mt.title || pl?.title || "",
    $q = q => el.querySelector(q);
  const draw = edit => {
    const started = evStarted(mt),
      st = mine?.status,
      moved = calSaved()[mt.id] && calSaved()[mt.id] !== calStamp(mt),
      P = mt.reg ? evPos(mt, mine) : null,
      left = evLeft(mt);
    const kind = evKind(mt),
      head = day
        ? ""
        : evHead(mt.date, kind, daysTo(mt.date), `<h3 ${name ? "data-notr" : ""}>${esc(name || mtName(mt))}</h3>`, first) + (pl ? axesBox(pl, kind) : "");
    const info = [
      !day && mt.start && evRow("clock", `<span data-notr>${esc(dayName(mt.date))}${LANG === "en" ? "," : "،"} ${t12(mt.start, mt.end)}</span>`),
      mt.place && evRow("pin", `<span dir="auto" data-notr>${esc(mt.place)}</span>`),
      mt.reg && evRow("fees", `<span>${+mt.fee ? fmtMoney(mt.fee) : "مجاني"}</span>`),
      mt.reg && left != null && !started && evRow("user", `<span>${left ? `باقي ${left} من ${+mt.seats} مقعد` : "اكتملت المقاعد"}</span>`),
      mt.reg && !started && mt.deadline && mt.deadline < mt.date && evRow("cal", `<span>التسجيل حتى ${esc(fmtDay(mt.deadline))}</span>`),
      mt.details && evRow("info", `<span class="evd" dir="auto" data-notr>${esc(mt.details)}</span>`),
    ]
      .filter(Boolean)
      .join("");
    let act = "";
    if (mt.reg) {
      const open = evRegOpen(mt);
      if (P.k === "in")
        act = `<span class="rvs حاضر">أنت مسجّل</span>${mine.w ? '<p style="margin:8px 0 0;font-weight:600;color:var(--ok)">صار لك مقعد، وانتقلت من الاحتياط إلى المشاركين.</p>' : ""}${+mt.fee ? `<p style="margin:8px 0 0">${paid ? '<span class="badge ok">رسومك مدفوعة</span>' : `<span class="badge no">الرسوم ${fmtMoney(mt.fee)} غير مدفوعة</span>`}</p>` : ""}`;
      else if (P.k === "wait")
        act = `<span class="rvs متأخر">احتياط رقم ${P.n}</span><p class="muted" style="margin:8px 0 0">إذا انسحب مشارك تدخل مكانه حسب دورك.</p>`;
      else
        act = `${P.k === "out" ? `<span class="rvs معتذر">انسحبت</span>${mine.note ? `<p class="rvn" style="margin-top:6px" data-notr>${esc(mine.note)}</p>` : ""}` : ""}${open ? `<button class="btn block" data-a="reg" style="margin-top:12px">${left === 0 ? "سجّل في الاحتياط" : P.k === "out" ? "سجّل من جديد" : "سجّل"}</button>` : `<p class="muted" style="margin:10px 0 0">انتهى التسجيل.</p>`}`;
      if ((P.k === "in" || P.k === "wait") && !started)
        act += paid
          ? '<p class="muted" style="margin:8px 0 0;font-size:13px">للانسحاب بعد الدفع راجع منظّم الموعد.</p>'
          : '<div><button class="lnk" data-a="unreg" style="margin-top:10px">انسحاب</button></div>';
      if (started && P.k === "in") act += '<p class="muted" style="margin:8px 0 0">بدأ الموعد، والتأكيد الآن عند قائد الحضور.</p>';
    } else
      act = started
        ? (RSVP[st] ? `<span class="rvs ${st}">أعلنت: ${RSVP[st]}</span>` : "") +
          '<p class="muted" style="margin:8px 0 0">بدأ اللقاء، والتأكيد الآن عند قائد الحضور.</p>'
        : RSVP[st] && !edit
          ? `<span class="rvs ${st}">أعلنت: ${RSVP[st]}</span>${mine.note ? `<p class="rvn" style="margin-top:6px" data-notr>${esc(mine.note)}</p>` : ""}<div><button class="lnk" data-a="edit" style="margin-top:8px">تغيير</button></div>`
          : `<p class="rvq">هل ستحضر؟</p><div class="seg rv" data-rv>${Object.entries(RSVP)
              .map(([k, t]) => `<button data-v="${k}" class="${st === k ? "on" : ""}">${t}</button>`)
              .join("")}</div>
        <div data-more class="${RSVP[st] && st !== "حاضر" ? "" : "hidden"}"><label>السبب <span class="req">*</span><input data-note maxlength="150" placeholder="مثال: لديّ امتحان حتى الساعة 5" value="${esc(mine?.note || "")}"></label><button class="btn block" data-a="send">إرسال</button></div>`;
    el.innerHTML = `<div class="card ev ${day ? "dayc" : ""}">${day && RSVP[st] && !edit ? '<h3 style="margin:0 0 8px">حضورك اليوم</h3>' : ""}${head}${info ? `<div class="evx"><small>${day ? "المكان والتفاصيل" : mt.place ? "الموعد والمكان" : "الموعد"}</small>${info}</div>` : ""}
      ${moved ? `<div class="alert gap" style="margin:12px 0 0"><span class="ii">${ICONS.warn}</span><span>تغيّر الموعد. أضفه من جديد إلى تقويمك.</span></div>` : ""}<div class="evx evact">${act}</div>${!started ? calBtn(mt, pl) : ""}</div>`;
  };
  let pick = mine?.status;
  const redo = async fn => {
    el.querySelectorAll("button").forEach(b => (b.disabled = true));
    try {
      await fn();
    } catch (e) {
      toast("تعذّر الحفظ: " + (e.code === "permission-denied" ? "تغيّر الموعد أو انتهى وقته، حدّث الصفحة" : e.message));
    }
    try {
      mt = await freshEv(mt.id);
    } catch (e) {
      return el.remove();
    }
    mine = await get("rsvp", num);
    if (el.isConnected) draw();
  };
  const save = note =>
    redo(async () => {
      await sendReply(mt, num, { status: pick, note });
      toast("وصل ردّك لقائد الحضور");
    });
  el.onclick = async e => {
    const v = e.target.closest("[data-v]")?.dataset.v,
      a = e.target.closest("[data-a]")?.dataset.a;
    if (e.target.closest(".calb")) {
      try {
        localStorage.setItem(calKey(), JSON.stringify({ ...calSaved(), [mt.id]: calStamp(mt) }));
      } catch (x) {}
      setTimeout(() => draw(), 400);
      return;
    }
    if (v) {
      pick = v;
      el.querySelectorAll("[data-v]").forEach(x => x.classList.toggle("on", x.dataset.v === v));
      if (v === "حاضر") return save("");
      $q("[data-more]").classList.remove("hidden");
      $q("[data-note]").focus();
      return;
    }
    if (a === "edit") return draw(true);
    if (a === "send") {
      const n = $q("[data-note]").value.trim();
      if (!n) return toast("اكتب السبب ليعرفه قائد الحضور");
      return save(n);
    }
    if (a === "reg")
      return redo(async () => {
        const [, p] = await regMember(mt, num);
        toast(p.k === "wait" ? `أنت في الاحتياط، ودورك ${p.n}` : "تم تسجيلك");
      });
    if (a === "unreg")
      return editSheet({
        title: "الانسحاب",
        okLabel: "تأكيد الانسحاب",
        note: mt.extra ? "يأخذ أول الاحتياط مكانك." : "اكتب السبب ليُسجَّل غيابك بعذر.",
        fields: [{ k: "note", label: "السبب", value: "" }],
        onSave: async f => {
          if (!f.note) {
            toast("اكتب السبب");
            return false;
          }
          await redo(async () => {
            await sendReply(mt, num, { status: UNREG, note: f.note.slice(0, 150), k: mine.k, w: false });
            toast("تم انسحابك");
          });
        },
      });
  };
  draw();
}
