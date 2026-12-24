import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "./ecosystem-gateway.mjs";
import { ids } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";
test("imágenes de investigación: WebP privado, límites, revisor y colaborador por versión", async () => {
  const g = await evaluationGateway(0);
  Object.assign(process.env, {
    SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
    RESEARCH_LAB_ENABLED: "true",
    RESEARCH_TOKEN_SECRET: "qa-only-research-key-not-for-production-0001",
  });
  const load = createTsLoader(),
    media = load("app/api/investigacion/media/route.ts"),
    admin = load("app/api/investigacion/admin/route.ts"),
    { emptyInstrument } = load("lib/research/schema.ts");
  await g.db.exec("update micro_research_settings set enabled=true");
  const root = (await g.session(ids.root)).access_token,
    other = (await g.session(ids.other)).access_token,
    professional = (await g.session(ids.professional)).access_token;
  const cmd = async (body, token = root) => {
    const r = await admin.POST(
      new Request("http://qa.invalid/api/investigacion/admin", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }),
    );
    assert.equal(r.status, 200, await r.clone().text());
    return r.json();
  };
  try {
    const bytes = await sharp({
        create: { width: 16, height: 16, channels: 3, background: "#25749c" },
      })
        .png()
        .toBuffer(),
      form = new FormData();
    form.set("file", new File([bytes], "ficticia.png", { type: "image/png" }));
    const uploaded = await media.POST(
      new Request("http://qa.invalid/api/investigacion/media", {
        method: "POST",
        headers: { Authorization: "Bearer " + root },
        body: form,
      }),
    );
    assert.equal(uploaded.status, 200, await uploaded.clone().text());
    const { id } = await uploaded.json();
    const get = (token, version = "") =>
      media.GET(
        new Request(
          "http://qa.invalid/api/investigacion/media?id=" +
            id +
            (version ? "&versionId=" + version : ""),
          { headers: token ? { Authorization: "Bearer " + token } : {} },
        ),
      );
    assert.equal((await get()).status, 403);
    const image = await get(root);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/webp");
    const definition = emptyInstrument("FICTICIO · Imagen de QA");
    definition.items[0] = {
      ...definition.items[0],
      type: "image",
      scoring: "none",
      imageId: id,
      imageAlt: "Cuadro azul sintético de prueba",
    };
    const created = await cmd({ action: "instrument.create", definition }),
      frozen = await cmd({
        action: "instrument.freeze",
        id: created.id,
        expected: 1,
        reason: "Comprobar el control de imágenes privadas.",
      }),
      inv = await cmd({
        action: "review.invite",
        instrumentId: created.id,
        versionId: frozen.versionId,
        userId: ids.other,
      });
    await cmd(
      { action: "review.accept", token: inv.path.split("token=")[1] },
      other,
    );
    assert.equal((await get(other)).status, 403);
    assert.equal((await get(other, frozen.versionId)).status, 200);
    assert.equal(
      (await get(other, "11111111-1111-4111-8111-111111111111")).status,
      403,
    );
    const deniedForm = new FormData();
    deniedForm.set(
      "file",
      new File([bytes], "ficticia.png", { type: "image/png" }),
    );
    assert.equal(
      (
        await media.POST(
          new Request("http://qa.invalid/api/investigacion/media", {
            method: "POST",
            headers: { Authorization: "Bearer " + other },
            body: deniedForm,
          }),
        )
      ).status,
      403,
    );
    await cmd({
      action: "access.grant",
      userId: ids.professional,
      role: "investigator",
      active: true,
    });
    await cmd({
      action: "collaborator.set",
      instrumentId: created.id,
      userId: ids.professional,
      active: true,
    });
    assert.equal((await get(professional, frozen.versionId)).status, 200);
    assert.equal(
      (
        await g.db.query(
          "select public from storage.buckets where id='microrealidades-research'",
        )
      ).rows[0].public,
      false,
    );
  } finally {
    await g.close();
  }
});
