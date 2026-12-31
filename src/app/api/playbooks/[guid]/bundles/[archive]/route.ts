// Native Request/Response handler: shared by Next.js and the Worker dispatcher.
// @worker-native
import { actorMayRead, resolvePrivatePlaybookActor } from "@/app/api/_shared/auth";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { bundleStoreDirectory, openBundle } from "@/lib/bundle-store";
import { playbookIdentifierColumn } from "@/lib/playbook-identifier";

/** Download a stored bundle. Readable by whoever may read the playbook's skills. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ guid: string; archive: string }> },
) {
  const { guid, archive } = await params;
  const notFound = () => Response.json({ error: "Bundle not found" }, { status: 404 });
  const root = bundleStoreDirectory();
  if (!root) return notFound();

  const { data: playbook } = await getServiceSupabase().from("playbooks")
    .select("id, visibility").eq(playbookIdentifierColumn(guid), guid).maybeSingle();
  if (!playbook) return notFound();
  if (playbook.visibility !== "public" && playbook.visibility !== "unlisted") {
    const actor = await resolvePrivatePlaybookActor(request, playbook.id);
    if (!actor || !actorMayRead(actor, "skills:read")) return notFound();
  }

  const bundle = await openBundle(root, playbook.id, archive);
  if (!bundle) return notFound();
  return new Response(bundle.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(bundle.size),
      "Content-Disposition": `attachment; filename="${archive}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
