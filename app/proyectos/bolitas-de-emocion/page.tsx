import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { EmotionGame } from "@/components/emotions/emotion-game";

export const metadata: Metadata = {
  title: "Bolitas de emoción — Microrealidades",
  description:
    "Descubre, reconoce y expresa tus emociones. Un minijuego psicoeducativo gratuito para compartir durante la infancia, acompañado por educadores.",
};
export default function EmotionProjectPage() {
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <EmotionGame />
      <SiteFooter />
    </main>
  );
}
