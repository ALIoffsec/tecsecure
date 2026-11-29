import { ImageResponse } from "next/og";
import { certificateArtDataUri } from "@/lib/certificate-art";
import { certificateArtName } from "@/lib/role-certifications";
import { loadRoleCertification } from "@/lib/role-certifications-server";

/** The share card for a certificate (1200×630): its own artwork, with the name set over it. */
export const alt = "Tecsecure sertifikati";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function CertificateOpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const cert = await loadRoleCertification((await params).slug);
  const acronym = cert?.acronym ?? "TEC";
  const name = cert ? certificateArtName(cert) : "Tecsecure";
  const art = certificateArtDataUri({ slug: cert?.slug ?? "tec", acronym, name, variant: "card", textless: true, theme: cert?.art });
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#07111f", fontFamily: "sans-serif" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={art} width={1200} height={630} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ position: "absolute", left: 86, top: 418, display: "flex", flexDirection: "column", gap: 8, color: "#ffffff" }}>
        <div style={{ display: "flex", fontSize: 20, fontWeight: 700, letterSpacing: 5, opacity: .85 }}>TECSECURE CERTIFIED</div>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>{name}</div>
        <div style={{ display: "flex", fontSize: 22, opacity: .8 }}>tecsecure.uz</div>
      </div>
    </div>,
    size
  );
}
