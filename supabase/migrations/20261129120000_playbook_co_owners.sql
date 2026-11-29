-- Co-owners and ownership transfer.
--
-- A playbook had exactly one owner (playbooks.user_id). When that person left,
-- the team's shared playbook went with their account: only the owner could
-- issue keys, share, change visibility or delete, and nobody could take over.
--
-- 1. playbook_collaborators.role gains 'owner'. An accepted owner membership
--    carries every right the primary owner has: keys, sharing (including other
--    owners), visibility, audit, deletion. The application resolves it to the
--    same "owner" role, so existing owner checks need no second path.
--
-- 2. playbooks.user_id stays: it is the primary owner, the account whose
--    derived key encrypts the playbook's vault secrets (HKDF salt and AAD in
--    src/lib/crypto.ts). transfer_playbook_ownership() moves it to a co-owner
--    in one transaction. The application decrypts every secret under the old
--    owner and encrypts it under the new one first; this function writes the
--    new ciphertext only if no secret changed meanwhile, so a concurrent write
--    can never be overwritten with a stale value or lost.
--
-- 3. revoke_account_credentials() no longer deactivates the keys and
--    certificate clients of a playbook that has another owner: those are the
--    team's credentials, not the leaver's. They pause while the primary owner's
--    account is disabled (a playbook key acts for the primary owner) and work
--    again once a co-owner takes the playbook over.
--
-- 4. delete_account() refuses an account that is the primary owner of a
--    playbook with co-owners: deleting the account would delete the team's
--    playbook. The owner hands it over first. Unchanged otherwise.
--
-- 5. fork_playbook_with_content() lets a co-owner copy a private playbook,
--    as an editor may.

BEGIN;

ALTER TABLE public.playbook_collaborators
  DROP CONSTRAINT IF EXISTS playbook_collaborators_role_check;
ALTER TABLE public.playbook_collaborators
  ADD CONSTRAINT playbook_collaborators_role_check
  CHECK (role IN ('owner', 'editor', 'auditor'));
COMMENT ON COLUMN public.playbook_collaborators.role IS
  'owner: every right of the primary owner, including keys, sharing and deletion. editor: content and secrets. auditor: read/export audit logs and playbook metadata only.';

