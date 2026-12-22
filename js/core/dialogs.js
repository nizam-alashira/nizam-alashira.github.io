// النوافذ والتنبيهات: ask وtoast وmsg وeditSheet
import { $, esc } from "./utils.js";

// نافذة تأكيد بدل نوافذ المتصفح
export function ask(text, okLabel = "تأكيد", danger = true) {
  return new Promise(res => {
    const w = document.createElement("div");
    w.className = "mdl";
    w.innerHTML = `<div class="box" role="dialog" aria-modal="true"><p>${esc(text)}</p><div class="row"><button class="btn ghost" data-a="0">إلغاء</button><button class="btn ${danger ? "" : ""}" data-a="1">${esc(okLabel)}</button></div></div>`;
    w.onclick = e => {
      const a = e.target.dataset?.a;
      if (a !== undefined || e.target === w) {
        w.remove();
        res(a === "1");
      }
    };
    document.body.append(w);
    w.querySelector('[data-a="1"]').focus();
  });
}
export function toast(t, ok) {
  const d = document.createElement("div");
  d.className = "toast";
  d.textContent = t;
  if (ok) d.insertAdjacentHTML("afterbegin", '<svg class="tk" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>');
  document.body.append(d);
  setTimeout(() => d.remove(), 2200);
}
export function msg(id, text, ok = false) {
  $(id).innerHTML = text ? `<div class="msg ${ok ? "ok" : "err"}">${text}</div>` : "";
}
// نافذة تعديل/حذف عامة لأي تسجيل
export function editSheet({ title, fields, onSave, onDelete, note, delLabel = "حذف", okLabel = "حفظ" }) {
  const w = document.createElement("div");
  w.className = "mdl center";
  const inp = f =>
    f.type === "select"
      ? `<select id="ed-${f.k}">${f.options
          .map(o => {
            const [v, l] = Array.isArray(o) ? o : [o, o];
            return `<option value="${esc(v)}" ${String(f.value) === String(v) ? "selected" : ""}>${esc(l)}</option>`;
          })
          .join("")}</select>`
      : f.type === "textarea"
        ? `<textarea id="ed-${f.k}">${esc(f.value ?? "")}</textarea>`
        : `<input id="ed-${f.k}" type="${f.type || "text"}" ${f.type === "number" ? 'step="0.5" min="0"' : ""} value="${esc(f.value ?? "")}">`;
  w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${note ? `<p class="muted" style="margin:-4px 0 8px;font-size:14px;font-weight:400">${note}</p>` : ""}
    ${fields.map((f, i) => `<label for="ed-${f.k}" ${i ? "" : 'style="margin-top:0"'}>${esc(f.label)}</label>${inp(f)}`).join("")}
    <div class="row" style="margin-top:14px">${onDelete ? `<button class="btn danger" data-a="del">${delLabel}</button>` : `<button class="btn ghost" data-a="x">إلغاء</button>`}${onSave ? `<button class="btn" data-a="ok">${fields.length ? okLabel : "فتح رسوم الأعضاء"}</button>` : ""}</div>
    ${onDelete ? '<button class="btn block ghost" data-a="x" style="margin-top:8px">إلغاء</button>' : ""}</div>`;
  w.onclick = async e => {
    const a = e.target.closest?.("[data-a]")?.dataset.a;
    if (e.target === w || a === "x") return w.remove();
    if (a === "del") {
      if (!(await ask("حذف هذا التسجيل نهائياً؟", "حذف"))) return;
      try {
        await onDelete();
        w.remove();
      } catch (err) {
        toast("تعذّر الحذف: " + err.message);
      }
    }
    if (a === "ok") {
      const v = Object.fromEntries(fields.map(f => [f.k, f.type === "number" ? +$("#ed-" + f.k).value : $("#ed-" + f.k).value.trim()]));
      try {
        if ((await onSave(v)) !== false) w.remove();
      } catch (err) {
        toast("تعذّر الحفظ: " + err.message);
      }
    }
  };
  document.body.append(w);
}
