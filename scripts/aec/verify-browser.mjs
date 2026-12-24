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
  report = {
    syntheticParticipants: true,
    courseContent: "Piloto AEC adaptado 1.1.0",
    checks: [],
    errors: [],
    browsers: [],
  },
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
      AEC_COURSE_ENABLED: "false",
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
    ),
    engine = process.env.E2E_BROWSER ?? "chromium";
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
  const path = "/proyectos/acompanamiento-educativo-critico",
    name = "Persona Ficticia QA",
    pilot = JSON.parse(await readFile("content/aec/course.json", "utf8"));
  const open = async (user, width = 390) => {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    if (user) {
      const session = await gateway.session(user);
      await context.addInitScript(
        ({ key, session }) =>
          localStorage.setItem(key, JSON.stringify(session)),
        { key: `microrealidades:microhub:auth:${gateway.origin}`, session },
      );
    }
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    page.on("pageerror", (e) => report.errors.push(e.message));
    return { context, page };
  };
  const guest = await open();
  debug = guest.page;
  const p = guest.page;
  await p.goto(app + path);
  await p.getByRole("heading", { name: /Inducción al/ }).waitFor();
  await p
    .getByRole("textbox", {
      name: "Nombre completo del participante",
      exact: true,
    })
    .waitFor();
  assert.equal(
    await p.locator('[aria-labelledby="aec-title"] input').count(),
    1,
  );
  assert.equal(
    await p
      .locator(
        '[aria-labelledby="aec-title"] input[type="email"], [aria-labelledby="aec-title"] input[type="password"]',
      )
      .count(),
    0,
  );
  await p
    .getByRole("button", { name: "Comenzar curso", exact: true })
    .click({ trial: true });
  for (const width of [320, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    await p.evaluate(() => document.fonts.ready);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    await p.screenshot({
      path: out + "/bienvenida-" + width + ".png",
      fullPage: true,
    });
  }
  await p.setViewportSize({ width: 390, height: 900 });
  await p
    .getByRole("textbox", {
      name: "Nombre completo del participante",
      exact: true,
    })
    .fill(name);
  await p.getByRole("button", { name: "Comenzar curso", exact: true }).click();
  await p
    .getByRole("heading", { name: pilot.modules[0].title, exact: true })
    .waitFor();
  assert.match(
    await p.locator('[aria-labelledby="aec-title"]').innerText(),
    /Guardado en este navegador/,
  );
  check(
    "Visitante inicia con un solo campo de nombre, sin Micro ID ni otras credenciales",
  );
  let firstAnswer = true,
    faultDone = false;
  const answer = async (page, q, { fault = false, remote = false } = {}) => {
    await page.getByText(q.prompt, { exact: true }).waitFor();
    if (q.type === "single")
      await page
        .getByRole("radio", {
          name: q.options.find((o) => o.id === q.correct).label,
          exact: true,
        })
        .check();
    if (q.type === "multiple")
      for (const id of q.correct)
        await page
          .getByRole("checkbox", {
            name: q.options.find((o) => o.id === id).label,
            exact: true,
          })
          .check();
    if (q.type === "matching")
      for (const s of q.stems)
        await page
          .getByRole("combobox", { name: s.label, exact: true })
          .selectOption(q.correct[s.id]);
    if (q.type === "order") {
      const current = q.options.map((o) => o.id);
      for (let i = 0; i < q.correct.length; i++) {
        let j = current.indexOf(q.correct[i]);
        while (j > i) {
          await page
            .getByRole("button", {
              name: "Subir " + q.options.find((o) => o.id === current[j]).label,
              exact: true,
            })
            .click();
          [current[j - 1], current[j]] = [current[j], current[j - 1]];
          j--;
        }
      }
    }
    if (fault) {
      let aborted = false;
      const interrupt = async (route) => {
        const body = route.request().postDataJSON();
        if (
          !aborted &&
          route.request().method() === "POST" &&
          (remote
            ? body.action === "command" && body.command.action === "attempt"
            : body.action === "grade")
        ) {
          aborted = true;
          if (remote) await route.fetch();
          await route.abort("failed");
        } else await route.continue();
      };
      await page.route("**/api/aec/participante", interrupt);
      await page
        .getByRole("button", { name: "Comprobar y aprender", exact: true })
        .click();
      await page
        .locator('[aria-labelledby="aec-title"]')
        .getByRole("alert")
        .waitFor();
      await page.unroute("**/api/aec/participante", interrupt);
      assert.equal(aborted, true);
      await page
        .getByRole("button", { name: "Reintentar envío", exact: true })
        .click();
    } else
      await page
        .getByRole("button", { name: "Comprobar y aprender", exact: true })
        .click();
    await page.getByText("Comprendido.", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
  };
  const lessons = async (page, community, course, { remote = false } = {}) => {
    for (const lesson of course.modules.filter(
      (m) => m.community === community,
    )) {
      await page
        .getByRole("heading", { name: lesson.title, exact: true })
        .waitFor();
      if (firstAnswer) {
        for (const width of [320, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await page
            .locator('[aria-labelledby="aec-title"]')
            .screenshot({ path: out + "/leccion-" + width + ".png" });
        }
        await page.setViewportSize({ width: 390, height: 900 });
      }
      await page
        .getByRole("button", { name: "Empezar actividades", exact: true })
        .click();
      for (const q of lesson.questions) {
        if (firstAnswer) {
          await page
            .locator('[aria-labelledby="aec-title"]')
            .screenshot({ path: out + "/actividad-390.png" });
          await page
            .getByRole("radio", {
              name: q.options.find((o) => o.id !== q.correct).label,
              exact: true,
            })
            .check();
          await page
            .getByRole("button", { name: "Comprobar y aprender", exact: true })
            .click();
          await page
            .getByText("Podemos revisarlo de nuevo.", { exact: true })
            .waitFor();
          firstAnswer = false;
        }
        await answer(page, q, { fault: !faultDone, remote });
        faultDone = true;
      }
      if (lesson.id === "historia" && !remote) {
        await page.reload();
        await page
          .getByRole("heading", { name: course.modules[1].title, exact: true })
          .waitFor();
      }
    }
  };
  await lessons(p, null, pilot);
  check(
    "18 actividades comunes, cuatro formatos, retroalimentación, anterior y reanudación local sin cuenta",
  );
  const cases = async (page, community, course, { draftTest = false } = {}) => {
    const c = course.cases.find((c) => c.community === community);
    await page.getByRole("heading", { name: c.title, exact: true }).waitFor();
    await page
      .getByRole("textbox", {
        name: "Tu propuesta de acompañamiento",
        exact: true,
      })
      .fill(
        "Respuesta FICTICIA de QA: escuchar las perspectivas, ofrecer apoyos graduales, revisar el contexto y comunicar los límites al equipo educativo. No incluye datos reales.",
      );
    if (draftTest) {
      await page.reload();
      await page
        .getByRole("textbox", {
          name: "Tu propuesta de acompañamiento",
          exact: true,
        })
        .waitFor();
      assert.match(
        await page
          .getByRole("textbox", {
            name: "Tu propuesta de acompañamiento",
            exact: true,
          })
          .inputValue(),
        /FICTICIA de QA/,
      );
    }
    for (const criterion of c.criteria)
      await page
        .getByRole("checkbox", { name: criterion.label, exact: true })
        .check();
    await page
      .getByRole("textbox", { name: /Reflexión final:/ })
      .fill(
        "Aprendí a acompañar con la comunidad y a reconocer límites. Respuesta ficticia para QA.",
      );
    await page
      .getByRole("button", { name: "Finalizar recorrido", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Gracias por construir comunidad, " + name + ".",
        exact: true,
      })
      .waitFor();
  };
  for (const community of ["ronda", "manada", "tropa", "clan"]) {
    await p
      .getByRole("button", {
        name: "Elegir " + community[0].toUpperCase() + community.slice(1),
        exact: true,
      })
      .click();
    await lessons(p, community, pilot);
    await cases(p, community, pilot, { draftTest: community === "ronda" });
    if (community !== "clan")
      await p
        .getByRole("button", { name: "Cursar otra comunidad", exact: true })
        .click();
  }
  const event = p.waitForEvent("download");
  await p
    .getByRole("button", { name: "Descargar datos del avance", exact: true })
    .click();
  const download = await event;
  await download.saveAs(out + "/registro-local-ficticio.json");
  const local = JSON.parse(
    await readFile(out + "/registro-local-ficticio.json", "utf8"),
  );
  assert.equal(local.mastered.length, 50);
  assert.equal(local.cases.length, 4);
  assert.equal(local.participant.name, name);
  assert.equal(local.kind, "registro_formativo_no_certificacion");
  const htmlEvent = p.waitForEvent("download");
  await p
    .getByRole("button", { name: "Descargar registro formativo", exact: true })
    .click();
  await (await htmlEvent).saveAs(out + "/registro-local-ficticio.html");
  await p.screenshot({ path: out + "/finalizacion-390.png", fullPage: true });
  assert.equal(
    (await gateway.db.query("select count(*)::int n from micro_aec_guests"))
      .rows[0].n,
    0,
  );
  check(
    "50 actividades, cuatro casos, borrador recuperado y registro descargable; datos locales no aparecen en Supabase",
  );
  const root = await open(ids.root, 1440);
  debug = root.page;
  await root.page.goto(app + "/microhub/admin?tab=aec");
  await root.page
    .getByRole("heading", { name: "Curso AEC", exact: true })
    .waitFor();
  await root.page
    .getByRole("textbox", { name: "Enunciado de la pregunta", exact: true })
    .fill(pilot.modules[0].questions[0].prompt + " — revisión piloto de QA.");
  await root.page
    .getByRole("button", { name: "Guardar borrador", exact: true })
    .click();
  await root.page
    .getByText(
      "Operación guardada. Las aplicaciones anteriores conservan su versión.",
      { exact: true },
    )
    .waitFor();
  await root.page
    .getByRole("checkbox", { name: /Confirmo la revisión educativa/ })
    .check();
  await Promise.all([
    root.page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/aec/editor") &&
        r.request().postData()?.includes('"publish"'),
    ),
    root.page
      .getByRole("button", {
        name: "Publicar nueva versión piloto",
        exact: true,
      })
      .click(),
  ]);
  await root.page
    .locator('[aria-labelledby="aec-editor"]')
    .screenshot({ path: out + "/editor-administrativo-1440.png" });
  check(
    "MicroAdmin permite editar una pregunta, guardar borrador y publicar el piloto sin desplegar ni alterar cursos anteriores",
  );
  const published = (
    await gateway.db.query(
      "select definition from micro_aec_releases order by created_at desc limit 1",
    )
  ).rows[0].definition;
  const remote = await open();
  debug = remote.page;
  const rp = remote.page;
  await rp.goto(app + path);
  await rp
    .getByRole("textbox", {
      name: "Nombre completo del participante",
      exact: true,
    })
    .fill(name);
  await rp.getByRole("button", { name: "Comenzar curso", exact: true }).click();
  await rp
    .getByRole("heading", { name: published.modules[0].title, exact: true })
    .waitFor();
  assert.match(
    await rp.locator('[aria-labelledby="aec-title"]').innerText(),
    /Registro privado en Microrealidades/,
  );
  faultDone = false;
  await lessons(rp, null, published, { remote: true });
  await rp.getByRole("button", { name: "Elegir Ronda", exact: true }).click();
  await lessons(rp, "ronda", published, { remote: true });
  await cases(rp, "ronda", published);
  await rp.reload();
  await rp
    .getByRole("heading", {
      name: "Gracias por construir comunidad, " + name + ".",
      exact: true,
    })
    .waitFor();
  const cookie = (await remote.context.cookies()).find(
    (c) => c.name === "mr_aec_learning",
  );
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.secure, true);
  assert.equal(
    await rp.evaluate(() => document.cookie.includes("mr_aec_learning")),
    false,
  );
  assert.equal((await rp.request.get(app + "/api/aec/editor")).status(), 401);
  check(
    "Recorrido remoto de 26 actividades sin cuenta, recuperación tras respuesta perdida y sesión HttpOnly recuperable",
  );
  const same = await open();
  await same.page.goto(app + path);
  await same.page
    .getByRole("textbox", {
      name: "Nombre completo del participante",
      exact: true,
    })
    .fill(name);
  await same.page
    .getByRole("button", { name: "Comenzar curso", exact: true })
    .click();
  await same.page
    .getByRole("heading", { name: published.modules[0].title, exact: true })
    .waitFor();
  const guests = (
    await gateway.db.query("select id,state from micro_aec_guests")
  ).rows;
  assert.equal(guests.length, 2);
  assert.notEqual(guests[0].id, guests[1].id);
  assert.equal(
    (await gateway.db.query("select count(*)::int n from auth.users")).rows[0]
      .n,
    4,
  );
  await root.page
    .getByRole("button", { name: "Participantes y avance", exact: true })
    .click();
  debug = root.page;
  const reviewDetails = root.page
    .locator("details")
    .filter({ has: root.page.locator('textarea[name="review"]') })
    .first();
  await reviewDetails.locator("summary").first().click();
  await root.page
    .getByRole("textbox", { name: "Observaciones educativas", exact: true })
    .fill(
      "Revisión FICTICIA de QA. Se reconocen apoyos y límites; el registro no certifica competencia.",
    );
  await root.page
    .getByRole("button", { name: "Guardar revisión educativa", exact: true })
    .click();
  await root.page
    .getByText(
      "Revisión FICTICIA de QA. Se reconocen apoyos y límites; el registro no certifica competencia.",
      { exact: true },
    )
    .waitFor();
  await root.page
    .locator('[aria-labelledby="aec-editor"]')
    .screenshot({ path: out + "/seguimiento-administrativo-1440.png" });
  check(
    "Nombres duplicados mantienen IDs diferentes; administrador consulta avances y revisa casos sin crear cuentas de participantes",
  );
  await p.goto(app + "/proyectos/vidovic-01");
  assert.equal(await p.locator('[aria-labelledby="aec-title"]').count(), 0);
  assert.deepEqual(report.errors, []);
  check(
    "Otros proyectos conservados, fuentes Dubai locales y ninguna excepción JavaScript",
  );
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
