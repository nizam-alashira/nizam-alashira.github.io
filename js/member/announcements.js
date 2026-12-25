// تبويب الإعلانات والإعلان المنبثق
import { sideBadge } from "../core/sidebar.js";
import { ICONS } from "../core/icons.js";
import { S } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { annFrom, annImgs, annUntil, getSeen, markSeen, myAnnouncements } from "../shared/announcements.js";

function setAnnBadge(n) {
  const b = $("#ann-bdg");
  if (!b) return;
  b.textContent = n > 9 ? "9+" : n;
  b.classList.toggle("hidden", !n);
  sideBadge("ann", n);
}
export async function popAnnouncements() {
  let items;
  try {
    items = await myAnnouncements();
  } catch (e) {
    return;
  }
  const seen = new Set(getSeen());
  setAnnBadge(items.filter(a => !seen.has(a.id)).length);
}
export async function viewAnnouncements() {
  const at = S.renderToken,
    items = await myAnnouncements();
  if (S.renderToken !== at) return;
  const seen = new Set(getSeen());
  const unread = () => items.filter(a => !seen.has(a.id)).length;
  const body = a =>
    `<div class="anb"><p style="white-space:pre-wrap;margin:0 0 6px" data-notr>${esc(a.body)}</p>${annImgs(a)
      .map(u => `<div class="ann-imgs"><img src="${u}" alt="صورة مرفقة بإعلان ${esc(a.title)}" loading="lazy"></div>`)
      .join(
        "",
      )}${a.imagesRemoved ? `<p class="muted" style="font-size:13px;margin:0 0 4px"><span class="ii">${ICONS.imgoff}</span>حُذفت صور هذا الإعلان تلقائياً لقِدمه.</p>` : ""}<p class="muted" style="margin:0;font-size:13px">${a.target === "all" ? "للعشيرة" : esc(a.target)} · ${esc(a.byName || "")} · حتى <span dir="ltr">${esc(annUntil(a))}</span></p></div>`;
  $("#main").innerHTML = `<h2 class="sec">الإعلانات</h2>${
    items.length
      ? `<p class="muted" id="an-un" style="margin:-6px 0 10px"></p><div class="card list">${items
          .map(
            a => `<div class="anr${seen.has(a.id) ? "" : " new"}" data-an="${esc(a.id)}">
      <button class="rowbtn anh" aria-expanded="false"><span class="dot" aria-hidden="true"></span><span class="grow"><b data-notr>${esc(a.title)}</b><span class="muted" style="display:block;font-size:13px" dir="ltr">${esc(annFrom(a))}</span></span>${ICONS.chev}</button>
      <div class="anx hidden"></div></div>`,
          )
          .join("")}</div>`
      : '<p class="empty">لا إعلانات حالياً.</p>'
  }`;
  const upd = () => {
    const n = unread();
    setAnnBadge(n);
    const e = $("#an-un");
    if (e) e.textContent = n ? `${n} غير مقروءة` : "كلها مقروءة";
  };
  upd();
  $("#main")
    .querySelectorAll("[data-an]")
    .forEach(
      r =>
        (r.querySelector(".anh").onclick = () => {
          const a = items.find(x => x.id === r.dataset.an),
            x = r.querySelector(".anx"),
            h = r.querySelector(".anh");
          const open = x.classList.contains("hidden");
          if (open && !x.innerHTML) x.innerHTML = body(a);
          x.classList.toggle("hidden", !open);
          h.setAttribute("aria-expanded", open);
          r.classList.toggle("open", open);
          if (open && !seen.has(a.id)) {
            seen.add(a.id);
            markSeen([a.id]);
            r.classList.remove("new");
            upd();
          }
        }),
    );
}
