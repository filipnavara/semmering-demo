// Bundle all local data as blob URLs so the ride also opens directly from disk.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const assets = {};
for (const name of readdirSync("public")) {
  const type = name.endsWith(".webp")
    ? "image/webp"
    : "application/octet-stream";
  assets[name] = [type, readFileSync("public/" + name).toString("base64")];
}
const boot = `window.embedded={}
for(const [name,[type,b64]] of Object.entries(${JSON.stringify(assets)})){
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
  window.embedded[name]=URL.createObjectURL(new Blob([bytes],{type}))
}`;
const html = readFileSync("dist/index.html", "utf8")
  .replace(
    /<script [^>]+src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">' +
      boot +
      "\n" +
      readFileSync("dist" + path, "utf8").replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" [^>]+href="([^"]+)">/,
    (_, path) => "<style>" + readFileSync("dist" + path, "utf8") + "</style>",
  );
const notices = [
  "LICENSE",
  "THREE-LICENSE.txt",
  "FANTOVA.md",
  "VYSEHRAD.md",
  "KARLIN.md",
]
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
writeFileSync(
  "Semmering.html",
  html.replace(
    "</body>",
    () =>
      '<script type="text/plain" id="licenses">' + notices + "</script></body>",
  ),
);
