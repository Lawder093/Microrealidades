import { randomUUID } from "node:crypto";
export const runtime = "nodejs";
import { AccessError, identityRest } from "@/lib/micro-id-server";
import {
  supabaseRest,
  supabaseStorageUpload,
  supabaseStorageDownload,
  supabaseStorageRemove,
} from "@/lib/supabase-rest";
import {
  researchRpc,
  researchIdentity,
  researchFailure,
  researchHeaders,
  cappedBody,
  requireResearchFlag,
  participantCapability,
  privateResearchState,
} from "@/lib/research/server";
export async function POST(request: Request) {
  try {
    const { user, role } = await researchIdentity(request);
    if (role === "reviewer")
      throw new AccessError(
        "El rol de revisión no permite incorporar imágenes.",
      );
    const body = await cappedBody(request, 5100000),
      copy = new Request(request.url, {
        method: "POST",
        headers: { "content-type": request.headers.get("content-type") ?? "" },
        body,
      }),
      form = await copy.formData(),
      file = form.get("file");
    if (
      !(file instanceof File) ||
      file.size > 5000000 ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    )
      throw new AccessError(
        "Usa una imagen PNG, JPEG o WebP de hasta 5 MB.",
        400,
      );
    const sharp = (await import("sharp")).default;
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
        limitInputPixels: 16000000,
      }),
      metadata = await image.metadata();
    if (!["png", "jpeg", "webp"].includes(metadata.format ?? ""))
      throw new AccessError(
        "El contenido no corresponde a una imagen permitida.",
        400,
      );
    const bytes = await image
        .rotate()
        .resize({
          width: 1200,
          height: 1200,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 85 })
        .toBuffer(),
      id = randomUUID(),
      path = id + ".webp";
    await supabaseStorageUpload(
      "microrealidades-research/" + path,
      new Uint8Array(bytes),
      "image/webp",
      false,
    );
    try {
      await supabaseRest("micro_research_media", {
        method: "POST",
        body: JSON.stringify({
          id,
          owner_id: user.id,
          path,
          mime: "image/webp",
          bytes: bytes.length,
        }),
      });
    } catch (error) {
      await supabaseStorageRemove("microrealidades-research", path).catch(
        () => undefined,
      );
      throw error;
    }
    return Response.json({ id }, { headers: researchHeaders });
  } catch (error) {
    return researchFailure(error);
  }
}
export async function GET(request: Request) {
  try {
    requireResearchFlag();
    const q = new URL(request.url).searchParams,
      id = q.get("id");
    if (!id || !/^[a-f0-9-]{36}$/i.test(id))
      throw new AccessError("Imagen inválida.", 400);
    let record: { path: string; mime: string } | undefined;
    if (request.headers.has("authorization")) {
      const { token, role } = await researchIdentity(request);
      if (role !== "reviewer")
        record = (
          await identityRest<Array<{ path: string; mime: string }>>(
            token,
            `micro_research_media?id=eq.${id}&select=path,mime&limit=1`,
          )
        )[0];
      if (!record) {
        const versionId = q.get("versionId");
        if (!versionId || !/^[a-f0-9-]{36}$/i.test(versionId))
          throw new AccessError("Indica la versión autorizada.");
        const context = await researchRpc<{
          versions: Array<{
            definition: { items: Array<{ imageId?: string }> };
          }>;
        }>(token, "micro_research_review_context", { p_version: versionId });
        if (
          !context.versions.some((v) =>
            v.definition.items.some((i) => i.imageId === id),
          )
        )
          throw new AccessError("Imagen ajena a la revisión.");
        record = (
          await supabaseRest<Array<{ path: string; mime: string }>>(
            `micro_research_media?id=eq.${id}&select=path,mime&limit=1`,
          )
        )[0];
      }
    } else {
      const slug = q.get("slug") ?? "",
        cap = participantCapability(request, slug);
      if (!cap) throw new AccessError("Acceso privado requerido.");
      const state = await privateResearchState(slug, cap);
      if (
        !state.sessions.some((s) =>
          s.definition.items.some((i) => i.imageId === id),
        )
      )
        throw new AccessError("La imagen no pertenece a tu aplicación.");
      record = (
        await supabaseRest<Array<{ path: string; mime: string }>>(
          `micro_research_media?id=eq.${id}&select=path,mime&limit=1`,
        )
      )[0];
    }
    if (!record) throw new AccessError("Imagen no autorizada.", 404);
    return new Response(
      await supabaseStorageDownload("microrealidades-research/" + record.path),
      { headers: { ...researchHeaders, "Content-Type": record.mime } },
    );
  } catch (error) {
    return researchFailure(error);
  }
}
