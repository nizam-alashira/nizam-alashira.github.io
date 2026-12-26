// القائمة الجانبية على اللابتوب: التبويبات، وتحتها أقسام القيادة. على الهاتف يظهر الشريط السفلي بدلاً منها
import { leadGroups } from "../lead/home.js";
import { cardLine1, cardLine2 } from "../shared/groups.js";
import { ICONS } from "./icons.js";
import { NEEDLE, go } from "./navigation.js";
import { S, initial, myName } from "./state.js";
import { $, esc } from "./utils.js";

// قائمة طويلة: مجموعة واحدة مفتوحة، والباقي مغلق ورقم تنبيهه ظاهر عليه. القائمة القصيرة تبقى مفتوحة كلها
const LONG = 8;
let long = false,
  open = ""; // آخر مجموعة فُتحت
const paint = () =>
  document.querySelectorAll("#side .sgr").forEach(b => {
    b.setAttribute("aria-expanded", !long || b.dataset.grp === open);
    const n = [...b.nextElementSibling.querySelectorAll("em:not(.hidden)")].reduce((a, e) => a + parseInt(e.textContent), 0),
      e = b.querySelector("em");
    e.textContent = n > 99 ? "99+" : n;
    e.classList.toggle("hidden", !n);
  });
const item = (view, label) =>
  `<button class="si" data-side="${view}"><span class="ti">${ICONS[view.split("/").pop()]}${NEEDLE}</span><b>${label}</b><em class="hidden" data-sbdg="${view}" data-notr></em></button>`;

export function buildSide(tabs) {
  const lead = tabs.some(([k]) => k === "lead"),
    groups = lead ? leadGroups() : [];
  long = groups.reduce((a, [, l]) => a + l.length, 0) > LONG;
  $("#side").innerHTML = `<div class="sbr"><img src="logo.svg" alt=""><div><b>نظام العشيرة</b><small>مجموعة الوفاق الكشفية</small></div></div>
    <div class="snav">${tabs
      .filter(([k]) => k !== "lead")
      .map(([k, l]) => item(k, l))
      .join("")}${
      lead
        ? `<hr>${item("lead", "لوحة القيادة")}${groups
            .map(
              ([t, items]) =>
                `<button class="sgr" data-grp="${t}"${long ? "" : " disabled"}><span>${t}</span><em class="hidden" data-notr></em>${ICONS.chev}</button><div class="sgi">${items.map(([k, l]) => item("lead/" + k, l)).join("")}</div>`,
            )
            .join("")}`
        : ""
    }</div>
    <button class="sme" data-side="account"><span class="av" data-notr>${esc(initial())}</span><span><b data-notr>${esc(myName())}</b><small>${esc(cardLine2(S.profile.roles) || cardLine1(S.member || {}))}</small></span></button>`;
  $("#side").onclick = e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.side) return go(...b.dataset.side.split("/"));
    open = open === b.dataset.grp ? "" : b.dataset.grp;
    paint();
    b.nextElementSibling.lastElementChild.scrollIntoView({ block: "nearest" });
  };
  markSide();
}
// الصفحة المفتوحة. قسمها يُفتح إن كان مغلقاً
export function markSide() {
  paint();
  const at = S.tab + (S.sub && S.tab === "lead" ? "/" + S.sub : "");
  $("#side")
    .querySelectorAll("[data-side]")
    .forEach(b => {
      const on = b.dataset.side === at;
      b.classList.toggle("on", on);
      b.classList.remove("ld");
      on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
      if (!on) return;
      const g = b.closest(".sgi")?.previousElementSibling;
      if (g) open = g.dataset.grp;
      paint();
      b.scrollIntoView({ block: "nearest" });
    });
}
export function sideBadge(view, n) {
  const e = document.querySelector(`#side [data-sbdg="${view}"]`);
  if (!e) return;
  e.textContent = n > 99 ? "99+" : n;
  e.classList.toggle("hidden", !n);
  paint();
}
