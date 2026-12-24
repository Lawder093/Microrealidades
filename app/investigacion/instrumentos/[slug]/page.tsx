import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { notFound } from "next/navigation";
import { researchEnabled } from "@/lib/research/server";
import Link from "next/link";
import { supabaseRest } from "@/lib/supabase-rest";
import styles from "@/components/research/research.module.css";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Instrumento experimental — Microrealidades",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!researchEnabled()) notFound();
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,200}$/.test(slug)) notFound();
  let result: {
    summary?: {
      name: string;
      description: string;
      authors: string;
      area: string;
      objective: string;
      population: string;
      limitations: string;
      references: string[];
      version: number;
    };
  } = {};
  try {
    result = await supabaseRest("rpc/micro_research_public_links", {
      method: "POST",
      body: JSON.stringify({ p_post: null, p_slug: slug }),
    });
  } catch {
    notFound();
  }
  const s = result.summary;
  if (!s) notFound();
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <section className={styles.root}>
        <p className={styles.label}>
          Publicación controlada · Instrumento experimental
        </p>
        <h1>{s.name}</h1>
        <p>
          Versión {s.version} · {s.area}
        </p>
        <p>{s.description}</p>
        <h2>Autoría</h2>
        <p>{s.authors}</p>
        <h2>Objetivo y población</h2>
        <p>{s.objective}</p>
        <p>{s.population}</p>
        <h2>Limitaciones</h2>
        <p>{s.limitations}</p>
        <p className={styles.notice}>
          Esta ficha no declara que el instrumento esté validado. La adecuación
          de sus interpretaciones y usos requiere evidencia específica.
        </p>
        <h2>Referencias declaradas por el equipo</h2>
        <ul>
          {s.references.map((ref, j) => (
            <li key={j}>{ref}</li>
          ))}
        </ul>
        <Link href="/publicaciones">Volver a Publicaciones</Link>
      </section>
      <SiteFooter />
    </main>
  );
}
