import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GenogramProject } from "@/components/genogram/project";

export const metadata: Metadata = {
  title: "Genograma — Microrealidades",
  description:
    "Comprender nuestra historia, reconocer nuestros vínculos. Una herramienta pública y gratuita para construir genogramas familiares, con datos únicamente en tu navegador.",
};
export default function GenogramPage() {
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <GenogramProject />
      <SiteFooter />
    </main>
  );
}
