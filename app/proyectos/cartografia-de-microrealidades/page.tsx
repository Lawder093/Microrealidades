import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CartographyProject } from "@/components/cartography/project";
export const metadata: Metadata = {
  title: "Cartografía de Microrealidades — Prototipo experimental",
  description:
    "Exploración gratuita y local de relaciones personales, comunitarias, territoriales y materiales. Sin diagnóstico, cuenta ni transmisión de mapas.",
};
export default function CartographyPage() {
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <CartographyProject />
      <SiteFooter />
    </main>
  );
}
