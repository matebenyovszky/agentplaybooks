import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const OWNER = "00000000-0000-4000-8000-0000000000a1";
const PB = "00000000-0000-4000-8000-0000000000c1";
const PB2 = "00000000-0000-4000-8000-0000000000c2";
const RUN = "00000000-0000-4000-8000-0000000000f1";

// get_changes and the listen notification read this log: one row per real
// memory or canvas write, saying which key or which canvas sections moved.
describe("playbook change log in PostgreSQL", () => {
  let db: PGlite;
  type Change = { op: string; kind: string; ref: string; sections: string[] | null; actor_type: string | null; actor_id: string | null };
  const changes = async (playbook = PB) => (await db.query<Change>(
    `select op, kind, ref, sections, actor_type, actor_id from playbook_changes where playbook_id = '${playbook}' order by id`,
  )).rows;
  const sections = (...items: Array<[string, string]>) =>
    JSON.stringify(items.map(([id, content]) => ({ id, heading: id, level: 2, content, locked_by: null, locked_at: null })));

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
      insert into auth.users(id,email) values ('${OWNER}','owner@example.invalid');
      insert into playbooks(id,user_id,guid,name) values ('${PB}','${OWNER}','log-pb','Log'), ('${PB2}','${OWNER}','other-pb','Other');
    `);
  });

  afterAll(async () => {
    await db.close();
  });

  it("is idempotent when applied again over the folded schema", async () => {
    await db.exec(readFileSync("supabase/migrations/20261218120000_playbook_change_log.sql", "utf8"));
  });

  it("logs memory writes by key with the writer, and skips reads", async () => {
    await db.exec(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
    await db.exec(`select set_config('request.headers', '{"x-apb-actor":"api_key:agent-a"}', false)`);
    await db.exec(`insert into memories(playbook_id,key,value) values ('${PB}','plan','{"step":1}')`);
    await db.exec(`update memories set access_count = access_count + 1 where key = 'plan'`);
    await db.exec(`update memories set value = '{"step":2}' where key = 'plan'`);
    await db.exec(`update memories set key = 'plan-v2' where key = 'plan'`);
    await db.exec(`delete from memories where key = 'plan-v2'`);
    await db.exec(`select set_config('request.headers', '', false)`);
    const rows = await changes();
    expect(rows.map((row) => `${row.op}:${row.ref}`)).toEqual([
      "insert:plan", "update:plan", "delete:plan", "insert:plan-v2", "delete:plan-v2",
    ]);
    expect(rows[0]).toMatchObject({ kind: "memory", actor_type: "api_key", actor_id: "agent-a" });
  });

  it("names the canvas sections a write changed", async () => {
    await db.exec(`
      delete from playbook_changes;
      insert into playbook_runs(id,playbook_id,name) values ('${RUN}','${PB}','run');
      insert into canvas(playbook_id,name,slug,run_id,sections) values ('${PB}','Notes','notes','${RUN}','${sections(["intro", "a"], ["plan", "b"])}');
      update canvas set sections = '${sections(["intro", "a"], ["plan", "changed"], ["risks", "new"])}' where slug = 'notes';
    `);
    const rows = await changes();
    expect(rows.map((row) => [row.op, row.ref, row.sections])).toEqual([
      ["insert", `${RUN}/notes`, ["intro", "plan"]],
      ["update", `${RUN}/notes`, ["plan", "risks"]],
    ]);
  });

  it("does not log skills, tools or the playbook itself", async () => {
    await db.exec(`
      delete from playbook_changes;
      insert into skills(playbook_id,name) values ('${PB}','review');
      insert into mcp_servers(playbook_id,name) values ('${PB}','upstream');
      update playbooks set description = 'Changed' where id = '${PB}';
    `);
    expect(await changes()).toEqual([]);
  });

  it("is invisible to clients and removed with the playbook", async () => {
    await db.exec(`insert into memories(playbook_id,key,value) values ('${PB2}','x','{}')`);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [OWNER]);
    await db.exec("set role authenticated");
    await expect(db.query("select * from playbook_changes")).rejects.toThrow(/permission denied/);
    await db.exec("reset role");
    await db.exec(`delete from playbooks where id = '${PB2}'`);
    expect(await changes(PB2)).toEqual([]);
  });
});
