"""Native receipt and tree policy checks. No desktop, network or real log writes."""
import json
from pathlib import Path
import tempfile
import unittest

import native_guard as guard


AUDIT_FIELDS = (
    "MCP_ROUTE=NONE:NO_RELEVANT_MCP",
    "MCP_EVIDENCE=NONE",
    "MCP_FALLBACK=NONE",
    "PROCESS_OWNERSHIP=NONE",
    "PROCESS_CLEANUP=NOT_NEEDED",
)


class NativeTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.log = self.home / 'case.jsonl'
        (self.home / 'agents').mkdir()
        for name, enabled, sandbox in [('kb-03-review', 'true', 'read-only'),
                                       ('log-forensics', 'false', 'workspace-write'),
                                       ('kb-02-development', 'false', 'workspace-write')]:
            (self.home / 'agents' / (name + '.toml')).write_text(
                f'name="{name}"\nmodel="astra"\nmodel_reasoning_effort="max"\n'
                f'sandbox_mode="{sandbox}"\n[agents]\nenabled={enabled}\n', encoding="utf-8")
        self.rows = {}
        self.reserve("one")
        self.write_log()

    def reserve(self, key, **kw):
        return guard.reserve(self.rows, self.home, "root", key, "kb-03-review", "/root/" + key, **kw)

    def write_log(self, message=None, *, activity=None, source=None,
                  model="astra", effort="max", tier="default", sandbox="danger-full-access",
                  disabled=True, turn="turn", thread="agent", completed=True):
        if message is None:
            message = "\n".join(("DISPATCH_ID=one", "Result", *AUDIT_FIELDS))
        src = dict(parent_thread_id="root", agent_role="kb-03-review", agent_path="/root/one")
        src.update(source or {})
        context = dict(turn_id=turn, root_turn_id="r", model=model, effort=effort,
                       sandbox_policy={"type": sandbox},
                       permission_profile={"type": "disabled" if disabled else "managed"})
        settings = dict(model=model, reasoning_effort=effort, service_tier=tier)
        settings.update(activity or {})
        items = [
            ("session_meta", dict(id=thread, source={"subagent": {"thread_spawn": src}})),
            ("event_msg", dict(type="task_started", turn_id=turn)),
            ("turn_context", context),
            ("event_msg", dict(type="thread_settings_applied", thread_id=thread, thread_settings=settings)),
        ]
        if completed:
            items.append(("event_msg", dict(type="task_complete", turn_id=turn,
                                            root_turn_id="r", last_agent_message=message)))
        self.log.write_text("".join(json.dumps(dict(type=t, payload=v)) + "\n"
                                    for t, v in items), encoding="utf-8")

    def accept(self, key="one"):
        return guard.update(self.rows, key, "accept", self.log)

    def check(self, key="one", *, thread="agent", turn="turn"):
        return guard.update(self.rows, key, "check", self.log, thread=thread, turn=turn)

    def test_realistic_once(self):
        # A legacy bound record contains the identity fields and needs no migration.
        del self.rows["one"]["audit"]
        self.rows["one"].update(status="bound", thread="agent", turn="turn", root_turn="r")
        self.write_log("DISPATCH_ID=one\nResult")
        self.assertEqual(self.accept()["access"], "instruction-only")
        with self.assertRaisesRegex(guard.Blocked, "CLOSED"):
            self.accept()

    def test_check_requires_independent_identity_and_accept_requires_binding(self):
        with self.assertRaisesRegex(guard.Blocked, "DISPATCH_NOT_BOUND"):
            self.accept()
        for missing in [dict(thread=None), dict(turn=None)]:
            with self.subTest(missing=missing), self.assertRaisesRegex(guard.Blocked, "EXPECTED_THREAD_AND_TURN"):
                self.check(**missing)
        for wrong in [dict(thread="another_agent"), dict(turn="another_turn")]:
            self.write_log(**wrong)
            with self.subTest(wrong=wrong), self.assertRaisesRegex(guard.Blocked, "WRONG_"):
                self.check()
        self.assertNotIn("thread", self.rows["one"])
        self.assertNotIn("turn", self.rows["one"])
        self.assertEqual(self.rows["one"]["status"], "reserved")
        self.write_log()
        self.assertEqual(self.check()["status"], "bound")

    def test_parent_path_role(self):
        for field in ["parent_thread_id", "agent_path", "agent_role"]:
            self.write_log(source={field: "another"})
            with self.subTest(field=field), self.assertRaisesRegex(guard.Blocked, "WRONG"):
                self.check()

    def test_wrong_dispatch_or_ambiguous_identity(self):
        self.check()
        for body in ["done\nDISPATCH_ID=one", "one\nResult", "\nDISPATCH_ID=one\nResult",
                     "DISPATCH_ID=one2\nDISPATCH_ID=one\nResult",
                     "DISPATCH_ID=one DISPATCH_ID=two\nResult", "`DISPATCH_ID=one`\nResult"]:
            self.write_log(body)
            with self.subTest(body=body), self.assertRaisesRegex(guard.Blocked, "BAD_FINAL_HEADER"):
                self.accept()

    def test_identity_requires_nonempty_body(self):
        self.check()
        for body in ["DISPATCH_ID=one", "DISPATCH_ID=one\r\n \r\n"]:
            self.write_log(body)
            with self.subTest(body=body), self.assertRaisesRegex(guard.Blocked, "EMPTY_FINAL_BODY"):
                self.accept()
        self.assertEqual(self.rows["one"]["status"], "bound")

    def test_model_effort_tier(self):
        for change in [dict(model="sol"), dict(effort="low"), dict(tier="priority"),
                       dict(activity={"model": "sol"}), dict(activity={"reasoning_effort": "low"})]:
            self.write_log(**change)
            with self.subTest(change=change), self.assertRaisesRegex(guard.Blocked, "TIER_BLOCKED"):
                self.check()

    def test_tier_unknown_is_not_default(self):
        self.write_log(tier=None)
        self.check()
        self.assertEqual(self.accept()["tier"], "UNKNOWN")

    def test_isolation(self):
        self.rows.clear()
        self.reserve("one", isolate=True, readonly=True)
        for sandbox in ["danger-full-access", "read-only"]:
            self.write_log(sandbox=sandbox)
            with self.assertRaisesRegex(guard.Blocked, "ISOLATION"):
                self.check()
        for activity in [{"permission_profile": {"type": "disabled"}},
                         {"sandbox_policy": {"type": "workspace-write"}},
                         {"active_permission_profile": {"id": ":workspace-write"}},
                         {"active_permission_profile": {"id": "custom"}}]:
            self.write_log(sandbox="read-only", disabled=False, activity=activity)
            with self.subTest(activity=activity), self.assertRaisesRegex(guard.Blocked, "ISOLATION"):
                self.check()
        self.write_log(sandbox="read-only", disabled=False,
                       activity={"active_permission_profile": {"id": ":read-only"}})
        self.check()
        self.assertEqual(self.accept()["access"], "sandbox-read-only")

    def test_explicit_readonly_without_sandbox_and_continuation(self):
        role_file = self.home / "agents" / "kb-03-review.toml"
        role_file.write_text(role_file.read_text(encoding="utf-8").replace("read-only", "workspace-write"),
                             encoding="utf-8")
        self.rows.clear()
        self.reserve("one", readonly=True)
        self.assertFalse(self.rows["one"]["isolate"])
        self.assertEqual(self.check()["access"], "instruction-only")
        guard.update(self.rows, "one", "stop", stopped=True)
        with self.assertRaisesRegex(guard.Blocked, "CONTINUATION_DRIFT"):
            self.reserve("two", continues="one")
        self.reserve("two", continues="one", readonly=True)

    def test_ordinary_header(self):
        self.rows.clear()
        dispatch = self.reserve("one", project="p", milestone="m")
        self.assertEqual(dispatch["final_header"], "DISPATCH_ID=one")
        header, instruction, body = (dispatch["dispatch_prefix"] + "scope").splitlines()
        self.assertIn("final 第一行", instruction)
        self.assertEqual((header, body), (dispatch["final_header"], "scope"))
        self.rows.clear()
        with self.assertRaisesRegex(guard.Blocked, "BAD_FINAL_HEADER_VALUE"):
            self.reserve("one", revision="R2\nextra")
        header = self.reserve("one", revision="R2")["final_header"]
        self.assertEqual(header, "DISPATCH_ID=one CONTRACT_REVISION=R2")
        self.assertNotIn("final_header", self.rows["one"])
        self.write_log("\n".join((header, "Result", *AUDIT_FIELDS)))
        self.check()
        self.assertEqual(self.accept()["status"], "accepted")

    def test_ordinary_vs_formal(self):
        with self.assertRaisesRegex(guard.Blocked, "FORMAL"):
            self.reserve("formal", formal=True)
        self.rows.clear()
        header = self.reserve("one", formal=True, project="p", milestone="m", revision="R2")["final_header"]
        self.assertEqual(header, "DISPATCH_ID=one CONTRACT_REVISION=R2 PROJECT_ID=p MILESTONE_ID=m")
        self.check()
        for wrong in ["DISPATCH_ID=one CONTRACT_REVISION=R2",
                      header.replace("CONTRACT_REVISION=R2", "CONTRACT_REVISION=R1"),
                      header.replace("PROJECT_ID=p", "PROJECT_ID=q"),
                      header.replace("MILESTONE_ID=m", "MILESTONE_ID=n"), header + " extra"]:
            self.write_log(wrong + "\n" + header + "\nResult")
            with self.subTest(wrong=wrong), self.assertRaisesRegex(guard.Blocked, "BAD_FINAL_HEADER"):
                self.accept()
        self.write_log("\r\n".join((header, "Example: DISPATCH_ID=one2 CONTRACT_REVISION=R1 PROJECT_ID=q MILESTONE_ID=n",
                                  *AUDIT_FIELDS)))
        self.assertEqual(self.accept()["status"], "accepted")

    def test_legacy_reserved_record_can_bind_and_accept(self):
        del self.rows["one"]["audit"]
        self.write_log("DISPATCH_ID=one\nResult")
        self.assertEqual(self.check()["status"], "bound")
        self.assertEqual(self.accept()["status"], "accepted")

    def test_audited_final_accepts_inline_and_markdown_fields(self):
        bodies = {
            "inline": "Result " + " ".join(AUDIT_FIELDS),
            "result after fields": "；".join(AUDIT_FIELDS) + "；结论已核实",
            "backticks": "Result\r\n" + "\r\n".join(f"`{field}`" for field in AUDIT_FIELDS),
            "bold": "Result\n" + "\n".join(f"**{field}**" for field in AUDIT_FIELDS),
        }
        for style, body in bodies.items():
            with self.subTest(style=style):
                self.rows.clear()
                self.reserve("one")
                self.assertIs(self.rows["one"]["audit"], True)
                self.write_log("DISPATCH_ID=one\r\n" + body)
                self.check()
                self.assertEqual(self.accept()["status"], "accepted")

    def test_audited_final_rejects_missing_empty_and_duplicate_fields(self):
        self.check()
        for index, field in enumerate(AUDIT_FIELDS):
            name = field.partition("=")[0]
            before, after = AUDIT_FIELDS[:index], AUDIT_FIELDS[index + 1:]
            for case, replacement in [("missing", ()), ("empty", (name + "= \t",)),
                                      ("duplicate", (field, field))]:
                with self.subTest(field=name, case=case):
                    self.write_log("\n".join(("DISPATCH_ID=one", "Result", *before, *replacement, *after)))
                    with self.assertRaisesRegex(guard.Blocked, "AUDIT|EMPTY_FINAL_BODY"):
                        self.accept()
                    self.assertEqual(self.rows["one"]["status"], "bound")

    def test_audited_final_rejects_fields_only_and_markdown_examples(self):
        self.check()
        audit = "\n".join(AUDIT_FIELDS)
        bodies = {
            "audit only": " ".join(AUDIT_FIELDS),
            "numbered list": "\n".join(f"{i}. {v}" for i, v in enumerate(AUDIT_FIELDS, 1)),
            "bullets": "\n".join(f"- **{v}**" for v in AUDIT_FIELDS),
            "blank result cell": " | ".join(AUDIT_FIELDS) + " |",
            "quote": "Result\n> " + "\n> ".join(AUDIT_FIELDS),
            "backtick fence": f"Result\n```text\n{audit}\n```",
            "tilde fence": f"Result\n~~~text\n{audit}\n~~~",
        }
        for case, body in bodies.items():
            with self.subTest(case=case):
                self.write_log("DISPATCH_ID=one\n" + body)
                with self.assertRaisesRegex(guard.Blocked, "AUDIT|EMPTY_FINAL_BODY"):
                    self.accept()
                self.assertEqual(self.rows["one"]["status"], "bound")

    def test_formal_final_requires_audit(self):
        self.rows.clear()
        header = self.reserve("one", formal=True, project="p", milestone="m", revision="R2")["final_header"]
        self.assertIs(self.rows["one"]["audit"], True)
        self.write_log(header + "\nResult")
        self.check()
        with self.assertRaisesRegex(guard.Blocked, "AUDIT|EMPTY_FINAL_BODY"):
            self.accept()
        self.assertEqual(self.rows["one"]["status"], "bound")

    def test_dispatch_instruction_cannot_be_the_final_header(self):
        self.rows.clear()
        header, instruction = self.reserve("one")["dispatch_prefix"].splitlines()
        self.write_log("\n".join((instruction, header, "Result", *AUDIT_FIELDS)))
        self.check()
        with self.assertRaisesRegex(guard.Blocked, "BAD_FINAL_HEADER"):
            self.accept()
        self.assertEqual(self.rows["one"]["status"], "bound")

    def test_checkpoint_marker_must_be_on_the_second_line_without_decoration(self):
        self.check()
        for marker in (" CONTINUATION_CHECKPOINT", "CONTINUATION_CHECKPOINT\t", "`CONTINUATION_CHECKPOINT`",
                       "## CONTINUATION_CHECKPOINT", "- CONTINUATION_CHECKPOINT", "1. **CONTINUATION_CHECKPOINT**",
                       "> CONTINUATION_CHECKPOINT", "\nCONTINUATION_CHECKPOINT"):
            with self.subTest(marker=marker):
                self.write_log("\n".join(("DISPATCH_ID=one", marker, "Remaining work", *AUDIT_FIELDS)))
                with self.assertRaisesRegex(guard.Blocked, "BAD_CHECKPOINT_MARKER"):
                    self.accept()
                self.assertEqual(self.rows["one"]["status"], "bound")

    def test_pending_and_bound_identity_cannot_change(self):
        self.write_log(completed=False)
        self.check()
        with self.assertRaisesRegex(guard.Blocked, "PENDING"):
            self.accept()
        for field in ("thread", "turn"):
            change = {field: "another"}
            self.write_log(**change)
            with self.subTest(field=field):
                with self.assertRaisesRegex(guard.Blocked, "WRONG_" + field.upper()):
                    self.check(**change)
                with self.assertRaisesRegex(guard.Blocked, "WRONG_" + field.upper()):
                    self.accept()

    def test_stop_continue_and_late(self):
        with self.assertRaisesRegex(guard.Blocked, "NOT_STOPPED"):
            self.reserve("two", continues="one")
        with self.assertRaisesRegex(guard.Blocked, "CONFIRMATION"):
            guard.update(self.rows, "one", "stop")
        guard.update(self.rows, "one", "stop", stopped=True)
        with self.assertRaisesRegex(guard.Blocked, "DRIFT"):
            self.reserve("two", continues="one", revision="R2")
        self.reserve("two", continues="one")
        with self.assertRaisesRegex(guard.Blocked, "CLOSED"):
            self.accept()

    def test_six_plus_two(self):
        self.check()
        for i in range(2, 7):
            self.reserve("a" + str(i))
        for key in ["x", "y"]:
            guard.reserve(self.rows, self.home, "root", key, "log-forensics", "/root/one/" + key, parent="one")
            self.assertTrue(self.rows[key]["readonly"])
        with self.assertRaisesRegex(guard.Blocked, "TREE_FULL"):
            self.reserve("ninth", limit=100)
        with self.assertRaisesRegex(guard.Blocked, "CHILD_BUSY"):
            self.accept()
        guard.update(self.rows, "x", "stop", stopped=True)
        self.assertEqual(self.reserve("ninth")["status"], "reserved")

    def test_duplicate_and_lower_limit(self):
        with self.assertRaisesRegex(guard.Blocked, "DUPLICATE"):
            self.reserve("one")
        with self.assertRaisesRegex(guard.Blocked, "TREE_FULL"):
            self.reserve("two", limit=1)

    def test_closed_thread_can_follow_up_but_turn_cannot_replay(self):
        self.check()
        self.accept()
        guard.reserve(self.rows, self.home, "root", "two", "kb-03-review", "/root/one")
        self.write_log("DISPATCH_ID=two\nResult", thread="new_agent")
        with self.assertRaisesRegex(guard.Blocked, "TURN_ALREADY_BOUND"):
            self.check("two", thread="new_agent")
        self.write_log("\n".join(("DISPATCH_ID=two", "Result", *AUDIT_FIELDS)), turn="new_turn")
        self.check("two", turn="new_turn")
        self.assertEqual(self.accept("two")["status"], "accepted")

    def test_busy_thread_cannot_bind_another_dispatch(self):
        self.check()
        self.reserve("two")
        self.write_log("DISPATCH_ID=two\nResult", turn="another_turn", source={"agent_path": "/root/two"})
        with self.assertRaisesRegex(guard.Blocked, "THREAD_ALREADY_BOUND"):
            self.check("two", turn="another_turn")

    def test_second_level_allowlist_and_leaf(self):
        self.check()
        with self.assertRaisesRegex(guard.Blocked, "INVALID_PARENT_OR_LEAF"):
            guard.reserve(self.rows, self.home, "root", "leaf", "kb-02-development", "/root/one/leaf", parent="one")
        self.rows["one"]["role"] = "kb-00-director"
        with self.assertRaisesRegex(guard.Blocked, "INVALID_PARENT_OR_LEAF"):
            guard.reserve(self.rows, self.home, "root", "leaf", "log-forensics", "/root/one/leaf", parent="one")
        self.rows["one"].update(role="kb-03-review", isolate=True)
        guard.reserve(self.rows, self.home, "root", "leaf", "log-forensics", "/root/one/leaf", parent="one")
        self.assertTrue(self.rows["leaf"]["isolate"])
        self.write_log(thread="leaf_agent", turn="leaf_turn", sandbox="read-only", disabled=False,
                       source={"parent_thread_id": "agent", "agent_role": "log-forensics", "agent_path": "/root/one/leaf"})
        self.check("leaf", thread="leaf_agent", turn="leaf_turn")
        with self.assertRaisesRegex(guard.Blocked, "INVALID_PARENT_OR_LEAF"):
            guard.reserve(self.rows, self.home, "root", "third", "log-forensics",
                          "/root/one/leaf/third", parent="leaf")

    def test_checkpoint_requires_stop_before_single_continuation(self):
        self.check()
        self.write_log("DISPATCH_ID=one\r\nCONTINUATION_CHECKPOINT\r\n \r\n")
        with self.assertRaisesRegex(guard.Blocked, "EMPTY_CHECKPOINT_BODY"):
            self.accept()
        self.write_log("DISPATCH_ID=one\r\nCONTINUATION_CHECKPOINT\r\nRemaining work")
        self.assertEqual(self.accept()["status"], "checkpoint")
        with self.assertRaisesRegex(guard.Blocked, "TREE_FULL"):
            self.reserve("other", limit=1)
        with self.assertRaisesRegex(guard.Blocked, "PATH_BUSY"):
            guard.reserve(self.rows, self.home, "root", "other", "kb-03-review", "/root/one")
        for action in (self.check, self.accept):
            with self.assertRaisesRegex(guard.Blocked, "CHECKPOINT_STOP_REQUIRED"):
                action()
        with self.assertRaisesRegex(guard.Blocked, "NOT_STOPPED"):
            self.reserve("two", continues="one")
        with self.assertRaisesRegex(guard.Blocked, "CONFIRMATION"):
            guard.update(self.rows, "one", "stop")
        guard.update(self.rows, "one", "stop", stopped=True)
        self.reserve("two", continues="one")
        with self.assertRaisesRegex(guard.Blocked, "NOT_STOPPED"):
            self.reserve("three", continues="one")
        with self.assertRaisesRegex(guard.Blocked, "CLOSED"):
            self.accept()
        self.write_log("DISPATCH_ID=two\nResult", turn="next_turn", source={"agent_path": "/root/two"})
        with self.assertRaisesRegex(guard.Blocked, "THREAD_ALREADY_BOUND"):
            self.check("two", turn="next_turn")
        self.write_log("\n".join(("DISPATCH_ID=two", "Result mentions CONTINUATION_CHECKPOINT", *AUDIT_FIELDS)), thread="next_agent",
                       turn="next_turn", source={"agent_path": "/root/two"})
        self.check("two", thread="next_agent", turn="next_turn")
        self.assertEqual(self.accept("two")["status"], "accepted")


if __name__ == "__main__":
    unittest.main()
