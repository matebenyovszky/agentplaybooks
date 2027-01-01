// Native Request/Response handler: shared by Next.js and the Worker dispatcher.
// @worker-native
import { validatePlaybookCredential } from "@/app/api/_shared/auth";
import { bundleStoreDirectory, saveBundle } from "@/lib/bundle-store";

/** Upload a .zip or .tar.gz of a skill's code; the request body is the file. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ guid: string }> },
) {
  const { guid } = await params;
  const credential = await validatePlaybookCredential(request, guid, "skills:write");
  if (!credential) return Response.json({ error: "skills:write permission required" }, { status: 401 });

  const root = bundleStoreDirectory();
  if (!root) {
    return Response.json({
      error: "This instance does not store skill bundles. Reference the code in the skill's bundle block instead, by repository and commit or by archive URL and sha256. Self-hosted instances enable uploads with SKILL_BUNDLE_DIR.",
    }, { status: 501 });
  }
  if (!request.body) return Response.json({ error: "Send the archive as the request body" }, { status: 400 });

  const saved = await saveBundle(root, credential.playbooks.id, request.body);
  if (!saved) return Response.json({ error: "Expected a .zip or .tar.gz file" }, { status: 400 });
  return Response.json({ bundle: { archive: saved.archive }, size_bytes: saved.size }, { status: 201 });
}
