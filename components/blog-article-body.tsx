import { sanitizeBlogHtml } from "@/lib/blog-html";
import { blogParagraphs } from "@/lib/blog";

export function BlogArticleBody({
  body,
  format = "text",
}: {
  body: string;
  format?: "text" | "html";
}) {
  if (format === "html")
    return (
      <div
        className="publication-preview-body blog-article-body blog-rich-body"
        dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(body) }}
      />
    );
  return (
    <div className="publication-preview-body blog-article-body">
      {blogParagraphs(body).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  );
}
