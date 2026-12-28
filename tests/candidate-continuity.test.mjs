import assert from "node:assert/strict";
import test from "node:test";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "./ecosystem-gateway.mjs";
import { asUser, ids, assignAccess } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";

test("el avance describe respuestas válidas y restaura el servidor sin aceptar claves ajenas", () => {
  const load = createTsLoader();
  const { candidateProgress, restoreCandidateDraft, isCandidateReceipt } = load(
    "lib/candidate-progress.ts",
  );
  const { getBatteryItems } = load("lib/psychometric-battery-public.ts");
  const items = getBatteryItems([
    "clinical-personalidad_trabajo",
    "clinical-cleaver_disc",
  ]);
  const id = items[0].id;
  const restored = restoreCandidateDraft(
    items,
    { [id]: 1, unrelated: 4 },
    { [id]: 4 },
  );
  assert.equal(restored[id], 4);
  assert.equal(restored.unrelated, undefined);
  const stats = candidateProgress(items, {
    [id]: 4,
    [items[1].id]: 99,
    unrelated: 4,
  });
  assert.equal(stats.answered, 1);
  assert.equal(stats.totalTests, 2);
  assert.equal(stats.completedTests, 0);
  assert.equal(
    isCandidateReceipt({ code: "IB-QA", completedAt: "2026-12-28T12:00:00Z" }),
    true,
  );
  assert.equal(
    isCandidateReceipt({ code: "IB-QA", completedAt: "inventado" }),
    false,
  );
});

