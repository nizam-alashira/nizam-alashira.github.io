// دليل المهارات
import { INACTIVE } from "../core/constants.js";
import { ICONS } from "../core/icons.js";
import { $, esc, toEnDigits } from "../core/utils.js";
import { allMembers } from "../shared/data.js";
import { fl } from "../shared/foulard.js";
import { groupKey, rankTag } from "../shared/groups.js";
import { SKILLS } from "../shared/skills.js";
import { waPhone } from "../shared/whatsapp.js";
import { LEAD } from "./registry.js";

async function skillsPage() {
  const members = (await allMembers()).filter(m => !INACTIVE.has(m.status));
  const all = [...new Set([...SKILLS, ...members.flatMap(m => [m.skill1, m.skill2]).filter(Boolean)])];
  const cnt = k => members.filter(m => m.skill1 === k || m.skill2 === k).length;
  const F = { sk: "", q: "" };
  $("#main").innerHTML = `<h2 class="sec">دليل المهارات</h2>
    <div class="card"><label for="sk-s" style="margin-top:0">المهارة</label><select id="sk-s"><option value="">كل المهارات</option>${all
      .filter(cnt)
      .sort((a, b) => cnt(b) - cnt(a))
      .map(k => `<option value="${esc(k)}">${esc(k)} (${cnt(k)})</option>`)
      .join("")}</select>
      <label for="sk-q">بحث بالاسم</label><input id="sk-q" type="search" placeholder="اسم العضو أو المهارة"></div>
    <div id="sk-l"></div>`;
  const draw = () => {
    const q = F.q.trim();
    const l = members.filter(
      m =>
        (!F.sk || m.skill1 === F.sk || m.skill2 === F.sk) &&
        (!q || m.name.includes(q) || (m.skill1 || "").includes(q) || (m.skill2 || "").includes(q)),
    );
    const groups = F.sk ? [[F.sk, l]] : all.map(k => [k, l.filter(m => m.skill1 === k || m.skill2 === k)]).filter(([, x]) => x.length);
    $("#sk-l").innerHTML = groups.length
      ? groups
          .map(
            ([k, x]) =>
              `<p class="grp">${esc(k)} <span class="muted">(${x.length})</span></p><div class="card list">${x
                .map(m => {
                  const wa = waPhone(m.phone);
                  return `<div class="it">${fl(m, 30)}<div class="grow"><b>${esc(m.name)}</b>${rankTag(m)}<div class="muted" style="font-size:13px">${esc(groupKey(m))}${m.skill1 === k && m.skill2 ? " · أيضاً: " + esc(m.skill2) : m.skill2 === k && m.skill1 ? " · أيضاً: " + esc(m.skill1) : ""}</div></div>${m.phone ? `<a class="cpbtn ln" href="tel:${esc(m.phone)}" aria-label="اتصال">${ICONS.phone}</a>` : ""}${wa ? `<a class="cpbtn wab" href="https://wa.me/${wa}" target="_blank" rel="noopener" aria-label="واتساب">${ICONS.wa}</a>` : ""}</div>`;
                })
                .join("")}</div>`,
          )
          .join("")
      : '<p class="empty">لا يوجد أحد بهذه المهارة.</p>';
  };
  $("#sk-s").onchange = e => {
    F.sk = e.target.value;
    draw();
  };
  $("#sk-q").oninput = e => {
    F.q = toEnDigits(e.target.value);
    draw();
  };
  draw();
}
Object.assign(LEAD, {
  async skills() {
    return skillsPage();
  },
});
