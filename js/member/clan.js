// تبويب العشيرة
import { $ } from "../core/utils.js";
import { renderHonor } from "../shared/honor.js";
import { renderRankings } from "../shared/rankings.js";
import { renderCompList, viewComp } from "./competitions.js";
import { viewInterview } from "./interview.js";

// تبويب «العشيرة»: المسابقات وترتيب الرهوط ولوحة الشرف
export async function viewClan(sub) {
  if (/^iv_/.test(sub || "")) return viewInterview(sub);
  if (/^c[afr]_/.test(sub || "")) return viewComp(sub);
  $("#main").innerHTML = `<div id="cp-list"></div><div id="rk-card"></div><div class="card honor" id="honor"></div>
    <p class="empty hidden" id="cl-empty">لا يوجد ترتيب لهذه السنة بعد.</p>`;
  const [n] = await Promise.all([renderCompList(), renderRankings(), renderHonor()]);
  if (!n && !$("#rk-card").innerHTML && !$("#honor")) $("#cl-empty").classList.remove("hidden");
}
