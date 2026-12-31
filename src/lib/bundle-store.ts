/**
 * Archives of skill code kept on this instance's own disk.
 *
 * Skill attachments are bounded database rows. A robot skill can be hundreds of
 * files with binary meshes, so on a self-hosted instance the whole directory is
 * uploaded as one .zip or .tar.gz and written to `SKILL_BUNDLE_DIR` as a stream,
 * with no limit on size, file count or depth. The archive is never unpacked here.
 *
 * Unset, which is the case on the hosted service (Cloudflare Workers have no
 * disk), uploads are refused and a skill references its code instead.
 *
 * Layout: `<SKILL_BUNDLE_DIR>/<playbook id>/<sha256>.<zip|tar.gz>`.
 */
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { STORED_ARCHIVE } from "@/lib/skill-bundle";

export function bundleStoreDirectory(): string | null {
  return process.env.SKILL_BUNDLE_DIR?.trim() || null;
}

async function archiveExtension(file: string): Promise<"zip" | "tar.gz" | null> {
  const handle = await open(file, "r");
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(4), 0, 4, 0);
    if (bytesRead >= 4 && buffer.readUInt32BE(0) === 0x504b0304) return "zip";
    if (bytesRead >= 2 && buffer.readUInt16BE(0) === 0x1f8b) return "tar.gz";
    return null;
  } finally {
    await handle.close();
  }
}

/** Stores the stream and returns its reference, or null when it is not a .zip or .tar.gz. */
export async function saveBundle(
  root: string,
  playbookId: string,
  body: ReadableStream<Uint8Array>,
): Promise<{ archive: string; size: number } | null> {
  const directory = path.join(/* turbopackIgnore: true */ root, playbookId);
  await mkdir(directory, { recursive: true });
  // Written under a temporary name, so a broken upload never looks complete.
  const temporary = path.join(directory, `.upload-${randomUUID()}`);
  const hash = createHash("sha256");
  let size = 0;
  try {
    await pipeline(
      Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]),
      async function* (chunks: AsyncIterable<Uint8Array>) {
        for await (const chunk of chunks) {
          hash.update(chunk);
          size += chunk.byteLength;
          yield chunk;
        }
      },
      createWriteStream(temporary, { mode: 0o600 }),
    );
    const extension = await archiveExtension(temporary);
    if (!extension) return null;
    const archive = `${hash.digest("hex")}.${extension}`;
    await rename(temporary, path.join(directory, archive));
    return { archive, size };
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function openBundle(
  root: string,
  playbookId: string,
  archive: string,
): Promise<{ body: ReadableStream<Uint8Array>; size: number } | null> {
  if (!STORED_ARCHIVE.test(archive)) return null;
  const file = path.join(/* turbopackIgnore: true */ root, playbookId, archive);
  const info = await stat(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!info?.isFile()) return null;
  return { body: Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>, size: info.size };
}
