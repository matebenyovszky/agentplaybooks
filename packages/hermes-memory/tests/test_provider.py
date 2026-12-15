"""REST-contract tests; optionally exercise the real Hermes ABC/runtime imports."""
import copy
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import time
import types
import threading
import contextvars
import unittest
from unittest.mock import patch
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, unquote, urlsplit

PACKAGE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PACKAGE))
if os.environ.get("HERMES_SOURCE"):
    sys.path.insert(0, os.environ["HERMES_SOURCE"])
else:
    # Standalone tests substitute host services only; HTTP/client/provider logic is real.
    class Base:
        def sync_turn(self, *args, **kwargs): pass
        def on_session_end(self, *args, **kwargs): pass
        def shutdown(self): pass
    for name in ("agent", "agent.memory_provider", "agent.secret_scope", "hermes_constants", "utils"):
        sys.modules[name] = types.ModuleType(name)
    sys.modules["agent.memory_provider"].MemoryProvider = Base
    sys.modules["agent.memory_provider"].spawn_context_thread = lambda fn, **kw: threading.Thread(target=contextvars.copy_context().run, args=(fn,), daemon=True, **kw)
    sys.modules["agent.secret_scope"].get_secret = lambda key, default="": os.environ.get(key, default)
    sys.modules["hermes_constants"].get_hermes_home = lambda: Path(os.environ["HERMES_HOME"])
    sys.modules["utils"].read_json_or_empty = lambda p: json.loads(p.read_text()) if p.exists() else {}
    sys.modules["utils"].atomic_json_write = lambda p, v, **kwargs: p.write_text(json.dumps(v))

from agentplaybooks import AgentPlaybooksMemoryProvider, CONFIG_FILE, KEY_ENV, register
from agentplaybooks.client import Client, MemoryAPIError, NoRedirects

A, B, C = "0123456789abcdef", "abcdef0123456789", "fedcba9876543210"


class Service:
    """Fake existing REST API behind urllib; records auth and mimics version history."""
    def __init__(self):
        self.books = {guid: {"visibility": "private", "key": f"key-{guid}", "entries": {}, "history": {}} for guid in (A, B, C)}
        self.calls = []
        self.sso = set()  # playbooks the signed-in (Entra SSO) user may access

    def open(self, req, timeout=None):
        parts = urlsplit(req.full_url)
        segments = parts.path.split("/")
        guid = segments[3]
        book = self.books.get(guid)
        auth = req.get_header("X-api-key")
        if auth is None and req.get_header("Authorization") == "Bearer sso-token" and guid in self.sso:
            auth = book and book["key"]
        self.calls.append((req.method, guid, auth, req.full_url))
        def fail(code):
            raise HTTPError(req.full_url, code, "hidden error", {}, io.BytesIO(b"secret-server-body"))
        if not book:
            fail(404)
        if len(segments) == 4:
            if book["visibility"] == "private": fail(404)
            return io.BytesIO(json.dumps({"visibility": book["visibility"]}).encode())
        if auth != book["key"] and (req.method != "GET" or book["visibility"] == "private"):
            fail(401)
        params = {k: v[0] for k, v in parse_qs(parts.query).items()}
        entries = book["entries"]
        if req.method == "GET":
            if "key" in params:
                if params["key"] not in entries: fail(404)
                result = entries[params["key"]]
            elif "history_key" in params:
                result = book["history"].get(params["history_key"], [])
            else:
                result = [x for x in entries.values() if params.get("scope") == "all" or not x.get("is_archived")]
                if params.get("scope") == "all":
                    result += [{**x, "history_id": "revision"} for history in book["history"].values() for x in history]
                if "tags" in params: result = [x for x in result if params["tags"] in x.get("tags", [])]
                if "search" in params: result = [x for x in result if params["search"].lower() in json.dumps(x).lower()]
                offset, limit = int(params.get("offset", 0)), int(params.get("limit", 100))
                result = result[offset:offset + limit]
        else:
            key = unquote(segments[-1])
            if req.method == "DELETE":
                entries.pop(key, None)
                book["history"].pop(key, None)
                result = {"success": True}
            else:
                body = json.loads(req.data)
                old = entries.get(key)
                if old and old["value"] != body["value"]:
                    book["history"].setdefault(key, []).append(copy.deepcopy(old))
                entries[key] = {**(old or {}), "key": key, "memory_at": "2026-09-22T12:00:00Z", **body}
                result = entries[key]
        return io.BytesIO(json.dumps(result).encode())


class ProviderTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.home = Path(self.temp.name)
        self.service = Service()
        self.patch = patch("agentplaybooks.client.build_opener", return_value=self.service)
        self.patch.start()
        self.addCleanup(self.patch.stop)
        self.key_patch = patch("agentplaybooks.get_secret", side_effect=lambda name, default="": self.secrets.get(name, default))
        self.key_patch.start()
        self.addCleanup(self.key_patch.stop)
        self.secrets = {KEY_ENV: f"key-{A}"}
        self.home_patch = patch("agentplaybooks.get_hermes_home", return_value=self.home)
        self.home_patch.start()
        self.addCleanup(self.home_patch.stop)
        self.config(A)

    def config(self, guid, shared="", team=""):
        (self.home / CONFIG_FILE).parent.mkdir(parents=True, exist_ok=True)
        (self.home / CONFIG_FILE).write_text(json.dumps({"playbook_guid": guid, "base_url": "https://example.test",
                                                         "shared_playbooks": shared, "team_playbooks": team, "recall_mode": "automatic"}))

    def provider(self, session="session-1", **kwargs):
        p = AgentPlaybooksMemoryProvider()
        p.initialize(session, hermes_home=str(self.home), agent_identity="researcher", **kwargs)
        return p

    def call(self, provider, name, **args):
        return json.loads(provider.handle_tool_call("apb_memory_" + name, args))

    def test_cross_session_recall_correction_history_archive_and_forget(self):
        p = self.provider()
        self.call(p, "write", key="coffee", value="Coffee without sugar")
        p.shutdown()
        q = self.provider("session-2")
        self.assertIn("without sugar", q.prefetch("coffee"))
        # Simulate an editor update through the same REST contract.
        q.client.write("coffee", {"value": "Coffee with milk"})
        self.assertEqual(self.call(q, "read", key="coffee")["value"], "Coffee with milk")
        self.assertEqual(len(self.call(q, "history", key="coffee")), 1)
        self.call(q, "archive", key="coffee")
        self.assertEqual(q.prefetch("coffee"), "")
        self.assertTrue(self.call(q, "read", key="coffee")["is_archived"])
        self.assertEqual(len(self.call(q, "history", key="coffee")), 1)
        self.call(q, "delete", key="coffee")
        self.assertIn("error", self.call(q, "read", key="coffee"))
        self.assertEqual(self.call(q, "history", key="coffee"), [])

    def test_mirror_replace_and_remove_use_previous_content_and_stable_key(self):
        p = self.provider(user_id="alice")
        p.on_memory_write("add", "user", "Coffee without sugar")
        key = next(iter(self.service.books[A]["entries"]))
        p.on_session_switch("session-2")
        p.on_turn_start(2, "correction", author_id="bob")
        p.on_memory_write("replace", "user", "Coffee with milk", {"old_text": "without sugar", "previous_content": "Coffee without sugar"})
        entry = self.service.books[A]["entries"][key]
        self.assertEqual(entry["value"], "Coffee with milk")
        self.assertEqual(entry["metadata"]["session_id"], "session-2")
        self.assertEqual(entry["metadata"]["author_id"], "bob")
        self.call(p, "archive", key=key)
        p.on_memory_write("remove", "user", "", {"old_text": "with milk", "previous_content": "Coffee with milk"})
        self.assertFalse(self.service.books[A]["entries"])
        self.assertFalse(self.service.books[A]["history"])

    def test_readding_original_text_after_replacement_keeps_both_entries(self):
        p = self.provider()
        p.on_memory_write("add", "memory", "Coffee hot")
        p.on_memory_write("replace", "memory", "Coffee cold", {"previous_content": "Coffee hot"})
        p.on_memory_write("add", "memory", "Coffee hot")
        values = {e["value"] for e in self.service.books[A]["entries"].values()}
        self.assertEqual(values, {"Coffee hot", "Coffee cold"})

    def test_profile_isolation_and_explicit_shared_read_only_access(self):
        p = self.provider()
        self.call(p, "write", key="private", value="Alice's memory")
        self.config(B, A)
        self.secrets = {KEY_ENV: f"key-{B}", f"AGENTPLAYBOOKS_SHARED_{A.upper()}_API_KEY": f"key-{A}"}
        q = self.provider("other-session")
        self.assertEqual(self.call(q, "search"), [])
        self.assertEqual(self.call(q, "read", key="private", source=A)["value"], "Alice's memory")
        self.assertIn("error", self.call(q, "write", key="private", value="overwritten", source=A))
        self.assertIn("error", self.call(q, "search", source="9999999999999999"))
        self.call(q, "write", key="private", value="Bob's memory")
        self.assertEqual(self.call(p, "read", key="private")["value"], "Alice's memory")
        self.assertTrue(all(auth in (None, f"key-{guid}") for _, guid, auth, _ in self.service.calls))

    def test_team_memory_is_writable_shared_private_and_recalled(self):
        self.config(A, B, C)
        team_env = f"AGENTPLAYBOOKS_TEAM_{C.upper()}_API_KEY"
        self.secrets = {KEY_ENV: f"key-{A}", team_env: f"key-{C}", f"AGENTPLAYBOOKS_SHARED_{B.upper()}_API_KEY": f"key-{B}"}
        p = self.provider()
        self.assertIn(C, p.system_prompt_block())
        self.call(p, "write", key="case/lead", value="Company X is the lead tenderer", source=C)
        self.call(p, "write", key="note", value="personal note")
        self.assertIn("case/lead", self.service.books[C]["entries"])
        self.assertNotIn("case/lead", self.service.books[A]["entries"])
        self.assertNotIn("note", self.service.books[C]["entries"])
        self.assertEqual(self.call(p, "read", key="case/lead", source=C)["value"], "Company X is the lead tenderer")
        recalled = p.prefetch("tenderer")
        self.assertIn("tenderer", recalled)
        self.assertIn(C, recalled)
        self.call(p, "archive", key="case/lead", source=C)
        self.assertTrue(self.service.books[C]["entries"]["case/lead"]["is_archived"])
        self.call(p, "delete", key="case/lead", source=C)
        self.assertNotIn("case/lead", self.service.books[C]["entries"])
        # Shared stays read-only; an unconfigured team is refused; team writes use the team key only.
        self.assertIn("read-only", self.call(p, "write", key="x", value=1, source=B)["error"])
        self.assertIn("error", self.call(p, "write", key="x", value=1, source="9999999999999999"))
        self.assertTrue(all(auth in (None, f"key-{guid}") for _, guid, auth, _ in self.service.calls))
        # A team playbook that turns public is refused for writes, like personal memory.
        self.service.books[C]["visibility"] = "public"
        self.assertIn("error", self.call(p, "write", key="leak", value="must not upload", source=C))
        self.assertNotIn("leak", self.service.books[C]["entries"])

    def test_public_unlisted_wrong_key_and_visibility_change_fail_closed(self):
        for visibility in ("public", "unlisted"):
            self.service.books[A]["visibility"] = visibility
            p = self.provider()
            self.assertIn("private playbook", self.call(p, "search")["error"])
        self.service.books[A]["visibility"] = "private"
        self.secrets[KEY_ENV] = "wrong"
        self.assertIn("error", self.call(self.provider(), "search"))
        self.secrets[KEY_ENV] = f"key-{A}"
        p = self.provider()
        self.service.books[A]["visibility"] = "public"
        self.assertIn("error", self.call(p, "write", key="secret", value="must not upload"))
        self.assertNotIn("secret", self.service.books[A]["entries"])

    def sso_helper(self, returncode=0, stderr=b""):
        runs = []
        def run(argv, **kwargs):
            runs.append(argv)
            body = json.dumps({"access_token": "sso-token", "expires_at": time.time() + 3600}).encode()
            return types.SimpleNamespace(returncode=returncode, stdout=body if returncode == 0 else b"", stderr=stderr)
        return runs, patch("agentplaybooks.token_source.subprocess.run", side_effect=run)

    def test_entra_sso_token_command_replaces_playbook_keys(self):
        self.secrets = {}
        self.service.sso = {A, C}
        config = json.loads((self.home / CONFIG_FILE).read_text())
        config.update(team_playbooks=C, token_command=["apb", "token", "--entra", "--json"])
        (self.home / CONFIG_FILE).write_text(json.dumps(config))
        runs, helper = self.sso_helper()
        with helper:
            self.assertTrue(AgentPlaybooksMemoryProvider().is_available())
            p = self.provider()
            self.assertNotIn("error", self.call(p, "write", key="pref", value="tea"))
            self.assertNotIn("error", self.call(p, "write", key="case", value="shared", source=C))
        self.assertEqual(self.service.books[A]["entries"]["pref"]["value"], "tea")
        self.assertEqual(self.service.books[C]["entries"]["case"]["value"], "shared")
        # One helper run: the token is cached until shortly before it expires.
        self.assertEqual(runs, [["apb", "token", "--entra", "--json"]])

    def test_entra_sso_helper_failure_is_reported_without_a_key(self):
        self.secrets = {"AGENTPLAYBOOKS_TOKEN_COMMAND": json.dumps(["apb", "token", "--entra", "--json"])}
        _, helper = self.sso_helper(returncode=1, stderr=b"Run 'agentplaybooks login --entra'.\n")
        with helper:
            self.assertTrue(AgentPlaybooksMemoryProvider().is_available())
            error = self.call(self.provider(), "search")["error"]
        self.assertIn("login --entra", error)
        self.assertEqual(self.service.calls, [])

    def test_recall_skips_acknowledgements_repeats_and_resets_after_write(self):
        p = self.provider()
        self.service.calls.clear()
        for text in ("Köszönöm!", "Rendben.", "Szia", "oké", "Thank you"):
            self.assertEqual(p.prefetch(text), "")
        self.assertEqual(self.service.calls, [])
        # First use includes the legacy private-memory proof, not startup or
        # acknowledgement traffic. Later turns reuse that read proof.
        p.prefetch("coffee", session_id="one")
        self.assertEqual(len(self.service.calls), 3)
        p.prefetch("coffee", session_id="one")
        self.assertEqual(len(self.service.calls), 3)
        p.prefetch("coffee", session_id="two")
        self.assertEqual(len(self.service.calls), 4)
        self.call(p, "write", key="coffee", value="coffee preference")
        self.service.calls.clear()
        self.assertIn("coffee", p.prefetch("coffee", session_id="one"))
        self.assertEqual(len(self.service.calls), 1)

    def test_recall_failure_stops_source_and_cools_down_without_blocking_explicit_search(self):
        p = self.provider()
        now = [100.0]
        p.recall.clock = lambda: now[0]
        with patch.object(p.client, "search", side_effect=MemoryAPIError("offline")) as search:
            p.prefetch("coffee project deadlines preferences")
            self.assertEqual(search.call_count, 1)
            p.prefetch("another different question")
            self.assertEqual(search.call_count, 1)
            self.call(p, "search", query="coffee")
            self.assertEqual(search.call_count, 2)
            now[0] += 61
            p.prefetch("coffee project deadlines preferences")
            self.assertEqual(search.call_count, 3)

    def test_recall_repeat_window_expires_and_history_is_bounded(self):
        p = self.provider()
        now = [100.0]
        p.recall.clock = lambda: now[0]
        with patch.object(p.client, "search", return_value=[]) as search:
            p.prefetch("coffee")
            now[0] += 31
            p.prefetch("coffee")
            self.assertEqual(search.call_count, 2)
            for i in range(70):
                p.prefetch("coffee " + str(i))
            self.assertLessEqual(len(p.recall.recent), 64)

    def test_registration_and_availability_are_offline(self):
        collected = []
        register(types.SimpleNamespace(register_memory_provider=collected.append))
        self.assertTrue(collected[0].is_available())
        self.assertFalse(self.service.calls)
        self.assertEqual(collected[0].name, "agentplaybooks-memory")

    def test_reimporting_the_token_source_module_keeps_initialize_working(self):
        # The package has a `token_source` submodule. A function of that name in
        # the package was replaced by the module whenever something imported
        # `agentplaybooks.token_source` afresh (Hermes loading the plugin for
        # another profile), and initialize then failed with "'module' object is not callable".
        import importlib
        original = sys.modules.pop("agentplaybooks.token_source")
        try:
            # A fresh load of the submodule sets it as the package attribute.
            importlib.import_module("agentplaybooks.token_source")
            p = self.provider()
        finally:
            sys.modules["agentplaybooks.token_source"] = original
            sys.modules["agentplaybooks"].token_source = original
        self.assertEqual(p.client.guid, A)
        self.assertTrue(p.is_available())

    def test_default_explicit_mode_and_initialization_make_no_requests(self):
        config = json.loads((self.home / CONFIG_FILE).read_text())
        config.pop("recall_mode")
        (self.home / CONFIG_FILE).write_text(json.dumps(config))
        p = self.provider()
        self.assertFalse(self.service.calls)
        for _ in range(20):
            self.assertEqual(p.prefetch("coffee preferences"), "")
        self.assertFalse(self.service.calls)
        self.assertEqual(self.call(p, "search", query="coffee"), [])
        self.assertTrue(self.service.calls)

    def test_rejected_key_is_cooled_down_and_reinitialize_uses_new_account(self):
        self.secrets[KEY_ENV] = "wrong"
        p = self.provider()
        for _ in range(10):
            self.assertIn("error", self.call(p, "search"))
        self.assertEqual(len(self.service.calls), 1)
        self.config(B)
        self.secrets[KEY_ENV] = f"key-{B}"
        self.service.calls.clear()
        p.initialize("new-account", hermes_home=str(self.home), agent_context="primary")
        self.assertFalse(self.service.calls)
        self.assertEqual(self.call(p, "search"), [])
        self.assertTrue(all(guid == B for _, guid, _, _ in self.service.calls))

    def test_automatic_recall_suppresses_repeated_queries_and_refreshes_after_write(self):
        p = self.provider()
        self.call(p, "write", key="coffee", value="coffee preference")
        self.assertIn("preference", p.prefetch("coffee"))
        self.service.calls.clear()
        self.assertEqual(p.prefetch("coffee"), "")
        self.assertFalse(self.service.calls)
        self.call(p, "write", key="coffee", value="coffee changed")
        self.assertIn("changed", p.prefetch("coffee"))

    def test_setup_saves_no_credentials_and_accepts_native_schema(self):
        p = AgentPlaybooksMemoryProvider()
        p.save_config({"playbook_guid": B, "api_key": "should-not-be-written"}, str(self.home))
        content = (self.home / CONFIG_FILE).read_text()
        self.assertNotIn("should-not-be-written", content)
        self.assertEqual(json.loads(content)["playbook_guid"], B)
        self.assertTrue(any(s.get("secret") and s.get("env_var") == KEY_ENV for s in p.get_config_schema()))

    def test_non_primary_cannot_write_and_no_transcripts_are_uploaded(self):
        for context in ("subagent", "cron", "flush"):
            p = self.provider(agent_context=context)
            self.assertIn("error", self.call(p, "write", key="x", value="x"))
            p.on_memory_write("add", "user", "should not save")
            p.sync_turn("sensitive transcript", "answer")
            p.on_session_end([{"role": "user", "content": "sensitive transcript"}])
        self.assertFalse(self.service.books[A]["entries"])
        self.assertFalse(any(method != "GET" for method, *_ in self.service.calls))

    def test_ambiguous_mirror_does_not_delete_multiple_entries(self):
        p = self.provider()
        p.on_memory_write("add", "memory", "Coffee hot")
        p.on_memory_write("add", "memory", "Coffee hot")
        with self.assertRaisesRegex(ValueError, "uniquely"):
            p.on_memory_write("remove", "memory", "", {"previous_content": "Coffee hot"})
        self.assertEqual(len(self.service.books[A]["entries"]), 2)

    def test_network_errors_are_visible_without_secret_or_success_claim(self):
        p = self.provider()
        with patch.object(self.service, "open", side_effect=URLError("credential=secret-value")):
            result = self.call(p, "write", key="x", value="x")
        self.assertIn("error", result)
        self.assertNotIn("secret-value", json.dumps(result))
        self.assertFalse(self.service.books[A]["entries"])

    def test_keys_are_encoded_and_search_is_literal(self):
        p = self.provider()
        self.call(p, "write", key="space / unicode árvíz", value="100%_literal")
        self.assertEqual(len(self.call(p, "search", query="100%_literal")), 1)
        self.assertEqual(self.call(p, "search", query="unrelated question"), [])
        self.assertEqual(self.call(p, "read", key="space / unicode árvíz")["value"], "100%_literal")

    def test_mirror_never_uses_partial_registry_substrings_as_identity(self):
        p = self.provider()
        p.on_memory_write("add", "memory", "Coffee cold")
        with self.assertRaisesRegex(ValueError, "uniquely"):
            p.on_memory_write("remove", "memory", "", {"old_text": "Coffee", "previous_content": "Coffee hot"})
        self.assertEqual(len(self.service.books[A]["entries"]), 1)
        with self.assertRaisesRegex(ValueError, "previous_content"):
            p.on_memory_write("remove", "memory", "", {"old_text": "Coffee cold"})
        self.assertEqual(len(self.service.books[A]["entries"]), 1)
        p.on_memory_write("remove", "memory", "", {"old_text": "irrelevant", "previous_content": "Coffee cold"})
        self.assertFalse(self.service.books[A]["entries"])

    def test_natural_question_recall_is_bounded_and_deduplicated(self):
        p = self.provider()
        self.call(p, "write", key="coffee", value="Coffee without sugar")
        self.assertIn("without sugar", p.prefetch("How do I like my coffee?"))
        self.assertEqual(p.prefetch("please tell me"), "")
        p.recall.reset()
        with patch.object(p.client, "search", return_value=[{"key": str(i), "value": "coffee " + "x" * 20000,
            "metadata": {"private_internal": "excluded"}} for i in range(20)]):
            recalled = p.prefetch("coffee coffee")
        self.assertLessEqual(len(recalled), 8000)
        self.assertNotIn("private_internal", recalled)
        self.assertLessEqual(len(recalled.splitlines()) - 1, 8)
        self.assertIn('"key": "0"', recalled)

    def test_recall_keeps_team_results_when_personal_source_is_slow(self):
        self.config(A, team=C)
        self.secrets[f"AGENTPLAYBOOKS_TEAM_{C.upper()}_API_KEY"] = f"key-{C}"
        p = self.provider()
        self.call(p, "write", key="coffee", value="coffee team preference", source=C)
        p.recall.budget = 0.1
        release = threading.Event()
        def slow(**kwargs):
            release.wait(2)
            return []
        try:
            with patch.object(p.client, "search", side_effect=slow):
                recalled = p.prefetch("coffee")
                self.assertIn("team preference", recalled)
        finally:
            release.set()

    def test_recall_workers_inherit_context_and_limit_calls(self):
        p = self.provider()
        marker = contextvars.ContextVar("profile_test", default="wrong")
        token = marker.set("right")
        seen = []
        def search(**kwargs):
            seen.append((marker.get(), kwargs))
            return []
        try:
            with patch.object(p.client, "search", side_effect=search):
                p.prefetch("one two three four five six")
        finally:
            marker.reset(token)
        self.assertEqual(len(seen), 4)
        self.assertTrue(all(value == "right" and 0 < args["timeout"] <= 2.5 for value, args in seen))

    def test_invalid_config_urls_and_redirects(self):
        for url in ("http://external.example", "https://user:secret@example.com", "https://example.com?key=secret", "file:///tmp"):
            with self.assertRaises(ValueError): Client(url, A, "key")
        self.assertIsNone(NoRedirects().redirect_request(None, None, 302, "", {}, "https://evil.example"))

    def test_insecure_http_requires_explicit_opt_in(self):
        with self.assertRaises(ValueError): Client("http://intranet.example:8007", A, "key")
        self.assertEqual(Client("http://intranet.example:8007/", A, "key", True).base_url, "http://intranet.example:8007")
        for url in ("https://user:secret@example.com", "http://intranet.example?key=secret", "file:///tmp"):
            with self.assertRaises(ValueError): Client(url, A, "key", True)


if __name__ == "__main__":
    unittest.main()
