import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PublicApplication } from "@/components/ats/public";
import { atsEnabled } from "@/lib/ats/server";
import { supabaseRest } from "@/lib/supabase-rest";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!atsEnabled()) return { title: "MicroTalento", robots: { index: false } };
  try {
    const { slug } = await params;
    const job = await supabaseRest<{
      title: string;
      profile: { objective?: string };
    }>("rpc/micro_ats_public", {
      method: "POST",
      body: JSON.stringify({ p_action: "job", p_data: { slug } }),
    });
    return {
      title: job.title + " — MicroTalento",
      description: job.profile.objective?.slice(0, 180),
      openGraph: {
        title: job.title + " — MicroTalento",
        description: job.profile.objective?.slice(0, 180),
      },
    };
  } catch {
    return {
      title: "Proceso no disponible — MicroTalento",
      robots: { index: false },
    };
  }
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!atsEnabled()) notFound();
  const { slug } = await params;
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <div style={{ paddingTop: 110 }}>
        <PublicApplication slug={slug} />
      </div>
      <SiteFooter />
    </main>
  );
}
