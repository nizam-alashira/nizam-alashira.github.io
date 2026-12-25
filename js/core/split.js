// اللابتوب: القائمة على اليمين، وتفاصيل ما تختاره منها على اليسار بلا خروج من القائمة
import { ICONS } from "./icons.js";
import { $ } from "./utils.js";

export const listBox = () => $("#main > .sl");
// تنقل محتوى الصفحة الحالي إلى عمود القائمة، وتضيف مكان التفاصيل (#pane)
export function splitView(hint) {
  const main = $("#main"),
    list = document.createElement("div"),
    pane = document.createElement("aside");
  list.className = "sl";
  list.append(...main.childNodes);
  pane.className = "spn";
  pane.id = "pane";
  pane.innerHTML = `<div class="card pnone">${ICONS.user}<p>${hint}</p></div>`;
  main.append(list, pane);
}
