import Link from "next/link";
import { blogCoverUrl, blogDate, type BlogSummary } from "@/lib/blog";

export function PublicationCards({
  posts,
  offset = 0,
}: {
  posts: BlogSummary[];
  offset?: number;
}) {
  return posts.map((post, index) => (
    <Link
      prefetch={false}
      href={`/publicaciones/${post.slug}`}
      className={`publication-card publication-card--story ${post.color}`}
      key={post.id}
    >
      {blogCoverUrl(post) ? (
        // eslint-disable-next-line @next/next/no-img-element -- imágenes públicas importadas o ruta propia autorizada.
        <img
          className="publication-card-cover"
          src={blogCoverUrl(post)!}
          alt=""
          loading="lazy"
          decoding="async"
        />
      ) : (
        <div
          className="publication-card-cover publication-card-cover--empty"
          aria-hidden="true"
        >
          <span>
            Micro
            <br />
            realidades.
          </span>
        </div>
      )}
      <div className="publication-card-content">
        <div className="publication-meta">
          <span>{String(offset + index + 1).padStart(2, "0")}</span>
          <span>{post.category}</span>
        </div>
        <h2>{post.title}</h2>
        <p>{post.excerpt}</p>
        <small>{blogDate(post.published_at)}</small>
        <span className="publication-card-read">Leer publicación ↗</span>
      </div>
    </Link>
  ));
}
