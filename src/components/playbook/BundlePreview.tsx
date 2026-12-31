"use client";

/**
 * What the `bundle:` block in a skill's frontmatter resolved to, using the same
 * parser the server runs on save.
 */

import { useMemo } from "react";
import { AlertTriangle, ExternalLink, GitCommitHorizontal } from "lucide-react";
import { readSkillBundle } from "@/lib/skill-bundle";

export function BundlePreview({ content }: { content: string }) {
  const { bundle, errors } = useMemo(() => readSkillBundle(content), [content]);

  const source = bundle && ("archive" in bundle ? bundle.archive : bundle.repository);

  if (!bundle && errors.length === 0) return null;

  return (
    <div className="border-t border-neutral-200 dark:border-slate-700/50 pt-4 mt-4">
      <p className="text-sm font-medium text-neutral-600 dark:text-slate-400 flex items-center gap-2 mb-3">
        <GitCommitHorizontal className="h-4 w-4" />
        Code bundle
      </p>

      {bundle && (
        <div className="rounded-lg border border-neutral-200 dark:border-slate-700/50 bg-neutral-50 dark:bg-slate-900/70 p-3">
          {source?.startsWith("https://") ? (
            <a
              href={source}
              target="_blank"
              rel="noreferrer noopener"
              className="text-sm text-purple-500 hover:text-purple-400 inline-flex items-center gap-1.5 break-all"
            >
              {source}
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          ) : (
            <p className="text-sm text-neutral-900 dark:text-slate-200">Archive stored in this playbook</p>
          )}
          <p className="text-xs font-mono text-neutral-500 dark:text-slate-500 mt-1 break-all">
            {("commit" in bundle ? bundle.commit : bundle.sha256).slice(0, 12)}
            {bundle.path && ` · ${bundle.path}`}
            {bundle.license && ` · ${bundle.license}`}
          </p>
        </div>
      )}

      {errors.length > 0 && (
        <ul className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-0.5">
          {errors.map((error) => (
            <li key={error} className="flex gap-1.5 text-xs font-mono text-amber-700 dark:text-amber-300/90">
              <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
              {error}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
