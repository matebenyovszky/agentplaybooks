import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const ALICE = "00000000-0000-4000-8000-0000000000a1"; // primary owner, leaves
const BOB = "00000000-0000-4000-8000-0000000000b1"; // co-owner
const EVE = "00000000-0000-4000-8000-0000000000e1"; // editor
const SHARED = "00000000-0000-4000-8000-0000000000c3";
const SOLO = "00000000-0000-4000-8000-0000000000d3";
const SECRET = "00000000-0000-4000-8000-0000000000f1";

// A team playbook must survive its owner leaving: a co-owner takes it over,
// the vault ciphertext is swapped in the same transaction, and offboarding
// leaves the team's keys alone.
describe("playbook co-owners and ownership transfer in PostgreSQL", () => {
  let db: PGlite;
  const one = async <T>(sql: string) => (await db.query<{ v: T }>(sql)).rows[0].v;
  const secretsFor = (previous: string, value = "new-ciphertext") =>
    JSON.stringify([{ id: SECRET, previous_encrypted_value: previous, encrypted_value: value, iv: "iv2", auth_tag: "tag2" }]);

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
    // Not folded into schema.sql: without it, deleting a playbook trips its own version trigger.
    await db.exec(readFileSync("supabase/migrations/20261010115900_playbook_delete_trigger.sql", "utf8"));
    await db.exec(`
      insert into auth.users(id,email) values ('${ALICE}','alice@example.invalid'), ('${BOB}','bob@example.invalid'), ('${EVE}','eve@example.invalid');
      insert into playbooks(id,user_id,guid,name) values ('${SHARED}','${ALICE}','shared-pb','Shared'), ('${SOLO}','${ALICE}','solo-pb','Solo');
      insert into playbook_collaborators(playbook_id,user_id,invited_by,invite_token_hash,invite_expires_at,accepted_at,role) values
        ('${SHARED}','${BOB}','${ALICE}','t1',now(),now(),'owner'),
        ('${SHARED}','${EVE}','${ALICE}','t2',now(),now(),'editor');
      insert into api_keys(playbook_id,key_hash,key_prefix) values ('${SHARED}','h1','apb_live_aaaa...'), ('${SOLO}','h2','apb_live_bbbb...');
      insert into user_api_keys(user_id,key_hash,key_prefix) values ('${ALICE}','h3','apb_live_cccc...');
      insert into secrets(id,playbook_id,name,encrypted_value,iv,auth_tag) values ('${SECRET}','${SHARED}','TOKEN','v2:old','iv1','tag1');
    `);
  });

  afterAll(async () => {
    await db.close();
  });

  it("accepts owner as a collaborator role", async () => {
    expect(await one<string>(`select role as v from playbook_collaborators where user_id = '${BOB}'`)).toBe("owner");
    await expect(db.exec(`insert into playbook_collaborators(playbook_id,invited_by,invite_token_hash,invite_expires_at,role)
      values ('${SHARED}','${ALICE}','t3',now(),'admin')`)).rejects.toThrow(/role_check/);
  });

  it("keeps a shared playbook's keys when its primary owner is offboarded", async () => {
    const result = await one<Record<string, number>>(`select revoke_account_credentials('${ALICE}') as v`);
    expect(result).toEqual({ user_api_keys: 1, playbook_api_keys: 1, secret_clients: 0, shared_playbooks_kept: 1 });
    expect(await one<boolean>(`select is_active as v from api_keys where key_hash = 'h1'`)).toBe(true);
    expect(await one<boolean>(`select is_active as v from api_keys where key_hash = 'h2'`)).toBe(false);
  });

  it("refuses a transfer to someone who is not an accepted co-owner", async () => {
    await expect(db.exec(`select transfer_playbook_ownership('${SHARED}','${ALICE}','${EVE}','[]')`))
      .rejects.toThrow(/accepted co-owner/);
  });

  it("refuses a transfer prepared from stale secrets or with a secret missing", async () => {
    await expect(db.exec(`select transfer_playbook_ownership('${SHARED}','${ALICE}','${BOB}','${secretsFor("v2:stale")}')`))
      .rejects.toThrow(/secrets changed/);
    await expect(db.exec(`select transfer_playbook_ownership('${SHARED}','${ALICE}','${BOB}','[]')`))
      .rejects.toThrow(/secrets changed/);
    const duplicated = JSON.stringify([...JSON.parse(secretsFor("v2:old")), ...JSON.parse(secretsFor("v2:old"))]);
    await expect(db.exec(`select transfer_playbook_ownership('${SHARED}','${ALICE}','${BOB}','${duplicated}')`))
      .rejects.toThrow(/secrets changed/);
    expect(await one<string>(`select user_id::text as v from playbooks where id = '${SHARED}'`)).toBe(ALICE);
  });

  it("refuses a transfer when the owner changed meanwhile", async () => {
    await expect(db.exec(`select transfer_playbook_ownership('${SHARED}','${EVE}','${BOB}','${secretsFor("v2:old")}')`))
      .rejects.toThrow(/ownership changed/);
  });

  it("lets a co-owner take over from a departed owner, swapping the ciphertext atomically", async () => {
    await db.exec(`update auth.users set banned_until = now() + interval '100 years' where id = '${ALICE}'`);
    const result = await one<Record<string, unknown>>(
      `select transfer_playbook_ownership('${SHARED}','${ALICE}','${BOB}','${secretsFor("v2:old")}') as v`);
    expect(result).toMatchObject({ owner_user_id: BOB, previous_owner_user_id: ALICE, previous_owner_kept: false, secrets_reencrypted: 1 });
    expect(await one<string>(`select user_id::text as v from playbooks where id = '${SHARED}'`)).toBe(BOB);
    expect(await one<string>(`select encrypted_value || '/' || iv || '/' || auth_tag as v from secrets where id = '${SECRET}'`))
      .toBe("new-ciphertext/iv2/tag2");
    // The new primary owner needs no membership row; the departed one gets none.
    expect(await one<number>(`select count(*)::int as v from playbook_collaborators where playbook_id = '${SHARED}' and role = 'owner'`)).toBe(0);
    expect(await one<string>(`select role as v from playbook_collaborators where user_id = '${EVE}'`)).toBe("editor");
    expect(await one<number>(`select count(*)::int as v from audit_logs where playbook_id = '${SHARED}' and operation = 'playbook.transfer'`)).toBe(1);
  });

  it("keeps an active previous owner as a co-owner, so a transfer can be reversed", async () => {
    await db.exec(`
      insert into playbook_collaborators(playbook_id,user_id,invited_by,invite_token_hash,invite_expires_at,accepted_at,role)
        values ('${SHARED}','${EVE}','${BOB}','t4',now(),now(),'owner')
      on conflict (playbook_id, user_id) where user_id is not null do update set role = 'owner';
    `);
    const result = await one<Record<string, unknown>>(
      `select transfer_playbook_ownership('${SHARED}','${BOB}','${EVE}','${secretsFor("new-ciphertext", "third")}') as v`);
    expect(result).toMatchObject({ previous_owner_kept: true });
    expect(await one<string>(`select role as v from playbook_collaborators where playbook_id = '${SHARED}' and user_id = '${BOB}'`)).toBe("owner");
    expect(await one<number>(`select count(*)::int as v from playbook_collaborators where playbook_id = '${SHARED}' and user_id = '${EVE}'`)).toBe(0);
  });

  it("lets a co-owner copy the private playbook, and nobody outside it", async () => {
    // EVE is now the primary owner and BOB a co-owner; ALICE has left.
    await db.exec(`insert into profiles(id, auth_user_id, display_name) values (gen_random_uuid(), '${EVE}', 'Eve')`);
    const fork = await one<{ user_id: string; visibility: string }>(
      `select fork_playbook_with_content('${SHARED}', '${BOB}', 'abcdef0123456789') as v`);
    expect(fork).toMatchObject({ user_id: BOB, visibility: "private" });
    await expect(db.exec(`select fork_playbook_with_content('${SHARED}', '${ALICE}', 'abcdef012345678a')`))
      .rejects.toThrow(/Playbook not found/);
  });

  it("will not delete the primary owner's account while the playbook has co-owners", async () => {
    // EVE is now the primary owner and BOB a co-owner.
    await expect(db.exec(`select delete_account('${EVE}')`)).rejects.toThrow(/primary owner of playbooks with co-owners/);
    expect(await one<number>(`select count(*)::int as v from playbooks where id = '${SHARED}'`)).toBe(1);
    // A co-owner's own account can go: only the membership disappears.
    await db.exec(`select delete_account('${BOB}')`);
    expect(await one<number>(`select count(*)::int as v from playbook_collaborators where playbook_id = '${SHARED}'`)).toBe(0);
    expect(await one<number>(`select count(*)::int as v from playbooks where id = '${SHARED}'`)).toBe(1);
  });

  it("cannot be called by API roles", async () => {
    for (const role of ["anon", "authenticated"]) {
      expect(await one<boolean>(`select has_function_privilege('${role}', 'public.transfer_playbook_ownership(uuid,uuid,uuid,jsonb)', 'execute') as v`)).toBe(false);
    }
    expect(await one<boolean>(`select has_function_privilege('service_role', 'public.transfer_playbook_ownership(uuid,uuid,uuid,jsonb)', 'execute') as v`)).toBe(true);
  });
});
