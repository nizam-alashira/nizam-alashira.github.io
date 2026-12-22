// الأدوار
import { ROLES } from "../core/constants.js";
import { toast } from "../core/dialogs.js";
import { audit, collection, db, doc, getDocs, updateDoc } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { buildTabs } from "../core/navigation.js";
import { S } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { allMembers } from "../shared/data.js";
import { fl } from "../shared/foulard.js";
import { RANK_ROLES, applyRankRoles, rankRoles } from "../shared/groups.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async roles() {
    const s = await getDocs(collection(db, "users"));
    const mem = Object.fromEntries((await allMembers()).map(m => [m.num, m]));
    // علامة «مجلس القيادة» ببيانات العضو: بتتحدّث لحالها من أدواره
    const execRoles = r => (r || []).filter(x => !RANK_ROLES.includes(x));
    const users = s.docs
      .map(d => {
        const u = { uid: d.id, ...d.data() };
        const m = mem[u.memberNumber];
        u.roles = [...(u.roles || []).filter(r => !RANK_ROLES.includes(r)), ...rankRoles(m)];
        u.followRaht = m?.raht || "";
        u.rank = m?.rank || "";
        return u;
      })
      .sort((a, b) => a.memberNumber.localeCompare(b.memberNumber));
    const label = u => `#${u.memberNumber} – ${u.name || ""}`;
    $("#main").innerHTML = `
  <div class="card"><h3>اختيار العضو</h3>
    <label for="rl-q" style="margin-top:0">بحث بالاسم أو رقم العضوية</label><input id="rl-q" placeholder="مثال: عارف أو 0001" autocomplete="off">
    <div class="list" id="rl-hits"></div>
    <label for="rl-sel">أو اختر من القائمة</label>
    <select id="rl-sel"><option value="">— اختر عضواً —</option>${users.map(u => `<option value="${esc(u.uid)}">${esc(label(u))}</option>`).join("")}</select>
    <p class="muted" style="margin:8px 0 0">تظهر الحسابات المفعّلة فقط. الشخص يمكن أن يحمل أكثر من دور.</p></div>
  <div id="rl-ed"></div>
  <div class="card"><h3>أصحاب الأدوار</h3><div class="list" id="rl-holders"></div></div>`;
    const holders = () => {
      const h = users.filter(u => (u.roles || []).length);
      $("#rl-holders").innerHTML = h.length
        ? h
            .map(
              u => `<button class="it rowbtn" data-pick="${esc(u.uid)}">${fl(mem[u.memberNumber] || {}, 30)}<div class="grow"><b>${esc(u.name || "")}</b> <span class="muted" dir="ltr">#${esc(u.memberNumber)}</span>
      <div class="chips" style="margin-top:4px">${u.roles.map(r => `<span class="pill">${esc(ROLES[r]?.t || r)}${r === "follower" && u.followRaht ? " · " + esc(u.followRaht) : ""}</span>`).join("")}</div></div>${ICONS.chev}</button>`,
            )
            .join("")
        : '<p class="muted">لا أحد يحمل دوراً بعد.</p>';
      $("#rl-holders")
        .querySelectorAll("[data-pick]")
        .forEach(b => (b.onclick = () => pick(b.dataset.pick)));
    };
    const pick = uid => {
      const u = users.find(x => x.uid === uid);
      $("#rl-sel").value = uid;
      $("#rl-q").value = "";
      $("#rl-hits").innerHTML = "";
      if (!u) {
        $("#rl-ed").innerHTML = "";
        return;
      }
      $("#rl-ed").innerHTML =
        `<div class="card"><div class="acc-head" style="margin-bottom:10px"><span class="av sm" data-notr>${esc((u.name || "؟").charAt(0))}</span><div><b>${esc(u.name || "")}</b><div class="muted" style="text-align:start"><span dir="ltr">#${esc(u.memberNumber)}</span>${(u.roles || []).length ? " · " + u.roles.map(r => esc(ROLES[r]?.t || r)).join("، ") : ""}</div></div></div>
      <p class="muted" style="margin:0 0 8px;font-size:13px">صفته: <b>${esc(u.rank || "بدون صفة")}</b>. رائد الرهط والرائد الأكبر يُحدَّدان من الصفة تلقائياً، ويتغيّران من صفحة العضو.</p>
      ${Object.entries(ROLES)
        .filter(([k]) => !RANK_ROLES.includes(k))
        .map(
          ([k, r]) =>
            `<label class="chk"><input type="checkbox" data-r="${k}" ${(u.roles || []).includes(k) ? "checked" : ""}> ${r.t} <span class="muted">– ${r.d}</span></label>`,
        )
        .join("")}</div>`;
      $("#rl-ed")
        .querySelectorAll("[data-r]")
        .forEach(
          c =>
            (c.onchange = async () => {
              const set = new Set(u.roles || []);
              c.checked ? set.add(c.dataset.r) : set.delete(c.dataset.r);
              if (u.uid === S.user.uid && c.dataset.r === "admin" && !c.checked) {
                c.checked = true;
                return toast("لا يمكنك إزالة دور المدير عن نفسك");
              }
              u.roles = [...set];
              await updateDoc(doc(db, "users", u.uid), { roles: u.roles.filter(r => !RANK_ROLES.includes(r)) });
              // إذا عدّلت أدوارك إنت، بتتحدّث صفحاتك وقوائمك فوراً
              if (u.uid === S.user.uid) {
                S.profile.roles = u.roles.filter(r => !RANK_ROLES.includes(r));
                applyRankRoles();
                buildTabs();
              }
              const hd = $("#rl-ed .acc-head .muted");
              if (hd)
                hd.innerHTML = `<span dir="ltr">#${esc(u.memberNumber)}</span>${u.roles.length ? " · " + u.roles.map(r => esc(ROLES[r]?.t || r)).join("، ") : ""}`;
              audit("أدوار", `${u.memberNumber}: ${u.roles.join(",")}`);
              toast("تم التحديث");
              holders();
            }),
        );
      $("#rl-ed").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    $("#rl-q").oninput = () => {
      const q = $("#rl-q").value.trim().replace(/^#/, "");
      const hits = q ? users.filter(u => (u.name || "").includes(q) || u.memberNumber.includes(q)).slice(0, 6) : [];
      $("#rl-hits").innerHTML =
        q && !hits.length
          ? '<p class="muted" style="margin:8px 0 0">لا نتائج.</p>'
          : hits
              .map(
                u =>
                  `<button class="it rowbtn" data-pick="${esc(u.uid)}">${fl(mem[u.memberNumber] || {}, 30)}<div class="grow"><b>${esc(u.name || "")}</b> <span class="muted" dir="ltr">#${esc(u.memberNumber)}</span></div>${ICONS.chev}</button>`,
              )
              .join("");
      $("#rl-hits")
        .querySelectorAll("[data-pick]")
        .forEach(b => (b.onclick = () => pick(b.dataset.pick)));
    };
    $("#rl-sel").onchange = e => pick(e.target.value);
    holders();
  },
});
