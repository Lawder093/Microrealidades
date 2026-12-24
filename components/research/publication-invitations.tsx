import Link from "next/link";
import { supabaseRest } from "@/lib/supabase-rest";
import { researchEnabled } from "@/lib/research/server";
export async function ResearchPublicationInvitations({
  postId,
}: {
  postId: string;
}) {
  if (!researchEnabled()) return null;
  let links: Array<{
    name: string;
    slug: string;
    objective: string;
    synthetic: boolean;
  }>;
  try {
    links = await supabaseRest("rpc/micro_research_public_links", {
      method: "POST",
      body: JSON.stringify({ p_post: postId, p_slug: null }),
    });
  } catch {
    return null;
  }
  if (!links.length) return null;
  return (
    <aside
      className="hub-section-heading"
      aria-label="Participación voluntaria en investigación"
    >
      <h2>
        Participa en <em>investigación.</em>
      </h2>
      <p>
        Instrumentos experimentales para personas adultas. Su inclusión en una
        publicación no acredita validez ni utilidad diagnóstica.
      </p>
      {links.map((link) => (
        <div key={link.slug}>
          <h3>{link.name}</h3>
          <p>{link.objective}</p>
          {link.synthetic && (
            <p>Sesión demostrativa: únicamente datos sintéticos.</p>
          )}
          <Link
            className="section-link"
            href={"/investigacion/participar/" + link.slug}
          >
            Conocer el pilotaje y su consentimiento ↗
          </Link>
        </div>
      ))}
    </aside>
  );
}
