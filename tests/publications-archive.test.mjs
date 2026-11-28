import assert from "node:assert/strict";
import test, { after } from "node:test";
import { readFile } from "node:fs/promises";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
import { database, asUser, ids } from "./ecosystem-db.mjs";
const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({
  appType: "custom",
  configFile: false,
  root,
  resolve: { alias: { "@": root } },
  server: { middlewareMode: true, hmr: false },
});
after(() => vite.close());
const { filterPublicationArchive, publicationTerms } = await vite.ssrLoadModule(
  "/lib/blog-archive.ts",
);
const { sanitizeBlogHtml } = await vite.ssrLoadModule("/lib/blog-html.ts");

test("publications filters match accents, authors, secondary categories and tags without changing the source", () => {
  const posts = [
    {
      slug: "uno",
      title: "Psicología comunitaria",
      excerpt: "Primer texto",
      author_name: "María",
      category: "Artículo",
      categories: ["Artículo", "Psicología"],
      tags: ["familia"],
      published_at: "2026-02-01",
      created_at: "2026-02-01",
    },
    {
      slug: "dos",
      title: "Tecnología",
      excerpt: "Otra nota",
      author_name: "Luis",
      category: "Tecnología",
      categories: ["Tecnología"],
      tags: ["ideas"],
      published_at: "2026-01-01",
      created_at: "2026-01-01",
    },
  ];
  const base = { query: "", category: "", tag: "", order: "recent" };
  assert.deepEqual(
    filterPublicationArchive(posts, { ...base, query: "psicologia" }).map(
      (p) => p.slug,
    ),
    ["uno"],
  );
  assert.deepEqual(
    filterPublicationArchive(posts, {
      ...base,
      query: "maria",
      category: "Psicología",
      tag: "familia",
    }).map((p) => p.slug),
    ["uno"],
  );
  assert.deepEqual(
    filterPublicationArchive(posts, { ...base, order: "oldest" }).map(
      (p) => p.slug,
    ),
    ["dos", "uno"],
  );
  assert.deepEqual(
    filterPublicationArchive(posts, { ...base, tag: "inexistente" }),
    [],
  );
  assert.ok(publicationTerms(posts, "categories").includes("Psicología"));
  assert.equal(posts[0].slug, "uno");
});

test("imported HTML preserves article structure and removes executable markup, CSS and unsafe URLs", () => {
  const html = sanitizeBlogHtml(
    '<h1>Título</h1><table><tr><td>Dato</td></tr></table><img src="https://example.invalid/a.jpg" onerror="alert(1)"><a href="javascript&#58;alert(1)">Enlace</a><script>alert(2)</script><svg onload=alert(3)></svg><div style="position:fixed">Texto</div><iframe src="https://example.invalid"></iframe>',
  );
  assert.match(html, /<h2>Título<\/h2>/);
  assert.match(html, /<table>/);
  assert.match(html, /loading="lazy"/);
  assert.doesNotMatch(
    html,
    /<script|<svg|<iframe|onerror|onload|style=|javascript:/i,
  );
});

test("the schema package creates no articles and preserves original publications when reapplied", async () => {
  const db = await database();
  try {
    const schema = await readFile(
      new URL(
        "../supabase/setup/publicaciones/01_INSTALAR_PENDIENTES.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(schema);
    assert.equal(
      (await db.query("select count(*)::int n from blog_posts")).rows[0].n,
      0,
    );
    const post = (
      await asUser(db, ids.root, (tx) =>
        tx.query(
          "insert into blog_posts(slug,title,excerpt,body,category,categories,author_name,is_published,review_status,published_at) values('articulo-propio-qa','Artículo propio ficticio','Resumen ficticio','Texto propio ficticio','Psicología',array['Psicología'],'Microrealidades QA',true,'published',now()) returning id",
        ),
      )
    ).rows[0];
    await db.exec(schema);
    const rows = (await db.query("select id,body from blog_posts")).rows;
    assert.deepEqual(rows, [{ id: post.id, body: "Texto propio ficticio" }]);
    assert.equal(
      (
        await db.query(
          "select public from storage.buckets where id='evaluaciones-pdf'",
        )
      ).rows[0].public,
      false,
    );
  } finally {
    await db.close();
  }
});

test("optional removal targets the old copy and preserves original articles and other imports", async () => {
  const db = await database();
  try {
    const cleanup = await readFile(
      new URL(
        "../supabase/setup/publicaciones/04_RETIRAR_COPIA_ANTERIOR.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const insert =
      "insert into blog_posts(slug,title,excerpt,body,category,author_name,import_key,source_url) values($1,'Artículo ficticio','Resumen ficticio','Texto ficticio','Psicología','QA',$2,$3)";
    await db.query(insert, ["propio-qa", null, null]);
    await db.query(insert, [
      "otra-fuente-qa",
      "otra:qa",
      "https://example.invalid/article",
    ]);
    await db.query(insert, [
      "copia-antigua-qa",
      "escultista:qa",
      "https://www.escultista.org/qa",
    ]);
    await db.exec(cleanup);
    await db.exec(cleanup);
    assert.deepEqual(
      (await db.query("select slug from blog_posts order by slug")).rows.map(
        (row) => row.slug,
      ),
      ["otra-fuente-qa", "propio-qa"],
    );
  } finally {
    await db.close();
  }
});