CREATE OR REPLACE FUNCTION public.transfer_playbook_ownership(
  p_playbook_id uuid,
  p_from_user_id uuid,
  p_to_user_id uuid,
  p_secrets jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  current_owner uuid;
  expected integer;
  matched integer;
  provided integer;
  old_owner_kept boolean := false;
  actor record;
BEGIN
  IF p_playbook_id IS NULL OR p_from_user_id IS NULL OR p_to_user_id IS NULL THEN
    RAISE EXCEPTION 'playbook, current owner and new owner are required' USING ERRCODE = '22023';
  END IF;
  IF p_from_user_id = p_to_user_id THEN
    RAISE EXCEPTION 'the new owner is already the owner' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_secrets) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'p_secrets must be a JSON array' USING ERRCODE = '22023';
  END IF;

  SELECT user_id INTO current_owner FROM public.playbooks WHERE id = p_playbook_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'playbook not found' USING ERRCODE = 'P0002';
  END IF;
  IF current_owner IS DISTINCT FROM p_from_user_id THEN
    RAISE EXCEPTION 'ownership changed while the transfer was prepared' USING ERRCODE = '40001';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.playbook_collaborators
    WHERE playbook_id = p_playbook_id AND user_id = p_to_user_id
      AND role = 'owner' AND accepted_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'the new owner must be an accepted co-owner' USING ERRCODE = '42501';
  END IF;
  IF NOT public.account_is_active(p_to_user_id) THEN
    RAISE EXCEPTION 'the new owner''s account is disabled' USING ERRCODE = '42501';
  END IF;

  -- Every secret of the playbook, each exactly as it was when re-encrypted.
  PERFORM 1 FROM public.secrets WHERE playbook_id = p_playbook_id FOR UPDATE;
  SELECT count(*) INTO expected FROM public.secrets WHERE playbook_id = p_playbook_id;
  provided := jsonb_array_length(p_secrets);
  SELECT count(DISTINCT s.id) INTO matched
  FROM public.secrets s
  JOIN jsonb_to_recordset(p_secrets) AS n(id uuid, previous_encrypted_value text, encrypted_value text, iv text, auth_tag text)
    ON n.id = s.id
  WHERE s.playbook_id = p_playbook_id
    AND s.encrypted_value = n.previous_encrypted_value
    AND n.encrypted_value IS NOT NULL AND n.iv IS NOT NULL AND n.auth_tag IS NOT NULL;
  IF matched <> expected OR provided <> expected THEN
    RAISE EXCEPTION 'secrets changed while the transfer was prepared' USING ERRCODE = '40001';
  END IF;

  UPDATE public.secrets s
  SET encrypted_value = n.encrypted_value, iv = n.iv, auth_tag = n.auth_tag
  FROM jsonb_to_recordset(p_secrets) AS n(id uuid, encrypted_value text, iv text, auth_tag text)
  WHERE s.id = n.id AND s.playbook_id = p_playbook_id;

  UPDATE public.playbooks SET user_id = p_to_user_id WHERE id = p_playbook_id;
  UPDATE public.playbook_snapshots SET owner_user_id = p_to_user_id WHERE playbook_id = p_playbook_id;

  -- The new primary owner no longer needs a membership row; the previous one
  -- stays a co-owner unless their account is disabled (a departure).
  DELETE FROM public.playbook_collaborators
  WHERE playbook_id = p_playbook_id AND user_id = p_to_user_id;
  IF public.account_is_active(p_from_user_id) THEN
    INSERT INTO public.playbook_collaborators
      (playbook_id, user_id, invited_by, invite_token_hash, invite_expires_at, accepted_at, role)
    VALUES (
      p_playbook_id, p_from_user_id, p_to_user_id,
      encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
      now(), now(), 'owner'
    );
    old_owner_kept := true;
  END IF;

  SELECT * INTO actor FROM audit_private.request_actor();
  INSERT INTO public.audit_logs (playbook_id, operation, target, status, actor_type, actor_id, request_id)
  VALUES (
    p_playbook_id, 'playbook.transfer',
    format('playbook:%s owner=%s->%s secrets_reencrypted=%s previous_owner_kept=%s',
      p_playbook_id, p_from_user_id, p_to_user_id, expected, old_owner_kept),
    'success', actor.actor_type, actor.actor_id, actor.request_id
  );

  RETURN jsonb_build_object(
    'owner_user_id', p_to_user_id,
    'previous_owner_user_id', p_from_user_id,
    'previous_owner_kept', old_owner_kept,
    'secrets_reencrypted', expected
  );
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_playbook_ownership(uuid, uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_playbook_ownership(uuid, uuid, uuid, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.revoke_account_credentials(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  user_keys integer;
  playbook_keys integer;
  clients integer;
  kept integer;
  scope uuid[];
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  -- Playbooks the account owns alone. A playbook with another accepted owner
  -- keeps its keys: a co-owner takes it over with transfer_playbook_ownership.
  scope := ARRAY(
  SELECT p.id FROM public.playbooks p
  WHERE p.user_id = p_user_id
    AND NOT EXISTS (
      SELECT 1 FROM public.playbook_collaborators c
      WHERE c.playbook_id = p.id AND c.role = 'owner'
        AND c.accepted_at IS NOT NULL AND c.user_id <> p_user_id
    ));
  SELECT count(*) - cardinality(scope) INTO kept FROM public.playbooks WHERE user_id = p_user_id;

  UPDATE public.user_api_keys SET is_active = false
  WHERE user_id = p_user_id AND is_active;
  GET DIAGNOSTICS user_keys = ROW_COUNT;

  UPDATE public.api_keys SET is_active = false
  WHERE is_active AND playbook_id = ANY(scope);
  GET DIAGNOSTICS playbook_keys = ROW_COUNT;

  clients := 0;
  IF to_regclass('public.secret_clients') IS NOT NULL THEN
    EXECUTE 'UPDATE public.secret_clients SET is_active = false
             WHERE is_active AND playbook_id = ANY($1)'
      USING scope;
    GET DIAGNOSTICS clients = ROW_COUNT;
  END IF;

  -- The co-owners of a shared playbook lose nothing; the leaver's membership
  -- rows on other people's playbooks are removed by the operator separately.
  RETURN jsonb_build_object(
    'user_api_keys', user_keys,
    'playbook_api_keys', playbook_keys,
    'secret_clients', clients,
    'shared_playbooks_kept', kept
  );
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_account_credentials(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_account_credentials(uuid) TO service_role;

create or replace function public.delete_account(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_profiles uuid[];
  v_playbooks integer;
begin
  if p_user_id is null then
    raise exception 'delete_account: user id is required';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'delete_account: no such user';
  end if;
  -- Deleting the account deletes the playbooks it owns. A playbook with
  -- co-owners belongs to a team: it has to be handed over first.
  if exists (
    select 1 from public.playbooks p
    join public.playbook_collaborators c on c.playbook_id = p.id
    where p.user_id = p_user_id and c.role = 'owner'
      and c.accepted_at is not null and c.user_id <> p_user_id
  ) then
    raise exception 'delete_account: the account is the primary owner of playbooks with co-owners'
      using errcode = '55006', hint = 'Make a co-owner the primary owner of each shared playbook first.';
  end if;

  select coalesce(array_agg(id), '{}') into v_profiles
    from public.profiles where auth_user_id = p_user_id;
  select count(*) into v_playbooks
    from public.playbooks where user_id = p_user_id;

  -- publisher_id references profiles with NO ACTION. In the user's own
  -- playbooks those rows go in the same cascade as the profile; in anyone
  -- else's they would block the delete, so the attribution is cleared there.
  update public.playbooks set publisher_id = null
    where publisher_id = any(v_profiles) and user_id <> p_user_id;
  update public.skills s set publisher_id = null
    from public.playbooks p
    where s.playbook_id = p.id and p.user_id <> p_user_id and s.publisher_id = any(v_profiles);
  update public.mcp_servers m set publisher_id = null
    from public.playbooks p
    where m.playbook_id = p.id and p.user_id <> p_user_id and m.publisher_id = any(v_profiles);

  -- No foreign key on these, so nothing would remove them.
  -- Memberships in other people's playbooks, and invitations the user sent
  -- that nobody has accepted yet.
  delete from public.playbook_collaborators where user_id = p_user_id;
  delete from public.playbook_collaborators where user_id is null and invited_by = p_user_id;
  -- Portable backups outlive their playbook (playbook_id is SET NULL), so the
  -- ones this account owns are removed by owner, not by playbook.
  delete from public.playbook_snapshots where owner_user_id = p_user_id;
  update public.playbook_snapshots set created_by = null where created_by = p_user_id;
  -- A leftover copy of memories from an earlier migration, without a key to
  -- playbooks. Not every deployment has it.
  if to_regclass('public.memories_backup') is not null then
    execute 'delete from public.memories_backup where playbook_id in (select id from public.playbooks where user_id = $1)'
      using p_user_id;
  end if;

  delete from auth.users where id = p_user_id;

  return jsonb_build_object('playbooks_deleted', v_playbooks);
end;
$$;

-- Server-side only: the API route checks the caller's session and the typed
-- confirmation before calling this with the service role.
revoke execute on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;

-- Co-owners may copy a private playbook, as editors may. Unchanged otherwise.
CREATE OR REPLACE FUNCTION public.fork_playbook_with_content(
  p_source_id uuid, p_user_id uuid, p_guid text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  source public.playbooks%ROWTYPE;
  fork public.playbooks%ROWTYPE;
  source_skill public.skills%ROWTYPE;
  new_skill_id uuid;
  publisher uuid;
BEGIN
  SELECT * INTO source FROM public.playbooks WHERE id = p_source_id FOR SHARE;
  IF NOT FOUND OR p_user_id IS NULL THEN
    RAISE EXCEPTION 'Playbook not found' USING ERRCODE = 'P0002';
  END IF;
  -- Auditors may inspect audit evidence and metadata, never clone content.
  IF source.user_id <> p_user_id AND EXISTS (
    SELECT 1 FROM public.playbook_collaborators
    WHERE playbook_id = source.id AND user_id = p_user_id
      AND accepted_at IS NOT NULL AND role = 'auditor'
  ) THEN
    RAISE EXCEPTION 'Playbook not found' USING ERRCODE = 'P0002';
  END IF;
  IF source.visibility NOT IN ('public', 'unlisted')
     AND source.user_id <> p_user_id
     AND NOT EXISTS (
       SELECT 1 FROM public.playbook_collaborators
       WHERE playbook_id = source.id AND user_id = p_user_id AND accepted_at IS NOT NULL AND role IN ('owner', 'editor')
     ) THEN
    RAISE EXCEPTION 'Playbook not found' USING ERRCODE = 'P0002';
  END IF;
  IF p_guid IS NULL OR p_guid !~ '^[a-f0-9]{16}$' THEN
    RAISE EXCEPTION 'Invalid fork GUID' USING ERRCODE = '22023';
  END IF;
  publisher := source.publisher_id;
  IF publisher IS NULL THEN
    SELECT id INTO publisher FROM public.profiles WHERE auth_user_id = source.user_id;
  END IF;
  IF publisher IS NULL THEN
    RAISE EXCEPTION 'Publisher profile not found for source playbook';
  END IF;

  INSERT INTO public.playbooks (
    user_id, publisher_id, guid, name, description, visibility, config, tags,
    persona_name, persona_system_prompt, persona_metadata, instructions
  ) VALUES (
    p_user_id, publisher, p_guid, source.name || ' (Copy)', source.description,
    'private', source.config, source.tags, source.persona_name,
    source.persona_system_prompt, source.persona_metadata, source.instructions
  ) RETURNING * INTO fork;

  FOR source_skill IN SELECT * FROM public.skills WHERE playbook_id = source.id LOOP
    INSERT INTO public.skills (
      playbook_id, publisher_id, name, description, content, licence, priority
    ) VALUES (
      fork.id, COALESCE(source_skill.publisher_id, publisher), source_skill.name,
      source_skill.description, source_skill.content, source_skill.licence, source_skill.priority
    ) RETURNING id INTO new_skill_id;

    INSERT INTO public.skill_attachments (
      skill_id, filename, file_type, language, description, content, size_bytes
    ) SELECT new_skill_id, filename, file_type, language, description, content, size_bytes
      FROM public.skill_attachments WHERE skill_id = source_skill.id;
  END LOOP;

  -- Keep connection configuration and vault references. Referenced vault values
  -- must be configured separately by the new owner in the new playbook.
  INSERT INTO public.mcp_servers (
    playbook_id, publisher_id, name, description, tools, resources,
    transport_type, transport_config, source_registry, source_registry_id, source_url, source_version
  ) SELECT fork.id, COALESCE(publisher_id, publisher), name, description, tools, resources,
      transport_type, transport_config, source_registry, source_registry_id, source_url, source_version
    FROM public.mcp_servers WHERE playbook_id = source.id;

  RETURN to_jsonb(fork);
END;
$$;

-- The server supplies p_user_id only after verifying a session/control-plane key.
-- End users must never be able to choose another actor by calling this RPC directly.
REVOKE ALL ON FUNCTION public.fork_playbook_with_content(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fork_playbook_with_content(uuid, uuid, text) TO service_role;

COMMIT;
