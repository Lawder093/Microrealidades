import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CartographyDocumentation } from "@/components/cartography/documentation";
export const metadata = {
  title: "Cartografía — Documentación experimental | Microrealidades",
  description:
    "Objetivos, marco teórico, bibliografía comentada, metodología, privacidad, limitaciones y desarrollo del prototipo v0.1.",
};
export default function CartographyDocsPage() {
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <CartographyDocumentation />
      <SiteFooter />
    </main>
  );
}
