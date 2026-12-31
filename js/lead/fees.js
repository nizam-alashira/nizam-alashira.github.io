// رسوم الأعضاء
import { listBox, splitView } from "../core/split.js";
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE, MONTHS } from "../core/constants.js";
import { ask, editSheet, toast } from "../core/dialogs.js";
import { db, doc, getDoc, writeBatch } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { backBtn } from "../core/navigation.js";
import { S, activeYear, has, viewYear } from "../core/state.js";
import { $, esc, fmtMoney, toEnDigits, today, wide } from "../core/utils.js";
import { allMembers, payDocs } from "../shared/data.js";
import {
  PRE_YM,
  askFees,
  feeDue,
  feeKey,
  feeMonths,
  feeMonthsAll,
  joinDue,
  lateOf,
  monthLegend,
  monthRange,
  monthStrip,
  paidMonths,
  payYear,
  paymentYm,
  spreadPay,
  ymLabel,
  ymNow,
} from "../shared/fees.js";
import { fl, flG } from "../shared/foulard.js";
import { groupByRaht, groupKey, groupOpts, rankTag } from "../shared/groups.js";
import { exportPdf, pdfBtn } from "../shared/pdf.js";
import { feesPdf, receiptPdf } from "../shared/reports-pdf.js";
import { claimText, waPhone } from "../shared/whatsapp.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async fees() {
    const all = await allMembers(),
      ps = await payDocs(all);
    const members = all.filter(m => feeDue(m) > 0);
    const nums = new Set(members.map(m => m.num));
    const pays = ps.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => nums.has(p.num));
    const byNum = {};
    pays.forEach(p => (byNum[p.num] = byNum[p.num] || []).push(p));
    const fee = +S.settings.monthlyFee || 0,
      jf = +S.settings.joinFee || 0,
      now = ymNow(),
      fin = has("finance");
    const rows = members.map(m => ({ ...m, pm: paidMonths(byNum[m.num]) }));
    const senders = [
      fin && "finance",
      has("senior") && "senior",
      (S.profile.roles || []).includes("follower") && S.profile.followRaht && "follower",
    ].filter(Boolean);
    const SNAME = { finance: "قائد المالية", senior: "الرائد الأكبر", follower: "رائد " + (S.profile.followRaht || "الرهط") };
    const owes = r => lateOf(r.pm).length * fee + (joinDue(r) && !r.pm.join ? jf : 0);
    const lateTxt = n => (n === 1 ? "متأخر شهر" : n === 2 ? "متأخر شهرين" : `متأخر ${n} أشهر`);
    const F = S.feeFilter || (S.feeFilter = { show: "late", raht: "", q: "" });
    // ---------- الصفحة: أرقام + بحث + فلتر + قائمة ----------
    let openNum = ""; // اللابتوب: العضو المفتوح بجانب القائمة
    const draw = () => {
      const thisMonth = pays.filter(p => String(p.date || "").startsWith(now)).reduce((a, p) => a + (+p.amount || 0), 0);
      const lateRows = rows.filter(r => owes(r) > 0);
      (listBox() || $("#main")).innerHTML = `${backBtn()}<h2 class="sec">رسوم الأعضاء</h2>
    <div class="kpis k3" style="margin-bottom:14px">
      <div class="kpi"><div class="v">${fmtMoney(thisMonth)}</div><div class="l">المحصّل هذا الشهر</div></div>
      <div class="kpi"><div class="v">${fmtMoney(lateRows.reduce((a, r) => a + owes(r), 0))}</div><div class="l">المتأخر الكلي</div></div>
      <div class="kpi"><div class="v">${lateRows.length}</div><div class="l">عدد المتأخرين</div></div></div>
    <div class="card" id="f-grp"></div>
    <div class="card">
      <label for="f-q" style="margin-top:0">بحث</label><input id="f-q" type="search" placeholder="الاسم أو رقم العضوية" value="${esc(F.q)}" autocomplete="off">
      <div class="row" style="margin-top:4px">
        <div><label for="f-show">عرض</label><select id="f-show">
          <option value="late" ${F.show === "late" ? "selected" : ""}>المتأخرون</option>
          <option value="all" ${F.show === "all" ? "selected" : ""}>كل الأعضاء</option>
          <option value="join" ${F.show === "join" ? "selected" : ""}>رسوم الانتساب</option>
          <option value="paid" ${F.show === "paid" ? "selected" : ""}>الملتزمون</option></select></div>
        <div><label for="f-raht">المجموعة</label><select id="f-raht"><option value="">الكل</option>${Object.keys(groupByRaht(rows))
          .filter(k => groupByRaht(rows)[k].length)
          .map(r => `<option ${F.raht === r ? "selected" : ""}>${esc(r)}</option>`)
          .join("")}</select></div>
      </div></div>
    ${has("finance") ? '<button class="btn block soft" id="f-legacy" style="margin-bottom:10px">تسجيل دفعات سابقة (محسوبة بالصندوق)</button>' : ""}
    ${lateRows.length ? `<button class="btn block wasend" id="f-bulk" style="margin-bottom:14px">${ICONS.wa}مطالبة المتأخرين دفعة واحدة</button>` : ""}
    ${pdfBtn("f-pdf", "تصدير القائمة PDF")}<div class="card list" id="f-list"></div>
    <p class="muted" style="font-size:13px;text-align:center">الاشتراك ${fmtMoney(fee)} شهرياً، ورسوم الانتساب للجدد ${fmtMoney(jf)}. تُجمع المتأخرات من كل السنوات.</p>`;
      if (wide() && !listBox()) splitView("اختر عضواً لتسجيل دفعته أو لعرض رسومه");
      let shown = [];
      const list = () => {
        const q = toEnDigits(F.q).trim().toLowerCase();
        let l = rows.filter(
          r => (!F.raht || groupKey(r) === F.raht) && (!q || r.name.toLowerCase().includes(q) || r.num.includes(q.replace(/^#/, ""))),
        );
        if (!q) {
          if (F.show === "late") l = l.filter(r => owes(r) > 0);
          else if (F.show === "join") l = l.filter(r => joinDue(r));
          else if (F.show === "paid") l = l.filter(r => !owes(r));
        }
        l.sort((a, b) => owes(b) - owes(a) || a.num.localeCompare(b.num));
        shown = l;
        $("#f-pdf").classList.toggle("hidden", !l.length);
        $("#f-list").innerHTML = l.length
          ? l
              .map(r => {
                const n = lateOf(r.pm).length,
                  jd = joinDue(r) && !r.pm.join;
                const st =
                  F.show === "join"
                    ? r.pm.join
                      ? '<span class="badge ok">دفع الانتساب</span>'
                      : '<span class="badge no">الانتساب غير مدفوع</span>'
                    : owes(r)
                      ? `<span class="badge no">${n ? lateTxt(n) : "انتساب"} · ${fmtMoney(owes(r))}</span>`
                      : '<span class="badge ok">ملتزم</span>';
                if (wide())
                  return `<button class="it rowbtn trow ${openNum === r.num ? "sel" : ""}" data-fm="${esc(r.num)}">${fl(r, 26)}<span class="nm"><b>${esc(r.name)}</b><small dir="ltr">#${esc(r.num)}</small></span>${monthStrip(r.pm, false, [String(activeYear())])}${st}</button>`;
                return `<button class="it rowbtn" data-fm="${esc(r.num)}">${fl(r, 34)}<div class="grow"><b>${esc(r.name)}</b>${rankTag(r)}<div class="muted"><span dir="ltr">#${esc(r.num)}</span>${r.raht ? " · " + esc(r.raht) : ""}${jd && F.show !== "join" && n ? " · + انتساب" : ""}</div></div>${st}${ICONS.chev}</button>`;
              })
              .join("")
          : `<p class="empty" style="margin:8px 0">${q ? "لا نتائج." : F.show === "late" ? "لا يوجد متأخرون" : "لا أعضاء."}</p>`;
        $("#f-list")
          .querySelectorAll("[data-fm]")
          .forEach(b => (b.onclick = () => openMember(rows.find(x => x.num === b.dataset.fm))));
      };
      $("#f-pdf").onclick = e => {
        const name = F.raht || (F.q ? "نتيجة البحث" : { late: "المتأخرون", all: "كل الأعضاء", join: "رسوم الانتساب", paid: "الملتزمون" }[F.show]),
          due = feeMonthsAll().filter(ym => ym <= now);
        exportPdf(e.currentTarget, `كشف الرسوم - ${name}`, () =>
          feesPdf(
            shown.map(r => {
              const left = owes(r),
                paid = due.filter(ym => r.pm.has(ym)).length * fee + (r.pm.join ? jf : 0);
              return { m: r, late: lateOf(r.pm).length, join: joinDue(r) && !r.pm.join, due: left + paid, paid, left };
            }),
            name,
          ),
        );
      };
      $("#f-bulk") && ($("#f-bulk").onclick = bulkClaim);
      $("#f-legacy") && ($("#f-legacy").onclick = legacyPay);
      // رسوم كل رهط ومجموعة للسنة المختارة: المطلوب لحد هلأ والمحصّل منه
      const drawGrp = () => {
        const y = F.gy || activeYear(),
          fee = +S.settings.monthlyFee || 0,
          jf = +S.settings.joinFee || 0;
        const months = feeMonths(y).filter(ym => ym <= ymNow());
        const g = groupByRaht(rows.filter(r => !INACTIVE.has(r.status)));
        const L = Object.entries(g)
          .filter(([, l]) => l.length)
          .map(([k, l]) => {
            let due = 0,
              got = 0;
            l.forEach(r => {
              due += months.length * fee;
              got += months.filter(m => r.pm.has(m)).length * fee;
              if ((r.joinDate || "").startsWith(y + "-") && (joinDue(r) || r.pm.join)) {
                due += jf;
                if (r.pm.join) got += jf;
              }
            });
            return { k, n: l.length, due, got };
          });
        const T = L.reduce((a, x) => ({ n: a.n + x.n, due: a.due + x.due, got: a.got + x.got }), { n: 0, due: 0, got: 0 });
        const pc = x => (x.due ? Math.round((x.got / x.due) * 100) + "%" : "—");
        const ys = [];
        for (let i = 2026; i <= activeYear(); i++) ys.push(i);
        $("#f-grp").innerHTML =
          `<div class="between"><h3 style="margin:0">رسوم الرهوط والمجموعات</h3><select id="f-gy" aria-label="السنة" style="width:auto;min-height:36px;padding:4px 10px">${ys
            .reverse()
            .map(x => `<option ${x === y ? "selected" : ""}>${x}</option>`)
            .join("")}</select></div>
        <p class="muted" style="margin:4px 0 10px;font-size:13px">المطلوب حتى هذا الشهر من سنة ${y}، مع رسوم انتساب من انضموا فيها. اضغط على أي مجموعة لعرض أفرادها.</p>
        <div class="tbl-wrap"><table class="gtbl"><tr><th>المجموعة</th><th>العدد</th><th>المطلوب</th><th>المحصّل</th><th>المتبقي</th><th>النسبة</th></tr>
        ${L.map(x => `<tr data-gk="${esc(x.k)}" tabindex="0"><td><b class="flr">${flG(x.k, 24)}<span>${esc(x.k)}</span></b></td><td>${x.n}</td><td>${fmtMoney(x.due)}</td><td>${fmtMoney(x.got)}</td><td>${fmtMoney(x.due - x.got)}</td><td>${pc(x)}</td></tr>`).join("")}
        <tr class="tot"><td><b>المجموع</b></td><td>${T.n}</td><td>${fmtMoney(T.due)}</td><td>${fmtMoney(T.got)}</td><td>${fmtMoney(T.due - T.got)}</td><td>${pc(T)}</td></tr></table></div>`;
        $("#f-gy").onchange = e => {
          F.gy = +e.target.value;
          drawGrp();
        };
        $("#f-grp")
          .querySelectorAll("[data-gk]")
          .forEach(
            tr =>
              (tr.onclick = () => {
                F.raht = tr.dataset.gk;
                F.show = "all";
                const a = $("#f-raht"),
                  b = $("#f-show");
                if (a) a.value = F.raht;
                if (b) b.value = "all";
                list();
                $("#f-list").scrollIntoView({ behavior: "smooth", block: "start" });
              }),
          );
      };
      drawGrp();
      $("#f-q").oninput = e => {
        F.q = e.target.value;
        list();
      };
      $("#f-show").onchange = e => {
        F.show = e.target.value;
        list();
      };
      $("#f-raht").onchange = e => {
        F.raht = e.target.value;
        list();
      };
      list();
    };
    // ---------- حفظ الدفعات (وكل دفعة بتنعكس على الصندوق) ----------
    const save = async (r, ms, on, d = today(), pre = false) => {
      const b = writeBatch(db);
      const grp = on && ms.length > 1 ? `${r.num}-${Date.now()}` : ""; // دفعة واحدة غطّت عدة أشهر
      const extra = ym => ({ ...(grp ? { grp } : {}), ...(ym === PRE_YM && !pre ? { legacy: true } : {}) });
      ms.forEach(ym => {
        const id = feeKey(r.num, ym);
        if (on) {
          b.set(doc(db, "payments", id), {
            num: r.num,
            ym,
            amount: fee,
            date: d,
            ...extra(ym),
            by: S.user.uid,
            byName: S.profile.name || "",
            createdAt: serverTimestamp(),
          });
          if (!extra(ym).legacy)
            b.set(doc(db, "fund", "fee-" + id), {
              type: "in",
              amount: fee,
              item: `رسوم ${ymLabel(ym)} – ${r.name}`,
              date: d,
              ref: `#${r.num}`,
              source: "fees",
              num: r.num,
              name: r.name,
              ym,
              by: S.user.uid,
              byName: S.profile.name || "",
              createdAt: serverTimestamp(),
            });
        } else {
          const ids = new Set([id, ...(byNum[r.num] || []).filter(p => paymentYm(p) === ym).map(p => p.id)]);
          ids.forEach(x => {
            b.delete(doc(db, "payments", x));
            b.delete(doc(db, "fund", "fee-" + x));
          });
        }
      });
      await b.commit();
      ms.forEach(ym => {
        if (on) {
          r.pm.add(ym);
          const p = { id: feeKey(r.num, ym), num: r.num, ym, amount: fee, date: d, ...extra(ym) };
          (byNum[r.num] = byNum[r.num] || []).push(p);
          pays.push(p);
        } else {
          r.pm.delete(ym);
          byNum[r.num] = (byNum[r.num] || []).filter(p => paymentYm(p) !== ym);
        }
      });
    };
    const saveJoin = async (r, on, d = today()) => {
      const b = writeBatch(db),
        id = "join-" + r.num;
      if (on) {
        b.set(doc(db, "payments", id), {
          num: r.num,
          type: "join",
          amount: jf,
          date: d,
          by: S.user.uid,
          byName: S.profile.name || "",
          createdAt: serverTimestamp(),
        });
        b.set(doc(db, "fund", "fee-" + id), {
          type: "in",
          amount: jf,
          item: `رسوم انتساب – ${r.name}`,
          date: d,
          ref: `#${r.num}`,
          source: "join",
          num: r.num,
          name: r.name,
          by: S.user.uid,
          byName: S.profile.name || "",
          createdAt: serverTimestamp(),
        });
      } else {
        (byNum[r.num] || [])
          .filter(p => p.type === "join")
          .forEach(p => {
            b.delete(doc(db, "payments", p.id));
            b.delete(doc(db, "fund", "fee-" + p.id));
          });
        b.delete(doc(db, "payments", id));
        b.delete(doc(db, "fund", "fee-" + id));
      }
      await b.commit();
      r.pm.join = on;
      byNum[r.num] = (byNum[r.num] || []).filter(p => p.type !== "join");
      if (on) {
        const p = { id, num: r.num, type: "join", amount: jf, date: d };
        byNum[r.num].push(p);
        pays.push(p);
      }
    };
    // ---------- مطالبة واتساب لشهر واحد أو للانتساب ----------
    const openClaim = (r, mo) => {
      const as = $("#fm-as")?.value || senders[0];
      const text = claimText(r, mo, as);
      const url = `https://wa.me/${waPhone(r.phone)}?text=${encodeURIComponent(text)}`;
      const w = document.createElement("div");
      w.className = "mdl center";
      w.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="معاينة المطالبة"><h3>مطالبة ${esc(r.name)}</h3><div class="prevmsg" data-notr>${esc(text)}</div>
      <div class="row"><button class="btn ghost" data-a="0">إلغاء</button><a class="btn wasend" data-a="1" href="${url}" target="_blank" rel="noopener">${ICONS.wa}إرسال</a></div></div>`;
      w.onclick = e => {
        const a = e.target.closest?.("[data-a]")?.dataset.a;
        if (a === "1") {
          setTimeout(() => w.remove(), 300);
          return;
        }
        if (a === "0" || e.target === w) w.remove();
      };
      document.body.append(w);
    };
    // ---------- دفعات سابقة: فلوسها داخلة الصندوق من قبل، فبتنسجّل للعضو فقط بدون ما تنضاف للصندوق ----------
    const legacyPay = () => {
      const months = feeMonthsAll()
        .filter(ym => ym <= ymNow())
        .reverse();
      const w = document.createElement("div");
      w.className = "mdl center";
      document.body.append(w);
      const draw = ym => {
        const l = rows.filter(r => !INACTIVE.has(r.status) && !r.pm.has(ym)).sort((a, b) => a.num.localeCompare(b.num));
        w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true" aria-label="دفعات سابقة"><h3>دفعات سابقة</h3>
        <p class="muted" style="margin:-4px 0 8px;font-size:13px;font-weight:400">للمبالغ المسجّلة في الصندوق مسبقاً فقط: تُحتسب مدفوعة للعضو ولا تُضاف إلى الصندوق. سجّل الدفعات العادية، حتى المتأخرة، من صفحة العضو.</p>
        <label for="lg-m" style="margin-top:0">الشهر</label><select id="lg-m">${months.map(x => `<option value="${x}" ${x === ym ? "selected" : ""}>${ymLabel(x)}</option>`).join("")}</select>
        <div class="lgl">${l.length ? l.map(r => `<label class="chk"><input type="checkbox" data-lg="${esc(r.num)}"> ${esc(r.name)} <span class="muted" dir="ltr">#${esc(r.num)}</span></label>`).join("") : '<p class="muted">كل الأعضاء مسدّدون لهذا الشهر.</p>'}</div>
        <div class="row" style="margin-top:12px"><button class="btn ghost" data-a="x">إلغاء</button><button class="btn" data-a="ok">حفظ</button></div></div>`;
        $("#lg-m").onchange = e => draw(e.target.value);
        w.onclick = async e => {
          const a = e.target.closest?.("[data-a]")?.dataset.a;
          if (a === "x" || e.target === w) return w.remove();
          if (a === "ok") {
            const nums = [...w.querySelectorAll("[data-lg]:checked")].map(c => c.dataset.lg);
            if (!nums.length) return toast("حدّد من دفعوا");
            const b = writeBatch(db);
            nums.forEach(n =>
              b.set(doc(db, "payments", feeKey(n, ym)), {
                num: n,
                ym,
                amount: fee,
                date: today(),
                legacy: true,
                by: S.user.uid,
                byName: S.profile.name || "",
                createdAt: serverTimestamp(),
              }),
            );
            try {
              await b.commit();
              w.remove();
              toast(`سُجّلت ${nums.length} دفعة سابقة`);
              LEAD.fees();
            } catch (err) {
              toast("تعذّر الحفظ: " + err.message);
            }
          }
        };
      };
      draw(months.includes("2026-12") ? "2026-12" : months[0]);
    };
    // ---------- مطالبة المتأخرين دفعة واحدة: نفس الشهر، رسالة لكل عضو بالترتيب ----------
    const bulkClaim = () => {
      const months = [...new Set(rows.flatMap(r => lateOf(r.pm)))].sort().reverse();
      const w = document.createElement("div");
      w.className = "mdl center";
      document.body.append(w);
      const close = () => w.remove();
      const step1 = () => {
        const mo = months[0] || "join";
        w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true" aria-label="مطالبة المتأخرين"><h3>مطالبة المتأخرين دفعة واحدة</h3>
        <p class="muted" style="margin:-4px 0 8px;font-size:14px;font-weight:400">تُفتح رسالة واتساب لكل عضو بالترتيب، وتضغط إرسال لكل واحد.</p>
        <label for="bk-m" style="margin-top:0">عن</label><select id="bk-m">${months.map(ym => `<option value="${ym}">رسوم ${ymLabel(ym)}</option>`).join("")}${rows.some(r => joinDue(r) && !r.pm.join) ? '<option value="join">رسوم الانتساب</option>' : ""}</select>
        ${senders.length > 1 ? `<label for="bk-as">أرسل بصفتي</label><select id="bk-as">${senders.map(k => `<option value="${k}">${esc(SNAME[k])}</option>`).join("")}</select>` : ""}
        <label for="bk-r">المجموعة</label><select id="bk-r">${groupOpts(rows)}</select>
        <p class="muted" id="bk-n" style="margin:10px 0 0;font-size:14px;font-weight:400"></p>
        <div class="row" style="margin-top:14px"><button class="btn ghost" data-a="x">إلغاء</button><button class="btn" data-a="go">ابدأ</button></div></div>`;
        const who = () => {
          const m = $("#bk-m").value,
            r = $("#bk-r").value;
          return rows.filter(x => (!r || groupKey(x) === r) && (m === "join" ? joinDue(x) && !x.pm.join : m <= now && !x.pm.has(m)));
        };
        const upd = () => {
          const l = who(),
            np = l.filter(x => !waPhone(x.phone)).length;
          $("#bk-n").textContent = `${l.length} عضو${np ? `، منهم ${np} بدون رقم هاتف (سيتم تخطّيهم)` : ""}`;
        };
        w.querySelectorAll("select").forEach(x => (x.onchange = upd));
        upd();
        w.onclick = e => {
          const a = e.target.closest?.("[data-a]")?.dataset.a;
          if (a === "x" || e.target === w) return close();
          if (a === "go") {
            const l = who().filter(x => waPhone(x.phone));
            if (!l.length) return toast("لا يوجد من تصله رسالة");
            queue(l, $("#bk-m").value, $("#bk-as")?.value || senders[0], 0, 0);
          }
        };
      };
      const queue = (l, mo, as, i, sent) => {
        if (i >= l.length) {
          w.innerHTML = `<div class="box pop" style="text-align:center"><h3>انتهى</h3><p class="muted" style="font-weight:400">أُرسلت ${sent} من ${l.length} مطالبة.</p><button class="btn block" data-a="x">إغلاق</button></div>`;
          w.onclick = e => {
            if (e.target.closest?.("[data-a]") || e.target === w) close();
          };
          return;
        }
        const r = l[i],
          text = claimText(r, mo, as),
          url = `https://wa.me/${waPhone(r.phone)}?text=${encodeURIComponent(text)}`;
        w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true" aria-label="مطالبة ${esc(r.name)}"><div class="between"><h3 style="margin:0">${esc(r.name)}</h3><span class="muted">${i + 1} من ${l.length}</span></div>
        <div class="bar" style="margin:10px 0"><i style="width:${(i / l.length) * 100}%"></i></div>
        <div class="prevmsg" data-notr>${esc(text)}</div>
        <a class="btn block wasend" data-a="send" href="${url}" target="_blank" rel="noopener">${ICONS.wa}إرسال لـ ${esc(r.name.split(" ")[0])}</a>
        <div class="row" style="margin-top:8px"><button class="btn ghost" data-a="x">إيقاف</button><button class="btn ghost" data-a="skip">تخطّي</button></div></div>`;
        w.onclick = e => {
          const a = e.target.closest?.("[data-a]")?.dataset.a;
          if (a === "x") return close();
          if (a === "skip") return queue(l, mo, as, i + 1, sent);
          if (a === "send") setTimeout(() => queue(l, mo, as, i + 1, sent + 1), 700);
        };
      };
      step1();
    };
    // ---------- تعديل دفعة أو حذفها ----------
    const editPayment = (r, p, back) => {
      if (!p) return;
      const label = p.type === "join" ? "رسوم الانتساب" : paymentYm(p) ? ymLabel(paymentYm(p)) : "دفعة قديمة";
      editSheet({
        title: `${label} – ${r.name}`,
        fields: [
          { k: "amount", label: "المبلغ (د.أ)", type: "number", value: p.amount },
          { k: "date", label: "تاريخ الدفع", type: "date", value: p.date || "" },
        ],
        onSave: async v => {
          if (!(v.amount > 0)) {
            toast("أدخل مبلغاً صحيحاً");
            return false;
          }
          const b = writeBatch(db);
          b.update(doc(db, "payments", p.id), { amount: v.amount, date: v.date });
          const fr = doc(db, "fund", "fee-" + p.id);
          if ((await getDoc(fr)).exists()) b.update(fr, { amount: v.amount, date: v.date });
          await b.commit();
          Object.assign(p, v);
          toast("تم التعديل، والصندوق محدّث");
          back();
        },
        onDelete: async () => {
          const b = writeBatch(db);
          b.delete(doc(db, "payments", p.id));
          b.delete(doc(db, "fund", "fee-" + p.id));
          await b.commit();
          byNum[r.num] = (byNum[r.num] || []).filter(x => x.id !== p.id);
          r.pm = paidMonths(byNum[r.num]);
          toast("حُذفت الدفعة ومن الصندوق");
          back();
        },
      });
    };
    // ---------- صفحة العضو: كل إشي عن رسومه بمكان واحد ----------
    const openMember = r => {
      openNum = r.num;
      const pane = $("#pane");
      if (!pane) {
        S.inner = true;
        $("#h-title").textContent = r.name;
        window.scrollTo(0, 0);
      }
      const years = [...new Set([...feeMonthsAll().map(x => x.slice(0, 4))])]
        .filter(y => +y <= Math.max(payYear(), viewYear()))
        .sort()
        .reverse();
      let yr = S.feeYear && years.includes(S.feeYear) ? S.feeYear : String(activeYear());
      if (!years.includes(yr)) yr = years[0];
      const paint = () => {
        if (pane) {
          if (!pane.isConnected || openNum !== r.num) return pane.isConnected && draw(); // انتقل إلى عضو آخر أثناء الحفظ
          draw(); // الأرقام والقائمة تتحدّث مع كل دفعة
        }
        const box = pane || $("#main");
        const late = lateOf(r.pm),
          jd = joinDue(r),
          mine = (byNum[r.num] || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        const ms = feeMonthsAll().filter(x => x.startsWith(yr + "-"));
        // الأشهر التي سُجّلت بدفعة واحدة تظهر بسطر واحد
        const by = {};
        mine.forEach(p => {
          if (p.grp) (by[p.grp] = by[p.grp] || []).push(p);
        });
        const G = Object.values(by)
            .filter(g => g.length > 1)
            .map(g => g.sort((a, b) => paymentYm(a).localeCompare(paymentYm(b)))),
          inG = new Set(G.flat().map(p => p.id));
        box.innerHTML =
          `<div class="card"><div class="between"><div><h3 class="flr" style="margin:0">${fl(r, 34)}<span>${esc(r.name)}</span></h3><div class="muted"><span dir="ltr">#${esc(r.num)}</span>${r.raht ? " · " + esc(r.raht) : ""}</div></div>
        ${owes(r) ? `<span class="badge no">عليه ${fmtMoney(owes(r))}</span>` : '<span class="badge ok">ملتزم</span>'}</div>
        ${late.length ? `<p class="muted" style="margin:10px 0 0">متأخر: ${late.map(ymLabel).join("، ")}</p>` : ""}</div>
      ${
        fin && fee > 0 && spreadPay(r.pm, 0).max > 0
          ? `<div class="card"><h3>تسجيل دفعة</h3>
        <div class="row"><div><label for="fm-amt" style="margin-top:0">المبلغ المدفوع (د.أ)</label><input id="fm-amt" type="text" inputmode="decimal" autocomplete="off" placeholder="مثال: 5"></div>
        <div><label for="fm-ad" style="margin-top:0">تاريخ الدفع</label><input id="fm-ad" type="date" value="${today()}"></div></div>
        <p class="muted" id="fm-pv" role="status" style="margin:10px 0 0;font-size:14px">يُوزَّع المبلغ على الأشهر غير المدفوعة، من الأقدم إلى الأحدث. المتبقي حتى نهاية ${payYear()}: ${fmtMoney(spreadPay(r.pm, 0).max)}</p>
        <button class="btn block" id="fm-pay" style="margin-top:12px" disabled>تسجيل الدفعة</button></div>`
          : ""
      }
      <div class="card"><div class="between"><h3 style="margin:0">الأشهر</h3>${years.length > 1 ? `<select id="fm-y" style="max-width:110px">${years.map(y => `<option ${y === yr ? "selected" : ""}>${y}</option>`).join("")}</select>` : `<b>${yr}</b>`}</div>
        <div class="mgrid">${ms
          .map(ym => {
            const p = r.pm.has(ym),
              lg = r.pm.legacy?.has(ym),
              due = ym <= now;
            return `<button class="mc ${p ? "p" : due ? "l" : ""}" data-ym="${ym}" ${fin && !lg ? "" : "disabled"} aria-label="${ymLabel(ym)}: ${p ? "مدفوع" : due ? "متأخر" : "لم يحن"}"><b>${MONTHS[+ym.slice(5) - 1]}</b><span>${p ? (lg ? "دفعة قديمة" : "مدفوع") : due ? "متأخر" : "لم يحن"}</span></button>`;
          })
          .join("")}</div>
        ${
          fin
            ? `<p class="muted" style="margin:10px 0 0;font-size:13px">اضغط على الشهر لتسجيل دفعه أو إلغائه.</p>
          <details class="more"><summary>خيارات أخرى</summary><label for="fm-d" style="margin-top:0">تاريخ الدفع عند الضغط على الشهر</label><input id="fm-d" type="date" value="${today()}">
          ${ms.some(x => !r.pm.has(x)) ? `<button class="btn block soft" id="fm-all" style="margin-top:10px">دفع كل أشهر ${yr} الباقية (${ms.filter(x => !r.pm.has(x)).length} = ${fmtMoney(ms.filter(x => !r.pm.has(x)).length * fee)})</button>` : ""}</details>`
            : ""
        }
        ${monthLegend()}</div>
      ${
        jd
          ? `<div class="card"><div class="between"><h3 style="margin:0">رسوم الانتساب</h3>${r.pm.join ? '<span class="badge ok">مدفوعة</span>' : `<span class="badge no">${fmtMoney(jf)} غير مدفوعة</span>`}</div>
        ${fin ? `<button class="btn block ${r.pm.join ? "ghost" : ""}" id="fm-join" style="margin-top:12px">${r.pm.join ? "إلغاء دفعة الانتساب" : "تسجيل دفع الانتساب"}</button>` : ""}</div>`
          : ""
      }
      ${
        (late.length || (jd && !r.pm.join)) && waPhone(r.phone)
          ? `<div class="card"><h3>مطالبة واتساب</h3>
        ${senders.length > 1 ? `<label for="fm-as" style="margin-top:0">أرسل بصفتي</label><select id="fm-as">${senders.map(k => `<option value="${k}">${esc(SNAME[k])}</option>`).join("")}</select>` : ""}
        <label for="fm-cm">عن</label><select id="fm-cm">${late.map(ym => `<option value="${ym}">رسوم ${ymLabel(ym)}</option>`).join("")}${jd && !r.pm.join ? '<option value="join">رسوم الانتساب</option>' : ""}</select>
        <button class="btn block wasend" id="fm-claim" style="margin-top:12px">${ICONS.wa}فتح رسالة المطالبة</button></div>`
          : ""
      }
      ${
        mine.length
          ? `<div class="card list"><h3>الدفعات المسجلة</h3>${G.map(g => `<div class="it"><div class="grow"><b>${esc(monthRange(g.map(paymentYm)))}${g.some(p => p.legacy) ? ` <span class="badge">${g.every(p => p.legacy) ? "سابقة" : "منها سابقة"}</span>` : ""}</b><div class="muted">${fmtMoney(g.reduce((a, p) => a + (+p.amount || 0), 0))} · <span dir="ltr">${esc(g[0].date || "")}</span></div></div>${fin ? `<button class="btn sm ghost" data-rc="${esc(g.map(p => p.id).join(","))}">سند</button><button class="btn sm ghost" data-pg="${esc(g[0].grp)}">إلغاء الدفعة</button>` : ""}</div>`).join("")}${mine
              .filter(p => !inG.has(p.id))
              .map(
                p =>
                  `<div class="it"><div class="grow"><b>${p.type === "join" ? "رسوم الانتساب" : paymentYm(p) ? ymLabel(paymentYm(p)) : esc(p.note || "دفعة قديمة")}${p.legacy ? ' <span class="badge">سابقة</span>' : ""}</b><div class="muted">${fmtMoney(p.amount)} · <span dir="ltr">${esc(p.date || "")}</span></div></div>${fin ? `<button class="btn sm ghost" data-rc="${esc(p.id)}">سند</button><button class="edbtn" data-pe="${esc(p.id)}" aria-label="تعديل أو حذف">${ICONS.edit}</button>` : ""}</div>`,
              )
              .join("")}</div>`
          : ""
      }`;
        $("#fm-y") &&
          ($("#fm-y").onchange = e => {
            yr = S.feeYear = e.target.value;
            paint();
          });
        // سند القبض: دفعة واحدة، أو دفعة غطّت عدة أشهر
        box.querySelectorAll("[data-rc]").forEach(
          b =>
            (b.onclick = () => {
              const ids = b.dataset.rc.split(","),
                l = mine.filter(p => ids.includes(p.id)),
                yms = l.map(paymentYm).filter(Boolean).sort(),
                p = l[0],
                no = `${r.num}-${p.type === "join" ? "00" : (yms[0] || p.date || "").slice(2)}`;
              exportPdf(b, `سند قبض ${no} - ${r.name}`, () =>
                receiptPdf(r, {
                  no,
                  amount: l.reduce((a, x) => a + (+x.amount || 0), 0),
                  date: p.date || "",
                  by: p.byName || S.profile.name || "",
                  about: p.type === "join" ? "رسوم الانتساب" : yms.length ? `رسوم ${monthRange(yms)}` : p.note || "رسوم الاشتراك",
                }),
              );
            }),
        );
        const d = () => $("#fm-d")?.value || today();
        box
          .querySelectorAll("[data-ym]")
          .forEach(
            b =>
              (b.onclick = async () => {
                const ym = b.dataset.ym;
                try {
                  if (r.pm.has(ym)) {
                    if (!(await ask(`إلغاء دفعة ${ymLabel(ym)} لـ ${r.name}؟`, "إلغاء الدفعة"))) return;
                    await save(r, [ym], false);
                    toast("أُلغيت الدفعة، والصندوق محدّث");
                  } else {
                    const o = ym === PRE_YM ? await askFees(`تسجيل دفع ${ymLabel(ym)} لـ ${r.name}؟`, [ym], fee) : { pre: false };
                    if (!o) return;
                    b.disabled = true;
                    await save(r, [ym], true, d(), o.pre);
                    toast(ym === PRE_YM && !o.pre ? `سُجّل دفع ${ymLabel(ym)} دون إضافته للصندوق` : `سُجّل دفع ${ymLabel(ym)}، وأُضيف للصندوق`);
                  }
                  paint();
                } catch (e) {
                  toast("تعذّر الحفظ: " + e.message);
                  paint();
                }
              }),
          );
        if ($("#fm-amt")) {
          const amt = $("#fm-amt"),
            pv = $("#fm-pv"),
            btn = $("#fm-pay"),
            hint = pv.innerHTML;
          const calc = () => spreadPay(r.pm, +toEnDigits(amt.value).replace(/[٫,]/g, ".") || 0);
          amt.oninput = () => {
            const x = calc();
            btn.disabled = !x.months.length;
            pv.style.color = x.err ? "var(--bad)" : "";
            if (x.err) pv.textContent = x.err;
            else if (!x.months.length) pv.innerHTML = hint;
            else
              pv.innerHTML = `<b>${esc(`يغطي ${monthRange(x.months)}`)}</b><br>${esc(x.left > 0 ? `المتبقي بعدها حتى نهاية ${payYear()}: ${fmtMoney(x.left)}` : `يكتمل الاشتراك حتى نهاية ${payYear()}`)}`;
          };
          btn.onclick = async () => {
            const x = calc(),
              a = x.months.length * fee;
            if (!x.months.length) return;
            const o = await askFees(`تسجيل ${fmtMoney(a)} من ${r.name}؟ يغطي ${monthRange(x.months)}`, x.months, fee);
            if (!o) return;
            btn.disabled = true;
            try {
              await save(r, x.months, true, $("#fm-ad").value || today(), o.pre);
              toast("تم الحفظ، والصندوق محدّث");
              paint();
            } catch (e) {
              btn.disabled = false;
              toast("تعذّر الحفظ: " + e.message);
            }
          };
        }
        $("#fm-all") &&
          ($("#fm-all").onclick = async () => {
            const rest = ms.filter(x => !r.pm.has(x));
            const o = await askFees(`تسجيل دفع ${rest.length} أشهر (${fmtMoney(rest.length * fee)}) لـ ${r.name}؟`, rest, fee);
            if (!o) return;
            try {
              await save(r, rest, true, d(), o.pre);
              toast("تم الحفظ، والصندوق محدّث");
              paint();
            } catch (e) {
              toast("تعذّر الحفظ: " + e.message);
            }
          });
        $("#fm-join") &&
          ($("#fm-join").onclick = async () => {
            try {
              if (r.pm.join) {
                if (!(await ask(`إلغاء رسوم انتساب ${r.name}؟`, "إلغاء الدفعة"))) return;
                await saveJoin(r, false);
                toast("أُلغيت الدفعة وحُذفت من الصندوق");
              } else {
                $("#fm-join").disabled = true;
                await saveJoin(r, true, d());
                toast("سُجّلت رسوم الانتساب، وأُضيفت للصندوق");
              }
              paint();
            } catch (e) {
              toast("تعذّر الحفظ: " + e.message);
              paint();
            }
          });
        $("#fm-claim") && ($("#fm-claim").onclick = () => openClaim(r, $("#fm-cm").value));
        box
          .querySelectorAll("[data-pg]")
          .forEach(
            b =>
              (b.onclick = async () => {
                const g = by[b.dataset.pg],
                  l = g.map(paymentYm),
                  f = g.filter(p => !p.legacy).reduce((a, p) => a + (+p.amount || 0), 0);
                if (
                  !(await ask(
                    `إلغاء دفعة ${r.name}: ${monthRange(l)}؟ ${f ? `سيُخصم من الصندوق ${fmtMoney(f)}.` : "لن يتغيّر الصندوق."}`,
                    "إلغاء الدفعة",
                  ))
                )
                  return;
                try {
                  b.disabled = true;
                  await save(r, l, false);
                  toast("أُلغيت الدفعة، والصندوق محدّث");
                  paint();
                } catch (e) {
                  toast("تعذّر الحفظ: " + e.message);
                  paint();
                }
              }),
          );
        box
          .querySelectorAll("[data-pe]")
          .forEach(
            b =>
              (b.onclick = () =>
                editPayment(
                  r,
                  mine.find(p => p.id === b.dataset.pe),
                  paint,
                )),
          );
      };
      paint();
    };
    S.feeBack = draw;
    draw();
  },
});
