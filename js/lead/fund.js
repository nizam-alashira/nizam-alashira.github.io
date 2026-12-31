// صندوق العشيرة
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { editSheet, toast } from "../core/dialogs.js";
import { addDoc, audit, collection, db, deleteDoc, doc, getDocs, orderBy, query, updateDoc } from "../core/firebase.js";
import { ICONS, topo } from "../core/icons.js";
import { backBtn, go } from "../core/navigation.js";
import { S } from "../core/state.js";
import { $, esc, fmtMoney, today } from "../core/utils.js";
import { allMembers } from "../shared/data.js";
import { paymentYm, ymLabel } from "../shared/fees.js";
import { exportPdf, pdfBtn } from "../shared/pdf.js";
import { fundPdf } from "../shared/reports-pdf.js";
import { LEAD } from "./registry.js";

// خط الرصيد في بطاقة الصندوق (من الأقدم يساراً إلى الأحدث يميناً)
function spark(p) {
  if (p.length < 3) return "";
  const lo = Math.min(...p),
    hi = Math.max(...p),
    X = i => (i * 350) / (p.length - 1),
    Y = v => 78 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * 64;
  const l = p
    .map((v, i) =>
      i
        ? `C${X(i - 0.5).toFixed(1)},${Y(p[i - 1]).toFixed(1)} ${X(i - 0.5).toFixed(1)},${Y(v).toFixed(1)} ${X(i).toFixed(1)},${Y(v).toFixed(1)}`
        : `M0,${Y(v).toFixed(1)}`,
    )
    .join(" ");
  return `<svg class="spk" viewBox="0 0 350 88" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path class="a" d="${l} L350,88 L0,88Z" fill="url(#sg)"/><path class="l" d="${l}" pathLength="1" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
Object.assign(LEAD, {
  async fund() {
    const s = await getDocs(query(collection(db, "fund"), orderBy("date", "desc")));
    const raw = s.docs.map(d => ({ id: d.id, ...d.data() }));
    // الاسم دايماً من سجل العضو الحالي، لو انعدّل بعد تسجيل الدفعة
    try {
      const nm = Object.fromEntries((await allMembers()).map(m => [m.num, m.name]));
      raw.forEach(r => {
        const n = r.num && nm[r.num];
        if (!n || n === r.name) return;
        if (r.source === "join") r.item = `رسوم انتساب – ${n}`;
        else if (r.name && r.item) r.item = r.item.split(r.name).join(n);
        r.name = n;
      });
    } catch (e) {}
    const bal = raw.reduce((a, r) => a + (r.type === "in" ? 1 : -1) * (+r.amount || 0), 0);
    const feesIn = raw.filter(r => r.source === "fees").reduce((a, r) => a + (+r.amount || 0), 0);
    // رسوم العضو الواحد في نفس اليوم تظهر بسطر واحد
    const rows = [];
    const grp = {};
    raw.forEach(r => {
      if (r.source !== "fees") {
        rows.push(r);
        return;
      }
      const k = r.num + "|" + r.date;
      if (!grp[k]) {
        grp[k] = { ...r, months: [], amount: 0 };
        rows.push(grp[k]);
      }
      grp[k].months.push(r.ym || paymentYm(r));
      grp[k].amount += +r.amount || 0;
    });
    const nextYm = ym => {
      let [y, m] = ym.split("-").map(Number);
      if (++m > 12) {
        m = 1;
        y++;
      }
      return `${y}-${String(m).padStart(2, "0")}`;
    };
    const span = ms => {
      ms = [...new Set(ms)].filter(Boolean).sort();
      const out = [];
      let i = 0;
      while (i < ms.length) {
        let j = i;
        while (j + 1 < ms.length && ms[j + 1] === nextYm(ms[j])) j++;
        out.push(
          j > i + 1
            ? `${ymLabel(ms[i])} – ${ymLabel(ms[j])}`
            : ms
                .slice(i, j + 1)
                .map(ymLabel)
                .join("، "),
        );
        i = j + 1;
      }
      return out.join("، ");
    };
    rows.forEach(r => {
      if (r.months) {
        r.item = `رسوم ${r.name || ""}: ${span(r.months)}`;
        r.ref = `#${r.num} · ${r.months.length} ${r.months.length === 1 ? "شهر" : "أشهر"}`;
      }
    });
    const tin = raw.reduce((a, r) => a + (r.type === "in" ? +r.amount || 0 : 0), 0),
      tout = tin - bal,
      mo = today().slice(0, 7),
      net = raw.filter(r => (r.date || "").startsWith(mo)).reduce((a, r) => a + (r.type === "in" ? 1 : -1) * (+r.amount || 0), 0);
    const byD = {};
    raw.forEach(r => {
      byD[r.date || ""] = (byD[r.date || ""] || 0) + (r.type === "in" ? 1 : -1) * (+r.amount || 0);
    });
    let run = 0;
    const pts = Object.keys(byD)
      .sort()
      .map(d => (run += byD[d]))
      .slice(-14);
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">صندوق العشيرة</h2>
  <div class="hero fundh ${pts.length > 2 ? "g" : ""}">${topo(60, 20, 0.11)}<small>الرصيد الحالي</small><div class="bal"><b dir="ltr" data-cu="${bal}" data-dec="${bal % 1 ? 2 : 0}">${+bal.toFixed(2)}</b><span>د.أ</span></div>
    <small>${net ? `${net > 0 ? "زاد" : "نقص"} ${fmtMoney(Math.abs(net))} هذا الشهر` : "لم يتغيّر هذا الشهر"}</small>${spark(pts)}</div>
  <div class="two"><div class="card mini" style="cursor:default"><span class="ci g">${ICONS.down}</span><small>الوارد</small><b class="n"><span dir="ltr">${+tin.toFixed(2)}</span></b></div><div class="card mini" style="cursor:default"><span class="ci">${ICONS.up}</span><small>الصادر</small><b class="n"><span dir="ltr">${+tout.toFixed(2)}</span></b></div></div>
  <div class="card"><div class="between" style="margin-bottom:6px"><h3 style="margin:0">الحركات</h3><button class="btn sm soft" id="fd-new">${ICONS.plus} حركة جديدة</button></div>
    <p class="muted" style="margin:0 0 4px">منها رسوم أعضاء: ${fmtMoney(feesIn)}، وتُضاف هنا تلقائياً.</p>
    ${rows.length ? rows.map((r, i) => `<button class="fx" data-fr="${i}"><span class="ci ${r.type === "in" ? "g" : ""}">${r.source === "activity" ? ICONS.activities : r.source ? ICONS.user : r.type === "in" ? ICONS.down : ICONS.up}</span><span class="grow"><b>${esc(r.item)}</b><span class="muted" style="display:block"><span dir="ltr">${esc(r.date)}</span>${r.ref ? " · " + esc(r.ref) : ""}${r.source ? " · تلقائي" : ""}</span></span><span class="am" dir="ltr" style="color:${r.type === "in" ? "var(--ok)" : "var(--bad)"}">${r.type === "in" ? "+" : "−"}${+(+r.amount).toFixed(2)}</span></button>`).join("") : '<p class="empty">لا حركات بعد.</p>'}</div>`;
    // كشف الصندوق: كل الحركات أو سنة أو شهر، برصيد البداية والنهاية. قراءة فقط
    if (rows.length) {
      const ds = [...new Set(raw.map(r => (r.date || "").slice(0, 7)).filter(Boolean))].sort().reverse(),
        ys = [...new Set(ds.map(x => x.slice(0, 4)))],
        c = document.createElement("div");
      c.className = "card";
      c.innerHTML = `<h3>كشف الصندوق</h3><label for="fd-p">الفترة</label><select id="fd-p"><option value="">كل الحركات</option>${ys.map(k => `<option value="${k}">سنة ${k}</option>`).join("")}${ds.map(k => `<option value="${k}">${ymLabel(k)}</option>`).join("")}</select>${pdfBtn("fd-pdf")}`;
      $("#fd-new").closest(".card").before(c);
      $("#fd-pdf").onclick = e => {
        const k = $("#fd-p").value,
          name = $("#fd-p").selectedOptions[0].textContent,
          l = [...rows].reverse().sort((a, b) => (a.date || "").localeCompare(b.date || "")),
          open = k ? l.filter(r => (r.date || "") < k).reduce((a, r) => a + (r.type === "in" ? 1 : -1) * (+r.amount || 0), 0) : 0;
        exportPdf(e.currentTarget, `كشف الصندوق - ${name}`, () => fundPdf(l.filter(r => (r.date || "").startsWith(k)), name, open));
      };
    }
    $("#main")
      .querySelectorAll("[data-fr]")
      .forEach(
        tr =>
          (tr.onclick = () => {
            const r = rows[+tr.dataset.fr];
            if (r.source)
              return editSheet({
                title: r.item,
                note: "أُضيفت هذه الحركة تلقائياً من رسوم الأعضاء. عدّلها أو احذفها من صفحة «رسوم الأعضاء» ليبقى السجلان متطابقين.",
                fields: [],
                onSave: () => {
                  go("lead/fees");
                },
              });
            editSheet({
              title: "تعديل حركة",
              fields: [
                {
                  k: "type",
                  label: "النوع",
                  type: "select",
                  value: r.type,
                  options: [
                    ["in", "وارد"],
                    ["out", "صادر"],
                  ],
                },
                { k: "amount", label: "المبلغ", type: "number", value: r.amount },
                { k: "date", label: "التاريخ", type: "date", value: r.date },
                { k: "item", label: "البند", value: r.item },
                { k: "ref", label: "رقم الإيصال أو ملاحظة", value: r.ref || "" },
              ],
              onSave: async v => {
                if (!(v.amount > 0) || !v.item) {
                  toast("أدخل المبلغ والبند");
                  return false;
                }
                await updateDoc(doc(db, "fund", r.id), { ...v, editedBy: S.profile.name || "", editedAt: serverTimestamp() });
                audit("تعديل حركة صندوق", `${r.item} → ${v.amount}`);
                toast("تم التعديل");
                LEAD.fund();
              },
              onDelete: async () => {
                await deleteDoc(doc(db, "fund", r.id));
                audit("حذف حركة صندوق", `${r.item} ${r.amount}`);
                toast("تم الحذف");
                LEAD.fund();
              },
            });
          }),
      );
    $("#fd-new").onclick = () => {
      const w = document.createElement("div");
      w.className = "mdl";
      w.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="حركة جديدة"><h3>حركة جديدة</h3>
    <div class="seg two" id="fd-type"><button data-t="in" class="on">وارد</button><button data-t="out">صادر</button></div>
    <div class="row wrap"><div><label for="fd-a">المبلغ</label><input id="fd-a" type="number" inputmode="decimal" step="0.5" min="0"></div><div><label for="fd-d">التاريخ</label><input id="fd-d" type="date" value="${today()}"></div></div>
    <label for="fd-i">البند</label><input id="fd-i" placeholder="مثال: رسوم شهر 1، مستلزمات نشاط">
    <label for="fd-r">رقم الإيصال أو ملاحظة</label><input id="fd-r">
    <div class="row" style="margin-top:16px"><button class="btn ghost" id="fd-x">إلغاء</button><button class="btn" id="fd-save">حفظ الحركة</button></div></div>`;
      w.onclick = e => {
        if (e.target === w || e.target.id === "fd-x") w.remove();
      };
      document.body.append(w);
      let type = "in";
      $("#fd-type")
        .querySelectorAll("button")
        .forEach(
          b =>
            (b.onclick = () => {
              type = b.dataset.t;
              $("#fd-type")
                .querySelectorAll("button")
                .forEach(x => x.classList.toggle("on", x === b));
            }),
        );
      $("#fd-save").onclick = async () => {
        const amount = +$("#fd-a").value,
          item = $("#fd-i").value.trim();
        if (!(amount > 0) || !item) return toast("أدخل المبلغ والبند");
        if ($("#fd-save").disabled) return;
        $("#fd-save").disabled = true; // منع الحفظ المكرر لو انكبس الزر أكثر من مرة
        await addDoc(collection(db, "fund"), {
          type,
          amount,
          item,
          date: $("#fd-d").value,
          ref: $("#fd-r").value,
          by: S.user.uid,
          byName: S.profile.name || "",
          createdAt: serverTimestamp(),
        }).catch(e => {
          $("#fd-save").disabled = false;
          toast("تعذّر الحفظ: " + e.message);
          throw e;
        });
        w.remove();
        audit("صندوق", `${type === "in" ? "وارد" : "صادر"} ${amount} ${item}`);
        toast("تم الحفظ");
        LEAD.fund();
      };
    };
  },
});
