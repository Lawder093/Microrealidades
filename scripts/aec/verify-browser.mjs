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
import { syntheticAec } from "../../tests/aec-fixtures.mjs";
const out = process.env.E2E_OUTPUT ?? "/private/tmp/aec-browser-qa",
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
      AEC_COURSE_ENABLED: "true",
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
    await new Promise((r) => setTimeout(r, 200));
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
  const open = async (user, width = 1440) => {
    const context = await browser.newContext({
        ignoreHTTPSErrors: true,
        viewport: { width, height: 900 },
        reducedMotion: "reduce",
      }),
      session = await gateway.session(user);
    await context.addInitScript(
      ({ key, session }) => localStorage.setItem(key, JSON.stringify(session)),
      { key: `microrealidades:microhub:auth:${gateway.origin}`, session },
    );
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (error) => report.errors.push(error.message));
    return { context, page, session };
  };
  const root = await open(ids.root);
  debug = root.page;
  const path = "/proyectos/acompanamiento-educativo-critico";
  await root.page.goto(app + path);
  await root.page
    .getByRole("heading", { name: /Aprender a acompañar/ })
    .waitFor();
  await root.page
    .getByText("Curso en preparación documental.", { exact: true })
    .waitFor();
  assert.equal(
    await root.page
      .getByRole("button", { name: "Comenzar inducción", exact: true })
      .count(),
    0,
  );
  await root.page.screenshot({
    path: out + "/aec-fuente-pendiente.png",
    fullPage: true,
  });
  check(
    "AEC existente y presentación conservada; curso real bloqueado sin fuente aprobada",
  );
  const course = syntheticAec(),
    post = async (body) => {
      const response = await root.page.request.post(app + "/api/aec", {
        headers: { authorization: "Bearer " + root.session.access_token },
        data: body,
      });
      assert.equal(response.status(), 200, await response.text());
      return response.json();
    };
  await post({
    action: "release.publish",
    definition: course,
    rightsConfirmed: true,
  });
  await post({ action: "activate", enabled: true });
  const learner = await open(ids.registered, 390);
  const p = learner.page;
  debug = p;
  await p.goto(app + path);
  await p
    .getByRole("button", { name: "Comenzar inducción", exact: true })
    .click();
  await p.getByRole("navigation", { name: "Módulos del curso AEC" }).waitFor();
  assert.equal(
    await p
      .getByRole("heading", {
        name: "Selecciona tu comunidad educativa",
        exact: true,
      })
      .count(),
    0,
  );
  let first = true,
    recoveryChecked = false;
  const answer = async (q) => {
    if (q.type === "single")
      await p
        .getByRole("radio", { name: "Alternativa B ficticia", exact: true })
        .check();
    if (q.type === "multiple") {
      await p
        .getByRole("checkbox", { name: "Alternativa A ficticia", exact: true })
        .check();
      await p
        .getByRole("checkbox", { name: "Alternativa C ficticia", exact: true })
        .check();
    }
    if (q.type === "matching") {
      await p
        .getByRole("combobox", { name: "Concepto X ficticio", exact: true })
        .selectOption("a");
      await p
        .getByRole("combobox", { name: "Concepto Y ficticio", exact: true })
        .selectOption("c");
    }
    if (q.type === "order") {
      await p
        .getByRole("button", {
          name: "Subir Alternativa C ficticia",
          exact: true,
        })
        .click();
      await p
        .getByRole("button", {
          name: "Subir Alternativa C ficticia",
          exact: true,
        })
        .click();
      await p
        .getByRole("button", {
          name: "Subir Alternativa B ficticia",
          exact: true,
        })
        .click();
    }
    if (!recoveryChecked) {
      const count = async () =>
        (
          await gateway.db.query(
            "select count(*)::int n from micro_aec_attempts",
          )
        ).rows[0].n;
      const before = await count();
      let interrupted = false;
      const interruptRefresh = async (route) => {
        if (route.request().method() === "GET" && !interrupted) {
          interrupted = true;
          await route.abort("failed");
        } else await route.continue();
      };
      await p.route("**/api/aec", interruptRefresh);
      await p
        .getByRole("button", { name: "Comprobar y aprender", exact: true })
        .click();
      await p
        .locator('[aria-labelledby="aec-welcome"]')
        .getByRole("alert")
        .waitFor();
      await p.unroute("**/api/aec", interruptRefresh);
      assert.equal(interrupted, true);
      assert.equal(await count(), before + 1);
      await p
        .getByRole("button", { name: "Comprobar y aprender", exact: true })
        .click();
      await p
        .getByText("Avance confirmado en el servidor.", { exact: true })
        .waitFor();
      assert.equal(
        await count(),
        before + 1,
        "El reintento tras una conexión fallida no debe duplicarse",
      );
      recoveryChecked = true;
      check(
        "Recuperación de conexión tras guardar: reintento sin duplicar el intento confirmado",
      );
    } else
      await p
        .getByRole("button", { name: "Comprobar y aprender", exact: true })
        .click();
    await p.getByText("Comprendido.", { exact: true }).waitFor();
  };
  for (const lesson of course.modules.filter((m) => m.community === null)) {
    await p
      .getByRole("navigation", { name: "Módulos del curso AEC" })
      .getByRole("button", {
        name: new RegExp(lesson.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      })
      .click();
    for (let j = 0; j < lesson.questions.length; j++) {
      if (first) {
        await p
          .getByRole("radio", { name: "Alternativa A ficticia", exact: true })
          .check();
        await p
          .getByRole("button", { name: "Comprobar y aprender", exact: true })
          .click();
        await p
          .getByText("Podemos revisarlo de nuevo.", { exact: true })
          .waitFor();
        first = false;
      }
      await answer(lesson.questions[j]);
      if (j + 1 < lesson.questions.length)
        await p
          .getByRole("button", {
            name: "Continuar con la siguiente actividad",
            exact: true,
          })
          .click();
    }
    if (lesson.id === "historia") {
      await p.reload();
      await p
        .getByRole("navigation", { name: "Módulos del curso AEC" })
        .waitFor();
      await p
        .getByRole("heading", { name: course.modules[1].title, exact: true })
        .waitFor();
    }
  }
  check(
    "18 actividades, formatos variados, retroalimentación y recuperación del tronco común",
  );
  for (const community of ["ronda", "manada", "tropa", "clan"]) {
    const title = {
        ronda: "Ronda de Haditas y Duendes",
        manada: "Manada de Lobitas y Lobitos",
        tropa: "Tropa de Scouts",
        clan: "Clan de Rovers",
      }[community],
      box = p
        .getByRole("heading", { name: title, exact: true })
        .last()
        .locator("..");
    await box
      .getByRole("button", { name: "Seleccionar comunidad", exact: true })
      .click();
    for (const lesson of course.modules.filter(
      (m) => m.community === community,
    )) {
      await p
        .getByRole("navigation", { name: "Módulos del curso AEC" })
        .getByRole("button", {
          name: new RegExp(lesson.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
        })
        .click();
      for (let j = 0; j < lesson.questions.length; j++) {
        await answer(lesson.questions[j]);
        if (j + 1 < lesson.questions.length)
          await p
            .getByRole("button", {
              name: "Continuar con la siguiente actividad",
              exact: true,
            })
            .click();
      }
    }
    await box
      .getByRole("button", { name: "Abrir caso integrador", exact: true })
      .click();
    await p
      .getByRole("textbox", { name: "Reflexión escrita del caso", exact: true })
      .fill(
        "Reflexión enteramente ficticia de QA. Propongo una actuación educativa situada y reconozco los límites del ejemplo, sin datos de menores.",
      );
    if (community === "ronda") {
      p.once("dialog", (dialog) => dialog.dismiss());
      await p
        .getByRole("navigation", { name: "Módulos del curso AEC" })
        .getByRole("button")
        .first()
        .click();
      assert.match(
        await p
          .getByRole("textbox", {
            name: "Reflexión escrita del caso",
            exact: true,
          })
          .inputValue(),
        /Reflexión enteramente ficticia/,
      );
    }
    await p
      .getByRole("checkbox", {
        name: "Consideré el contexto de este escenario ficticio.",
        exact: true,
      })
      .check();
    await p
      .getByRole("checkbox", {
        name: "Reconocí los límites de la actuación educativa en el ejemplo.",
        exact: true,
      })
      .check();
    await p
      .getByRole("button", {
        name: "Enviar reflexión a revisión educativa",
        exact: true,
      })
      .click();
    await p
      .getByText(new RegExp(title + ": 8 actividades comprendidas"))
      .waitFor();
  }
  check(
    "Cuatro especializaciones y casos enviados: 50 reactivos, sin repetir el tronco común",
  );
  const exportEvent = p.waitForEvent("download");
  await p
    .getByRole("button", {
      name: "Exportar mi registro formativo",
      exact: true,
    })
    .click();
  const download = await exportEvent;
  await download.saveAs(out + "/aec-registro-ficticio.json");
  const exported = JSON.parse(
    await readFile(out + "/aec-registro-ficticio.json", "utf8"),
  );
  assert.equal(exported.mastered.length, 50);
  assert.equal(exported.cases.length, 4);
  assert.equal(exported.kind, "registro_formativo_no_certificacion");
  for (const width of [320, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    const nav = p.getByRole("navigation", { name: "Módulos del curso AEC" });
    assert.equal(
      await nav.getByRole("button").evaluateAll((buttons) =>
        buttons.every((button, i) => {
          const rect = button.getBoundingClientRect(),
            previous = buttons[i - 1]?.getBoundingClientRect();
          return (
            rect.height >= 48 && (!previous || rect.top >= previous.bottom)
          );
        }),
      ),
      true,
      "Los módulos no deben superponerse en móvil",
    );
    await p.screenshot({
      path: out + "/aec-" + width + ".png",
      fullPage: true,
    });
    await p
      .getByRole("heading", { name: course.modules.at(-1).title, exact: true })
      .locator("..")
      .screenshot({ path: out + "/actividad-" + width + ".png" });
  }
  check("Registro exportable y diseño responsive a 320, 768 y 1440 px");
  debug = root.page;
  await root.page.reload();
  await root.page
    .getByRole("button", {
      name: "Seguimiento del responsable AEC",
      exact: true,
    })
    .click();
  await root.page
    .getByRole("textbox", { name: "Observaciones educativas", exact: true })
    .first()
    .fill(
      "Revisión ficticia de QA: se revisó la reflexión, sin emitir certificación oficial.",
    );
  await root.page
    .getByRole("button", { name: "Guardar revisión", exact: true })
    .first()
    .click();
  await root.page.waitForTimeout(300);
  assert.equal(
    (
      await gateway.db.query(
        "select count(*)::int n from micro_aec_cases where status='reviewed'",
      )
    ).rows[0].n,
    1,
  );
  check(
    "Responsable autorizado revisa casos; los registros permanecen educativos",
  );
  await p.goto(app + "/proyectos/vidovic-01");
  assert.equal(
    await p.getByRole("heading", { name: /Aprender a acompañar/ }).count(),
    0,
  );
  assert.deepEqual(report.errors, []);
  check("Otros proyectos conservados; sin excepciones JavaScript");
  report.success = true;
} catch (error) {
  report.success = false;
  report.failure = String(error.stack ?? error);
  console.error(error);
  if (debug) {
    console.error((await debug.locator("body").innerText()).slice(-5000));
    await debug
      .screenshot({ path: out + "/fallo.png", fullPage: true })
      .catch(() => undefined);
  }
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
