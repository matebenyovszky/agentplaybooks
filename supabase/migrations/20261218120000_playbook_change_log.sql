-- What changed, not only that something changed.
--
-- playbook_change_revisions (20261217120000) tells a listen stream *that*
-- memory or canvas moved. playbook_changes records *what*: one row per real
-- memory or canvas write, with the memory key or canvas document, the canvas
-- sections that changed, and who wrote it (the same actor the audit log
-- records). The get_changes tool pages through it with the row id as cursor,
-- and a listen stream puts the new rows into its notification.
--
-- Rows older than seven days are pruned as writes arrive; a client that falls
-- further behind than that re-reads instead (get_changes says so).

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.playbook_changes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  playbook_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('memory', 'canvas')),
  op text NOT NULL CHECK (op IN ('insert', 'update', 'delete')),
  -- memory: the key. canvas: "<run_id>/<slug>".
  ref text NOT NULL,
  -- canvas only: ids of sections added or changed by this write.
  sections text[],
  actor_type text,
  actor_id text,
  changed_at timestamp with time zone NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS playbook_changes_playbook_id_idx
  ON public.playbook_changes (playbook_id, id);

ALTER TABLE public.playbook_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.playbook_changes FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.playbook_changes TO service_role;

CREATE OR REPLACE FUNCTION public.log_playbook_change(
  target uuid, kind text, op text, ref text, sections text[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  actor record;
BEGIN
  IF target IS NULL OR ref IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.playbooks WHERE id = target) THEN
    RETURN;
  END IF;
  SELECT * INTO actor FROM audit_private.request_actor();
  INSERT INTO public.playbook_changes (playbook_id, kind, op, ref, sections, actor_type, actor_id)
  VALUES (target, kind, op, ref, sections, actor.actor_type, actor.actor_id);
  IF random() < 0.01 THEN
    DELETE FROM public.playbook_changes
    WHERE playbook_id = target AND changed_at < now() - interval '7 days';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.log_playbook_change(uuid, text, text, text, text[]) FROM PUBLIC, anon, authenticated;

-- Same as 20261217120000, plus the change log for memory and canvas.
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
  old_ref text;
  new_ref text;
  changed_sections text[];
BEGIN
  IF TG_TABLE_NAME = 'playbooks' AND TG_OP = 'DELETE' THEN
    DELETE FROM public.playbook_change_revisions WHERE playbook_id = OLD.id;
    DELETE FROM public.playbook_changes WHERE playbook_id = OLD.id;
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

  IF kind = 'memory' THEN
    old_ref := old_row ->> 'key';
    new_ref := new_row ->> 'key';
  ELSIF kind = 'canvas' THEN
    old_ref := (old_row ->> 'run_id') || '/' || (old_row ->> 'slug');
    new_ref := (new_row ->> 'run_id') || '/' || (new_row ->> 'slug');
    IF new_row IS NOT NULL AND jsonb_typeof(new_row -> 'sections') = 'array' THEN
      SELECT array_agg(section ->> 'id') INTO changed_sections
      FROM jsonb_array_elements(new_row -> 'sections') AS section
      WHERE section ->> 'id' IS NOT NULL
        AND NOT (COALESCE(old_row -> 'sections', '[]'::jsonb) @> jsonb_build_array(section));
    END IF;
  ELSE
    RETURN NULL;
  END IF;

  IF TG_OP = 'DELETE' THEN
    PERFORM public.log_playbook_change(old_target, kind, 'delete', old_ref, NULL);
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM public.log_playbook_change(new_target, kind, 'insert', new_ref, changed_sections);
  ELSE
    -- A move or rename reads as the old one gone and the new one written.
    IF old_target IS DISTINCT FROM new_target OR old_ref IS DISTINCT FROM new_ref THEN
      PERFORM public.log_playbook_change(old_target, kind, 'delete', old_ref, NULL);
      PERFORM public.log_playbook_change(new_target, kind, 'insert', new_ref, changed_sections);
    ELSE
      PERFORM public.log_playbook_change(new_target, kind, 'update', new_ref, changed_sections);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.track_playbook_change() FROM PUBLIC, anon, authenticated;

COMMIT;
