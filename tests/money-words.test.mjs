// المبلغ كتابةً في سند القبض
import a from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";


const out = await build({ entryPoints: [new URL("../js/shared/reports-pdf.js", import.meta.url).pathname], bundle: true, write: false, format: "iife", globalName: "M", external: ["https://*"], treeShaking: true });
const src = out.outputFiles[0].text,
  i = src.indexOf("var ONE ="),
  j = src.indexOf("async function feesPdf");
const words = new Function(src.slice(i, j) + ";return moneyWords")();
for (const [v, t] of [
  [1, "دينار أردني واحد"],
  [2, "ديناران أردنيان"],
  [5, "خمسة دنانير أردنية"],
  [12, "اثنا عشر ديناراً أردنياً"],
  [25, "خمسة وعشرون ديناراً أردنياً"],
  [100, "مئة دينار أردني"],
  [105, "مئة وخمسة دنانير أردنية"],
  [1250, "ألف ومئتان وخمسون ديناراً أردنياً"],
  [2.5, "ديناران أردنيان و500 فلس"],
])
  test(`${v} = ${t}`, () => a.equal(words(v), t));
