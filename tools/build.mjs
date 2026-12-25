// يجمع ملفات js/ و css/ في ملفين مضغوطين داخل app/، ويضع رقم نسخة واحداً في كل مكان
// التشغيل: npm run build   (قبل كل رفع)
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";

const d = new Date(), p = n => String(n).padStart(2, "0");
const BUILD = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
const common = { bundle: true, minify: true, charset: "utf8", sourcemap: true, target: ["es2022", "safari16"], logLevel: "warning" };

await build({ ...common, entryPoints: ["js/main.js"], outfile: "app/app.js", format: "esm", external: ["https://*"], define: { __BUILD__: JSON.stringify(BUILD) } });
await build({ ...common, entryPoints: ["css/index.css"], outfile: "app/app.css" });

const edit = async (file, ...rules) => {
  let text = await readFile(file, "utf8");
  for (const [find, put] of rules) {
    if (!find.test(text)) throw new Error(`${file}: لم يوجد ${find}`);
    text = text.replace(find, put);
  }
  await writeFile(file, text);
};
const boot = (await build({ ...common, sourcemap: false, entryPoints: ["js/boot.js"], write: false, format: "iife" })).outputFiles[0].text.trim();
await edit("index.html", [/<script id="bootjs">[\s\S]*?<\/script>/, () => `<script id="bootjs">${boot}</script>`], [/(app\/app\.(?:js|css))\?v=\d+/g, `$1?v=${BUILD}`]);
await edit("sw.js", [/const BUILD = "\d+"/, `const BUILD = "${BUILD}"`]);
await writeFile("version.json", JSON.stringify({ build: BUILD }) + "\n");
console.log(BUILD);
