// محاور الخطة والتكاليف
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { editSheet, toast } from "../core/dialogs.js";
import { collection, db, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { S, viewYear } from "../core/state.js";
import { $, esc, toEnDigits } from "../core/utils.js";
import { LEAD } from "../lead/registry.js";
import { ymLabel } from "./fees.js";
import { fl } from "./foulard.js";
import { rankTag } from "./groups.js";

// كل تكليف تابع لشهر لقاء ومحور. التكليف لكل الأعضاء، وقائد التدريب بيحدد مين أتمّه.
export const TK_DONE = "أتمّ",
  TK_NOT = "لم يتم";
// محاور بند الخطة: محور أو محورين (البنود القديمة كانت نص)
export const planAxes = p =>
  Array.isArray(p?.axes)
    ? p.axes.filter(Boolean)
    : String(p?.axes || "")
        .split(/\n|،|,/)
        .map(x => x.trim())
        .filter(Boolean);
// بند الخطة التابع للموعد: اسم الموعد إن كُتب، والمحاور دائماً من الخطة
export const planOf = (mt, plan) => (!mt.extra && plan?.date === mt.date ? { ...plan, title: mt.title || plan.title } : mt.title ? { title: mt.title, axes: [] } : null);
export async function tasksOfYear(y) {
  const q = await getDocs(query(collection(db, "tasks"), where("year", "==", y)));
  return q.docs
    .map(d => ({ id: d.id, ref: d.ref, ...d.data() }))
    .sort(
      (a, b) =>
        (a.ym || "").localeCompare(b.ym || "") ||
        (a.axis || "").localeCompare(b.axis || "") ||
        (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0),
    );
}
export async function renderMyTasks() {
  const box = $("#tk-card");
  if (!box) return;
  const num = S.profile.memberNumber;
  try {
    const list = (await tasksOfYear(viewYear())).reverse();
    if (!list.length) return;
    const st = await Promise.all(
      list.map(t =>
        getDoc(doc(db, "tasks", t.id, "status", num))
          .then(d => (d.exists() ? d.data().state : null))
          .catch(() => null),
      ),
    );
    const byYm = {};
    list.forEach((t, i) => {
      (byYm[t.ym] || (byYm[t.ym] = [])).push([t, st[i]]);
    });
    const notDone = st.filter(x => x === TK_NOT).length;
    box.innerHTML = `<div class="card"><div class="between"><h3 style="margin:0">تكاليفي</h3>${notDone ? `<span class="badge no">${notDone} لم أُتمّها</span>` : ""}</div>
      ${Object.entries(byYm)
        .map(
          ([ym, arr]) =>
            `<p class="grp" style="margin:14px 0 6px">${ymLabel(ym)}</p>${[...new Set(arr.map(([t]) => t.axis || ""))]
              .map(
                ax => `${ax ? `<p style="margin:6px 0 4px;font-weight:700;font-size:14px" data-notr>${esc(ax)}</p>` : ""}
        <div class="list">${arr
          .filter(([t]) => (t.axis || "") === ax)
          .map(
            ([
              t,
              x,
            ]) => `<div class="it" style="align-items:flex-start"><div class="grow"><b data-notr>${esc(t.title)}</b>${t.details ? `<p class="muted" style="margin:2px 0 0;font-size:13px;white-space:pre-wrap" data-notr>${esc(t.details)}</p>` : ""}
          ${x === TK_NOT ? `<p style="margin:6px 0 0;font-size:13px;color:var(--bad)">راجع قائد التدريب والتطوير${t.byName ? " " + esc(t.byName) : ""}</p>` : ""}</div>
          ${x === TK_DONE ? '<span class="badge ok">أتممته</span>' : x === TK_NOT ? '<span class="badge no">لم أُتمّه</span>' : '<span class="badge wait">بانتظار التقييم</span>'}</div>`,
          )
          .join("")}</div>`,
              )
              .join("")}`,
        )
        .join("")}</div>`;
  } catch (e) {}
}
export async function taskMarks(t, marks, members) {
  S.inner = true;
  $("#h-title").textContent = "من أتمّ التكليف";
  window.scrollTo(0, 0);
  const F = { q: "", show: "all" };
  $("#main").innerHTML = `<button class="btn ghost sm" id="tm-back" style="margin-bottom:10px">${ICONS.chev} رجوع للتكاليف</button>
    <div class="card"><span class="muted" style="font-size:13px">${ymLabel(t.ym)}${t.axis ? " · <span data-notr>" + esc(t.axis) + "</span>" : ""}</span><h3 style="margin:2px 0 0" data-notr>${esc(t.title)}</h3>${t.details ? `<p class="muted" style="white-space:pre-wrap;margin:6px 0 0" data-notr>${esc(t.details)}</p>` : ""}
      <div class="row" style="margin-top:12px"><button class="btn ghost" id="tm-edit">تعديل التكليف</button></div></div>
    <div class="card"><div class="kpis" id="tm-k"></div>
      <div class="row" style="margin-top:12px"><input id="tm-q" type="search" placeholder="بحث بالاسم أو الرقم"><select id="tm-s" style="max-width:150px" aria-label="عرض"><option value="all">الكل</option><option value="none">ما تحدّد</option><option value="done">أتمّ</option><option value="not">لم يتم</option></select></div></div>
    <div class="card list" id="tm-l"></div>`;
  $("#tm-back").onclick = () => {
    S.inner = false;
    LEAD.tasks();
  };
  const draw = () => {
    const v = Object.values(marks);
    const d = v.filter(x => x === TK_DONE).length,
      n = v.filter(x => x === TK_NOT).length;
    $("#tm-k").innerHTML =
      `<div class="kpi"><div class="v">${d}</div><div class="l">أتمّ</div></div><div class="kpi"><div class="v">${n}</div><div class="l">لم يتم</div></div><div class="kpi"><div class="v">${Math.max(0, members.length - d - n)}</div><div class="l">ما تحدّد</div></div>`;
    const q = toEnDigits(F.q).trim();
    const l = members.filter(
      m =>
        (!q || m.name.includes(q) || m.num.includes(q)) &&
        (F.show === "all" ||
          (F.show === "none" && !marks[m.num]) ||
          (F.show === "done" && marks[m.num] === TK_DONE) ||
          (F.show === "not" && marks[m.num] === TK_NOT)),
    );
    $("#tm-l").innerHTML = l.length
      ? l
          .map(
            m => `<div class="arow">${fl(m, 28)}<div class="grow" style="min-width:0"><b>${esc(m.name)}</b>${rankTag(m)} <span class="muted" dir="ltr">#${esc(m.num)}</span></div>
      <select class="ast" data-tm="${esc(m.num)}" aria-label="حالة ${esc(m.name)}"><option value="">—</option><option ${marks[m.num] === TK_DONE ? "selected" : ""}>${TK_DONE}</option><option ${marks[m.num] === TK_NOT ? "selected" : ""}>${TK_NOT}</option></select></div>`,
          )
          .join("")
      : '<p class="empty">لا نتائج.</p>';
    $("#tm-l")
      .querySelectorAll("[data-tm]")
      .forEach(sel => {
        sel.dataset.v = sel.value;
        sel.onchange = async () => {
          const n = sel.dataset.tm,
            v = sel.value,
            ref = doc(db, "tasks", t.id, "status", n);
          try {
            if (v) await setDoc(ref, { state: v, by: S.user.uid, at: serverTimestamp() });
            else await deleteDoc(ref);
            if (v) marks[n] = v;
            else delete marks[n];
            draw();
          } catch (e) {
            sel.value = sel.dataset.v;
            toast("تعذّر الحفظ: " + e.message);
          }
        };
      });
  };
  $("#tm-q").oninput = e => {
    F.q = e.target.value;
    draw();
  };
  $("#tm-s").onchange = e => {
    F.show = e.target.value;
    draw();
  };
  $("#tm-edit").onclick = () =>
    editSheet({
      title: "تعديل التكليف",
      fields: [
        { k: "axis", label: "المحور", value: t.axis || "" },
        { k: "title", label: "التكليف", value: t.title },
        { k: "details", label: "تفاصيل", type: "textarea", value: t.details || "" },
      ],
      onSave: async v => {
        if (!v.title) {
          toast("اكتب التكليف");
          return false;
        }
        await updateDoc(t.ref, v);
        Object.assign(t, v);
        toast("تم التعديل");
        taskMarks(t, marks, members);
      },
      onDelete: async () => {
        const q = await getDocs(collection(db, "tasks", t.id, "status"));
        const b = writeBatch(db);
        q.docs.forEach(d => b.delete(d.ref));
        b.delete(t.ref);
        await b.commit();
        toast("تم حذف التكليف");
        S.inner = false;
        LEAD.tasks();
      },
    });
  draw();
}
