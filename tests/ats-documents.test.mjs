import test from "node:test";
import assert from "node:assert/strict";
import { atsFixture } from "./ats-fixtures.mjs";
import { asUser } from "./ecosystem-db.mjs";

test("ATS: documentos privados, firma breve, rechazo de archivos y de accesos cruzados", async (t) => {
  const f = await atsFixture();
  const { g, documents, post, ok, req, tokens, ids, org } = f;
  try {
    const client = (
      await ok(
        await post("client.create", { name: "Cliente documental ficticio" }),
      )
    ).id;
    const clientB = (
      await ok(
        await post(
          "client.create",
          { name: "Cliente B ficticio" },
          tokens.other,
        ),
      )
    ).id;
    const upload = (
      c,
      bytes,
      type = "application/pdf",
      token = tokens.professional,
    ) => {
      const form = new FormData();
      form.set("clientId", c);
      form.set("file", new File([bytes], "expediente-ficticio.pdf", { type }));
      const base = req("/api/microtalento/documentos", null, token);
      const headers = new Headers(base.headers);
      headers.delete("content-type");
      return documents.POST(
        new Request(base.url, { method: "POST", headers, body: form }),
      );
    };
    let id;
    await t.test(
      "guarda bytes y metadatos con autorización, nunca en un bucket público",
      async () => {
        const r = await upload(client, "%PDF-1.4\nArchivo ficticio de QA");
        assert.equal(r.status, 201);
        id = (await r.json()).id;
        const row = (
          await g.db.query(
            "select d.path,b.public from micro_ats_documents d join storage.buckets b on b.id=split_part(d.path,'/',1)where d.id=$1",
            [id],
          )
        ).rows[0];
        assert.equal(row.public, false);
        assert.equal(g.objects.size, 1);
        assert.deepEqual(
          await ok(
            await documents.GET(req("/api/microtalento/documentos")),
          ).then((x) => x.map((y) => y.id)),
          [id],
        );
        assert.deepEqual(
          await ok(
            await documents.GET(
              req("/api/microtalento/documentos", null, tokens.other),
            ),
          ),
          [],
        );
      },
    );
    await t.test(
      "rechaza suplantación MIME y el cliente ajeno antes de subir bytes",
      async () => {
        assert.equal(
          (await upload(client, "<script>no es un PDF</script>")).status,
          400,
        );
        assert.equal(
          (await upload(clientB, "%PDF-1.4\nNo autorizado")).status,
          404,
        );
        assert.equal(g.objects.size, 1);
      },
    );
    await t.test(
      "solo entrega URL firmada después de autorizar el documento",
      async () => {
        assert.equal(
          (
            await documents.GET(
              req(
                "/api/microtalento/documentos?document=" + id,
                null,
                tokens.other,
              ),
            )
          ).status,
          404,
        );
        const signed = await ok(
          await documents.GET(
            req("/api/microtalento/documentos?document=" + id),
          ),
        );
        assert.equal(signed.expiresIn, 60);
        assert.ok(
          signed.url.startsWith(
            g.origin + "/storage/v1/object/sign/microtalento-ats/",
          ),
        );
        const bytes = await fetch(signed.url);
        assert.equal(bytes.status, 200);
        assert.ok((await bytes.text()).startsWith("%PDF-"));
        const credential = new URL(signed.url).searchParams.get("token");
        assert.equal(g.signedObjects.get(credential).expiresIn, 60);
        g.signedObjects.get(credential).expiresAt = 0;
        assert.equal((await fetch(signed.url)).status, 403);
      },
    );
    await t.test(
      "compartir exige acción explícita; revocar elimina el acceso del cliente",
      async () => {
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.registered, role: "client", active: true },
            tokens.root,
          ),
        );
        await ok(
          await post("member.set", {
            clientId: client,
            userId: ids.registered,
            role: "client",
            active: true,
          }),
        );
        assert.deepEqual(
          await ok(
            await documents.GET(
              req("/api/microtalento/documentos", null, tokens.registered),
            ),
          ),
          [],
        );
        await ok(
          await documents.POST(
            req("/api/microtalento/documentos", { id, shared: true }),
          ),
        );
        assert.equal(
          (
            await ok(
              await documents.GET(
                req("/api/microtalento/documentos", null, tokens.registered),
              ),
            )
          ).length,
          1,
        );
        assert.equal(
          (
            await documents.GET(
              req(
                "/api/microtalento/documentos?document=" + id,
                null,
                tokens.registered,
              ),
            )
          ).status,
          200,
        );
        assert.equal(
          (
            await documents.POST(
              req(
                "/api/microtalento/documentos",
                { id, shared: false },
                tokens.registered,
              ),
            )
          ).status,
          403,
        );
        await ok(
          await documents.POST(
            req("/api/microtalento/documentos", { id, shared: false }),
          ),
        );
        assert.equal(
          (
            await documents.GET(
              req(
                "/api/microtalento/documentos?document=" + id,
                null,
                tokens.registered,
              ),
            )
          ).status,
          404,
        );
      },
    );
    await t.test(
      "RLS impide acceso directo al almacenamiento y la bandera desactiva la API",
      async () => {
        const rows = await asUser(g.db, ids.professional, (tx) =>
          tx.query(
            "select *from storage.objects where bucket_id='microtalento-ats'",
          ),
        );
        assert.deepEqual(rows.rows, []);
        const stored = (
          await g.db.query("select count(*)::int n from micro_ats_documents")
        ).rows[0].n;
        process.env.MICROTALENTO_ATS_ENABLED = "false";
        assert.equal(
          (await documents.GET(req("/api/microtalento/documentos"))).status,
          404,
        );
        process.env.MICROTALENTO_ATS_ENABLED = "true";
        assert.equal(stored, 1);
        const foreign = new Request(
          "http://qa.invalid/api/microtalento/documentos",
          {
            method: "POST",
            headers: {
              origin: "https://otro.invalid",
              "content-type": "application/json",
              authorization: "Bearer " + tokens.professional,
              "x-microhub-workspace": org.workspace_id,
            },
            body: JSON.stringify({ id, shared: true }),
          },
        );
        assert.equal((await documents.POST(foreign)).status, 403);
      },
    );
  } finally {
    process.env.MICROTALENTO_ATS_ENABLED = "true";
    await g.close();
  }
});
