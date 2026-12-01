import {
  sql,
  requireUser,
  permission,
  sameOrigin,
  uuid,
  failure,
  HttpError,
} from "@/lib/server";
import { stampReviews } from "@/lib/owner-review";
import { visibleProject } from "@/lib/access";
import { projectSchema } from "@/lib/validation";
import { z } from "zod";
import { normalizeFunds } from "@/lib/fund-accounts";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const user = await requireUser(),
      q = sql();
    const projects =
      await q`select p.id,p.name,p.data,p.revision,case when p.owner_id=${user.id} then 'owner' else coalesce(m.access_role, case when m.role='editor' then 'contractor' else 'family' end) end as role from illam_projects p left join illam_members m on m.project_id=p.id and m.user_id=${user.id} where p.owner_id=${user.id} or m.user_id=${user.id} order by p.created_at`;
    return Response.json(
      {
        projects: projects.map((p) => ({
          ...p,
          data: visibleProject(
            p.role === "owner" ? normalizeFunds(p.data) : p.data,
            p.role,
            user.id,
          ),
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return failure(e, "/api/projects");
  }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    const body = await req.json(),
      data = projectSchema.parse(body.data),
      q = sql();
    const [p] =
      await q`insert into illam_projects(owner_id,name,data) values(${user.id},${data.name},${JSON.stringify(data)}::jsonb) returning id`;
    return Response.json(p, { status: 201 });
  } catch (e) {
    return failure(e, "/api/projects");
  }
}
export async function PUT(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    const body = await req.json(),
      id = uuid(body.id),
      revision = z.number().int().min(0).parse(body.revision),
      parsed = projectSchema.parse(body.data);
    await permission(id, user.id, false, true);
    const q = sql();
    const [previous] = await q`select data from illam_projects where id=${id}`;
    let data;
    try {
      if (parsed.fundAccounts) previous.data = normalizeFunds(previous.data);
      for (const key of [
        "materials",
        "materialRequests",
        "materialMovements",
        "materialSuggestions",
      ] as const) {
        const prior = (previous.data[key] || []).map(
          (r: Record<string, string | number>) =>
            r.stageId && !parsed.stages.some((s) => s.id === r.stageId)
              ? {
                  ...r,
                  stageId: "",
                  previousStageTitle:
                    previous.data.stages.find(
                      (s: { id: string }) => s.id === r.stageId,
                    )?.title || "Whole project",
                }
              : r,
        );
        if (JSON.stringify(prior) !== JSON.stringify(parsed[key] || []))
          throw new Error(
            "Use Materials to update stock and requests; recorded movements are kept in history.",
          );
      }
      data = stampReviews(
        previous.data,
        parsed,
        user.id,
        undefined,
        z.string().max(1000).default("").parse(body.removalReason),
      );
    } catch (e) {
      throw new HttpError(
        400,
        e instanceof Error ? e.message : "Invalid review.",
      );
    }
    const rows =
      await q`with changed as (update illam_projects p set name=${data.name},data=${JSON.stringify(data)}::jsonb,revision=p.revision+1,updated_at=now() where p.id=${id} and p.revision=${revision} and p.owner_id=${user.id} returning p.id,p.revision), audited as (insert into illam_audit(project_id,user_id,action,revision) select id,${user.id},'project.updated',revision from changed) select revision from changed`;
    if (!rows.length)
      throw new HttpError(
        409,
        "This project changed in another session. Refresh, then try your change again.",
      );
    return Response.json({ ...rows[0], data });
  } catch (e) {
    return failure(e, "/api/projects");
  }
}
