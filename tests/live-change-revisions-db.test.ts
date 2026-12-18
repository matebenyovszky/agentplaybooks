import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const OWNER = "00000000-0000-4000-8000-0000000000a1";
const OTHER = "00000000-0000-4000-8000-0000000000b1";
const PB = "00000000-0000-4000-8000-0000000000c1";
const PB2 = "00000000-0000-4000-8000-0000000000c2";
const SKILL = "00000000-0000-4000-8000-0000000000d1";
const MEMORY = "00000000-0000-4000-8000-0000000000e1";

// A listen stream polls one row per playbook. The row must move on every real
// write a client can see, and stay put on reads and bookkeeping.
describe("playbook change revisions and live-notification entitlements in PostgreSQL", () => {
  let db: PGlite;
  type Revision = { guide: number; tools: number; skills: number; memory: number; canvas: number };
  const revision = async (playbook = PB): Promise<Revision | undefined> => (await db.query<Revision>(
    `select guide::int, tools::int, skills::int, memory::int, canvas::int from playbook_change_revisions where playbook_id = '${playbook}'`,
  )).rows[0];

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
      insert into auth.users(id,email) values ('${OWNER}','owner@example.invalid'), ('${OTHER}','other@example.invalid');
      insert into playbooks(id,user_id,guid,name) values ('${PB}','${OWNER}','live-pb','Live'), ('${PB2}','${OWNER}','other-pb','Other');
    `);
  });

  afterAll(async () => {
    await db.close();
  });

  it("is idempotent when applied again over the folded schema", async () => {
    await db.exec(readFileSync("supabase/migrations/20261217120000_live_change_revisions.sql", "utf8"));
  });

  it("counts memory writes but not memory reads", async () => {
    await db.exec(`insert into memories(id,playbook_id,key,value) values ('${MEMORY}','${PB}','plan','{"step":1}')`);
    expect((await revision())?.memory).toBe(1);
    await db.exec(`update memories set access_count = access_count + 1, last_accessed_at = now() where id = '${MEMORY}'`);
    expect((await revision())?.memory).toBe(1);
    await db.exec(`update memories set value = '{"step":2}' where id = '${MEMORY}'`);
    expect((await revision())?.memory).toBe(2);
    await db.exec(`delete from memories where id = '${MEMORY}'`);
    expect((await revision())?.memory).toBe(3);
  });

  it("keeps each kind on its own counter", async () => {
    await db.exec(`
      insert into skills(id,playbook_id,name) values ('${SKILL}','${PB}','review');
      insert into skill_attachments(skill_id,filename,file_type,content,size_bytes) values ('${SKILL}','a.md','markdown','x',1);
      insert into mcp_servers(playbook_id,name) values ('${PB}','upstream');
      insert into playbook_runs(id,playbook_id,name) values ('00000000-0000-4000-8000-0000000000f1','${PB}','run');
      insert into canvas(playbook_id,name,slug,run_id) values ('${PB}','Notes','notes','00000000-0000-4000-8000-0000000000f1');
      update playbooks set description = 'Changed' where id = '${PB}';
    `);
    expect(await revision()).toEqual({ guide: 1, tools: 1, skills: 2, memory: 3, canvas: 1 });
    expect(await revision(PB2)).toBeUndefined();
  });

  it("ignores a star count change on the playbook", async () => {
    await db.exec(`update playbooks set star_count = star_count + 1 where id = '${PB}'`);
    expect((await revision())?.guide).toBe(1);
  });

  it("is invisible to clients and removed with the playbook", async () => {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [OWNER]);
    await db.exec("set role authenticated");
    await expect(db.query("select * from playbook_change_revisions")).rejects.toThrow(/permission denied/);
    await db.exec("reset role");
    await db.exec(`delete from playbooks where id = '${PB}'`);
    expect(await revision()).toBeUndefined();
  });

  it("lets a user read only their own entitlement and never grant one", async () => {
    await db.exec(`insert into account_entitlements(user_id, live_notifications) values ('${OWNER}', true), ('${OTHER}', false)`);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [OTHER]);
    await db.exec("set role authenticated");
    try {
      const rows = (await db.query<{ user_id: string }>("select user_id from account_entitlements")).rows;
      expect(rows.map((row) => row.user_id)).toEqual([OTHER]);
      await expect(db.exec(`update account_entitlements set live_notifications = true where user_id = '${OTHER}'`)).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });
});
