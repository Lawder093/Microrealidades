import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { CandidateReceiptView } from "@/components/candidate-receipt";

export const metadata = {
  title: "Gracias — Microtalento",
  description: "Confirmación de recepción de la evaluación.",
};

export default async function EvaluationThanksPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  return (
    <main className="inner-page psychometric-page">
      <SiteHeader compact />
      <CandidateReceiptView code={codigo.trim().toUpperCase()} />
      <SiteFooter />
    </main>
  );
}
