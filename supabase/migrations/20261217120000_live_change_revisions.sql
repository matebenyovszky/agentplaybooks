-- Cheap change detection for MCP subscriptions/listen, and who may use it.
--
-- 1. playbook_change_revisions: one row per playbook with a counter per kind
--    of content an MCP client can watch (guide, tools, skills, memory,
--    canvas). Triggers bump the matching counter on every real write, so a
--    listen stream reads one row by primary key per poll instead of
--    rebuilding the tool list and reading every memory and canvas row.
--    Bookkeeping-only updates (updated_at, a memory's access counters, a
--    playbook's star count) do not count as changes.
--
-- 2. account_entitlements: per-account feature switches the operator sets.
--    live_notifications lets the playbooks of an account serve
--    subscriptions/listen on a hosted instance where MCP_LISTEN=entitled.
--    Only the service role can change it; a user can read their own row.
--
-- Nothing reads these tables until the matching API is deployed, and the API
-- falls back to the old full fingerprint while the revision table is absent.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.playbook_change_revisions (
  playbook_id uuid PRIMARY KEY,
  guide bigint NOT NULL DEFAULT 0,
  tools bigint NOT NULL DEFAULT 0,
  skills bigint NOT NULL DEFAULT 0,
  memory bigint NOT NULL DEFAULT 0,
  canvas bigint NOT NULL DEFAULT 0,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.playbook_change_revisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.playbook_change_revisions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.playbook_change_revisions TO service_role;

CREATE OR REPLACE FUNCTION public.bump_playbook_change_revision(target uuid, kind text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  -- No foreign key: a cascaded delete of a playbook's children must not try
  -- to re-create the row of the playbook being deleted.
  INSERT INTO public.playbook_change_revisions AS r (playbook_id, guide, tools, skills, memory, canvas)
  SELECT target,
         (kind = 'guide')::int, (kind = 'tools')::int, (kind = 'skills')::int,
         (kind = 'memory')::int, (kind = 'canvas')::int
  WHERE target IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.playbooks WHERE id = target)
  ON CONFLICT (playbook_id) DO UPDATE SET
    guide = r.guide + EXCLUDED.guide,
    tools = r.tools + EXCLUDED.tools,
    skills = r.skills + EXCLUDED.skills,
    memory = r.memory + EXCLUDED.memory,
    canvas = r.canvas + EXCLUDED.canvas,
    updated_at = now();
$$;

REVOKE ALL ON FUNCTION public.bump_playbook_change_revision(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.track_playbook_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  kind text := TG_ARGV[0];
  ignored text[] := ARRAY['updated_at'];
  old_row jsonb := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END;
  new_row jsonb := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END;
  old_target uuid;
  new_target uuid;
BEGIN
  IF TG_TABLE_NAME = 'playbooks' AND TG_OP = 'DELETE' THEN
    DELETE FROM public.playbook_change_revisions WHERE playbook_id = OLD.id;
    RETURN NULL;
  END IF;

  IF kind = 'memory' THEN
    ignored := ignored || ARRAY['access_count', 'last_accessed_at'];
  ELSIF TG_TABLE_NAME = 'playbooks' THEN
    ignored := ignored || ARRAY['star_count'];
  END IF;
  IF TG_OP = 'UPDATE' AND (old_row - ignored) = (new_row - ignored) THEN
    RETURN NULL;
  END IF;

  IF TG_TABLE_NAME = 'playbooks' THEN
    old_target := (old_row ->> 'id')::uuid;
    new_target := (new_row ->> 'id')::uuid;
  ELSIF TG_TABLE_NAME = 'skill_attachments' THEN
    SELECT playbook_id INTO old_target FROM public.skills WHERE id = (old_row ->> 'skill_id')::uuid;
    SELECT playbook_id INTO new_target FROM public.skills WHERE id = (new_row ->> 'skill_id')::uuid;
  ELSE
    old_target := (old_row ->> 'playbook_id')::uuid;
    new_target := (new_row ->> 'playbook_id')::uuid;
  END IF;

  PERFORM public.bump_playbook_change_revision(new_target, kind);
  IF old_target IS DISTINCT FROM new_target THEN
    PERFORM public.bump_playbook_change_revision(old_target, kind);
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.track_playbook_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS track_playbook_change ON public.playbooks;
CREATE TRIGGER track_playbook_change AFTER UPDATE OR DELETE ON public.playbooks
  FOR EACH ROW EXECUTE FUNCTION public.track_playbook_change('guide');

DROP TRIGGER IF EXISTS track_playbook_change ON public.mcp_servers;
CREATE TRIGGER track_playbook_change AFTER INSERT OR UPDATE OR DELETE ON public.mcp_servers
  FOR EACH ROW EXECUTE FUNCTION public.track_playbook_change('tools');

DROP TRIGGER IF EXISTS track_playbook_change ON public.skills;
CREATE TRIGGER track_playbook_change AFTER INSERT OR UPDATE OR DELETE ON public.skills
  FOR EACH ROW EXECUTE FUNCTION public.track_playbook_change('skills');

DROP TRIGGER IF EXISTS track_playbook_change ON public.skill_attachments;
CREATE TRIGGER track_playbook_change AFTER INSERT OR UPDATE OR DELETE ON public.skill_attachments
  FOR EACH ROW EXECUTE FUNCTION public.track_playbook_change('skills');

DROP TRIGGER IF EXISTS track_playbook_change ON public.memories;
CREATE TRIGGER track_playbook_change AFTER INSERT OR UPDATE OR DELETE ON public.memories
  FOR EACH ROW EXECUTE FUNCTION public.track_playbook_change('memory');

DROP TRIGGER IF EXISTS track_playbook_change ON public.canvas;
CREATE TRIGGER track_playbook_change AFTER INSERT OR UPDATE OR DELETE ON public.canvas
  FOR EACH ROW EXECUTE FUNCTION public.track_playbook_change('canvas');

CREATE TABLE IF NOT EXISTS public.account_entitlements (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  live_notifications boolean NOT NULL DEFAULT false,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.account_entitlements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_entitlements FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.account_entitlements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.account_entitlements TO service_role;

DROP POLICY IF EXISTS "Users read their own entitlements" ON public.account_entitlements;
CREATE POLICY "Users read their own entitlements" ON public.account_entitlements
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

COMMIT;
