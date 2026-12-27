import { BrainExperience } from "@/components/brain/brain-experience";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata = {
  title:
    "Cerebro 2.0 — Laboratorio interactivo de neurociencias | Microrealidades",
  description:
    "Exploración educativa abierta de anatomía 3D, conectividad documentada, neurotransmisión, neuronas, sinapsis y neurodesarrollo. Prototipo experimental, no diagnóstico.",
};

export default function BrainProjectPage() {
  return (
    <main className="inner-page brain-page">
      <SiteHeader compact />
      <BrainExperience />
      <SiteFooter />
    </main>
  );
}
