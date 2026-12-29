import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PublicVacancies } from "@/components/ats/public";
import { atsEnabled } from "@/lib/ats/server";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Vacantes — MicroTalento",
  description: "Consulta las posiciones publicadas y vigentes de MicroTalento.",
};
export default function Page() {
  if (!atsEnabled()) notFound();
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <div style={{ paddingTop: 110 }}>
        <PublicVacancies />
      </div>
      <SiteFooter />
    </main>
  );
}
