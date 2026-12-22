// حقول الدراسة والعمل
import { $, esc } from "../core/utils.js";

// الوضع الدراسي: طالب جامعي (جامعة، تخصص، سنة) / خريج (جامعة، تخصص، عمل اختياري) / غير جامعي (العمل)
const EDU = ["طالب جامعي", "خريج", "غير جامعي"],
  YEARS = ["الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة"];
export const eduOf = m => m?.eduStatus || (m?.studyYear === "خريج" ? "خريج" : m?.university ? "طالب جامعي" : "");
export const eduHTML = (P, d = {}) => {
  const e = eduOf(d),
    sel = (v, x) => (v === x ? "selected" : "");
  return `<label for="${P}-edu">الوضع الدراسي <span class="req">*</span></label><select id="${P}-edu"><option value="">— اختر —</option>${EDU.map(x => `<option ${sel(e, x)}>${x}</option>`).join("")}</select>
  <div id="${P}-ew-uni"><label for="${P}-uni">الجامعة أو الكلية <span class="req">*</span></label><input id="${P}-uni" value="${esc(d.university || "")}"></div>
  <div id="${P}-ew-major"><label for="${P}-major">التخصص <span class="req">*</span></label><input id="${P}-major" value="${esc(d.major || "")}"></div>
  <div id="${P}-ew-year"><label for="${P}-year">السنة الدراسية <span class="req">*</span></label><select id="${P}-year"><option value="">— اختر —</option>${YEARS.map(y => `<option ${sel(d.studyYear, y)}>${y}</option>`).join("")}</select></div>
  <div id="${P}-ew-job"><label for="${P}-job">ما عملك؟ <span class="req" id="${P}-jobreq">*</span><span class="opt" id="${P}-jobopt">(اختياري)</span></label><input id="${P}-job" value="${esc(d.job || "")}" placeholder="الوظيفة أو المهنة"></div>`;
};
export function bindEdu(P) {
  const sh = () => {
    const e = $(`#${P}-edu`).value;
    const on = (k, v) => $(`#${P}-ew-${k}`).classList.toggle("hidden", !v);
    on("uni", e === "طالب جامعي" || e === "خريج");
    on("major", e === "طالب جامعي" || e === "خريج");
    on("year", e === "طالب جامعي");
    on("job", e === "خريج" || e === "غير جامعي");
    $(`#${P}-jobreq`).classList.toggle("hidden", e !== "غير جامعي");
    $(`#${P}-jobopt`).classList.toggle("hidden", e === "غير جامعي");
  };
  $(`#${P}-edu`).onchange = sh;
  sh();
}
export function readEdu(P) {
  const g = k => ($(`#${P}-${k}`)?.value || "").trim(),
    e = g("edu");
  if (!e) return { err: "اختر الوضع الدراسي" };
  if (e !== "غير جامعي" && (!g("uni") || !g("major"))) return { err: "اكتب الجامعة والتخصص" };
  if (e === "طالب جامعي" && !g("year")) return { err: "اختر السنة الدراسية" };
  if (e === "غير جامعي" && !g("job")) return { err: "اكتب عملك" };
  return {
    eduStatus: e,
    university: e === "غير جامعي" ? "" : g("uni"),
    major: e === "غير جامعي" ? "" : g("major"),
    studyYear: e === "طالب جامعي" ? g("year") : e === "خريج" ? "خريج" : "",
    job: e === "طالب جامعي" ? "" : g("job"),
  };
}
export const eduText = m => {
  const e = eduOf(m);
  if (e === "غير جامعي") return `غير جامعي${m.job ? " – " + m.job : ""}`;
  if (!e) return "";
  return `${e} · ${[m.university, m.major].filter(Boolean).join(" – ")}${e === "طالب جامعي" && m.studyYear ? ` (${m.studyYear})` : ""}${e === "خريج" && m.job ? ` · ${m.job}` : ""}`;
};
