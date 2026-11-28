"use client";

import { useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { PublicationCards } from "@/components/publication-cards";
import { type BlogSummary } from "@/lib/blog";
import {
  filterPublicationArchive,
  publicationTerms,
  type PublicationFilters,
  type PublicationOrder,
} from "@/lib/blog-archive";

const BATCH = 12;
const emptyFilters: PublicationFilters = {
  query: "",
  category: "",
  tag: "",
  order: "recent",
};

/** Explorador de Escultista adaptado a los tokens de Microrealidades. Recibe solo resúmenes públicos. */
export function PublicationBrowser({
  posts,
  initial = emptyFilters,
}: {
  posts: BlogSummary[];
  initial?: PublicationFilters;
}) {
  const searchParams = useSearchParams();
  const filters = useMemo<PublicationFilters>(
    () => ({
      query: searchParams.get("q")?.slice(0, 80) ?? "",
      category: searchParams.get("categoria")?.slice(0, 80) ?? "",
      tag: searchParams.get("etiqueta")?.slice(0, 60) ?? "",
      order: (["recent", "oldest", "title"].includes(
        searchParams.get("orden") ?? "",
      )
        ? searchParams.get("orden")
        : "recent") as PublicationOrder,
    }),
    [searchParams],
  );
  const [visible, setVisible] = useState(BATCH);
  const sentinel = useRef<HTMLDivElement>(null);
  const deferred = useDeferredValue(filters);
  const filtered = useMemo(
    () => filterPublicationArchive(posts, deferred),
    [posts, deferred],
  );
  const categories = useMemo(
    () => publicationTerms(posts, "categories"),
    [posts],
  );
  const tags = useMemo(() => publicationTerms(posts, "tags"), [posts]);
  const hasMore = visible < filtered.length;
  function change(next: Partial<PublicationFilters>) {
    const updated = { ...filters, ...next };
    const params = new URLSearchParams();
    if (updated.query) params.set("q", updated.query);
    if (updated.category) params.set("categoria", updated.category);
    if (updated.tag) params.set("etiqueta", updated.tag);
    if (updated.order !== "recent") params.set("orden", updated.order);
    // La API de History de Next sincroniza useSearchParams y conserva filtros al volver de un artículo.
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${params.size ? `?${params}` : ""}${window.location.hash}`,
    );
    setVisible(BATCH);
  }
  useEffect(() => {
    const target = sentinel.current;
    if (!hasMore || !target || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting))
          setVisible((current) => Math.min(current + BATCH, filtered.length));
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [filtered.length, hasMore, visible]);
  const active =
    filters.query ||
    filters.category ||
    filters.tag ||
    filters.order !== "recent";
  return (
    <div className="publication-browser">
      <div className="publication-browser-glass">
        <p className="section-label">Explora las publicaciones</p>
        <div className="publication-browser-controls">
          <label>
            Buscar
            <input
              type="search"
              value={filters.query}
              maxLength={80}
              placeholder="Título, autor o palabra clave"
              onChange={(event) => change({ query: event.target.value })}
            />
          </label>
          <label>
            Categoría
            <select
              value={filters.category}
              onChange={(event) => change({ category: event.target.value })}
            >
              <option value="">Todas</option>
              {[
                ...new Set(
                  [
                    "Psicología",
                    "Tecnología",
                    "Comunalidad",
                    ...categories,
                    initial.category,
                  ].filter(Boolean),
                ),
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Etiqueta
            <select
              value={filters.tag}
              onChange={(event) => change({ tag: event.target.value })}
            >
              <option value="">Todas</option>
              {[...new Set([...tags, initial.tag].filter(Boolean))].map(
                (value) => (
                  <option key={value}>{value}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Ordenar
            <select
              value={filters.order}
              onChange={(event) =>
                change({ order: event.target.value as PublicationOrder })
              }
            >
              <option value="recent">Más recientes</option>
              <option value="oldest">Más antiguas</option>
              <option value="title">Título A–Z</option>
            </select>
          </label>
        </div>
      </div>
      <div className="publication-browser-summary">
        <p role="status">
          Mostrando {Math.min(visible, filtered.length)} de {filtered.length}{" "}
          {filtered.length === 1 ? "publicación" : "publicaciones"}
        </p>
        {active && (
          <button
            className="section-link"
            onClick={() => {
              change(emptyFilters);
              setVisible(BATCH);
            }}
          >
            Limpiar filtros ↗
          </button>
        )}
      </div>
      {filtered.length ? (
        <div
          className="publication-archive-grid"
          aria-busy={filters !== deferred}
        >
          <PublicationCards posts={filtered.slice(0, visible)} />
        </div>
      ) : (
        <div className="blog-empty">
          <h2>
            {posts.length
              ? "No encontramos esa publicación."
              : "Las próximas historias empiezan aquí."}
          </h2>
          <p>
            {posts.length
              ? "Prueba con otra palabra o limpia los filtros."
              : "El archivo está listo para recibir las primeras entradas."}
          </p>
          {posts.length > 0 && (
            <button
              className="section-link"
              onClick={() => {
                change(emptyFilters);
                setVisible(BATCH);
              }}
            >
              Limpiar filtros ↗
            </button>
          )}
        </div>
      )}
      {hasMore && (
        <div ref={sentinel} className="publication-load-more">
          <button
            className="section-link"
            onClick={() =>
              setVisible((current) =>
                Math.min(current + BATCH, filtered.length),
              )
            }
          >
            Cargar más publicaciones ↗
          </button>
        </div>
      )}
    </div>
  );
}
