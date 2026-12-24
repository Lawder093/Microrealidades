import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Suspense } from "react";
import { ResearchPrivacy } from "@/components/research/privacy";
export const metadata = {
  title: "Participación y derechos — Microrealidades",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <Suspense fallback={<p>Cargando herramientas de privacidad…</p>}>
        <ResearchPrivacy />
      </Suspense>
      <SiteFooter />
    </main>
  );
}
