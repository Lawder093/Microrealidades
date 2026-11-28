import { PublicationEditor } from "@/components/publication-editor";
import { PublicationBrowser } from "@/components/publication-browser";
import { PublicationCards } from "@/components/publication-cards";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import Link from "next/link";
import { publicBlogArchive } from "@/lib/blog-repository";
import type { BlogSummary } from "@/lib/blog";
import type { PublicationOrder } from "@/lib/blog-archive";

export const metadata = {
  title: "Publicaciones — Microrealidades",
  description:
    "Historias, ideas y conversaciones para pensar las realidades que habitamos.",
};
export const dynamic = "force-dynamic";
export default async function PublicationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    categoria?: string;
    etiqueta?: string;
    orden?: string;
  }>;
}) {
  const params = await searchParams;
  let posts: BlogSummary[] = [];
  let unavailable = false;
  try {
    posts = await publicBlogArchive();
  } catch {
    unavailable = true;
  }
  const featured = posts.filter((post) => post.featured).slice(0, 3);
  const initial = {
    query: typeof params.q === "string" ? params.q.slice(0, 80) : "",
    category:
      typeof params.categoria === "string" ? params.categoria.slice(0, 80) : "",
    tag:
      typeof params.etiqueta === "string" ? params.etiqueta.slice(0, 60) : "",
    order: (["recent", "oldest", "title"].includes(params.orden ?? "")
      ? params.orden
      : "recent") as PublicationOrder,
  };
  return (
    <main className="inner-page publications-page">
      <SiteHeader compact />
      <section className="page-intro" aria-labelledby="publications-title">
        <p className="section-label">[ 03 ] &nbsp; Publicaciones</p>
        <h1 id="publications-title">
          Pensar en
          <br />
          <em>voz alta.</em>
        </h1>
        <p>
          Un espacio editorial para compartir notas de campo, conversaciones y
          herramientas que acompañen otros procesos.
        </p>
      </section>
      {featured.length > 0 && (
        <section
          className="publication-section publication-featured"
          aria-label="Artículos destacados"
        >
          <div className="publication-list">
            <p className="section-label">Destacados</p>
            <div className="publication-archive-grid">
              <PublicationCards posts={featured} />
            </div>
          </div>
        </section>
      )}
      <section
        id="archivo-editorial"
        className="publication-section"
        aria-label="Archivo de publicaciones"
      >
        <div className="publication-list">
          <div className="publication-archive-heading">
            <h2>
              El archivo <em>compartido.</em>
            </h2>
            <Link
              prefetch={false}
              className="section-link"
              href="/publicaciones/gestor"
            >
              Gestor editorial ↗
            </Link>
          </div>
          {unavailable ? (
            <p className="blog-empty" role="status">
              El archivo editorial todavía no está disponible. Estamos
              preparando las publicaciones; vuelve a intentarlo más tarde.
            </p>
          ) : (
            <PublicationBrowser
              key={JSON.stringify(initial)}
              posts={posts}
              initial={initial}
            />
          )}
        </div>
      </section>
      <PublicationEditor />
      <SiteFooter />
    </main>
  );
}
