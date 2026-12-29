/** Entorno local sintético. No conecta con Supabase ni Vercel de producción. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { atsFixture } from "../tests/ats-fixtures.mjs";
import {
  QA_PASSWORD,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "../tests/ecosystem-gateway.mjs";
const pw = await import(
  process.env.E2E_PLAYWRIGHT_MODULE ??
    "/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright/index.mjs"
);
const root = process.cwd(),
  app = "http://127.0.0.1:4914",
  out = process.env.E2E_OUTPUT ?? "/private/tmp/microtalento-ats-browser-qa";
await mkdir(out, { recursive: true });
const f = await atsFixture({ port: 4913, origin: app }),
  logs = [],
  browsers = [],
  report = { syntheticOnly: true, productionAccessed: false, profiles: [] };
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--webpack",
    "--hostname",
    "127.0.0.1",
    "--port",
    "4914",
  ],
  {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "development",
      NEXT_PUBLIC_SUPABASE_URL: f.g.origin,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
      SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
      MICROTALENTO_ATS_ENABLED: "true",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
server.stdout.on("data", (s) => logs.push(s.toString()));
server.stderr.on("data", (s) => logs.push(s.toString()));
let current;
try {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(app + "/microtalento")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
    if (i === 59) throw Error("No inició el servidor local.");
  }
  for (const path of [
    "/ingresar",
    "/microtalento/vacantes",
    "/microtalento/vacantes/qa-precalentar",
    "/microtalento/postular/" + "a".repeat(43),
    "/api/microtalento/publico?action=configuration",
    "/api/ecosystem",
  ])
    await fetch(app + path);
  for (const spec of [
    {
      name: "chrome-desktop",
      engine: "chromium",
      viewport: { width: 1440, height: 1000 },
    },
    {
      name: "chrome-mobile",
      engine: "chromium",
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    },
    {
      name: "webkit-mobile",
      engine: "webkit",
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    },
  ]) {
    const browser = await pw[spec.engine].launch(
      spec.engine === "chromium"
        ? {
            headless: true,
            executablePath:
              "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            args: ["--no-sandbox"],
          }
        : { headless: true },
    );
    browsers.push(browser);
    const ctx = await browser.newContext({
        viewport: spec.viewport,
        isMobile: spec.isMobile,
        hasTouch: spec.hasTouch,
        reducedMotion: "reduce",
        timezoneId: "America/Mexico_City",
      }),
      page = await ctx.newPage();
    current = page;
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const checks = [];
    const check = (s) => {
      checks.push(s);
      console.log(spec.name + ": " + s);
    };
    await page.goto(app + "/microtalento");
    await page
      .getByRole("heading", { name: /Encontramos el talento/ })
      .waitFor();
    check("Landing pública funcional, sin Micro ID");
    await page.screenshot({
      path: out + "/" + spec.name + "-landing.png",
      fullPage: true,
    });
    await page.goto(
      app +
        "/ingresar?next=" +
        encodeURIComponent("/microtalento?seccion=agencia"),
    );
    await page
      .getByLabel("Correo electrónico", { exact: true })
      .fill("professional@example.invalid");
    await page.getByLabel("Contraseña", { exact: true }).fill(QA_PASSWORD);
    await page.getByRole("button", { name: /Iniciar sesión/ }).click();
    await page.getByRole("heading", { name: /Procesos claros/ }).waitFor();
    check("Micro ID y entrada integrada a la agencia");
    await page.getByRole("button", { name: "Clientes", exact: true }).click();
    const clientName = "Empresa ficticia " + spec.name;
    await page
      .getByRole("form", { name: "Alta de cliente" })
      .getByLabel("Nombre comercial", { exact: true })
      .fill(clientName);
    await page
      .getByLabel("Contacto empresarial", { exact: true })
      .fill("Contacto ficticio");
    await page
      .getByLabel("Correo del contacto", { exact: true })
      .fill("contacto@example.invalid");
    await page
      .getByRole("button", { name: "Crear cliente o prospecto", exact: true })
      .click();
    await page
      .getByText(clientName + " · Prospecto", { exact: true })
      .waitFor();
    check("Cliente persistido con contacto empresarial");
    await page
      .getByRole("button", { name: "Vacantes y perfiles", exact: true })
      .click();
    await page
      .getByLabel("Nombre de la posición", { exact: true })
      .fill("Coordinación ficticia " + spec.name);
    await page.getByLabel("Posiciones solicitadas", { exact: true }).fill("20");
    await page
      .getByRole("button", { name: "Crear vacante", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Levantamiento de perfil", exact: true })
      .waitFor();
    await page
      .getByRole("button", {
        name: "3. Objetivo y funciones del puesto",
        exact: true,
      })
      .click();
    await page
      .getByLabel("Objetivo principal *", { exact: true })
      .fill(
        "Coordinar actividades ficticias para comprobar el curso operativo del ATS.",
      );
    await page
      .getByRole("button", { name: "Guardar borrador", exact: true })
      .click();
    await page.getByText(/Guardado en el servidor ·/).waitFor();
    await page
      .getByRole("button", {
        name: "2. Condiciones laborales y oferta económica",
        exact: true,
      })
      .click();
    await page
      .getByLabel("Sueldo mensual bruto", { exact: true })
      .fill("22000");
    await page
      .getByRole("button", { name: "Guardar borrador", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Resumen y confirmación", exact: true })
      .click();
    await page.getByLabel("Fecha recibida", { exact: true }).fill("2026-12-29");
    await page
      .getByLabel("Referencia de la evidencia", { exact: true })
      .fill("Evidencia ficticia de QA, sin confirmación de cliente real.");
    await page
      .getByRole("button", {
        name: "Registrar confirmación recibida",
        exact: true,
      })
      .click();
    await page.getByText(/Perfil: Confirmado/).waitFor();
    check(
      "Levantamiento por secciones, guardado y versión confirmada con evidencia",
    );
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Descargar PDF", exact: true })
      .click();
    const downloaded = await download;
    const file = await downloaded.path();
    assert.ok(
      (await readFile(file)).subarray(0, 8).toString().startsWith("%PDF-"),
    );
    check("PDF de levantamiento descargado y válido");
    await page
      .getByLabel("Estado de vacante", { exact: true })
      .selectOption("authorized");
    await page.getByText(/Perfil: Confirmado/).waitFor();
    await page
      .getByText("Enlace reutilizable del proceso", { exact: true })
      .click();
    await page
      .getByLabel("Aviso aplicable", { exact: true })
      .fill(
        "Aviso ficticio de participación de QA. No introducir datos reales.",
      );
    await page.getByLabel("Versión del aviso", { exact: true }).fill("qa-ui-1");
    await page
      .getByLabel("Vigencia de la entrada", { exact: true })
      .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    await page
      .getByRole("button", {
        name: "Generar nueva liga reutilizable",
        exact: true,
      })
      .click();
    const shared = page.getByLabel("Liga para compartir", { exact: true });
    await shared.waitFor();
    const link = await shared.inputValue();
    assert.ok(link.startsWith(app + "/microtalento/postular/"));
    check("Enlace reutilizable generado desde la interfaz");
    await page
      .getByText("Generar publicación, preguntas y cédula", { exact: true })
      .click();
    await page
      .getByRole("button", { name: "Publicar vacante autorizada", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Ver publicación pública", exact: true })
      .waitFor();
    const publicHref = await page
      .getByRole("link", { name: "Ver publicación pública", exact: true })
      .getAttribute("href");
    await page.screenshot({
      path: out + "/" + spec.name + "-perfil.png",
      fullPage: true,
    });
    const personCtx = await browser.newContext({
        viewport: spec.viewport,
        isMobile: spec.isMobile,
        hasTouch: spec.hasTouch,
        reducedMotion: "reduce",
      }),
      person = await personCtx.newPage();
    person.on("pageerror", (e) => errors.push(e.message));
    await person.goto(app + publicHref);
    await person.getByLabel("Nombre completo", { exact: true }).waitFor();
    assert.equal(
      (await person.locator("body").innerText()).includes("22000"),
      false,
    );
    check("Publicación y API ocultan el sueldo sin autorización");
    await person.goto(link);
    await person
      .getByLabel("Nombre completo", { exact: true })
      .fill("Persona ficticia " + spec.name);
    await person
      .getByLabel("Correo o teléfono de contacto", { exact: true })
      .fill(spec.name + "@example.invalid");
    await person
      .getByLabel(
        "He consultado el aviso y acepto registrar mi postulación para este proceso.",
        { exact: true },
      )
      .check();
    await person
      .getByLabel("Declaro tener 18 años o más.", { exact: true })
      .check();
    await person
      .getByRole("button", { name: "Registrar mi postulación", exact: true })
      .click();
    await person.getByText(/Tu postulación quedó recibida/).waitFor();
    const recovery = await person
      .getByLabel("Código de recuperación", { exact: true })
      .inputValue();
    assert.equal(recovery.length, 43);
    check("Postulación anónima real en el ATS sin evaluación obligatoria");
    await person.screenshot({
      path: out + "/" + spec.name + "-postulacion.png",
      fullPage: true,
    });
    await person
      .getByRole("button", {
        name: "Terminar sesión en este equipo",
        exact: true,
      })
      .click();
    await person
      .getByText("Ya tengo una postulación: recuperar mi acceso", {
        exact: true,
      })
      .click();
    await person
      .getByLabel("Código de recuperación", { exact: true })
      .fill(recovery);
    await person
      .getByRole("button", { name: "Continuar mi postulación", exact: true })
      .click();
    await person.getByText(/Tu postulación quedó recibida/).waitFor();
    check("Recuperación privada desde la entrada de postulación");
    await page
      .getByRole("button", { name: "Candidaturas", exact: true })
      .click();
    await page.getByRole("button", { name: "Actualizar", exact: true }).click();
    await page
      .getByText("Persona ficticia " + spec.name, { exact: true })
      .waitFor();
    await page
      .getByLabel("Etapa de Persona ficticia " + spec.name, { exact: true })
      .selectOption("Candidato presentado");
    check("Movimiento de etapa accesible y registrado");
    await page
      .getByRole("button", { name: "Ver tablero", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    await page
      .getByRole("heading", { name: /Candidato presentado · 1/ })
      .waitFor();
    await page.waitForFunction(
      () => document.querySelector("[data-ats-board]")?.scrollLeft > 0,
    );
    await page.screenshot({
      path: out + "/" + spec.name + "-ats.png",
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    assert.equal(
      await person.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    check("Sin desbordamiento horizontal del documento");
    assert.deepEqual(errors, []);
    check("Sin excepciones JavaScript");
    report.profiles.push({ name: spec.name, checks, errors });
    await personCtx.close();
    await ctx.close();
    await browser.close();
  }
  const normalBrowser = await pw.chromium.launch({
    headless: true,
    executablePath:
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    args: ["--no-sandbox"],
  });
  browsers.push(normalBrowser);
  const normal = await normalBrowser.newPage();
  current = normal;
  await normal.goto(
    app + "/ingresar?next=" + encodeURIComponent("/microtalento"),
  );
  await normal
    .getByLabel("Correo electrónico", { exact: true })
    .fill("registered@example.invalid");
  await normal.getByLabel("Contraseña", { exact: true }).fill(QA_PASSWORD);
  const accessResponse = normal.waitForResponse((r) =>
    r.url().endsWith("/api/microtalento/ats?access=1"),
  );
  await normal.getByRole("button", { name: /Iniciar sesión/ }).click();
  assert.equal((await (await accessResponse).json()).allowed, false);
  await normal
    .getByRole("button", { name: "Preparar batería", exact: true })
    .waitFor();
  assert.equal(
    await normal
      .getByRole("button", { name: "Agencia y reclutamiento", exact: true })
      .count(),
    0,
  );
  await normal.goto(app + "/microtalento?seccion=agencia");
  await normal.getByRole("heading", { name: /Acceso restringido/ }).waitFor();
  report.normalUser = {
    legacyToolsPreserved: true,
    agencyHidden: true,
    directUrlDenied: true,
  };
  console.log(
    "Usuario sin rol ATS: herramientas anteriores conservadas y agencia restringida.",
  );
  const limitedClient = (
    await f.g.db.query(
      "select id from micro_ats_clients order by created_at limit 1",
    )
  ).rows[0].id;
  await f.ok(
    await f.post(
      "workspace.role.set",
      { userId: f.ids.registered, role: "client", active: true },
      f.tokens.root,
    ),
  );
  await f.ok(
    await f.post(
      "member.set",
      {
        clientId: limitedClient,
        userId: f.ids.registered,
        role: "client",
        active: true,
      },
      f.tokens.root,
    ),
  );
  await normal.goto(app + "/microtalento?seccion=agencia");
  await normal.getByRole("heading", { name: /Procesos claros/ }).waitFor();
  assert.equal(
    await normal
      .getByRole("button", { name: "Preparar batería", exact: true })
      .count(),
    0,
  );
  assert.equal(
    await normal.getByRole("button", { name: "Clientes", exact: true }).count(),
    0,
  );
  await normal.goto(app + "/microtalento?seccion=baterias");
  await normal.getByRole("heading", { name: /Acceso restringido/ }).waitFor();
  report.limitedClient = {
    legacyToolsHidden: true,
    privateAreasHidden: true,
    directLegacyUrlDenied: true,
  };
  console.log(
    "Cliente autorizado: áreas privadas y herramientas históricas no asignadas ocultas.",
  );
  await normalBrowser.close();
  await writeFile(out + "/report.json", JSON.stringify(report, null, 2));
  console.log("ATS browser QA passed.");
} catch (e) {
  report.failure = String(e.stack ?? e);
  await writeFile(out + "/report.json", JSON.stringify(report, null, 2));
  if (current)
    await current
      .screenshot({ path: out + "/failure.png", fullPage: true })
      .catch(() => {});
  throw e;
} finally {
  for (const b of browsers) await b.close().catch(() => {});
  server.kill("SIGTERM");
  await f.g.close();
  await writeFile(out + "/server.log", logs.join(""));
}
