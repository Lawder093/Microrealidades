/** QA local y sin cuenta. Nunca usar datos familiares reales.
 * GENOGRAM_QA_URL=http://127.0.0.1:4906 PLAYWRIGHT_MODULE=/ruta/playwright/index.mjs node scripts/verify-genogram-e2e.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createTsLoader } from "../tests/load-typescript.mjs";
const playwright = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin = process.env.GENOGRAM_QA_URL || "http://127.0.0.1:4906";
assert.ok(
  ["127.0.0.1", "localhost"].includes(new URL(origin).hostname),
  "Ejecutar únicamente contra localhost",
);
const output =
  process.env.GENOGRAM_QA_OUTPUT ||
  path.join(os.tmpdir(), "microrealidades-genogram-qa");
await fs.mkdir(output, { recursive: true });
const load = createTsLoader(undefined, { scoringFixture: false }),
  model = load("lib/genogram/model.ts");
const cases = process.env.GENOGRAM_QA_CASES?.split(",") || [
  "chrome-desktop",
  "chrome-mobile",
  "webkit-desktop",
  "webkit-mobile",
];
const results = [];
for (const name of cases) {
  const mobile = name.endsWith("mobile"),
    engine = name.startsWith("webkit")
      ? "webkit"
      : name.startsWith("firefox")
        ? "firefox"
        : "chromium";
  const browser = await playwright[engine].launch({
    headless: true,
    timeout: 20000,
    ...(engine === "chromium" && process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : {}),
  });
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 844 }
      : name.endsWith("tablet")
        ? { width: 820, height: 1180 }
        : { width: 1512, height: 1100 },
    ...(engine !== "firefox" ? { isMobile: mobile, hasTouch: mobile } : {}),
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    acceptDownloads: true,
  });
  await context.addInitScript(() => {
    window.__genogramStorageWrites = [];
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      window.__genogramStorageWrites.push({ key, value });
      return original.call(this, key, value);
    };
    window.__genogramIdbOpens = 0;
    const open = indexedDB.open.bind(indexedDB);
    indexedDB.open = (...args) => {
      window.__genogramIdbOpens++;
      return open(...args);
    };
  });
  const page = await context.newPage(),
    errors = [],
    requests = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) =>
    requests.push({ url: r.url(), body: r.postData() ?? "" }),
  );
  const left = page.locator("#genogram-people"),
    props = page.locator("#genogram-properties"),
    canvas = page.getByRole("group", {
      name: "Lienzo del genograma",
      exact: true,
    });
  const selectTab = async (id) => {
    const t = page.locator("#genogram-tab-" + id);
    if (await t.isVisible()) await t.click();
  };
  const click = (label) =>
    page.getByRole("button", { name: label, exact: true }).click();
  const getPosition = async (id) =>
    page.locator(`[data-person="${id}"] > rect`).first().getAttribute("x");
  const personName = "QA-FAMILIA-Alex-" + name;
  let exportNumber = 0;
  async function download(format) {
    if (
      !(await page
        .getByRole("region", {
          name: "Guardar y exportar genograma",
          exact: true,
        })
        .isVisible())
    )
      await click("Guardar / exportar");
    const promise = page.waitForEvent("download"),
      button =
        format === "json"
          ? "Guardar JSON editable"
          : "Descargar " + format.toUpperCase();
    await click(button);
    const file = await promise,
      target = path.join(output, `${name}-${++exportNumber}.${format}`);
    await file.saveAs(target);
    const bytes = await fs.readFile(target);
    assert.ok(bytes.length > 100, format);
    return { bytes, target };
  }
  async function connect(style) {
    await selectTab("people");
    await click("Conectar personas");
    await props
      .getByLabel("Tipo de vínculo", { exact: true })
      .selectOption("emotional");
    await props
      .getByLabel("Relación afectiva", { exact: true })
      .selectOption(style);
    await props
      .getByLabel("Etiqueta del vínculo (opcional)", { exact: true })
      .fill("Ejemplo " + model.emotionalLabels[style]);
    await props
      .getByRole("button", { name: "Aplicar vínculo", exact: true })
      .click();
    assert.equal(
      await page
        .locator('section[aria-label="Editor de Genograma"] [role="alert"]')
        .count(),
      0,
    );
  }
  try {
    await page.goto(origin + "/proyectos");
    await page.locator('a[href="/proyectos/genograma"]').click();
    await page.waitForURL("**/proyectos/genograma");
    await page.getByRole("heading", { level: 1, name: /Genograma/ }).waitFor();
    assert.equal(
      await page.locator('input[type="email"],input[type="password"]').count(),
      0,
    );
    await page.screenshot({
      path: path.join(output, name + "-intro.png"),
      fullPage: true,
    });
    await click("Crear mi genograma");
    assert.equal(await page.locator("[data-person]").count(), 0);
    await selectTab("people");
    await page.getByRole("button", { name: /Añadir persona: Rombo/ }).click();
    await props
      .getByLabel("Nombre, iniciales o seudónimo", { exact: true })
      .fill(personName);
    await props
      .getByLabel("Identidad de género (opcional)", { exact: true })
      .fill("Identidad libremente expresada");
    const first = await page
      .locator("[data-person]")
      .first()
      .getAttribute("data-person");
    await props
      .getByRole("button", { name: "Añadir pareja", exact: true })
      .click();
    await props
      .getByLabel("Nombre, iniciales o seudónimo", { exact: true })
      .fill("Sam ficticio");
    await props
      .getByRole("button", { name: "Añadir descendiente", exact: true })
      .click();
    await props
      .getByLabel("Nombre, iniciales o seudónimo", { exact: true })
      .fill("Río ficticio");
    assert.equal(await page.locator("[data-person]").count(), 3);
    await selectTab("people");
    await left
      .getByRole("button", { name: /Filiación sin especificar: Sam ficticio/ })
      .click();
    await props.getByLabel(personName + " · 1", { exact: true }).check();
    await props
      .getByLabel("Tipo de filiación o crianza", { exact: true })
      .selectOption("adoptive");
    await props
      .getByLabel("Unión registrada asociada (opcional)", { exact: true })
      .selectOption({ index: 1 });
    await props
      .getByRole("button", { name: "Aplicar vínculo", exact: true })
      .click();
    assert.equal(
      await page
        .locator('section[aria-label="Editor de Genograma"] [role="alert"]')
        .count(),
      0,
    );
    await click("Modo básico");
    for (const style of Object.keys(model.emotionalLabels))
      await connect(style);
    assert.equal(await page.locator("[data-relation]").count(), 9);
    await click("Modo avanzado");
    assert.equal(await page.locator("[data-relation]").count(), 2);
    await click("Modo básico");
    assert.equal(await page.locator("[data-relation]").count(), 9);
    await selectTab("people");
    await left
      .getByRole("button", { name: new RegExp(personName) })
      .first()
      .click();
    await props
      .getByLabel("Observaciones (opcionales)", { exact: true })
      .fill("Observación privada ficticia");
    await props.getByLabel("Persona de referencia", { exact: true }).check();
    await props.getByLabel("Persona fallecida", { exact: true }).check();
    await props
      .getByLabel("Fecha de fallecimiento (opcional)", { exact: true })
      .fill("2020-01-01");
    await props
      .getByRole("button", { name: "Añadir acontecimiento", exact: true })
      .click();
    await props
      .getByLabel("Descripción del acontecimiento", { exact: true })
      .fill("Acontecimiento ficticio");
    await props
      .getByLabel("Fecha del acontecimiento", { exact: true })
      .fill("2010-01-01");
    // Teclado: desplazar un nodo y recuperar exactamente el cambio con historial.
    await selectTab("canvas");
    await click("Ajustar vista");
    const node = page.locator(`[data-person="${first}"]`),
      before = await getPosition(first);
    await node.focus();
    await node.press("ArrowRight");
    await page.waitForFunction(
      ({ id, old }) =>
        document
          .querySelector(`[data-person="${id}"] > rect`)
          .getAttribute("x") !== old,
      { id: first, old: before },
    );
    const moved = await getPosition(first);
    await click("Deshacer");
    assert.equal(await getPosition(first), before);
    await click("Rehacer");
    assert.equal(await getPosition(first), moved);
    if (!mobile) {
      const rect = await node.boundingBox();
      await page.mouse.move(rect.x + rect.width / 2, rect.y + 40);
      await page.mouse.down();
      await page.mouse.move(rect.x + rect.width / 2 + 45, rect.y + 70, {
        steps: 8,
      });
      await page.mouse.up();
      assert.notEqual(await getPosition(first), moved);
    }
    const scale = await canvas.locator(":scope > g").getAttribute("transform");
    await page
      .getByRole("button", { name: "Acercar lienzo", exact: true })
      .click();
    assert.notEqual(
      await canvas.locator(":scope > g").getAttribute("transform"),
      scale,
    );
    if (mobile && engine === "chromium") {
      await canvas.scrollIntoViewIfNeeded();
      const b = await canvas.boundingBox(),
        cdp = await context.newCDPSession(page),
        x = b.x + b.width / 2,
        y = b.y + b.height / 2;
      const prior = await canvas
        .locator(":scope > g")
        .getAttribute("transform");
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: x - 35, y, id: 1 },
          { x: x + 35, y, id: 2 },
        ],
      });
      for (let d = 40; d <= 90; d += 10)
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [
            { x: x - d, y, id: 1 },
            { x: x + d, y, id: 2 },
          ],
        });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      assert.notEqual(
        await canvas.locator(":scope > g").getAttribute("transform"),
        prior,
      );
      await cdp.detach();
    }
    await click("Organizar generaciones");
    await click("Ajustar vista");
    // Arrastrar un símbolo, eliminarlo y recuperar la operación sin tocar vínculos previos.
    const transfer = await page.evaluateHandle(() => new DataTransfer());
    await selectTab("people");
    await page.getByRole("button", { name: /Añadir persona: Círculo/ }).dispatchEvent("dragstart", { dataTransfer: transfer });
    await selectTab("canvas");
    const dropBounds = await canvas.boundingBox();
    await canvas.dispatchEvent("drop", { dataTransfer: transfer, clientX: dropBounds.x + 50, clientY: dropBounds.y + 80 });
    await transfer.dispose();
    assert.equal(await page.locator("[data-person]").count(), 4);
    page.once("dialog", d => d.accept());
    await props.getByRole("button", { name: "Eliminar persona", exact: true }).click();
    assert.equal(await page.locator("[data-person]").count(), 3);
    await click("Deshacer"); assert.equal(await page.locator("[data-person]").count(), 4);
    await click("Rehacer"); assert.equal(await page.locator("[data-person]").count(), 3);
    await selectTab("canvas");
    const priorPan = await canvas.locator(":scope > g").getAttribute("transform");
    await canvas.focus(); await canvas.press("ArrowLeft");
    assert.notEqual(await canvas.locator(":scope > g").getAttribute("transform"), priorPan);
    await canvas.press("Home");
    const json = await download("json"),
      graph = model.parseGenogram(json.bytes.toString("utf8"));
    assert.equal(graph.people.length, 3);
    assert.equal(graph.relations.length, 9);
    assert.equal(graph.people[0].notes, "Observación privada ficticia");
    assert.equal(graph.people[0].events[0].text, "Acontecimiento ficticio");
    assert.equal(
      graph.relations.find((r) => r.kind === "parentage").parents.length,
      2,
    );
    assert.equal(
      graph.relations.find((r) => r.kind === "parentage").type,
      "adoptive",
    );
    assert.ok(graph.relations.find((r) => r.kind === "parentage").unionId);
    // La importación inválida no cambia el documento; la válida recupera todo.
    await page
      .locator('input[type="file"]')
      .setInputFiles({
        name: "invalid.json",
        mimeType: "application/json",
        buffer: Buffer.from('{"format":"malicious"}'),
      });
    await page
      .locator('section[aria-label="Editor de Genograma"] [role="alert"]')
      .waitFor();
    assert.equal(await page.locator("[data-person]").count(), 3);
    await page.locator('input[type="file"]').setInputFiles(json.target);
    const roundtrip = await download("json");
    assert.deepEqual(model.parseGenogram(roundtrip.bytes.toString()), graph);
    await page
      .getByLabel("Incluir observaciones, acontecimientos y contexto", {
        exact: true,
      })
      .check();
    const svg = await download("svg"),
      png = await download("png"),
      pdf = await download("pdf");
    assert.match(svg.bytes.toString(), /Leyenda/);
    assert.ok(svg.bytes.toString().includes(personName));
    assert.ok(svg.bytes.toString().includes("Observación privada ficticia"));
    assert.equal(png.bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(pdf.bytes.subarray(0, 4).toString(), "%PDF");
    // Los borradores de vínculos también se protegen y se pueden descartar.
    await selectTab("people");
    await click("Conectar personas");
    await props
      .getByLabel("Etiqueta del vínculo (opcional)", { exact: true })
      .fill("Borrador no aplicado");
    page.once("dialog", (d) => d.dismiss());
    await click("Modo avanzado");
    assert.equal(
      await props
        .getByLabel("Etiqueta del vínculo (opcional)", { exact: true })
        .inputValue(),
      "Borrador no aplicado",
    );
    page.once("dialog", (d) => d.accept());
    await click("Modo avanzado");
    await selectTab("canvas");
    // Aviso de abandono por enlace y por navegación atrás.
    await selectTab("people");
    await left
      .getByRole("button", { name: new RegExp(personName) })
      .first()
      .click();
    await props
      .getByLabel("Nombre, iniciales o seudónimo", { exact: true })
      .fill(personName + "-cambio");
    const menu = page.getByRole("button", { name: "Abrir menú", exact: true });
    if (await menu.isVisible()) await menu.click();
    page.once("dialog", (d) => d.dismiss());
    await page.locator('header a[href="/proyectos"]').first().click();
    assert.ok(page.url().endsWith("/proyectos/genograma"));
    page.once("dialog", (d) => d.dismiss());
    await page.evaluate(() => history.back());
    await page.waitForTimeout(200);
    assert.ok(page.url().endsWith("/proyectos/genograma"));
    assert.equal(await page.locator("[data-person]").count(), 3);
    // No hay autosave ni transmisión de información familiar.
    const privacy = await page.evaluate(() => ({
      writes: window.__genogramStorageWrites,
      idb: window.__genogramIdbOpens,
      local: { ...localStorage },
      session: { ...sessionStorage },
    }));
    assert.deepEqual(privacy.writes, []);
    assert.equal(privacy.idb, 0);
    assert.deepEqual(privacy.local, {});
    assert.deepEqual(privacy.session, {});
    assert.equal(
      requests.filter(
        (r) =>
          (r.url + r.body).includes("QA-FAMILIA") ||
          (r.url + r.body).includes(encodeURIComponent("QA-FAMILIA")),
      ).length,
      0,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "Sin desbordamiento horizontal",
    );
    await selectTab("canvas");
    await click("Ajustar vista");
    await page
      .locator('section[aria-label="Editor de Genograma"]')
      .screenshot({ path: path.join(output, name + "-editor.png") });
    await download("json");
    await page.waitForLoadState("networkidle");
    assert.deepEqual(errors, []);
    for (const route of [
      "/proyectos",
      "/proyectos/acompanamiento-educativo-critico",
      "/microhub",
      "/microtalento",
      "/publicaciones",
    ]) {
      const smoke = await context.newPage();
      const response = await smoke.goto(origin + route);
      assert.ok(response.status() < 400, route);
      await smoke.waitForLoadState("networkidle");
      await smoke.close();
    }
    results.push({
      name,
      status: "passed",
      people: 3,
      familyRelations: 2,
      emotionalRelations: 7,
      exports: [json.target, svg.target, png.target, pdf.target],
      privacy: "sin envíos de datos ni almacenamiento automático",
      ...(mobile && engine === "chromium"
        ? { pinch: "entrada táctil CDP comprobada" }
        : {}),
    });
    console.log("PASS " + name);
  } catch (error) {
    await page
      .screenshot({
        path: path.join(output, name + "-failure.png"),
        fullPage: true,
      })
      .catch(() => {});
    results.push({
      name,
      status: "failed",
      error: error.stack,
      browserErrors: errors,
    });
    console.error("FAIL " + name + ": " + error.message);
  } finally {
    await browser.close();
    await fs.writeFile(
      path.join(output, "report.json"),
      JSON.stringify({ origin, syntheticDataOnly: true, results }, null, 2),
    );
  }
}
console.log("QA: " + output);
if (results.some((r) => r.status !== "passed")) process.exitCode = 1;
