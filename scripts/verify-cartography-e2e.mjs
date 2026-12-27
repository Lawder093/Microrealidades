import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createTsLoader } from "../tests/load-typescript.mjs";
const pw = await import(process.env.PLAYWRIGHT_MODULE || "playwright"),
  origin = process.env.CARTOGRAPHY_QA_URL || "http://127.0.0.1:4907",
  output = process.env.CARTOGRAPHY_QA_OUTPUT || "/private/tmp/cartografia-qa";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(origin).hostname));
await fs.mkdir(output, { recursive: true });
const load = createTsLoader(undefined, { scoringFixture: false }),
  model = load("lib/cartography/model.ts"),
  results = [];
for (const name of process.env.CARTOGRAPHY_QA_CASES?.split(",") || [
  "chrome-desktop",
  "chrome-mobile",
  "webkit-mobile",
]) {
  const mobile = name.endsWith("mobile"),
    engine = name.startsWith("webkit") ? "webkit" : "chromium",
    browser = await pw[engine].launch({
      headless: true,
      timeout: 20000,
      ...(engine === "chromium" && process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : {}),
    }),
    context = await browser.newContext({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1512, height: 1100 },
      isMobile: mobile,
      hasTouch: mobile,
      acceptDownloads: true,
      reducedMotion: "reduce",
    });
  await context.addInitScript(() => {
    window.__mapWrites = [];
    const old = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      window.__mapWrites.push(k);
      return old.call(this, k, v);
    };
  });
  const page = await context.newPage(),
    errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) =>
    requests.push(r.url() + " " + (r.postData() || "")),
  );
  page.setDefaultTimeout(12000);
  const root = page.getByRole("region", {
      name: "Editor de Cartografía",
      exact: true,
    }),
    left = page.locator("#cartography-elements"),
    props = page.locator("#cartography-properties"),
    button = (label) => page.getByRole("button", { name: label, exact: true }),
    tab = async (label) => {
      const control = page.getByRole("group", {
        name: "Paneles de cartografía",
        exact: true,
      });
      if (await control.isVisible())
        await control.getByRole("button", { name: label, exact: true }).click();
    };
  let count = 0;
  async function download(format) {
    const download = page.waitForEvent("download");
    await button(
      format === "json"
        ? "Guardar mapa JSON"
        : "Descargar " + format.toUpperCase(),
    ).click();
    const file = await download,
      target = path.join(output, name + "-" + ++count + "." + format);
    await file.saveAs(target);
    return { target, bytes: await fs.readFile(target) };
  }
  try {
    await page.goto(origin + "/proyectos");
    await page
      .locator('a[href="/proyectos/cartografia-de-microrealidades"]')
      .click();
    await page.waitForURL("**/proyectos/cartografia-de-microrealidades");
    assert.equal(await button("Explorar con preguntas").isDisabled(), true);
    await page.getByRole("checkbox", { name: /Tengo 18 años/ }).check();
    await page.screenshot({
      path: path.join(output, name + "-intro.png"),
      fullPage: true,
    });
    await button("Explorar con preguntas").click();
    assert.equal(
      await page.locator('input[type="email"],input[type="password"]').count(),
      0,
    );
    await page
      .getByLabel("Concepto o título breve", { exact: true })
      .fill("QA-MAPA-Experiencia");
    await page
      .getByLabel("Lo que quieres explorar", { exact: true })
      .fill("Reflexión completamente ficticia.");
    await button("Incorporar al mapa").click();
    assert.equal(await page.locator("[data-person]").count(), 1);
    await button("Modo libre").click();
    await tab("Elementos");
    await button("Añadir elemento").click();
    await tab("Propiedades");
    await props
      .getByLabel("Título del elemento", { exact: true })
      .fill("QA-MAPA-Recurso colectivo");
    await props
      .getByLabel("Descripción", { exact: true })
      .fill("Recurso ficticio de aprendizaje compartido.");
    await tab("Elementos");
    await left
      .getByLabel("Dimensión para un nuevo elemento", { exact: true })
      .selectOption({ index: 3 });
    await button("Añadir elemento").click();
    await tab("Propiedades");
    await props
      .getByLabel("Título del elemento", { exact: true })
      .fill("QA-MAPA-Trabajo");
    for (const kind of Object.keys(model.edgeLabels)) {
      await tab("Elementos");
      await button("Conectar elementos").click();
      await props
        .getByLabel("Elemento de origen", { exact: true })
        .selectOption({ index: 1 });
      await props
        .getByLabel("Elemento de destino", { exact: true })
        .selectOption({ index: 1 });
      await props
        .getByLabel("Tipo de conexión", { exact: true })
        .selectOption(kind);
      await button("Incorporar conexión").click();
    }
    assert.equal(await page.locator("[data-relation]").count(), 5);
    await button("Versiones temporales").click();
    await page.getByLabel("Nombre del momento", { exact: true }).fill("Antes");
    await button("Conservar versión temporal").click();
    await tab("Elementos");
    await left
      .getByRole("button", { name: "QA-MAPA-Trabajo", exact: true })
      .click();
    await props
      .getByLabel("Reflexión sobre este elemento", { exact: true })
      .fill("Cambiar horarios requiere acuerdos colectivos.");
    await page
      .getByLabel("Nombre del momento", { exact: true })
      .fill("Después");
    await button("Conservar versión temporal").click();
    await page
      .getByLabel("Momento A", { exact: true })
      .selectOption({ index: 1 });
    await page
      .getByLabel("Momento B", { exact: true })
      .selectOption({ index: 2 });
    assert.equal(
      await page
        .getByRole("img", { name: "Comparación del momento A", exact: true })
        .count(),
      1,
    );
    await tab("Elementos");
    await left
      .getByLabel("Filtrar dimensiones", { exact: true })
      .selectOption({ index: 4 });
    assert.equal(await page.locator("[data-person]").count(), 1);
    await button("Guardar / exportar").click();
    const saved = await download("json"),
      doc = model.importCartography(saved.bytes.toString());
    assert.equal(doc.map.nodes.length, 3);
    assert.equal(doc.map.edges.length, 5);
    assert.equal(doc.snapshots.length, 2);
    assert.equal(doc.snapshots[0].map.nodes[2].reflection, "");
    assert.match(
      doc.snapshots[1].map.nodes[2].reflection,
      /acuerdos colectivos/,
    );
    const png = await download("png"),
      pdf = await download("pdf");
    assert.equal(png.bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(pdf.bytes.subarray(0, 4).toString(), "%PDF");
    await page
      .locator('input[type="file"]')
      .setInputFiles({
        name: "invalid.json",
        mimeType: "application/json",
        buffer: Buffer.from('{"format":"microrealidades-genogram"}'),
      });
    await root.getByRole("alert").waitFor();
    assert.equal(await page.locator("[data-person]").count(), 1);
    await page.locator('input[type="file"]').setInputFiles(saved.target);
    await page.waitForFunction(
      () => document.querySelectorAll("[data-person]").length === 3,
    );
    assert.equal(await page.locator("[data-person]").count(), 3);
    await tab("Elementos");
    await left.locator("summary").click();
    await button("Crear dimensión").click();
    await props
      .getByLabel("Nombre de la dimensión", { exact: true })
      .fill("Acuerdos propios");
    await props
      .getByLabel("Símbolo o texto personalizado", { exact: true })
      .fill("AC");
    await tab("Elementos");
    await left
      .getByLabel("Dimensión para un nuevo elemento", { exact: true })
      .selectOption({ index: 8 });
    await button("Añadir elemento").click();
    await tab("Propiedades");
    await props
      .getByLabel("Título del elemento", { exact: true })
      .fill("QA-MAPA-Acuerdo");
    page.once("dialog", (d) => d.accept());
    await button("Eliminar elemento").click();
    assert.equal(await page.locator("[data-person]").count(), 3);
    await button("Deshacer").click();
    assert.equal(await page.locator("[data-person]").count(), 4);
    await button("Rehacer").click();
    assert.equal(await page.locator("[data-person]").count(), 3);
    await tab("Lienzo");
    await button("Ajustar mapa").click();
    const node = page.locator("[data-person]").first(),
      old = await node.locator(":scope > rect").first().getAttribute("x");
    await node.focus();
    await node.press("ArrowRight");
    assert.notEqual(
      await node.locator(":scope > rect").first().getAttribute("x"),
      old,
    );
    await button("Deshacer").click();
    assert.equal(
      await node.locator(":scope > rect").first().getAttribute("x"),
      old,
    );
    const privacy = await page.evaluate(() => ({
      writes: window.__mapWrites,
      local: { ...localStorage },
      session: { ...sessionStorage },
    }));
    assert.deepEqual(privacy, { writes: [], local: {}, session: {} });
    assert.equal(requests.filter((r) => r.includes("QA-MAPA")).length, 0);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await root.screenshot({ path: path.join(output, name + "-editor.png") });
    page.once("dialog", (d) => d.accept());
    await button("Borrar completamente").click();
    const empty = model.importCartography(
      (await download("json")).bytes.toString(),
    );
    assert.equal(empty.map.nodes.length, 0);
    assert.equal(empty.map.edges.length, 0);
    assert.equal(empty.snapshots.length, 0);
    assert.equal(await button("Deshacer").isDisabled(), true);
    assert.deepEqual(errors, []);
    await page.goto(
      origin + "/proyectos/cartografia-de-microrealidades/documentacion",
    );
    await page
      .getByRole("heading", {
        name: "Bibliografía comentada y alcance de consulta",
        exact: true,
      })
      .waitFor();
    assert.equal(await page.locator('a[target="_blank"]').count(), 5);
    results.push({
      name,
      status: "passed",
      exports: [saved.target, png.target, pdf.target],
      privacy: "sin envíos ni almacenamiento automático",
      runtimeErrors: [],
    });
    console.log("PASS " + name);
  } catch (e) {
    await page
      .screenshot({
        path: path.join(output, name + "-failure.png"),
        fullPage: true,
      })
      .catch(() => {});
    results.push({ name, status: "failed", error: e.stack, errors });
    console.error("FAIL " + name + ": " + e.message);
  } finally {
    await browser.close();
    await fs.writeFile(
      path.join(output, "report.json"),
      JSON.stringify({ syntheticDataOnly: true, results }, null, 2),
    );
  }
}
if (results.some((r) => r.status !== "passed")) process.exitCode = 1;
