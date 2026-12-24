import type { EcosystemContext } from "@/lib/ecosystem";

export function canUseModule(data: EcosystemContext | null, workspace: string, module: string) {
  return Boolean(data?.modules.some(m => m.id === module && m.status === "active") &&
    data.access.some(a => a.workspace_id === workspace && a.module_id === module && a.allowed));
}
export function canUseTool(data: EcosystemContext | null, workspace: string, module: string, tool: string) {
  if (module !== "microtalento") return false;
  if (tool === "reliability") return Boolean(data?.permissions.superadmin);
  if (tool !== "laboratory") return false;
  return Boolean(data?.permissions.superadmin || data?.tool_access?.some(a =>
    a.workspace_id === workspace && a.module_id === module && a.tool_id === tool && a.allowed));
}
export function canEnterModule(data: EcosystemContext | null, workspace: string, module: string) {
  return canUseModule(data, workspace, module) || canUseTool(data, workspace, module, "laboratory");
}
export function visibleModules(data: EcosystemContext | null, workspace: string) {
  return data?.modules.filter(m => m.status === "active" && canEnterModule(data, workspace, m.id)) ?? [];
}
