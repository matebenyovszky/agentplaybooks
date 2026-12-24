import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const OWNER = "00000000-0000-4000-8000-0000000000a1";
const ANNA = "00000000-0000-4000-8000-0000000000b1"; // in the local team and the Entra group
const BELA = "00000000-0000-4000-8000-0000000000c1"; // Entra group only
const PLAYBOOK = "00000000-0000-4000-8000-0000000000d1";
const OTHER = "00000000-0000-4000-8000-0000000000d2";
const TEAM = "00000000-0000-4000-8000-0000000000e1"; // local group
const ENTRA = "00000000-0000-4000-8000-0000000000e2"; // entra group
const ENTRA_OID = "11111111-2222-4333-8444-555555555555";

// A playbook shared with a group reaches its members, a group never becomes an
// owner, and an Entra membership lapses when it is no longer confirmed.
describe("playbook group sharing in PostgreSQL", () => {
  let db: PGlite;
  const rows = async <T>(sql: string) => (await db.query<T>(sql)).rows;
  const roles = (user: string, playbook = "null", maxAge = "interval '7 days'") =>
    rows<{ playbook_id: string; role: string }>(
      `select playbook_id, role from group_playbook_roles('${user}', ${playbook === "null" ? "null" : `'${playbook}'`}, ${maxAge}) order by playbook_id`,
    );

  beforeAll(async () => {
    db = new PGlite({ extensions: { pg_trgm, pgcrypto } });
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create role supabase_auth_admin;
      create schema auth;
      create schema extensions;
      create extension pgcrypto with schema extensions;
      create function extensions.uuid_generate_v4() returns uuid language sql as 'select gen_random_uuid()';
      create function auth.uid() returns uuid language sql as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create function auth.role() returns text language sql as 'select current_user::text';
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}',
        banned_until timestamptz, deleted_at timestamptz);
    `);
    await db.exec(readFileSync("supabase/schema.sql", "utf8").replace(/^CREATE EXTENSION .*;\r?$/gm, ""));
    await db.exec(readFileSync("supabase/migrations/20261010115900_playbook_delete_trigger.sql", "utf8"));
    await db.exec(`
      insert into auth.users(id,email) values
        ('${OWNER}','owner@example.invalid'), ('${ANNA}','Anna@Example.invalid'), ('${BELA}','bela@example.invalid');
      insert into playbooks(id,user_id,guid,name) values
        ('${PLAYBOOK}','${OWNER}','team-pb','Team'), ('${OTHER}','${OWNER}','other-pb','Other');
      insert into access_groups(id,name,source,external_id,created_by) values
        ('${TEAM}','Investigators','local',null,'${OWNER}'),
        ('${ENTRA}','IH Data','entra','${ENTRA_OID}','${OWNER}');
      insert into access_group_members(group_id,user_id,is_manager) values ('${TEAM}','${ANNA}',true);
    `);
  });

  afterAll(async () => {
    await db.close();
  });

  it("shares a playbook with a group as an active row without an invite", async () => {
    await db.exec(`insert into playbook_collaborators(playbook_id,group_id,invited_by,accepted_at,role)
      values ('${PLAYBOOK}','${TEAM}','${OWNER}',now(),'auditor')`);
    expect(await roles(ANNA)).toEqual([{ playbook_id: PLAYBOOK, role: "auditor" }]);
    expect(await roles(BELA)).toEqual([]);
  });

  it("refuses a group owner, a group row with a user or an invite token, and a second share of the same group", async () => {
    const insert = (values: string) => db.exec(`insert into playbook_collaborators
      (playbook_id,group_id,user_id,invited_by,invite_token_hash,invite_expires_at,accepted_at,role) values (${values})`);
    await expect(insert(`'${OTHER}','${TEAM}',null,'${OWNER}',null,null,now(),'owner'`)).rejects.toThrow(/state_check/);
    await expect(insert(`'${OTHER}','${TEAM}','${ANNA}','${OWNER}',null,null,now(),'editor'`)).rejects.toThrow(/state_check/);
    await expect(insert(`'${OTHER}','${TEAM}',null,'${OWNER}','tok',now(),now(),'editor'`)).rejects.toThrow(/state_check/);
    await expect(insert(`'${PLAYBOOK}','${TEAM}',null,'${OWNER}',null,null,now(),'editor'`)).rejects.toThrow(/playbook_group_idx/);
  });

  it("still accepts person invites and accepted people", async () => {
    await db.exec(`insert into playbook_collaborators(playbook_id,invited_by,invite_token_hash,invite_expires_at,role)
      values ('${OTHER}','${OWNER}','pending-token',now(),'editor')`);
    await expect(db.exec(`insert into playbook_collaborators(playbook_id,invited_by,role) values ('${OTHER}','${OWNER}','editor')`))
      .rejects.toThrow(/state_check/);
  });

  it("copies only registered groups from an Entra claim and takes the strongest role", async () => {
    await db.exec(`insert into playbook_collaborators(playbook_id,group_id,invited_by,accepted_at,role)
      values ('${PLAYBOOK}','${ENTRA}','${OWNER}',now(),'editor')`);
    const kept = await rows<{ n: number }>(
      `select sync_entra_group_memberships('${ANNA}', array['${ENTRA_OID.toUpperCase()}', '99999999-9999-4999-8999-999999999999']) as n`);
    expect(kept[0].n).toBe(1);
    expect(await rows(`select count(*)::int as n from access_groups`)).toEqual([{ n: 2 }]);
    expect(await roles(ANNA)).toEqual([{ playbook_id: PLAYBOOK, role: "editor" }]);
    expect(await roles(ANNA, PLAYBOOK)).toEqual([{ playbook_id: PLAYBOOK, role: "editor" }]);
    expect(await roles(ANNA, OTHER)).toEqual([]);
  });

  it("drops an Entra membership the next claim no longer lists, and ignores a stale one", async () => {
    await db.exec(`select sync_entra_group_memberships('${BELA}', array['${ENTRA_OID}'])`);
    expect(await roles(BELA)).toEqual([{ playbook_id: PLAYBOOK, role: "editor" }]);
    await db.exec(`update access_group_members set synced_at = now() - interval '8 days' where user_id = '${BELA}'`);
    expect(await roles(BELA)).toEqual([]);
    expect(await roles(BELA, "null", "interval '30 days'")).toEqual([{ playbook_id: PLAYBOOK, role: "editor" }]);
    await db.exec(`select sync_entra_group_memberships('${BELA}', array[]::text[])`);
    expect(await rows(`select count(*)::int as n from access_group_members where user_id = '${BELA}'`)).toEqual([{ n: 0 }]);
    // A local membership is not the claim's to remove.
    await db.exec(`select sync_entra_group_memberships('${ANNA}', array[]::text[])`);
    expect(await roles(ANNA)).toEqual([{ playbook_id: PLAYBOOK, role: "auditor" }]);
    // Fail-closed (missing claim / overage) is the same empty list: Entra rows
    // go, local rows stay, and a second call is a no-op.
    await db.exec(`select sync_entra_group_memberships('${ANNA}', array[]::text[])`);
    expect(await roles(ANNA)).toEqual([{ playbook_id: PLAYBOOK, role: "auditor" }]);
  });

  it("finds an account by its sign-in address, case-insensitively", async () => {
    expect(await rows(`select find_user_id_by_email(' anna@example.INVALID ') as id`)).toEqual([{ id: ANNA }]);
    expect(await rows(`select find_user_id_by_email('nobody@example.invalid') as id`)).toEqual([{ id: null }]);
  });

  it("labels a group share in the audit trail and removes shares with the group", async () => {
    const targets = await rows<{ operation: string; target: string }>(`
      select operation, target from audit_logs where target like 'collaborator:group:%' order by created_at`);
    expect(targets[0]).toEqual({ operation: "collaborator.invite", target: `collaborator:group:${TEAM} role=auditor` });
    await db.exec(`delete from access_groups where id = '${TEAM}'`);
    expect(await rows(`select count(*)::int as n from playbook_collaborators where group_id = '${TEAM}'`)).toEqual([{ n: 0 }]);
    expect(await roles(ANNA)).toEqual([]);
  });

  it("keeps the helpers away from client roles", async () => {
    const grants = await rows<{ fn: string; anon: boolean; authenticated: boolean; service: boolean }>(`
      select p.proname as fn,
        has_function_privilege('anon', p.oid, 'execute') as anon,
        has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
        has_function_privilege('service_role', p.oid, 'execute') as service
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in ('group_playbook_roles','sync_entra_group_memberships','find_user_id_by_email')
      order by p.proname`);
    expect(grants).toHaveLength(3);
    for (const grant of grants) expect(grant).toMatchObject({ anon: false, authenticated: false, service: true });
    expect(await rows(`select has_table_privilege('authenticated','public.access_group_members','select') as v`)).toEqual([{ v: false }]);
  });
});
