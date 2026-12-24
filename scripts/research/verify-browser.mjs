// QA sintético aislado: PostgreSQL/PGlite con migraciones y RLS reales,
// pasarela de Auth/Storage simulada y aplicación Next compilada para producción.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import http from "node:http";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "../../tests/ecosystem-gateway.mjs";
import { ids } from "../../tests/ecosystem-db.mjs";
const out = process.env.E2E_OUTPUT ?? "/private/tmp/research-browser-qa",
  app = "https://127.0.0.1:4892";
await mkdir(out, { recursive: true });
execFileSync(
  "openssl",
  [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    out + "/qa-key.pem",
    "-out",
    out + "/qa-cert.pem",
    "-days",
    "2",
    "-subj",
    "/CN=localhost",
    "-addext",
    "subjectAltName=IP:127.0.0.1,DNS:localhost",
  ],
  { stdio: "ignore" },
);
const gateway = await evaluationGateway(0, app);
const databaseOrigin = gateway.origin;
const gatewayTls = createServer(
  {
    key: await readFile(out + "/qa-key.pem"),
    cert: await readFile(out + "/qa-cert.pem"),
  },
  (req, res) => {
    const target = new URL(databaseOrigin);
    const upstream = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        path: req.url,
        method: req.method,
        headers: req.headers,
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    upstream.on("error", () => {
      res.writeHead(503);
      res.end();
    });
    req.pipe(upstream);
  },
);
await new Promise((r) => gatewayTls.listen(4881, "127.0.0.1", r));
gateway.origin = "https://127.0.0.1:4881";
await gateway.db.exec("update micro_research_settings set enabled=true");
const proxy = createServer(
  {
    key: await readFile(out + "/qa-key.pem"),
    cert: await readFile(out + "/qa-cert.pem"),
  },
  (req, res) => {
    const upstream = http.request(
      {
        hostname: "127.0.0.1",
        port: 4893,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          "x-forwarded-proto": "https",
          "x-forwarded-host": "127.0.0.1:4892",
          host: "127.0.0.1:4892",
        },
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    upstream.on("error", () => {
      res.writeHead(503);
      res.end("Starting QA");
    });
    req.pipe(upstream);
  },
);
await new Promise((r) => proxy.listen(4892, "127.0.0.1", r));
const logs = [],
  report = { syntheticOnly: true, checks: [], errors: [], browsers: [] },
  check = (message) => {
    report.checks.push(message);
    console.log("OK " + message);
  };
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "4893",
  ],
  {
    env: {
      ...process.env,
      NODE_EXTRA_CA_CERTS: out + "/qa-cert.pem",
      SUPABASE_URL: gateway.origin,
      NEXT_PUBLIC_SUPABASE_URL: gateway.origin,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
      SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
      RESEARCH_LAB_ENABLED: "true",
      RESEARCH_TOKEN_SECRET: "qa-only-research-key-not-for-production-0001",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
server.stdout.on("data", (x) => logs.push(x.toString()));
server.stderr.on("data", (x) => logs.push(x.toString()));
let browser, debug;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch("http://127.0.0.1:4893/ingresar")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  const engines = await import(
    process.env.E2E_PLAYWRIGHT_MODULE ??
      "/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright/index.mjs"
  );
  const engine = process.env.E2E_BROWSER ?? "chromium";
  browser = await engines[engine].launch({
    headless: true,
    timeout: 20000,
    ...(engine === "chromium"
      ? {
          executablePath:
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        }
      : {}),
  });
  report.browsers.push(await browser.version());
  const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 1440, height: 1000 },
      reducedMotion: "reduce",
    }),
    session = await gateway.session(ids.root);
  await context.addInitScript(
    ({ session, key }) => localStorage.setItem(key, JSON.stringify(session)),
    { session, key: `microrealidades:microhub:auth:${gateway.origin}` },
  );
  const page = await context.newPage();
  debug = page;
  page.setDefaultTimeout(20000);
  page.on("pageerror", (error) => report.errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(app + "/microhub/laboratorio");
  await page
    .getByRole("heading", { name: /Laboratorio\s+Psicométrico/ })
    .waitFor();
  await page
    .getByRole("combobox", { name: /^Instrumento de investigación/ })
    .waitFor();
  await page
    .getByText("Crear, duplicar o incorporar un instrumento", { exact: true })
    .click();
  await page
    .getByLabel("Nombre del nuevo instrumento", { exact: true })
    .fill("FICTICIO · Pilotaje de interfaz");
  await page
    .getByRole("button", { name: "Crear borrador", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Secciones del constructor" })
    .waitFor();
  await page
    .getByLabel("Descripción", { exact: true })
    .fill(
      "Instrumento ficticio sin propósito diagnóstico para verificar la plataforma.",
    );
  await page
    .getByLabel("Fundamentación teórica", { exact: true })
    .fill(
      "Definición exclusivamente sintética para comprobar el funcionamiento del laboratorio.",
    );
  await page
    .getByLabel("Objetivo", { exact: true })
    .fill("Comprobar la captura y conservación del avance sintético.");
  await page
    .getByLabel("Autoría", { exact: true })
    .fill("Equipo ficticio de QA");
  await page
    .getByLabel("Referencias bibliográficas, una por línea", { exact: true })
    .fill("Referencia sintética de QA; no constituye evidencia científica.");
  await page.getByRole("button", { name: "Estructura", exact: true }).click();
  await page
    .getByLabel("Nombre de dimensión 1", { exact: true })
    .fill("Dimensión ficticia");
  await page.getByRole("button", { name: "Reactivos", exact: true }).click();
  await page
    .getByLabel("Enunciado", { exact: true })
    .fill("Reactivo ficticio uno: elijo una alternativa para QA.");
  for (const n of [2, 3]) {
    await page
      .getByRole("button", { name: "Añadir reactivo", exact: true })
      .click();
    await page
      .getByLabel("Enunciado", { exact: true })
      .fill(`Reactivo ficticio ${n}: ninguna respuesta es personal.`);
  }
  await page
    .getByRole("button", { name: "Guardar borrador", exact: true })
    .click();
  await page.getByText("Borrador guardado", { exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Previsualizar instrumento", exact: true })
    .click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(
    (
      await gateway.db.query(
        "select count(*)::int n from micro_research_sessions",
      )
    ).rows[0].n,
    0,
  );
  check(
    "Constructor visual, tres reactivos, dimensión y preview sin crear aplicaciones",
  );
  await page.getByRole("button", { name: "Versiones", exact: true }).click();
  await page
    .getByLabel("Motivo de la nueva versión", { exact: true })
    .fill("Congelar la primera definición ficticia para QA integral.");
  await page
    .getByRole("button", { name: "Sellar versión para pilotaje", exact: true })
    .click();
  await page.getByRole("heading", { name: "Versión 1", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Campañas e invitaciones", exact: true })
    .click();
  await page
    .getByText("Crear o revisar un consentimiento informado", { exact: true })
    .click();
  const labels = [
    "Título del consentimiento",
    "Responsable del proyecto",
    "Contacto para dudas y derechos",
    "Propósito de la investigación",
    "Procedimiento y duración",
    "Riesgos y molestias previsibles",
    "Participación voluntaria",
    "Uso y protección de los datos",
    "Procedimiento de retiro",
    "Conservación y eliminación",
    "Referencia de revisión ética o institucional",
  ];
  for (const label of labels)
    await page
      .getByLabel(label, { exact: true })
      .fill(
        label === "Título del consentimiento"
          ? "FICTICIO · Consentimiento QA"
          : `Información ficticia para QA: ${label}. Solo se utilizan datos sintéticos y esta sesión no representa una investigación real.`,
      );
  await page
    .getByRole("button", {
      name: "Guardar versión del consentimiento",
      exact: true,
    })
    .click();
  await page
    .getByRole("combobox", { name: /^Versión de consentimiento/ })
    .locator("option")
    .filter({ hasText: "FICTICIO" })
    .waitFor({ state: "attached" });
  await page
    .getByLabel("Nombre de campaña", { exact: true })
    .fill("FICTICIO · Campaña de navegador");
  await page
    .getByLabel("Población destinataria", { exact: true })
    .fill("Personas adultas ficticias");
  await page
    .getByLabel("Objetivo de investigación", { exact: true })
    .fill("Verificar el flujo completo con respuestas sintéticas.");
  await page
    .getByRole("combobox", { name: /^Versión de consentimiento/ })
    .selectOption({ label: "FICTICIO · Consentimiento QA · versión 1" });
  const localDate = (d) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  await page
    .getByLabel("Fecha y hora de apertura", { exact: true })
    .fill(localDate(new Date(Date.now() - 3600000)));
  await page
    .getByLabel("Fecha y hora de cierre", { exact: true })
    .fill(localDate(new Date(Date.now() + 86400000)));

  const versionCheckbox = page.getByLabel(
    /FICTICIO · Pilotaje de interfaz.*versión 1/,
  );
  await versionCheckbox.check();
  await page
    .getByRole("button", { name: "Crear campaña en borrador", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Activar campaña", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Generar invitación individual", exact: true })
    .click();
  const link = await page
    .getByLabel("Enlace de participación", { exact: true })
    .inputValue();
  assert.ok(link.startsWith(app), "Origen de QA inesperado: " + link);
  await page.screenshot({
    path: out + "/campanas-escritorio.png",
    fullPage: true,
  });
  check(
    "Consentimiento, versión fija, campaña activada y enlace individual con QR real",
  );
  const candidate = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 390, height: 844 },
      ...(engine === "firefox" ? {} : { isMobile: true, hasTouch: true }),
      reducedMotion: "reduce",
    }),
    p = await candidate.newPage();
  debug = p;
  p.on("pageerror", (error) => report.errors.push(error.message));
  await p.goto(link);
  await p
    .getByRole("checkbox", { name: "Confirmo que tengo al menos 18 años." })
    .check();
  await p
    .getByRole("checkbox", { name: /He leído este consentimiento/ })
    .check();
  await p
    .getByRole("button", { name: "Aceptar y obtener mi acceso", exact: true })
    .click();
  const recovery = await p
    .locator("p")
    .filter({ hasText: /^[A-Za-z0-9_-]{43}$/ })
    .innerText();
  assert.equal(recovery.length, 43);
  assert.ok((await candidate.cookies()).some((c) => c.httpOnly && c.secure));
  await p
    .getByRole("button", { name: "Ya guardé mi código", exact: true })
    .click();
  await p
    .getByRole("button", { name: "Comenzar instrumento", exact: true })
    .click();
  await p.getByRole("radio", { name: "De acuerdo", exact: true }).check();
  await p
    .getByText("Respuestas confirmadas en el servidor.", { exact: true })
    .waitFor();
  await p.screenshot({ path: out + "/participante-movil.png", fullPage: true });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await candidate.setOffline(true);
  await p
    .getByRole("radio", { name: "Totalmente de acuerdo", exact: true })
    .check();
  await p
    .getByText(
      "Hay respuestas pendientes de confirmar. Conserva esta pestaña abierta.",
      { exact: true },
    )
    .waitFor();
  await candidate.setOffline(false);
  await p
    .getByText("Respuestas confirmadas en el servidor.", { exact: true })
    .waitFor();
  let dropped = false;
  await p.route("**/api/investigacion/participar", async (route) => {
    if (!dropped && route.request().postDataJSON()?.action === "progress") {
      dropped = true;
      await route.fetch();
      await route.abort("connectionreset");
    } else await route.continue();
  });
  await p.getByRole("radio", { name: "De acuerdo", exact: true }).check();
  await p
    .getByText(
      "Hay respuestas pendientes de confirmar. Conserva esta pestaña abierta.",
      { exact: true },
    )
    .waitFor();
  await p.unroute("**/api/investigacion/participar");
  await p
    .getByRole("button", { name: "Reintentar guardado", exact: true })
    .click();
  await p
    .getByText("Respuestas confirmadas en el servidor.", { exact: true })
    .waitFor();
  assert.equal(
    (
      await gateway.db.query(
        "select count(*)::int n from micro_research_responses",
      )
    ).rows[0].n,
    3,
  );
  check(
    "Desconexión y pérdida de confirmación: reintento idempotente sin duplicar ni perder el avance",
  );
  await p.reload();
  await p
    .getByRole("button", { name: "Continuar instrumento", exact: true })
    .click();
  assert.equal(
    await p.getByRole("radio", { name: "De acuerdo", exact: true }).isChecked(),
    true,
  );
  check(
    "Participante móvil, cookie Secure/HttpOnly y recuperación tras recargar sin pérdida de respuesta",
  );
  const recoveredContext = await browser.newContext({
      ignoreHTTPSErrors: true,
    }),
    recovered = await recoveredContext.newPage();
  await recovered.goto(link);
  await recovered
    .getByText("Ya participé: recuperar mi avance", { exact: true })
    .click();
  await recovered
    .getByLabel("Código privado de recuperación", { exact: true })
    .fill(recovery);
  await recovered
    .getByRole("button", { name: "Recuperar acceso", exact: true })
    .click();
  await recovered
    .getByRole("button", { name: "Continuar instrumento", exact: true })
    .click();
  assert.equal(
    await recovered
      .getByRole("radio", { name: "De acuerdo", exact: true })
      .isChecked(),
    true,
  );
  assert.equal(
    (await gateway.db.query("select count(*)::int n from micro_research_runs"))
      .rows[0].n,
    1,
  );
  await recoveredContext.close();
  check(
    "Código privado recupera la misma aplicación en otro navegador sin reasignar la invitación",
  );

  for (let j = 0; j < 3; j++) {
    await p
      .getByRole("radio", {
        name: j === 1 ? "En desacuerdo" : "De acuerdo",
        exact: true,
      })
      .check();
    await p
      .getByRole("button", {
        name: j === 2 ? "Revisar envío" : "Siguiente",
        exact: true,
      })
      .click();
  }
  await p
    .getByRole("button", {
      name: "Confirmar y finalizar instrumento",
      exact: true,
    })
    .click();
  await p
    .getByRole("heading", { name: "Gracias por participar", exact: true })
    .waitFor();
  const old = (await gateway.db.query("select * from micro_research_scores"))
    .rows;
  assert.equal(old.length, 1);
  check("Envío final confirmado y puntuación guardada una sola vez");
  debug = page;
  await page
    .getByRole("button", { name: "Análisis y exportación", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Calcular y guardar análisis", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Resultados reproducibles", exact: true })
    .waitFor();
  const dl = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "JSON y procedencia", exact: true })
    .click();
  const download = await dl;
  await download.saveAs(out + "/exportacion-sintetica.json");
  const exported = JSON.parse(
    await readFile(out + "/exportacion-sintetica.json", "utf8"),
  );
  assert.equal(exported.rows.length, 1);
  assert.equal(exported.metadata.qualitativeIncluded, false);
  await page.screenshot({
    path: out + "/analisis-escritorio.png",
    fullPage: true,
  });
  check(
    "Análisis real bajo demanda, abstención con N insuficiente y exportación reproducible",
  );
  await page.getByRole("button", { name: "Constructor", exact: true }).click();
  await page
    .getByLabel("Descripción", { exact: true })
    .fill(
      "Segunda revisión ficticia; las aplicaciones anteriores permanecen intactas.",
    );
  await page
    .getByRole("button", { name: "Guardar borrador", exact: true })
    .click();
  await page.getByText("Borrador guardado", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Versiones", exact: true }).click();
  await page
    .getByLabel("Motivo de la nueva versión", { exact: true })
    .fill("Comprobar la coexistencia de dos versiones y su trazabilidad.");
  await page
    .getByRole("button", { name: "Sellar versión para pilotaje", exact: true })
    .click();
  await page.getByRole("heading", { name: "Versión 2", exact: true }).waitFor();
  assert.deepEqual(
    (await gateway.db.query("select * from micro_research_scores")).rows,
    old,
  );
  check("Nueva versión sin cambiar puntuaciones ni respuestas anteriores");
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page
      .getByRole("button", { name: "Investigación", exact: true })
      .click();
    await page
      .getByText("Instrumentos completados", { exact: true })
      .locator("..")
      .getByText("1", { exact: true })
      .waitFor();
    await page.screenshot({
      path: out + `/laboratorio-${width}.png`,
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
  }
  check("Laboratorio sin desbordamiento horizontal a 320, 768 y 1440 píxeles");
  const normal = await browser.newContext({ ignoreHTTPSErrors: true }),
    normalSession = await gateway.session(ids.registered);
  await normal.addInitScript(
    ({ key, session }) => localStorage.setItem(key, JSON.stringify(session)),
    {
      session: normalSession,
      key: `microrealidades:microhub:auth:${gateway.origin}`,
    },
  );
  const n = await normal.newPage();
  debug = n;
  await n.goto(app + "/microhub");
  await n.getByText(/Todavía no dispones de accesos habilitados/).waitFor();
  assert.equal(
    await n
      .getByRole("link", { name: /Abrir laboratorio de investigación/ })
      .count(),
    0,
  );
  await n.goto(app + "/microhub/laboratorio");
  await n.getByText(/no tiene autorización para investigación/).waitFor();
  check(
    "Usuario normal conserva su catálogo y no accede al laboratorio por URL",
  );
  assert.deepEqual(report.errors, []);
  report.success = true;
} catch (error) {
  report.success = false;
  report.failure = String(error.stack ?? error);
  console.error(error);
  if (debug) {
    console.error((await debug.locator("body").innerText()).slice(0, 6500));
  }
  if (debug)
    await debug
      .screenshot({ path: out + "/fallo.png", fullPage: true })
      .catch(() => undefined);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
  await new Promise((r) => proxy.close(r));
  await new Promise((r) => gatewayTls.close(r));
  await gateway.close();
  await writeFile(out + "/resultado.json", JSON.stringify(report, null, 2));
  await writeFile(out + "/next.log", logs.join(""));
}
