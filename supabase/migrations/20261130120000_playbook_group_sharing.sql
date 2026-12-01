-- Sharing a playbook with a group.
--
-- A playbook was shared person by person: an invite link per collaborator. In
-- an organisation the people who should work on a playbook are usually a team
-- that already exists somewhere, and the list changes when people join or leave.
--
-- 1. access_groups: a named group of accounts. Its members come from one of two
--    sources:
--      local  members are managed in AgentPlaybooks by the group's managers;
--      entra  a Microsoft Entra ID security group (external_id is its object
--             id). Membership is copied from the `groups` claim of the user's
--             ID token at each Entra sign-in (sync_entra_group_memberships), so
--             it works for API keys too, which carry no token.
--    Both kinds work on every instance; an instance without Entra simply has
--    no entra groups.
--
-- 2. playbook_collaborators gains group_id. A row names either a person
--    (user_id, after an accepted invite) or a group (group_id, active at once:
--    there is nobody to accept an invite). A group may be editor or auditor,
--    never owner: whoever controls a group's membership would otherwise
--    control the playbook's keys and sharing.
--
-- 3. group_playbook_roles() resolves what a user may do through groups. An Entra
--    membership counts only while it is fresh (p_entra_max_age): a person
--    removed from the group in Entra loses access once their last sign-in is
--    older than that, even if they never sign in again.
--
-- 4. The audit label of a group share is group:<id>.
--
-- 5. find_user_id_by_email() lets the server add a person to a local group by
--    their sign-in address.

BEGIN;

