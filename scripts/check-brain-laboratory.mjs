/** Pruebas locales de las ampliaciones de Cerebro 2.0. No usa cuentas o datos reales. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import * as THREE from "three";
import { createTsLoader } from "../tests/load-typescript.mjs";
const pw = await import(
    process.env.PLAYWRIGHT_MODULE ||
      "/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright/index.mjs"
  ),
  base = process.env.ATLAS_BASE_URL || "http://127.0.0.1:4908",
  out = process.env.ATLAS_REPORT_DIR || "/private/tmp/cerebro2-advanced";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
await fs.mkdir(out, { recursive: true });
const load = createTsLoader(undefined, { scoringFixture: false }),
  { TRANSMITTERS } = load("lib/brain-atlas/transmitters.ts"),
  { SCENARIOS } = load("lib/brain-atlas/scenarios.ts"),
  { STRUCTURE_BY_ID } = load("lib/brain-atlas/structures.ts"),
  { SYNAPSE_PHASES } = load("lib/brain-atlas/laboratory.ts"),
  results = [];
async function range(locator, value) {
  await locator.evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}
for (const name of process.env.BRAIN_LAB_CASES?.split(",") || [
  "chrome-desktop-live",
  "chrome-mobile-live",
  "chrome-desktop-2d",
  "webkit-mobile-reduced",
]) {
  const mobile = name.includes("mobile"),
    forced2d = name.endsWith("2d"),
    reduced = name.endsWith("reduced"),
    engine = name.startsWith("webkit") ? "webkit" : "chromium",
    browser = await pw[engine].launch({
      headless: true,
      timeout: 20000,
      ...(engine === "chromium"
        ? {
            executablePath:
              process.env.ATLAS_CHROME_PATH ||
              "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          }
        : {}),
    }),
    context = await browser.newContext({
      viewport: { width: mobile ? 390 : 1512, height: mobile ? 844 : 1100 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: reduced ? "reduce" : "no-preference",
      deviceScaleFactor: 1,
    }),
    page = await context.newPage(),
    errors = [],
    assets = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().includes(".glb")) assets.push(r.url());
  });
  const button = (name) => page.getByRole("button", { name, exact: true }),
    scaleGroup = page.getByRole("group", {
      name: "Escalas de exploración",
      exact: true,
    });
  async function openDetails(selector) {
    await page.locator(selector).evaluate((el) => {
      el.open = true;
    });
  }
  async function phase(i) {
    await openDetails(".atlas-laboratory details:has(.atlas-phase-buttons)");
    await button(i + 1 + ". " + SYNAPSE_PHASES[i]).click();
  }
  async function scale(name, id) {
    await scaleGroup.getByRole("button", { name, exact: true }).click();
    if (!forced2d)
      await page.waitForFunction(
        (id) => document.querySelector("canvas")?.dataset.brainScale === id,
        id,
      );
  }
  try {
    await page.goto(
      base + "/proyectos/cerebro?brainDebug=1" + (forced2d ? "&atlas2d=1" : ""),
      { waitUntil: "networkidle" },
    );
    await page.getByRole("heading", { name: /^Cerebro\s*2\.0$/ }).waitFor();
    await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
    if (!forced2d)
      await page.waitForFunction(
        () =>
          JSON.parse(
            document.querySelector("canvas")?.dataset.brainSurfaces || "[]",
          ).length > 50,
      );
    else assert.equal(await page.locator("canvas").count(), 0);
    await openDetails(".atlas-catalog");
    await page.getByLabel("Buscar anatomía", { exact: true }).fill("hipocampo");
    await page
      .locator(".atlas-catalog")
      .getByRole("button", {
        name: STRUCTURE_BY_ID.hippocampus.name,
        exact: true,
      })
      .click();
    await scale("Región", "region");
    if (!forced2d) {
      await openDetails(".atlas-settings");
      await range(page.getByLabel("Vista explosionada", { exact: true }), 0.3);
      await page.waitForFunction(() =>
        JSON.parse(document.querySelector("canvas").dataset.brainSurfaces).some(
          (s) => Math.hypot(s.x, s.y, s.z) > 0.15,
        ),
      );
      await button("Reensamblar estructuras").click();
      await page.waitForFunction(() =>
        JSON.parse(
          document.querySelector("canvas").dataset.brainSurfaces,
        ).every((s) => Math.hypot(s.x, s.y, s.z) < 1e-8),
      );
      await page.getByLabel("Hemisferio", { exact: true }).selectOption("left");
      await range(
        page.getByLabel("Separación individual Y", { exact: true }),
        0.2,
      );
      await range(
        page.getByLabel("Separación individual Z", { exact: true }),
        0.15,
      );
      await page.waitForFunction(() => {
        const s = JSON.parse(
          document.querySelector("canvas").dataset.brainSurfaces,
        );
        return (
          s.some(
            (p) =>
              p.id === "hippocampus" &&
              p.side === "left" &&
              Math.abs(p.y - 0.2) < 1e-8 &&
              Math.abs(p.z - 0.15) < 1e-8,
          ) &&
          s
            .filter((p) => p.id === "hippocampus" && p.side === "right")
            .every((p) => p.y === 0 && p.z === 0)
        );
      });
      await page.getByLabel("Hemisferio", { exact: true }).selectOption("both");
      await button("Reensamblar estructuras").click();
      await range(
        page.getByLabel("Rotación del modelo sobre el tercer eje (Z)", {
          exact: true,
        }),
        0.4,
      );
      await page.getByLabel("Plano", { exact: true }).selectOption("sagittal");
      await page.waitForFunction(() =>
        JSON.parse(document.querySelector("canvas").dataset.brainSurfaces).some(
          (s) =>
            s.planes.length &&
            Math.abs(s.planes[0].normal[1] - Math.sin(0.4)) < 1e-6,
        ),
      );
      await page.getByLabel("Plano", { exact: true }).selectOption("none");
      await range(
        page.getByLabel("Rotación del modelo sobre el tercer eje (Z)", {
          exact: true,
        }),
        0,
      );
      await page
        .locator(".atlas-stage")
        .screenshot({ path: path.join(out, name + "-region.png") });
    }
    const initialAssets = assets.length;
    for (const [label, id] of [
      ["Red neuronal", "network"],
      ["Neurona", "neuron"],
      ["Sinapsis", "synapse"],
      ["Encéfalo", "brain"],
      ["Región", "region"],
    ])
      await scale(label, id);
    assert.equal(
      assets.length,
      initialAssets,
      "Las escalas no vuelven a descargar la malla",
    );
    if (!forced2d) {
      // Verificar los puntos interactivos reales, además de los botones accesibles.
      const tapWorld = async (position) => {
        const canvas = page.locator("canvas");
        await canvas.scrollIntoViewIfNeeded();
        await page.waitForTimeout(700);
        const box = await canvas.boundingBox(),
          camera = new THREE.PerspectiveCamera(
            35,
            box.width / box.height,
            0.05,
            60,
          );
        camera.position.fromArray(
          (await canvas.getAttribute("data-brain-camera"))
            .split(",")
            .map(Number),
        );
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();
        const point = new THREE.Vector3(...position).project(camera),
          x = box.x + ((point.x + 1) / 2) * box.width,
          y = box.y + ((1 - point.y) / 2) * box.height;
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      };
      await scale("Red neuronal", "network");
      await tapWorld([-0.9, 0.5, 0]);
      await page.waitForFunction(
        () => document.querySelector("canvas")?.dataset.brainScale === "neuron",
      );
      // La neurona individual está desplazada -0.45 respecto al origen.
      await tapWorld([0.57, 0, 0]);
      await page.waitForFunction(
        () =>
          document.querySelector("canvas")?.dataset.brainScale === "synapse",
      );
    }
    await page
      .locator(".atlas-tabs")
      .getByRole("button", { name: "Neurotransmisión", exact: true })
      .click();
    await scale("Sinapsis", "synapse");
    await openDetails(".atlas-laboratory details:has(.atlas-lab-inputs)");
    for (const t of TRANSMITTERS) {
      await page
        .getByLabel("Sistema químico", { exact: true })
        .selectOption(t.id);
      await phase(4);
      await page
        .locator(".atlas-laboratory")
        .getByText(/Marcadores ilustrativos:/)
        .waitFor();
    }
    await range(page.getByLabel("Liberación relativa", { exact: true }), 0);
    await page
      .locator(".atlas-laboratory")
      .getByText(
        "Marcadores ilustrativos: 0 libres, 0 asociados y 0 retirados. No son concentraciones ni una señal medida.",
        { exact: true },
      )
      .waitFor();
    await range(page.getByLabel("Liberación relativa", { exact: true }), 100);
    await range(
      page.getByLabel("Disponibilidad relativa de receptores", { exact: true }),
      0,
    );
    assert.match(
      await page.locator(".atlas-laboratory").innerText(),
      /0 asociados/,
    );
    await range(
      page.getByLabel("Disponibilidad relativa de receptores", { exact: true }),
      100,
    );
    await page
      .getByLabel("Tipo de sinapsis", { exact: true })
      .selectOption("electrical");
    assert.equal(
      await page
        .getByLabel("Liberación relativa", { exact: true })
        .isDisabled(),
      true,
    );
    await phase(2);
    await page
      .locator(".atlas-stage")
      .screenshot({ path: path.join(out, name + "-electrical.png") });
    await page
      .getByLabel("Tipo de sinapsis", { exact: true })
      .selectOption("chemical");
    if (!reduced) {
      await button("Reiniciar simulación").click();
      await button("Reproducir simulación").click();
      if (!forced2d)
        await page.waitForFunction(
          () =>
            Number(document.querySelector("canvas")?.dataset.brainLabClock) >
            0.3,
        );
      else
        await page
          .locator(".atlas-phase")
          .getByText(/Paso [2-8]/)
          .waitFor();
      await button("Pausar simulación").click();
      const text = await page.locator(".atlas-phase").innerText();
      await page.waitForTimeout(300);
      assert.equal(await page.locator(".atlas-phase").innerText(), text);
      await button("Avanzar un paso").click();
      assert.notEqual(await page.locator(".atlas-phase").innerText(), text);
    } else
      assert.equal(await button("Reproducir simulación").isDisabled(), true);
    for (let i = 0; i < 8; i++) await phase(i);
    await phase(4);
    await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
    await page
      .locator(".atlas-stage")
      .screenshot({ path: path.join(out, name + "-synapse.png") });
    await page
      .locator(".atlas-tabs")
      .getByRole("button", { name: "Procesos y redes", exact: true })
      .click();
    for (const s of SCENARIOS) {
      await page
        .getByLabel("Explorar un proceso", { exact: true })
        .selectOption(s.id);
      await page
        .locator(".atlas-context-case")
        .getByText(/Caso ficticio:/)
        .waitFor();
    }
    await page
      .getByLabel("Tipo de conectividad", { exact: true })
      .selectOption("functional");
    await page
      .getByText(
        "No se han cargado matrices ni series temporales funcionales. No se simulan correlaciones medidas.",
        { exact: true },
      )
      .waitFor();
    await button("Neurodesarrollo").click();
    for (const label of [
      "Primera infancia",
      "Niñez",
      "Adolescencia",
      "Adultez",
      "Envejecimiento",
    ])
      await page
        .getByRole("group", { name: "Etapas de la vida", exact: true })
        .getByRole("button", { name: label, exact: true })
        .click();
    await page
      .locator(".atlas-stage")
      .screenshot({ path: path.join(out, name + "-development.png") });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    results.push({
      name,
      status: "passed",
      webgl: !forced2d,
      scales: 5,
      substances: 8,
      phases: 8,
      scenarios: SCENARIOS.length,
      development: 5,
      meshReloadsDuringScales: assets.length - initialAssets,
      directMicroscopePicking: forced2d
        ? "not applicable"
        : mobile
          ? "touch"
          : "pointer",
      errors,
    });
    console.log("PASS " + name);
  } catch (e) {
    await page
      .screenshot({
        path: path.join(out, name + "-failure.png"),
        fullPage: true,
      })
      .catch(() => {});
    results.push({ name, status: "failed", error: e.stack, errors });
    console.error("FAIL " + name + ": " + e.message);
  } finally {
    await browser.close();
    await fs.writeFile(
      path.join(out, "laboratory-report.json"),
      JSON.stringify({ base, results }, null, 2),
    );
  }
}
if (results.some((r) => r.status !== "passed")) process.exitCode = 1;
