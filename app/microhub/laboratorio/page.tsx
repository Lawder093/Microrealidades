import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { notFound } from "next/navigation";
import { researchEnabled } from "@/lib/research/server";
import { ResearchWorkbench } from "@/components/research/workbench";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Laboratorio Psicométrico — Microrealidades",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  if (!researchEnabled()) notFound();
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <ResearchWorkbench />
      <SiteFooter />
    </main>
  );
}
