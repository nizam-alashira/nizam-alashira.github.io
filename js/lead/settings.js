// الإعدادات
import { DEFAULT_SETTINGS, MONTHS } from "../core/constants.js";
import { ask, toast } from "../core/dialogs.js";
import { audit, db, doc, writeBatch } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { backBtn } from "../core/navigation.js";
import { MTYPES, S, activeYear, allYears, typesFor } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { allMembers } from "../shared/data.js";
import { FLR, FL_COLORS, FL_FAM, flClash, flName, flSvg, rahtColor } from "../shared/foulard.js";
import { applyRankRoles } from "../shared/groups.js";
import { computeRankings } from "../shared/rankings.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async settings(keep) {
    // إعادة الرسم (إضافة رهط أو حذفه) لا تضيّع ما كُتب في باقي الخانات ولم يُحفظ بعد
    const was = keep
      ? [...document.querySelectorAll('#main [id^="se-"]:is(input,select),#main [data-th],#main [data-al]')]
          .filter(e => e.id !== "se-ty")
          .map(e => [e.id ? "#" + e.id : `[data-th="${e.dataset.th}"]`, e.value, e.checked])
      : null;
    if (!keep || !S.rhd) S.rhd = (S.settings.rahts || []).map(r => ({ n: r, c: rahtColor(r), o: r })); // مسودة الرهوط: الاسم واللون والاسم الأصلي
    const st = S.settings;
    S.tyear = S.tyear || activeYear();
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">الإعدادات</h2>
  <div class="card" id="bk-card"><h3>النسخ الاحتياطي</h3><p class="muted" style="margin:0 0 10px;font-size:14px">تُحفظ نسخة تلقائياً أول كل شهر. إذا حُذف شيء بالخطأ يمكنك استرجاعه من هنا.</p><button class="btn block soft" id="bk-open">فتح النسخ الاحتياطي</button></div>
  <div class="card"><h3>المالية</h3><div class="row wrap"><div><label for="se-f">الرسوم الشهرية (د.أ)</label><input id="se-f" type="number" step="0.5" min="0" value="${st.monthlyFee}"></div>
  <div><label for="se-j">رسوم الانتساب للجدد (د.أ)</label><input id="se-j" type="number" step="0.5" min="0" value="${st.joinFee ?? 5}"></div></div>
  <label for="se-fsm">بداية حسبة الرسوم</label><div class="row"><select id="se-fsm" aria-label="شهر البداية">${MONTHS.map((m, i) => `<option value="${String(i + 1).padStart(2, "0")}" ${(st.feeStart || "2026-12").slice(5) === String(i + 1).padStart(2, "0") ? "selected" : ""}>${m}</option>`).join("")}</select>
    <select id="se-fsy" aria-label="سنة البداية">${allYears()
      .map(y => `<option ${(st.feeStart || "2026-12").startsWith(y + "-") ? "selected" : ""}>${y}</option>`)
      .join("")}</select></div>
  <p class="muted" style="margin:6px 0 0;font-size:13px">يُطلب في كل سنة 12 شهراً فقط (وأول سنة من شهر البداية)، وتُجمع المتأخرات من كل السنوات. المتابعة لكل سنة على حدة من شهر 1 إلى شهر 12، والسنة تتقدم تلقائياً.</p></div>
  <div class="card"><h3>عام</h3>
  <div class="row wrap"><div><label for="se-s">وقت البداية الافتراضي</label><input id="se-s" type="time" value="${st.defaultStart}"></div>
  <div><label for="se-e">وقت النهاية الافتراضي</label><input id="se-e" type="time" value="${st.defaultEnd || "19:00"}"></div>
  <div><label for="se-g">مهلة التأخير (دقائق)</label><input id="se-g" type="number" min="0" max="60" value="${st.grace ?? 10}"></div></div>
  <label class="chk"><input type="checkbox" id="se-fp" ${st.fundPublic ? "checked" : ""}> الأعضاء يرون رصيد صندوق العشيرة</label></div>
  <div class="card"><h3>الرهوط وألوانها</h3><p class="muted" style="margin:-4px 0 10px;font-size:13px">اللون يظهر على خط الفولار وبطاقة العضوية وترتيب الرهوط.</p>${S.rhd
    .map(({ n: r, c }, i) => {
      return `<div class="rhr"><span class="fl" data-rp="${i}">${flSvg([FLR, c, c], 38)}</span><input data-rh="${i}" value="${esc(r)}" aria-label="اسم الرهط"><button class="rcb" type="button" data-rc="${i}" value="${c}" aria-label="لون ${esc(r)}"><i style="background:${c}"></i><span>${flName(c)}</span></button><button class="rhx" type="button" data-rx="${i}" aria-label="حذف ${esc(r)}">${ICONS.x}</button></div>`;
    })
    .join("")}<button class="btn sm soft" id="se-addr">+ رهط</button></div>
  <div class="card"><h3>نوع كل شهر</h3>
    <label for="se-ty" style="margin-top:0">السنة</label><select id="se-ty">${allYears()
      .map(y => `<option ${y === S.tyear ? "selected" : ""}>${y}</option>`)
      .join("")}</select>
    <button class="btn sm soft" data-addyear style="margin-top:8px">+ سنة جديدة</button>
    <p class="muted" style="margin:6px 0 8px;font-size:13px">مأخوذة من خطة العشيرة. المؤتمر يُسجَّل في شهر 12، وأشهر التوقف لا تُحتسب.</p>
    ${MONTHS.map((m, i) => `<div class="row" style="margin-bottom:6px;align-items:center"><span>${m}</span><select data-mt="${i}">${MTYPES.map(t => `<option ${typesFor(S.tyear)[i] === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>`).join("")}</div>
  <div class="card"><h3>صور الإعلانات</h3><label for="se-im" style="margin-top:0">تُحذف الصور تلقائياً بعد (يوم)</label><input id="se-im" type="number" min="0" value="${st.imageDays ?? 90}">
    <p class="muted" style="margin:6px 0 0;font-size:13px">حتى لا تمتلئ مساحة قاعدة البيانات. يبقى نص الإعلان وتُحذف الصور فقط. 0 = لا تحذف.</p></div>
  <div class="card"><h3>حدود التقييم والتنبيهات</h3>
  <div class="row"><div><label>متميز ≥</label><input data-th="excellent" type="number" step="0.05" value="${st.thresholds.excellent}"></div><div><label>ملتزم ≥</label><input data-th="committed" type="number" step="0.05" value="${st.thresholds.committed}"></div></div>
  <div class="row"><div><label>يحتاج متابعة ≥</label><input data-th="follow" type="number" step="0.05" value="${st.thresholds.follow}"></div><div><label>تنبيه ≥</label><input data-th="warn" type="number" step="0.05" value="${st.thresholds.warn}"></div></div>
  <p class="muted" style="margin:14px 0 0;font-size:13px">يظهر التنبيه عند بلوغ العدد:</p>
  ${[
    [
      ["run", "غيابات متتالية", 2],
      ["absent", "غيابات متقطعة في السنة", 3],
    ],
    [
      ["exc", "اعتذارات متتالية", 3],
      ["late", "تأخيرات", 3],
      ["early", "مغادرات", 2],
    ],
  ]
    .map(
      r =>
        `<div class="row" style="align-items:flex-end">${r.map(([k, l, d]) => `<div><label for="al-${k}">${l}</label><input id="al-${k}" data-al="${k}" type="number" min="1" value="${+st.alerts[k] || d}"></div>`).join("")}</div>`,
    )
    .join("")}</div>
  <div class="sesp"></div><div class="sebar"><button class="btn block" id="se-save">حفظ الإعدادات</button></div>`;
    if (was)
      was.forEach(([q, v, c]) => {
        const e = $(q);
        if (e) {
          e.value = v;
          if (e.type === "checkbox") e.checked = c;
        }
      });
    $("#bk-open").onclick = () => {
      location.hash = "#lead/backup";
    };
    $("#se-ty").onchange = e => {
      rhSync();
      S.tyear = +e.target.value;
      LEAD.settings(true);
    };
    const rhMap = () =>
      Object.fromEntries(
        [...document.querySelectorAll("[data-rh]")]
          .map(i => [i.value.trim(), document.querySelector(`[data-rc="${i.dataset.rh}"]`).value])
          .filter(([n]) => n),
      );
    // لوحة الألوان بالعائلات. يُقفل اللون المستخدم، وكل عائلته، وما يشبهه من العائلات الأخرى
    const rhName = i => document.querySelector(`[data-rh="${i}"]`).value.trim() || "رهط آخر",
      rhUsed = skip => [...document.querySelectorAll("[data-rc]")].filter(o => o !== skip).map(o => [rhName(o.dataset.rc), o.value]);
    document.querySelectorAll("[data-rc]").forEach(
      x =>
        (x.onclick = () => {
          const used = rhUsed(x),
            w = document.createElement("div");
          w.className = "mdl center";
          w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true" aria-label="لون الرهط"><h3>لون <span data-notr>${esc(rhName(x.dataset.rc))}</span></h3><div class="palw">${FL_FAM.map(
            ([f, l]) =>
              `<p class="grp">${f}</p><div class="pal">${l
                .map(([n, h]) => {
                  const on = h.toLowerCase() === x.value.toLowerCase(),
                    c = on ? null : flClash(h, used);
                  return `<button type="button" data-h="${h}" class="${on ? "on" : ""}" ${c ? "disabled" : ""}>${flSvg([FLR, h, h], 42)}<b><i style="background:${h}"></i>${n}</b>${c ? `<small>${c[0] === "same" ? `<span data-notr>${esc(c[1])}</span>` : c[0] === "fam" ? "نفس العائلة" : `قريب من <span data-notr>${esc(c[1])}</span>`}</small>` : ""}</button>`;
                })
                .join("")}</div>`,
          ).join("")}</div><button class="btn block ghost" data-a="x">إغلاق</button></div>`;
          w.onclick = e => {
            const b = e.target.closest?.("[data-h]"),
              h = b && !b.disabled && b.dataset.h;
            if (h) {
              x.value = h;
              x.innerHTML = `<i style="background:${h}"></i><span>${flName(h)}</span>`;
              document.querySelector(`[data-rp="${x.dataset.rc}"]`).innerHTML = flSvg([FLR, h, h], 38);
              w.remove();
            } else if (e.target === w || e.target.dataset?.a) w.remove();
          };
          document.body.append(w);
        }),
    );
    const rhSync = () =>
      document.querySelectorAll("[data-rh]").forEach(e => {
        const r = S.rhd[e.dataset.rh];
        r.n = e.value;
        r.c = document.querySelector(`[data-rc="${e.dataset.rh}"]`).value;
      });
    $("#se-addr").onclick = () => {
      rhSync();
      const free = FL_COLORS.find(
        ([, h]) =>
          !flClash(
            h,
            S.rhd.map(r => [r.n, r.c]),
          ),
      );
      if (!free) return toast("لا يوجد لون مناسب متبقٍّ. غيّر لون أحد الرهوط أولاً");
      let k = 1,
        n = "رهط جديد";
      while (S.rhd.some(r => r.n.trim() === n)) n = "رهط جديد " + ++k;
      S.rhd.push({ n, c: free[1], o: null });
      LEAD.settings(true);
    };
    // لا يُحذف رهط فيه أعضاء، حتى لا يبقوا على رهط غير موجود
    const inRaht = async o => (o ? (await allMembers()).filter(m => m.raht === o).length : 0),
      memN = n => (n === 1 ? "عضو واحد" : n === 2 ? "عضوان" : `${n} ${n <= 10 ? "أعضاء" : "عضواً"}`);
    document.querySelectorAll("[data-rx]").forEach(
      b =>
        (b.onclick = async () => {
          rhSync();
          const r = S.rhd[b.dataset.rx];
          if (S.rhd.length < 2) return toast("يجب أن يبقى رهط واحد على الأقل");
          const n = await inRaht(r.o);
          if (n) return toast(`في «${r.n}» ${memN(n)}. انقلهم إلى رهط آخر أولاً`);
          if (!(await ask(`حذف «${esc(r.n)}»؟`, "حذف"))) return;
          S.rhd.splice(S.rhd.indexOf(r), 1);
          LEAD.settings(true);
          toast("اضغط «حفظ الإعدادات» لتثبيت الحذف");
        }),
    );
    $("#se-save").onclick = async () => {
      rhSync();
      const N = S.rhd.map(r => r.n.trim());
      if (N.some(n => !n)) return toast("اكتب اسم كل رهط، أو احذف الفارغ");
      if (new Set(N).size !== N.length) return toast("يوجد رهطان بالاسم نفسه");
      // تغيير الاسم ينقل أعضاء الرهط معه
      const ren = S.rhd.filter(r => r.o && r.o !== r.n.trim()),
        kept = S.rhd.map(r => r.o),
        gone = (S.settings.rahts || []).filter(o => !kept.includes(o)),
        ms = ren.length || gone.length ? await allMembers() : [];
      const lost = ms.filter(m => gone.includes(m.raht));
      if (lost.length) return toast(`في «${lost[0].raht}» ${memN(lost.filter(m => m.raht === lost[0].raht).length)}. انقلهم إلى رهط آخر أولاً`);
      const mv = ms.filter(m => ren.some(r => r.o === m.raht));
      if (mv.length && !(await ask(`تغيير الاسم ينقل أعضاء الرهط معه (${memN(mv.length)}). متابعة؟`, "متابعة", false))) return;
      {
        const u = rhUsed(),
          k = u.findIndex(([, h], i) => flClash(h, u.slice(0, i)));
        if (k > 0) return toast(`لون «${u[k][0]}» قريب من لون «${flClash(u[k][1], u.slice(0, k))[1]}». اختر لوناً آخر`);
      }
      const ns = {
        ...st,
        year: activeYear(),
        monthlyFee: +$("#se-f").value,
        joinFee: Math.max(0, +$("#se-j").value || 0),
        imageDays: Math.max(0, +$("#se-im").value || 0),
        feeStart: `${$("#se-fsy").value}-${$("#se-fsm").value}`,
        defaultStart: $("#se-s").value,
        defaultEnd: $("#se-e").value,
        grace: Math.max(0, +$("#se-g").value || 0),
        fundPublic: $("#se-fp").checked,
        rahts: [...document.querySelectorAll("[data-rh]")].map(i => i.value.trim()).filter(Boolean),
        rahtColors: rhMap(),
        monthTypesByYear: { ...(st.monthTypesByYear || {}), [S.tyear]: [...document.querySelectorAll("[data-mt]")].map(s => s.value) },
        thresholds: Object.fromEntries([...document.querySelectorAll("[data-th]")].map(i => [i.dataset.th, +i.value])),
        alerts: Object.fromEntries([...document.querySelectorAll("[data-al]")].map(i => [i.dataset.al, +i.value])),
      };
      const to = Object.fromEntries(ren.map(r => [r.o, r.n.trim()])),
        wb = writeBatch(db);
      wb.set(doc(db, "settings", "main"), ns);
      mv.forEach(m => wb.update(doc(db, "members", m.num), { raht: to[m.raht] }));
      await wb.commit();
      S.settings = { ...DEFAULT_SETTINGS, ...ns };
      if (to[S.member?.raht]) {
        S.member = { ...S.member, raht: to[S.member.raht] };
        applyRankRoles();
      }
      audit("إعدادات");
      toast("تم الحفظ");
      LEAD.settings();
      if (ren.length || gone.length) computeRankings(activeYear(), true).catch(() => {});
    };
  },
});