CREATE TABLE IF NOT EXISTS public.access_groups (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  source text NOT NULL CHECK (source IN ('local', 'entra')),
  external_id text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT access_groups_external_id_check CHECK (
    (source = 'local' AND external_id IS NULL)
    OR (source = 'entra' AND external_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS access_groups_entra_idx
  ON public.access_groups (external_id) WHERE source = 'entra';
COMMENT ON TABLE public.access_groups IS
  'Groups a playbook can be shared with. local: members managed in the app. entra: a Microsoft Entra ID group (external_id = object id, lower case), members copied from ID-token group claims.';

CREATE TABLE IF NOT EXISTS public.access_group_members (
  group_id uuid NOT NULL REFERENCES public.access_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_manager boolean NOT NULL DEFAULT false,
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX IF NOT EXISTS access_group_members_user_idx ON public.access_group_members (user_id);
COMMENT ON COLUMN public.access_group_members.synced_at IS
  'When the membership was last confirmed: when it was added (local) or by the last Entra sign-in that listed the group (entra).';

ALTER TABLE public.access_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_group_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.access_groups FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.access_group_members FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.access_groups TO service_role;
GRANT ALL ON public.access_group_members TO service_role;

ALTER TABLE public.playbook_collaborators
  ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES public.access_groups(id) ON DELETE CASCADE;
ALTER TABLE public.playbook_collaborators ALTER COLUMN invite_token_hash DROP NOT NULL;
ALTER TABLE public.playbook_collaborators ALTER COLUMN invite_expires_at DROP NOT NULL;
ALTER TABLE public.playbook_collaborators
  DROP CONSTRAINT IF EXISTS playbook_collaborators_state_check;
ALTER TABLE public.playbook_collaborators
  ADD CONSTRAINT playbook_collaborators_state_check CHECK (
    (group_id IS NULL AND user_id IS NULL AND accepted_at IS NULL
      AND invite_token_hash IS NOT NULL AND invite_expires_at IS NOT NULL)
    OR (group_id IS NULL AND user_id IS NOT NULL AND accepted_at IS NOT NULL)
    OR (group_id IS NOT NULL AND user_id IS NULL AND accepted_at IS NOT NULL
      AND invite_token_hash IS NULL AND role IN ('editor', 'auditor'))
  );
CREATE UNIQUE INDEX IF NOT EXISTS playbook_collaborators_playbook_group_idx
  ON public.playbook_collaborators (playbook_id, group_id) WHERE group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS playbook_collaborators_group_idx
  ON public.playbook_collaborators (group_id) WHERE group_id IS NOT NULL;

-- What a user may do on playbooks through the groups they belong to. One row
-- per playbook, the strongest role of any group share. p_playbook_id narrows
-- it to one playbook.
CREATE OR REPLACE FUNCTION public.group_playbook_roles(
  p_user_id uuid,
  p_playbook_id uuid DEFAULT NULL,
  p_entra_max_age interval DEFAULT interval '7 days'
)
RETURNS TABLE (playbook_id uuid, role text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT c.playbook_id,
         CASE max(CASE c.role WHEN 'editor' THEN 2 ELSE 1 END) WHEN 2 THEN 'editor' ELSE 'auditor' END
  FROM public.access_group_members m
  JOIN public.access_groups g ON g.id = m.group_id
  JOIN public.playbook_collaborators c ON c.group_id = m.group_id
  WHERE m.user_id = p_user_id
    AND (p_playbook_id IS NULL OR c.playbook_id = p_playbook_id)
    AND (g.source = 'local' OR m.synced_at > now() - p_entra_max_age)
  GROUP BY c.playbook_id;
$$;

-- Replace a user's Entra memberships with the groups their ID token lists.
-- Only groups registered in access_groups are recorded; the claim's other
-- groups are none of this instance's business. Returns how many registered
-- groups the user is now a member of.
CREATE OR REPLACE FUNCTION public.sync_entra_group_memberships(p_user_id uuid, p_group_ids text[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  ids text[] := ARRAY(SELECT DISTINCT lower(btrim(x)) FROM unnest(COALESCE(p_group_ids, '{}'::text[])) AS x);
  kept integer;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  DELETE FROM public.access_group_members m
  USING public.access_groups g
  WHERE g.id = m.group_id AND g.source = 'entra' AND m.user_id = p_user_id
    AND NOT (g.external_id = ANY(ids));

  INSERT INTO public.access_group_members (group_id, user_id, synced_at)
  SELECT g.id, p_user_id, now()
  FROM public.access_groups g
  WHERE g.source = 'entra' AND g.external_id = ANY(ids)
  ON CONFLICT (group_id, user_id) DO UPDATE SET synced_at = excluded.synced_at;
  GET DIAGNOSTICS kept = ROW_COUNT;
  RETURN kept;
END;
$$;

CREATE OR REPLACE FUNCTION public.find_user_id_by_email(p_email text)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  -- plpgsql, like account_is_active: the body is checked when it runs, so the
  -- function also installs on a database whose auth.users predates deleted_at.
  RETURN (
    SELECT u.id FROM auth.users u
    WHERE lower(u.email) = lower(btrim(p_email)) AND u.deleted_at IS NULL
    LIMIT 1
  );
END;
$$;

REVOKE ALL ON FUNCTION public.group_playbook_roles(uuid, uuid, interval) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_entra_group_memberships(uuid, text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.find_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.group_playbook_roles(uuid, uuid, interval) TO service_role;
GRANT EXECUTE ON FUNCTION public.sync_entra_group_memberships(uuid, text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.find_user_id_by_email(text) TO service_role;

-- Same function as in 20261025130000_audit_config_changes.sql, with a group
-- share labelled group:<id> instead of pending-invite.
CREATE OR REPLACE FUNCTION audit_private.record_config_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  entity text;
  ignored text[];
  shown text[];
  old_row jsonb := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END;
  new_row jsonb := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END;
  row_data jsonb := COALESCE(new_row, old_row);
  changed text[] := ARRAY[]::text[];
  details text[] := ARRAY[]::text[];
  col text;
  op text;
  label text;
  playbook uuid;
  actor record;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'playbooks' THEN
      entity := 'playbook';
      ignored := ARRAY['updated_at', 'star_count', 'created_at'];
      shown := ARRAY['visibility'];
      playbook := (row_data ->> 'id')::uuid;
      label := row_data ->> 'guid';
    WHEN 'skills' THEN
      entity := 'skill';
      ignored := ARRAY['created_at'];
      shown := ARRAY[]::text[];
      playbook := (row_data ->> 'playbook_id')::uuid;
      label := row_data ->> 'name';
    WHEN 'mcp_servers' THEN
      entity := 'mcp_server';
      ignored := ARRAY['tools', 'resources', 'created_at'];
      shown := ARRAY['transport_type'];
      playbook := (row_data ->> 'playbook_id')::uuid;
      label := row_data ->> 'name';
    WHEN 'api_keys' THEN
      entity := 'api_key';
      ignored := ARRAY['last_used_at', 'created_at'];
      shown := ARRAY['role', 'permissions', 'is_active', 'expires_at'];
      playbook := (row_data ->> 'playbook_id')::uuid;
      label := row_data ->> 'key_prefix';
    WHEN 'playbook_collaborators' THEN
      entity := 'collaborator';
      ignored := ARRAY['created_at'];
      shown := ARRAY['role'];
      playbook := (row_data ->> 'playbook_id')::uuid;
      label := COALESCE(row_data ->> 'user_id', 'group:' || (row_data ->> 'group_id'), 'pending-invite');
    ELSE
      RETURN NULL;
  END CASE;

  -- A child removed because its playbook was deleted: playbook.delete covers
  -- it. AFTER triggers run once the cascade is complete, so the playbook is
  -- already gone when the child's trigger fires.
  IF TG_OP = 'DELETE' AND entity <> 'playbook'
     AND NOT EXISTS (SELECT 1 FROM public.playbooks p WHERE p.id = playbook) THEN
    RETURN NULL;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    FOR col IN SELECT jsonb_object_keys(new_row) LOOP
      CONTINUE WHEN col = ANY(ignored);
      IF new_row -> col IS DISTINCT FROM old_row -> col THEN
        changed := changed || col;
        IF col = ANY(shown) THEN
          details := details || format('%s=%s->%s', col, COALESCE(old_row ->> col, 'null'), COALESCE(new_row ->> col, 'null'));
        END IF;
      END IF;
    END LOOP;
    IF cardinality(changed) = 0 THEN
      RETURN NULL;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    FOREACH col IN ARRAY shown LOOP
      IF new_row ? col THEN
        details := details || format('%s=%s', col, COALESCE(new_row ->> col, 'null'));
      END IF;
    END LOOP;
  END IF;

  op := entity || CASE TG_OP
    WHEN 'INSERT' THEN CASE entity WHEN 'collaborator' THEN '.invite' ELSE '.create' END
    WHEN 'DELETE' THEN CASE entity WHEN 'collaborator' THEN '.remove' ELSE '.delete' END
    ELSE '.update'
  END;
  IF TG_OP = 'UPDATE' THEN
    IF entity = 'playbook' AND 'visibility' = ANY(changed) THEN
      op := 'playbook.visibility';
    ELSIF entity = 'api_key' AND 'key_hash' = ANY(changed) THEN
      op := 'api_key.rotate';
    ELSIF entity = 'api_key' AND (old_row ->> 'is_active')::boolean AND NOT (new_row ->> 'is_active')::boolean THEN
      op := 'api_key.revoke';
    ELSIF entity = 'collaborator' AND old_row ->> 'accepted_at' IS NULL AND new_row ->> 'accepted_at' IS NOT NULL THEN
      op := 'collaborator.accept';
    END IF;
  END IF;

  SELECT * INTO actor FROM audit_private.request_actor();

  INSERT INTO public.audit_logs (playbook_id, operation, target, status, actor_type, actor_id, request_id)
  VALUES (
    playbook,
    op,
    left(concat_ws(' ',
      entity || ':' || COALESCE(label, row_data ->> 'id'),
      CASE WHEN cardinality(changed) > 0 THEN 'changed=' || array_to_string(changed, ',') END,
      CASE WHEN cardinality(details) > 0 THEN array_to_string(details, ' ') END
    ), 500),
    'success',
    actor.actor_type,
    actor.actor_id,
    actor.request_id
  );
  RETURN NULL;
END;
$$;

COMMIT;
