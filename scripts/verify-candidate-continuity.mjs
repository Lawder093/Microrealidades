/** Solo QA local: PGlite, Auth/Storage ficticios y rúbrica sintética en modo desarrollo.
 * La compilación de producción se verifica aparte; nunca se desactiva su verificador. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import { request as proxyRequest } from "node:http";
import { createHash } from "node:crypto";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "../tests/ecosystem-gateway.mjs";
import { asUser, ids, assignAccess } from "../tests/ecosystem-db.mjs";
import {
  applyFullTestBattery,
  fullTestOrder,
} from "../tests/evaluation-browser-flow.mjs";
import { createTsLoader } from "../tests/load-typescript.mjs";
const pw = await import(
  process.env.E2E_PLAYWRIGHT_MODULE ||
    "/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright/index.mjs"
);
const root = process.env.E2E_QA_ROOT || process.cwd(),
  app = "https://127.0.0.1:4892",
  out = process.env.E2E_OUTPUT || "/private/tmp/talent-continuity-browser-qa";
await mkdir(out, { recursive: true });
const load = createTsLoader(),
  { currentAssignmentId } = load("lib/evaluacion/revisiones.ts"),
  order = fullTestOrder.map((id) =>
    currentAssignmentId(id).replace(/^clinical-/, ""),
  );
const gateway = await evaluationGateway(4881, app),
  logs = [],
  report = {
    syntheticOnly: true,
    gradingFixture: "synthetic-development-only",
    productionDataAccessed: false,
    profiles: [],
  };
report.sourceFingerprint = createHash("sha256")
  .update(
    (
      await Promise.all(
        [
          "app/api/evaluaciones/sesion/route.ts",
          "app/api/evaluaciones/avance/route.ts",
          "components/super-battery-01.tsx",
          "components/candidate-receipt.tsx",
          "components/talent-application-progress.tsx",
          "lib/candidate-progress.ts",
        ].map((file) => readFile(`${root}/${file}`, "utf8")),
      )
    ).join("\n"),
  )
  .digest("hex");
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--webpack",
    "--hostname",
    "127.0.0.1",
    "--port",
    "4893",
  ],
  {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "development",
      NEXT_PUBLIC_SUPABASE_URL: gateway.origin,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
      SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
server.stdout.on("data", (v) => logs.push(v.toString()));
server.stderr.on("data", (v) => logs.push(v.toString()));
const proxy = createServer(
  {
    key: await readFile(out + "/key.pem"),
    cert: await readFile(out + "/cert.pem"),
  },
  (req, res) => {
    const upstream = proxyRequest(
      {
        hostname: "127.0.0.1",
        port: 4893,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, "x-forwarded-proto": "https" },
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    upstream.on("error", () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  },
);
// Next dev utiliza WebSocket para completar su arranque; conservarlo en el proxy TLS de QA.
const upgradedSockets = new Set();
proxy.on("upgrade", (req, socket, head) => {
  const upstream = proxyRequest({
    hostname: "127.0.0.1",
    port: 4893,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, "x-forwarded-proto": "https" },
  });
  upstream.on("upgrade", (response, peer, peerHead) => {
    upgradedSockets.add(socket);
    upgradedSockets.add(peer);
    socket.write(
      `HTTP/1.1 ${response.statusCode} ${response.statusMessage}\r\n` +
        Object.entries(response.headers)
          .map(([k, v]) => `${k}: ${v}\r\n`)
          .join("") +
        "\r\n",
    );
    if (head.length) peer.write(head);
    if (peerHead.length) socket.write(peerHead);
    socket.pipe(peer).pipe(socket);
    socket.on("error", () => peer.destroy());
    peer.on("error", () => socket.destroy());
    socket.on("close", () => {
      upgradedSockets.delete(socket);
      peer.destroy();
    });
    peer.on("close", () => upgradedSockets.delete(peer));
  });
  upstream.on("error", () => socket.destroy());
  upstream.end();
});
await new Promise((resolve) => proxy.listen(4892, "127.0.0.1", resolve));
let browser,
  currentPage,
  currentErrors = [],
  currentRequests = [];
try {
  let ready = false;
  for (let i = 0; i < 90; i++) {
    try {
      if ((await fetch("http://127.0.0.1:4893/ingresar")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.ok(ready, "Servidor de QA no disponible");
  const command = async (action, data) =>
    (
      await asUser(gateway.db, ids.root, (tx) =>
        tx.query("select micro_admin_command($1,$2) result", [
          action,
          JSON.stringify(data),
        ]),
      )
    ).rows[0].result;
  const org = await command("organization.create", {
    name: "QA continuidad ficticia",
  });
  await command("membership.set", {
    organization_id: org.id,
    workspace_id: org.workspace_id,
    email: "professional@example.invalid",
    role: "professional",
  });
  await command("contract.create", {
    organization_id: org.id,
    kind: "trial",
    modules: ["microtalento"],
  });
  await assignAccess(gateway.db, org.workspace_id, ids.professional);
  const owner = await gateway.session(ids.professional),
    headers = {
      authorization: `Bearer ${owner.access_token}`,
      "x-microhub-workspace": org.workspace_id,
      "content-type": "application/json",
    };
  const api = async (path, body) => {
    const response = await fetch("http://127.0.0.1:4893" + path, {
      headers,
      method: body ? "POST" : "GET",
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    assert.ok(response.ok, path + " " + (await response.clone().text()));
    return response;
  };
  const { battery } = await (
    await api("/api/evaluaciones/recruiter", {
      action: "create-battery",
      name: "QA sintética ocho pruebas",
      totalMinutes: 90,
      tests: order.map((id) => ({ prueba_id: "clinical-" + id })),
    })
  ).json();
  for (const [name, engine, mobile] of [
    ["chrome-desktop", "chromium", false],
    ["chrome-mobile", "chromium", true],
    ["webkit-mobile", "webkit", true],
  ]) {
    browser = await pw[engine].launch({
      headless: true,
      timeout: 20000,
      ...(engine === "chromium"
        ? {
            executablePath:
              process.env.E2E_CHROME ||
              "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          }
        : {}),
    });
    const context = await browser.newContext({
        viewport: { width: mobile ? 390 : 1440, height: mobile ? 844 : 1000 },
        isMobile: mobile,
        hasTouch: mobile,
        ignoreHTTPSErrors: true,
        reducedMotion: "reduce",
      }),
      page = await context.newPage(),
      errors = [],
      checks = [];
    currentPage = page;
    currentErrors = errors;
    currentRequests = [];
    page.on("requestfailed", (r) =>
      currentRequests.push({
        url: r.url(),
        action: r.postDataJSON()?.action,
        failure: r.failure(),
      }),
    );
    page.on("response", (r) => {
      if (r.status() >= 400)
        currentRequests.push({
          url: r.url(),
          action: r.request().postDataJSON()?.action,
          status: r.status(),
        });
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (
        m.type() === "error" &&
        !m.text().startsWith("Failed to load resource:")
      )
        errors.push(m.text());
    });
    const { session, sharePath } = await (
      await api("/api/evaluaciones/recruiter", {
        action: "create-session",
        batteryId: battery.id,
      })
    ).json();
    await page.goto(app + `/evaluacion/${session.codigo}/gracias`);
    await page.getByRole("heading", { name: /Comprueba tu/ }).waitFor();
    await page.locator('p[role="alert"]').waitFor();
    assert.equal(
      await page.getByRole("heading", { name: /Gracias por/ }).count(),
      0,
    );
    checks.push("una URL de agradecimiento sin entrega no confirma recepción");
    const applied = await applyFullTestBattery(page, app + sharePath, {
      name: "QA sintética " + name,
      order,
      loseAckAfterCommit: true,
      screenshot: out + "/" + name + "-progreso.png",
      check: (text) => {
        checks.push(text);
        console.log(name + " OK " + text);
      },
    });
    const stored = (
      await gateway.db.query(
        "select estado,respuestas,resultados,pdf_path,pdf_hash from sesiones_evaluacion where id=$1",
        [session.id],
      )
    ).rows[0];
    assert.equal(stored.estado, "completado");
    assert.deepEqual(stored.respuestas, applied.answers);
    assert.equal(Object.keys(stored.respuestas).length, 234);
    await page
      .getByText(new RegExp("Folio " + session.codigo + " · Recibido"))
      .waitFor();
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", {
        name: "Descargar acuse de recepción",
        exact: true,
      })
      .click();
    await (await download).saveAs(out + "/" + name + "-acuse.txt");
    await page.screenshot({
      path: out + "/" + name + "-acuse.png",
      fullPage: true,
    });
    checks.push(
      "acuse real descargado; pérdida de respuesta tras commit recuperada sin duplicar entrega",
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
    );
    const empty = await browser.newContext({ ignoreHTTPSErrors: true });
    const stranger = await empty.newPage();
    await stranger.goto(app + `/evaluacion/${session.codigo}/gracias`);
    await stranger.locator('p[role="alert"]').waitFor();
    assert.equal(
      await stranger.getByRole("heading", { name: /Gracias por/ }).count(),
      0,
    );
    await empty.close();
    checks.push(
      "el acuse requiere el navegador autorizado incluso después de completar",
    );
    if (engine === "chromium" && !mobile) {
      const admin = await browser.newContext({
        ignoreHTTPSErrors: true,
        viewport: { width: 390, height: 844 },
      });
      await admin.addInitScript(
        ({ session, key }) =>
          localStorage.setItem(key, JSON.stringify(session)),
        {
          session: owner,
          key: `microrealidades:microhub:auth:${gateway.origin}`,
        },
      );
      const panel = await admin.newPage();
      currentPage = panel;
      panel.on("pageerror", (e) => errors.push(e.message));
      await panel.goto(app + "/microtalento?seccion=aplicaciones");
      await panel
        .getByPlaceholder("Código, candidatura, empresa o batería")
        .fill(session.codigo);
      await panel
        .getByRole("button", { name: "Consultar avance guardado", exact: true })
        .click();
      await panel
        .getByRole("region", {
          name: `Avance confirmado de ${session.codigo}`,
          exact: true,
        })
        .getByText("234/234 respuestas guardadas", { exact: true })
        .waitFor();
      assert.equal(
        await panel.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        ),
        false,
      );
      await panel.screenshot({
        path: out + "/seguimiento-movil.png",
        fullPage: true,
      });
      await admin.close();
      checks.push(
        "seguimiento autorizado muestra 234/234 sin respuestas ni claves",
      );
    }
    for (const fault of currentRequests) {
      assert.equal(new URL(fault.url).pathname, "/api/evaluaciones/sesion");
      if (fault.status)
        assert.ok(
          fault.status === 403 && ["check", "receipt"].includes(fault.action),
          JSON.stringify(fault),
        );
      else
        assert.ok(
          (fault.failure?.errorText ===
            (engine === "webkit"
              ? "Blocked by Web Inspector"
              : "net::ERR_FAILED") &&
            fault.action === "complete") ||
            (fault.failure?.errorText ===
              (engine === "webkit" ? "cancelled" : "net::ERR_ABORTED") &&
              ["progress", "check", "receipt", "security-event"].includes(
                fault.action,
              )),
          JSON.stringify(fault),
        );
    }
    assert.equal(
      currentRequests.filter(
        (fault) => fault.action === "complete" && fault.failure,
      ).length,
      1,
    );
    assert.deepEqual(errors, []);
    report.profiles.push({
      name,
      status: "passed",
      checks,
      errors,
      expectedFaults: currentRequests,
    });
    await browser.close();
    browser = null;
  }
  report.pass = true;
} catch (e) {
  report.pass = false;
  report.error = e.stack;
  report.runtimeErrors = currentErrors;
  report.requests = currentRequests;
  if (currentPage) {
    await currentPage
      .screenshot({ path: out + "/failure.png", fullPage: true })
      .catch(() => {});
    report.pageText = await currentPage
      .locator("body")
      .innerText()
      .catch(() => "");
    report.hydration = await currentPage
      .evaluate(() => ({
        ready: document.readyState,
        next: typeof window.next,
        nextQueue: window.__next_f?.length,
        webpack: typeof window.webpackChunk_N_E,
        scripts: [...document.scripts].map((s) => ({
          src: s.src,
          type: s.type,
          async: s.async,
          content: s.src ? null : s.textContent?.slice(0, 200),
        })),
        resources: performance
          .getEntriesByType("resource")
          .map((r) => ({ name: r.name, duration: r.duration })),
      }))
      .catch(() => null);
  }
  if (browser) {
    const control = await browser.newPage();
    await control.goto("http://127.0.0.1:4893/evaluacion/IB-0001/gracias");
    await control
      .locator('p[role="alert"]')
      .waitFor({ timeout: 10000 })
      .catch(() => {});
    report.httpControl = await control.locator("body").innerText();
  }
  throw e;
} finally {
  if (browser) await browser.close();
  await writeFile(out + "/report.json", JSON.stringify(report, null, 2));
  await writeFile(out + "/server.log", logs.join(""));
  server.kill("SIGTERM");
  for (const socket of upgradedSockets) socket.destroy();
  await new Promise((resolve) => proxy.close(resolve));
  await gateway.close();
}
