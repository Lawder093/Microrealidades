import { identityUser, identityRpc } from "@/lib/micro-id-server";
import { researchEnabled, researchHeaders } from "@/lib/research/server";
export async function GET(request: Request) {
  if (!researchEnabled())
    return Response.json({ allowed: false }, { headers: researchHeaders });
  try {
    const { token } = await identityUser(request);
    const role = await identityRpc<string | null>(
      token,
      "micro_research_access_role",
    );
    return Response.json(
      { allowed: Boolean(role), role },
      { headers: researchHeaders },
    );
  } catch {
    return Response.json({ allowed: false }, { headers: researchHeaders });
  }
}
