import type { BlogSummary } from "@/lib/blog";

export type PublicationOrder = "recent" | "oldest" | "title";
export type PublicationFilters = {
  query: string;
  category: string;
  tag: string;
  order: PublicationOrder;
};
const normalize = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
export function publicationTerms(
  posts: BlogSummary[],
  field: "categories" | "tags",
): string[] {
  return [
    ...new Set(
      posts
        .flatMap((post) =>
          field === "categories"
            ? post.categories?.length
              ? post.categories
              : [post.category]
            : post.tags,
        )
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "es"));
}
export function filterPublicationArchive(
  posts: BlogSummary[],
  filters: PublicationFilters,
): BlogSummary[] {
  const query = normalize(filters.query.trim());
  return posts
    .filter((post) => {
      const categories = post.categories?.length
        ? post.categories
        : [post.category];
      const text = [
        post.title,
        post.excerpt,
        post.author_name,
        ...categories,
        ...post.tags,
      ].join(" ");
      return (
        (!query || normalize(text).includes(query)) &&
        (!filters.category || categories.includes(filters.category)) &&
        (!filters.tag || post.tags.includes(filters.tag))
      );
    })
    .sort((a, b) => {
      if (filters.order === "title")
        return a.title.localeCompare(b.title, "es");
      const difference =
        Date.parse(b.published_at ?? b.created_at) -
        Date.parse(a.published_at ?? a.created_at);
      return (
        (filters.order === "oldest" ? -difference : difference) ||
        a.slug.localeCompare(b.slug)
      );
    });
}
