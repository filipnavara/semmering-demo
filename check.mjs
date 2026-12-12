import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1080, height: 690 } });
  p.on("pageerror", console.error);
  p.on("console", (m) => console.log(m.text().slice(0, 400)));
  await p.goto(new URL("./Semmering.html", import.meta.url).href);
  await p.waitForSelector("footer", { timeout: 15000 });
  for (const x of process.argv.slice(2)) {
    if (x === "mobile") await p.setViewportSize({ width: 390, height: 770 });
    else if (x === "cab") await p.click("#camera");
    else if (x !== "intro")
      await p.evaluate((x) => {
        const el = document.querySelector("#seek");
        el.value = x;
        el.dispatchEvent(new Event("input"));
      }, x);
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
    await p.screenshot({
      path: "/tmp/sem" + x + ".jpg",
      quality: 85,
      timeout: 30000,
    });
    console.log(x, await p.locator("#caption").textContent());
  }
} finally {
  await browser.close();
}
