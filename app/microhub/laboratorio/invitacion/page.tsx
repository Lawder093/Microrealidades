import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { researchEnabled } from "@/lib/research/server";
import { ResearchReviewerInvitation } from "@/components/research/reviewer-invitation";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Invitación de revisión — Microrealidades",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  if (!researchEnabled()) notFound();
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <Suspense fallback={<p>Cargando invitación…</p>}>
        <ResearchReviewerInvitation />
      </Suspense>
      <SiteFooter />
    </main>
  );
}
