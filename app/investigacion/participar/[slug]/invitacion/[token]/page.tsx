import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { notFound } from "next/navigation";
import { researchEnabled } from "@/lib/research/server";
import { ResearchParticipant } from "@/components/research/participant";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Participación experimental — Microrealidades",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  if (!researchEnabled()) notFound();
  const p = await params;
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <ResearchParticipant slug={p.slug} invitationToken={p.token} />
      <SiteFooter />
    </main>
  );
}
