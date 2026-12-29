import test from "node:test";
import assert from "node:assert/strict";
import { createTsLoader } from "./load-typescript.mjs";
const load = createTsLoader(),
  profile = load("lib/ats/profile.ts"),
  schema = load("lib/ats/schema.ts"),
  server = load("lib/ats/server.ts"),
  records = load("lib/ats/records.ts");
test("ATS: nueve secciones, claves únicas y datos de todas las secciones conservados", () => {
  assert.equal(profile.profileSections.length, 9);
  const fields = profile.allProfileFields;
  assert.equal(new Set(fields.map((f) => f.key)).size, fields.length);
  const full = Object.fromEntries(
    fields.map((f) => [
      f.key,
      f.type === "list"
        ? ["Evidencia ficticia A", "Evidencia ficticia B"]
        : f.type === "boolean"
          ? false
          : f.type === "number"
            ? 1
            : f.options
              ? f.options[0]
              : "Contenido ficticio de QA",
    ]),
  );
  const saved = profile.validateProfile(full, true);
  assert.deepEqual(saved, full);
  assert.deepEqual(
    profile.profileDifferences(saved, { ...saved, grossSalary: 100 }),
    [
      {
        key: "grossSalary",
        label: "Sueldo mensual bruto",
        before: 1,
        after: 100,
      },
    ],
  );
  const reversed = Object.fromEntries(Object.entries(saved).reverse());
  assert.equal(
    profile.profileSignature(saved),
    profile.profileSignature(reversed),
  );
  const pub = profile.publicationDraft(saved, {
    grossSalary: true,
    contactEmail: true,
    agreementNotes: true,
  });
  assert.equal(pub.grossSalary, 1);
  assert.equal(pub.contactEmail, undefined);
  assert.equal(pub.agreementNotes, undefined);
  assert.equal(pub.netSalary, undefined);
  assert.throws(() =>
    profile.validateProfile({ ...saved, positions: 1.5 }, true),
  );
  assert.throws(() =>
    profile.validateProfile({ ...saved, positions: 0 }, true),
  );
  assert.throws(() => profile.validateProfile({ ...saved, grossSalary: NaN }));
});
test("ATS: preguntas operativas sin puntuación ni criterios inventados y autorizaciones de referencia", () => {
  const prompts = profile.interviewQuestions({
    mustRequirements: ["Licencia verificable"],
    competencies: ["Organización"],
  });
  assert.equal(prompts.length, 2);
  assert.match(prompts[1].question, /situación, tarea, acción y resultado/);
  assert.throws(() =>
    records.validateRecord("reference", { title: "Referencia sin permiso" }),
  );
  assert.throws(() =>
    records.validateRecord("evidence", {
      title: "Criterio ficticio",
      pregnancy: "No permitido",
    }),
  );
  const d = records.validateRecord("interview", {
    title: "Entrevista ficticia",
    starSituation: "Contexto",
    starTask: "Tarea",
    starAction: "Acción",
    starResult: "Resultado",
    evidenceRating: "Evidencia parcial",
  });
  assert.equal(d.evidenceRating, "Evidencia parcial");
  assert.equal(
    records
      .recordFieldOptions("evidence", "status")
      .includes("Pendiente de verificar"),
    true,
  );
  assert.equal(
    schema.applicationSchema.safeParse({
      name: "Homónimo ficticio",
      contact: "persona@example.invalid",
      contactType: "email",
      adult: true,
      consent: false,
      requestKey: crypto.randomUUID(),
    }).success,
    false,
  );
});
test("ATS: origen público tras proxy, tokens independientes y falta de configuración falla de forma cerrada", () => {
  const request = new Request("http://localhost:3000/api/microtalento/ats", {
    headers: {
      origin: "https://micro.example.invalid",
      host: "micro.example.invalid",
      "x-forwarded-proto": "https",
    },
  });
  assert.doesNotThrow(() => server.sameOrigin(request));
  assert.throws(() =>
    server.sameOrigin(
      new Request(request.url, {
        headers: {
          origin: "https://otro.invalid",
          host: "micro.example.invalid",
          "x-forwarded-proto": "https",
        },
      }),
    ),
  );
  process.env.MICROTALENTO_ATS_TOKEN_SECRET =
    "Clave-sintetica-solo-QA-00000000000000000000000000";
  const token = server.atsToken(),
    sealed = server.sealLink(token);
  assert.equal(token.length, 43);
  assert.equal(server.openLink(sealed), token);
  assert.notEqual(sealed, server.sealLink(token));
  const key = crypto.randomUUID();
  assert.equal(
    server.privateRecovery(token, key),
    server.privateRecovery(token, key),
  );
  assert.notEqual(
    server.privateRecovery(token, key),
    server.privateRecovery(token, crypto.randomUUID()),
  );
  delete process.env.MICROTALENTO_ATS_TOKEN_SECRET;
  assert.throws(() => server.sealLink(token), /secreto/);
  assert.throws(() => server.privateRecovery(token, key), /configurar/);
});
