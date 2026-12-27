/** QA visual y funcional del esquema del organismo. Únicamente localhost. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
const pw = await import(
    process.env.PLAYWRIGHT_MODULE ||
      "/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright/index.mjs"
  ),
  base = process.env.ATLAS_BASE_URL || "http://127.0.0.1:4908",
  out = process.env.ATLAS_REPORT_DIR || "/private/tmp/brain-body-qa";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
await fs.mkdir(out, { recursive: true });
const results = [];
for (const [name, width, engine] of [
  ["chrome-desktop", 1512, "chromium"],
  ["chrome-tablet", 820, "chromium"],
  ["chrome-mobile", 390, "chromium"],
  ["webkit-mobile", 390, "webkit"],
]) {
  const mobile = width < 900,
    browser = await pw[engine].launch({
      headless: true,
      ...(engine === "chromium"
        ? {
            executablePath:
              process.env.ATLAS_CHROME_PATH ||
              "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          }
        : {}),
    }),
    context = await browser.newContext({
      viewport: { width, height: mobile ? 1000 : 1100 },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    }),
    page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  const enterBody = async () => {
    await page
      .locator(".atlas-tabs")
      .getByRole("button", { name: "Cerebro y organismo", exact: true })
      .click();
    await page.locator(".atlas-catalog").evaluate((el) => {
      el.open = true;
    });
  };
  try {
    await page.goto(base + "/proyectos/cerebro", { waitUntil: "networkidle" });
    await enterBody();
    const figure = page.locator(".atlas-body-figure"),
      drawing = figure.locator("svg"),
      process = page.getByLabel("Sistema o proceso", { exact: true });
    for (const system of [
      "sympathetic",
      "parasympathetic",
      "vagus",
      "hpa",
      "recovery",
    ]) {
      await process.selectOption(system);
      const steps = page.locator(".atlas-catalog .atlas-step-list button");
      assert.equal(await steps.count(), 3);
      const targets = [];
      for (let i = 0; i < 3; i++) {
        await steps.nth(i).click();
        await page.waitForFunction(
          (i) =>
            document.querySelector(".atlas-body-drawing")?.dataset.bodyStep ===
            String(i),
          i,
        );
        assert.equal(await drawing.getAttribute("data-body-system"), system);
        assert.equal(
          await figure.locator(".atlas-body-phase").innerText(),
          await steps.nth(i).innerText(),
        );
        targets.push(
          await figure
            .locator(".atlas-body-phase-target")
            .getAttribute("transform"),
        );
        assert.equal(
          await figure.locator(".atlas-body-hormonal").count(),
          system === "hpa" ? 1 : 0,
        );
      }
      assert.equal(
        new Set(targets).size,
        3,
        "Cada paso debe señalar su localización ilustrativa",
      );
      if (["sympathetic", "hpa", "vagus"].includes(system)) {
        await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
        await page
          .locator(".atlas-stage")
          .screenshot({ path: path.join(out, name + "-" + system + ".png") });
      }
    }
    const layout = await figure.evaluate((el) => {
      const graphic = el
          .querySelector(".atlas-body-graphic")
          .getBoundingClientRect(),
        labels = [...el.querySelectorAll(".atlas-body-landmark > circle")].map(
          (n) => n.getBoundingClientRect(),
        );
      return {
        width: graphic.width,
        compact:
          getComputedStyle(el.querySelector(".atlas-body-mobile-key"))
            .display !== "none",
        labelsVisible:
          getComputedStyle(el.querySelector(".atlas-body-label")).display !==
          "none",
        markersInside: labels.every(
          (r) =>
            r.left >= graphic.left &&
            r.right <= graphic.right &&
            r.top >= graphic.top &&
            r.bottom <= graphic.bottom,
        ),
        buttonHeight: el
          .querySelector(".atlas-body-caption-bottom button")
          .getBoundingClientRect().height,
      };
    });
    assert.equal(layout.compact, layout.width <= 520);
    assert.equal(layout.labelsVisible, !layout.compact);
    assert.equal(layout.markersInside, true);
    assert.ok(layout.buttonHeight >= 44);
    if (layout.compact)
      assert.equal(
        await figure
          .getByRole("list", { name: "Estructuras del esquema" })
          .getByRole("listitem")
          .count(),
        7,
      );
    const stem = figure.getByRole("button", {
      name: "Seleccionar tronco encefálico",
      exact: true,
    });
    await stem.focus();
    await page.keyboard.press("Enter");
    await page
      .locator(".atlas-info h2")
      .filter({ hasText: "Tronco encefálico" })
      .waitFor({ state: "attached" });
    assert.equal(await figure.count(), 0);
    await enterBody();
    await page
      .getByRole("button", { name: /Explorar tronco en el atlas/ })
      .click();
    assert.equal(await figure.count(), 0);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
    );
    assert.deepEqual(errors, []);
    results.push({
      name,
      status: "passed",
      systems: 5,
      steps: 15,
      layout,
      keyboard: true,
      atlasReturn: true,
      errors,
    });
    console.log("PASS " + name);
  } catch (e) {
    results.push({ name, status: "failed", error: e.stack, errors });
    await page
      .screenshot({
        path: path.join(out, name + "-failure.png"),
        fullPage: true,
      })
      .catch(() => {});
    console.error("FAIL " + name + ": " + e.message);
  } finally {
    await browser.close();
    await fs.writeFile(
      path.join(out, "report.json"),
      JSON.stringify({ base, results }, null, 2),
    );
  }
}
if (results.some((r) => r.status !== "passed")) process.exitCode = 1;
