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

test("the complete SQL package is repeatable, imports 312 articles and never overwrites an edited or withdrawn article", async () => {
  const db = await database();
  try {
    const before = (await db.query("select count(*)::int n from baterias"))
      .rows[0].n;
    const schema = await readFile(
      new URL(
        "../supabase/setup/publicaciones/01_INSTALAR_PENDIENTES.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const seed = await readFile(
      new URL(
        "../supabase/setup/publicaciones/03_IMPORTAR_312_PUBLICACIONES.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(schema);
    await db.exec(schema);
    await db.exec(seed);
    const row = (
      await db.query(
        "select id from blog_posts where import_key like 'escultista:%' order by slug limit 1",
      )
    ).rows[0];
    await asUser(db, ids.root, (tx) =>
      tx.query(
        "update blog_posts set body='Edición ficticia preservada',is_published=false,review_status='withdrawn',published_at=null where id=$1",
        [row.id],
      ),
    );
    await db.exec(seed);
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from blog_posts where import_key like 'escultista:%'",
        )
      ).rows[0].n,
      312,
    );
    assert.equal(
      (
        await db.query("select body,is_published from blog_posts where id=$1", [
          row.id,
        ])
      ).rows[0].body,
      "Edición ficticia preservada",
    );
    assert.equal(
      (
        await db.query("select is_published from blog_posts where id=$1", [
          row.id,
        ])
      ).rows[0].is_published,
      false,
    );
    await db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      assert.equal(
        (
          await tx.query(
            "select id,categories,cover_image_url,body_format from blog_posts",
          )
        ).rows.length,
        311,
      );
    });
    assert.equal(
      (await db.query("select count(*)::int n from baterias")).rows[0].n,
      before,
    );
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