test("continuidad real de API: avance privado, acuse, reintento y fallo de PDF", async (t) => {
  const gateway = await evaluationGateway(0);
  Object.assign(process.env, {
    SUPABASE_URL: gateway.origin,
    NEXT_PUBLIC_SUPABASE_URL: gateway.origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
  });
  const load = createTsLoader(),
    recruiter = load("app/api/evaluaciones/recruiter/route.ts"),
    candidate = load("app/api/evaluaciones/sesion/route.ts"),
    progress = load("app/api/evaluaciones/avance/route.ts"),
    pdf = load("app/api/evaluaciones/pdf/route.ts");
  const command = async (action, data) =>
    (
      await asUser(gateway.db, ids.root, (tx) =>
        tx.query("select micro_admin_command($1,$2) result", [
          action,
          JSON.stringify(data),
        ]),
      )
    ).rows[0].result;
  let org;
  const token = (await gateway.session(ids.professional)).access_token,
    other = (await gateway.session(ids.other)).access_token;
  const req = (
    body,
    cookie = "",
    auth = token,
    path = "",
    space = org.workspace_id,
  ) =>
    new Request("http://qa.invalid/api" + path, {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${auth}`,
        "x-microhub-workspace": space,
        cookie,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const order = [
    "cleaver_disc",
    "dieciseis_factores",
    "personalidad_trabajo",
    "etica_profesionalismo_v2",
    "habilidades_conocimientos_v2",
    "relacion_terapeutica_v2",
    "conocimientos_autismo_v2",
    "liderazgo_coordinacion_v2",
  ];
  let session, started, cookie, access, battery;
  const answer = (i) => (i.type === "likert" ? 3 : i.options[0].value);
  try {
    org = await command("organization.create", {
      name: "QA ficticia continuidad",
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
    const created = await recruiter.POST(
      req({
        action: "create-battery",
        name: "Batería ficticia continuidad",
        totalMinutes: 90,
        tests: order.map((id) => ({ prueba_id: "clinical-" + id })),
      }),
    );
    assert.equal(created.status, 200, await created.clone().text());
    battery = (await created.json()).battery;
    session = (
      await (
        await recruiter.POST(
          req({ action: "create-session", batteryId: battery.id }),
        )
      ).json()
    ).session;
    access = {
      code: session.codigo,
      accessToken: session.access_token,
      sessionId: session.id,
    };
    const start = await candidate.POST(
      req({
        action: "start",
        ...access,
        name: "QA sintética continuidad",
        age: 30,
      }),
    );
    assert.equal(start.status, 200);
    started = await start.json();
    cookie = start.headers.get("set-cookie").split(";")[0];
    await t.test(
      "24 respuestas del primer bloque no se confunden con ocho pruebas entregadas",
      async () => {
        const responses = Object.fromEntries(
          started.items
            .filter((i) => i.sourceTestId === "cleaver_disc")
            .map((i) => [i.id, answer(i)]),
        );
        assert.equal(Object.keys(responses).length, 24);
        const save = await candidate.POST(
          req(
            { action: "progress", ...access, responses, draftRevision: 0 },
            cookie,
          ),
        );
        assert.equal(save.status, 200, await save.clone().text());
        const result = await progress.GET(
          req(null, "", token, "?sessionId=" + session.id),
        );
        assert.equal(result.status, 200, await result.clone().text());
        const data = await result.json();
        assert.equal(data.answered, 24);
        assert.equal(data.total, 234);
        assert.equal(data.completedTests, 1);
        assert.equal(data.totalTests, 8);
        assert.equal(data.reportStatus, "not_submitted");
        assert.ok(data.lastSavedAt);
        assert.equal(data.responses, undefined);
        assert.equal(data.access_token, undefined);
        assert.equal(data.reanudacion_token, undefined);
        assert.equal(data.results, undefined);
        assert.match(result.headers.get("cache-control"), /private, no-store/);
      },
    );
    await t.test(
      "el avance requiere sesión, módulo, espacio y visibilidad de la fila",
      async () => {
        assert.equal(
          (
            await progress.GET(
              new Request(`http://qa.invalid/api?sessionId=${session.id}`),
            )
          ).status,
          401,
        );
        assert.notEqual(
          (await progress.GET(req(null, "", other, "?sessionId=" + session.id)))
            .status,
          200,
        );
        assert.equal(
          (await progress.GET(req(null, "", token, "?sessionId=invalid")))
            .status,
          400,
        );
        const foreign = await command("organization.create", {
          name: "QA otro espacio",
        });
        assert.notEqual(
          (
            await progress.GET(
              req(
                null,
                "",
                token,
                "?sessionId=" + session.id,
                foreign.workspace_id,
              ),
            )
          ).status,
          200,
        );
      },
    );
    await t.test(
      "el acuse no confirma borradores ni visitantes con solo un folio",
      async () => {
        const receipt = await candidate.POST(
          req({ action: "receipt", ...access }, cookie),
        );
        assert.equal(receipt.status, 409);
        assert.equal((await receipt.json()).received, false);
        assert.equal(
          (
            await candidate.POST(
              req({ action: "receipt", code: session.codigo }),
            )
          ).status,
          403,
        );
      },
    );
    await t.test(
      "repetir un checkpoint cuyo acuse se perdió no duplica revisiones ni borra respuestas",
      async () => {
        const before = (
          await gateway.db.query(
            "select * from micro_candidate_drafts where session_id=$1",
            [session.id],
          )
        ).rows[0];
        const retry = await candidate.POST(
          req(
            {
              action: "progress",
              ...access,
              responses: before.responses,
              draftRevision: 0,
            },
            cookie,
          ),
        );
        assert.equal(retry.status, 200, await retry.clone().text());
        assert.equal((await retry.json()).draftRevision, before.revision);
        assert.deepEqual(
          (
            await gateway.db.query(
              "select * from micro_candidate_drafts where session_id=$1",
              [session.id],
            )
          ).rows[0],
          before,
        );
      },
    );
    await t.test(
      "el servidor no sobrescribe un avance reciente con una revisión anterior",
      async () => {
        const conflict = await candidate.POST(
          req(
            { action: "progress", ...access, responses: {}, draftRevision: 0 },
            cookie,
          ),
        );
        assert.equal(conflict.status, 409);
        const draft = (
          await gateway.db.query(
            "select responses from micro_candidate_drafts where session_id=$1",
            [session.id],
          )
        ).rows[0];
        assert.equal(Object.keys(draft.responses).length, 24);
      },
    );
    await t.test(
      "una entrega completa permanece confirmada cuando Storage falla",
      async () => {
        const nativeFetch = globalThis.fetch;
        globalThis.fetch = async (input, init) => {
          const url = new URL(typeof input === "string" ? input : input.url);
          if (
            url.origin === gateway.origin &&
            url.pathname.startsWith("/storage/v1/object/") &&
            init?.method === "POST"
          )
            return Response.json({ error: "Fallo sintético" }, { status: 503 });
          return nativeFetch(input, init);
        };
        try {
          const complete = await candidate.POST(
            req(
              {
                action: "complete",
                ...access,
                responses: Object.fromEntries(
                  started.items.map((i) => [i.id, answer(i)]),
                ),
              },
              cookie,
            ),
          );
          assert.equal(complete.status, 200, await complete.clone().text());
          const data = await complete.json();
          assert.equal(data.received, true);
          assert.equal(data.receipt.code, session.codigo);
          assert.equal(data.reportStatus, "on_request");
          const stored = (
            await gateway.db.query(
              "select estado,respuestas,resultados,pdf_path,pdf_hash from sesiones_evaluacion where id=$1",
              [session.id],
            )
          ).rows[0];
          assert.equal(stored.estado, "completado");
          assert.equal(Object.keys(stored.respuestas).length, 234);
          assert.ok(stored.resultados);
          assert.equal(stored.pdf_path, null);
          assert.equal(stored.pdf_hash, null);
        } finally {
          globalThis.fetch = nativeFetch;
        }
      },
    );
    await t.test(
      "el seguimiento final cuenta las 234 respuestas canónicas sin confundirlas con opciones opacas",
      async () => {
        const response = await progress.GET(
          req(null, "", token, "?sessionId=" + session.id),
        );
        assert.equal(response.status, 200);
        const data = await response.json();
        assert.equal(data.answered, 234);
        assert.equal(data.completedTests, 8);
        assert.equal(data.total, 234);
        assert.equal(data.reportStatus, "on_request");
      },
    );
    await t.test(
      "el PDF se reconstruye desde los resultados sin alterar el histórico",
      async () => {
        const before = (
          await gateway.db.query(
            "select * from sesiones_evaluacion where id=$1",
            [session.id],
          )
        ).rows[0];
        const response = await pdf.GET(
          req(null, "", token, "?sessionId=" + session.id),
        );
        assert.equal(response.status, 200, await response.clone().text());
        assert.equal(
          Buffer.from(await response.arrayBuffer())
            .subarray(0, 5)
            .toString(),
          "%PDF-",
        );
        assert.deepEqual(
          (
            await gateway.db.query(
              "select * from sesiones_evaluacion where id=$1",
              [session.id],
            )
          ).rows[0],
          before,
        );
      },
    );
    await t.test(
      "reintentar un envío recibido devuelve el mismo acuse y no permite reutilizarlo",
      async () => {
        const before = (
          await gateway.db.query(
            "select * from sesiones_evaluacion where id=$1",
            [session.id],
          )
        ).rows[0];
        const again = await candidate.POST(
          req(
            {
              action: "complete",
              ...access,
              responses: { [started.items[0].id]: "D" },
            },
            cookie,
          ),
        );
        assert.equal(again.status, 200);
        assert.equal((await again.json()).alreadyReceived, true);
        const receipt = await candidate.POST(
          req({ action: "receipt", ...access }, cookie),
        );
        assert.equal(receipt.status, 200);
        assert.ok((await receipt.json()).receipt.completedAt);
        assert.equal(
          (
            await candidate.POST(
              req({ action: "receipt", ...access }, "sb01_resume_invalid=bad"),
            )
          ).status,
          403,
        );
        assert.notEqual(
          (
            await candidate.POST(
              req({
                action: "start",
                ...access,
                name: "Otra identidad",
                age: 31,
              }),
            )
          ).status,
          200,
        );
        assert.deepEqual(
          (
            await gateway.db.query(
              "select * from sesiones_evaluacion where id=$1",
              [session.id],
            )
          ).rows[0],
          before,
        );
      },
    );
  } finally {
    await gateway.close();
  }
});
