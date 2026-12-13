import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 840, height: 550 },
    offline: true,
  });
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(-800));
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(new URL("./Semmering.html", import.meta.url).href);
  await page.waitForSelector("footer", { timeout: 60000 });
  assert.equal(await page.getAttribute("#seek", "max"), "18694");
  await page.click("#night");
  assert.equal(await page.getAttribute("#night", "aria-pressed"), "true");
  await page.click("#speed");
  await page.click("#play");
  await page.click("#sound");
  await page.keyboard.press("Space");
  assert.equal(await page.textContent("#play"), "Play");
  const paused = await page.inputValue("#seek");
  await page.keyboard.press("n");
  assert.equal(await page.getAttribute("#night", "aria-pressed"), "false");
  assert.equal(await page.inputValue("#seek"), paused);
  await page.click("#night");

  await page.keyboard.press("Space");
  for (const name of ["Cab", "Aerial", "Scenic", "Chase"]) {
    await page.keyboard.press("c");
    assert.equal(await page.textContent("#camera"), name);
  }
  for (const target of [
    500, 1280, 2783, 4200, 5480, 6124, 6614, 7244, 7924, 9874, 10778, 13578,
    14278, 15348, 17478, 18694,
  ]) {
    if (process.argv.includes("--quick")) {
      await page.locator("#seek").evaluate((el, t) => {
        el.value = t - 15;
        el.dispatchEvent(new Event("input"));
      }, target);
    }
    await page.waitForFunction(
      (t) => +document.getElementById("seek").value >= t,
      target,
      { timeout: 100000 },
    );
    if (target === 6124) await page.keyboard.press("n");
    console.log(await page.textContent("#caption"));
    if ([6124, 10778, 15348].includes(target)) {
      await page.waitForTimeout(500);
      assert.equal(await page.inputValue("#seek"), String(target));
    }
  }
  // The range input rounds to the nearest metre before the vehicle stops.
  await page.waitForFunction(
    () => document.getElementById("play").textContent === "Replay",
  );
  await page.click("#play");
  await page.waitForFunction(
    () => +document.getElementById("seek").value < 100,
  );
  assert.equal(await page.textContent("#play"), "Pause");
  assert.deepEqual(errors, []);
  console.log("Offline ride and replay passed");
} finally {
  await browser.close();
}
