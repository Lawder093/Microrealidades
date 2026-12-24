import { workspaceAccess, workspaceToolAccess } from "@/lib/ecosystem-server";
import { AccessError, accessFailure } from "@/lib/micro-id-server";

export async function GET(request: Request) {
  try {
    const query = new URL(request.url).searchParams, moduleId = query.get("module") ?? "";
    if (!/^[a-z][a-z0-9_-]+$/.test(moduleId)) throw new AccessError("Módulo inválido.", 400);
    if (query.has("tool")) await workspaceToolAccess(request, moduleId, query.get("tool")!);
    else await workspaceAccess(request, moduleId);
    return Response.json({ allowed: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return accessFailure(error); }
}
