// التكاليف
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE, MONTHS } from "../core/constants.js";
import { ask, toast } from "../core/dialogs.js";
import { addDoc, collection, db, getDocs } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { backBtn } from "../core/navigation.js";
import { OFF, S, typesFor, viewYear, yearPick } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { allMembers } from "../shared/data.js";
import { ymLabel } from "../shared/fees.js";
import { TK_DONE, TK_NOT, planAxes, taskMarks, tasksOfYear } from "../shared/tasks.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async tasks() {
    const y = viewYear(),
      types = typesFor(y);
    const [list, members, plan] = await Promise.all([
      tasksOfYear(y),
      allMembers().then(l => l.filter(m => !INACTIVE.has(m.status))),
      getDocs(collection(db, "plan"))
        .then(q => q.docs.map(d => d.data()))
        .catch(() => []),
    ]);
    // محاور اللقاء من الخطة (المؤتمر ممكن يكون تاريخه بالشهر اللي قبله)
    const planAxesOf = ym => {
      const ty = types[+ym.slice(5) - 1];
      const prev = `${y}-${String(+ym.slice(5) - 1).padStart(2, "0")}`;
      return [
        ...new Set(
          plan
            .filter(
              p =>
                p.ym === ym ||
                (!p.ym && String(p.date || "").startsWith(ym)) ||
                (!p.ym && ty === "مؤتمر" && p.type === "مؤتمر" && String(p.date || "").startsWith(prev)),
            )
            .flatMap(planAxes),
        ),
      ];
    };
    const cnt = await Promise.all(
      list.map(t =>
        getDocs(collection(db, "tasks", t.id, "status"))
          .then(q => {
            const o = {};
            q.docs.forEach(d => (o[d.id] = d.data().state));
            return o;
          })
          .catch(() => ({})),
      ),
    );
    const months = MONTHS.map((n, i) => [`${y}-${String(i + 1).padStart(2, "0")}`, n, types[i]]).filter(([, , t]) => !OFF(t));
    const cur = `${y}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    const axesOf = ym => [
      ...new Set(
        list
          .filter(t => t.ym === ym)
          .map(t => t.axis)
          .filter(Boolean),
      ),
    ];
    const byYm = {};
    list.forEach((t, i) => {
      (byYm[t.ym] || (byYm[t.ym] = [])).push([t, cnt[i]]);
    });
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">التكاليف ${y}</h2>${yearPick()}
  <div class="card"><h3>تكليف جديد</h3>
    <label for="tk-m" style="margin-top:0">اللقاء</label><select id="tk-m">${months.map(([k, n, t]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${n} – ${t}</option>`).join("")}</select>
    <label for="tk-a">المحور</label><div id="tk-aw"></div>
    <label for="tk-t">التكليف</label><input id="tk-t" placeholder="مثال: تلخيص درس الإسعاف">
    <label for="tk-d">تفاصيل (اختياري)</label><textarea id="tk-d" style="min-height:70px"></textarea>
    <button class="btn block" id="tk-save">إضافة التكليف لكل الأعضاء</button>
    <p class="muted" style="margin:8px 0 0;font-size:13px">المحاور مأخوذة من الخطة. لكل محور تكليف أو أكثر.</p></div>
  ${
    Object.keys(byYm).length
      ? Object.entries(byYm)
          .sort()
          .reverse()
          .map(
            ([ym, arr]) =>
              `<p class="grp">${ymLabel(ym)}</p><div class="card list">${arr
                .map(([t, c]) => {
                  const d = Object.values(c).filter(x => x === TK_DONE).length,
                    n = Object.values(c).filter(x => x === TK_NOT).length;
                  return `<button class="it rowbtn" data-tk="${esc(t.id)}"><div class="grow">${t.axis ? `<span class="muted" style="font-size:12px" data-notr>${esc(t.axis)}</span>` : ""}<b style="display:block" data-notr>${esc(t.title)}</b>
      <div class="muted" style="font-size:13px">أتمّ ${d} · لم يتم ${n} · ما تحدّد ${Math.max(0, members.length - d - n)}</div></div>${ICONS.chev}</button>`;
                })
                .join("")}</div>`,
          )
          .join("")
      : '<p class="empty">لا توجد تكاليف لهذه السنة بعد.</p>'
  }`;
    const fillAx = () => {
      const ax = planAxesOf($("#tk-m").value);
      $("#tk-aw").innerHTML = ax.length
        ? `<select id="tk-a">${ax.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join("")}</select>`
        : `<input id="tk-a" placeholder="اسم المحور"><p class="muted" style="margin:4px 0 0;font-size:13px">لا توجد محاور لهذا اللقاء في الخطة. أضفها من «الخطة» أو اكتب المحور هنا.</p>`;
    };
    fillAx();
    $("#tk-m").onchange = fillAx;
    $("#tk-save").onclick = async () => {
      const t = $("#tk-t").value.trim();
      if (!t) return toast("اكتب التكليف");
      const ym = $("#tk-m").value,
        ax = $("#tk-a").value.trim();
      const axs = axesOf(ym);
      if (ax && !axs.includes(ax) && axs.length >= 2 && !(await ask(`لقاء ${ymLabel(ym)} فيه محورين. تضيف محور ثالث «${ax}»؟`, "إضافة"))) return;
      $("#tk-save").disabled = true;
      try {
        await addDoc(collection(db, "tasks"), {
          year: y,
          ym,
          axis: ax,
          title: t,
          details: $("#tk-d").value.trim(),
          by: S.user.uid,
          byName: S.profile.name || "",
          createdAt: serverTimestamp(),
        });
        toast("تمت إضافة التكليف لكل الأعضاء");
        LEAD.tasks();
      } catch (e) {
        $("#tk-save").disabled = false;
        toast("تعذّر الحفظ: " + e.message);
      }
    };
    $("#main")
      .querySelectorAll("[data-tk]")
      .forEach(
        b =>
          (b.onclick = () => {
            const i = list.findIndex(t => t.id === b.dataset.tk);
            taskMarks(list[i], cnt[i], members);
          }),
      );
  },
});
