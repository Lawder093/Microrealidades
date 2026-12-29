import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PublicApplication } from "@/components/ats/public";
import { atsEnabled } from "@/lib/ats/server";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Postulación — MicroTalento",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  if (!atsEnabled()) notFound();
  const { token } = await params;
  if (!/^[\w-]{43}$/.test(token)) notFound();
  return (
    <main className="inner-page">
      <SiteHeader compact />
      <div style={{ paddingTop: 110 }}>
        <PublicApplication token={token} />
      </div>
      <SiteFooter />
    </main>
  );
}
