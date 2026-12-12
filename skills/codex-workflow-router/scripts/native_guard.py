"""Parent-owned native dispatch ledger. No prompts or message bodies are persisted."""
import argparse
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import tomllib
from uuid import UUID

LIMIT = 8
UNKNOWN = "UNKNOWN"
BUSY = {"reserved", "bound", "checkpoint"}

# Global AGENTS.md §4 admits only these parents and assistants at the second level.
PARENT_ROLES = {
    "kb-01-diagnosis", "kb-02-development", "kb-03-review", "kb-04-remediation",
    "kb-05-validation",
}
ASSISTANT_ROLES = {
    "doc-writer", "fe-designer", "image-analyst", "log-forensics", "mini-coder",
    "night-guard", "run-trace-auditor", "spc-data-analyst", "wpf-designer", "x-topic-scout",
    "architecture-diagrammer", "code-simplifier", "researcher", "github-researcher",
    "docs-researcher", "native-interop-specialist", "build-release-investigator",
    "ui-runtime-investigator",
}


class Blocked(ValueError):
    pass


def require(ok, reason):
    if not ok:
        raise Blocked(reason)


def preset(home, role):
    require(re.fullmatch(r"[\w-]+", role), "INVALID_ROLE")
    path = home / "agents" / (role.replace("_", "-") + ".toml")
    with path.open("rb") as f:
        data = tomllib.load(f)
    require(data["name"] == role, "ROLE_MISMATCH")
    return data


def final_header(key, record):
    fields = {"DISPATCH_ID": key, "CONTRACT_REVISION": record["revision"]}
    if record["formal"]:
        fields.update(PROJECT_ID=record["project"], MILESTONE_ID=record["milestone"])
    return " ".join(f"{name}={value}" for name, value in fields.items() if value)


def reserve(records, home, root, key, role, path, *, parent=None, project=None,
            milestone=None, revision=None, formal=False, isolate=False, readonly=False,
            continues=None, root_turn=None, limit=LIMIT):
    require(re.fullmatch(r"[\w.-]+", key) and key not in records, "DUPLICATE_OR_BAD_ID")
    require(not formal or all(s and s.strip() and s != UNKNOWN for s in
                              (project, milestone, revision)), "FORMAL_FIELDS_MISSING")
    identity = (revision, project, milestone) if formal else (revision,)
    require(all(not s or re.fullmatch(r"\S+", s) for s in identity), "BAD_FINAL_HEADER_VALUE")
    require(sum(x["status"] in BUSY for x in records.values()) < min(limit, LIMIT), "TREE_FULL")
    data = preset(home, role)
    sender, prefix = root, "/root"
    readonly = readonly or isolate or data.get("sandbox_mode") == "read-only"
    if parent:
        owner = records.get(parent, {})
        require(owner.get("status") == "bound" and owner["parent"] is None
                and owner["role"] in PARENT_ROLES and role in ASSISTANT_ROLES
                and data.get("agents", {}).get("enabled") is False, "INVALID_PARENT_OR_LEAF")
        sender, prefix = owner["thread"], owner["path"]
        readonly |= owner["readonly"]
        isolate |= owner["isolate"]
        root_turn = owner["root_turn"]
    require(re.fullmatch(re.escape(prefix) + r"/[a-z0-9_]+", path), "INVALID_PATH")
    require(not any(r["status"] in BUSY and r["path"] == path for r in records.values()),
            "PATH_BUSY")
    record = dict(status="reserved", parent=parent, sender=sender, path=path, role=role,
                  project=project, milestone=milestone, revision=revision, formal=formal,
                  isolate=isolate, readonly=readonly, root_turn=root_turn,
                  model=data["model"], effort=data["model_reasoning_effort"])
    if continues:
        old = records.get(continues, {})
        require(old.get("status") == "stopped", "OLD_WRITER_NOT_STOPPED")
        for field in ("role", "sender", "project", "milestone", "revision", "formal", "isolate", "readonly"):
            require(record[field] == old[field], "CONTINUATION_DRIFT")
        old["status"] = "superseded"
        record["continues"] = continues
    records[key] = record
    header = final_header(key, record)
    instruction = ("请将下一行逐字作为 final 第一行，发送前核对，不加反引号、前缀或正文。仅一次 final 回直接父级。"
                   "先按证据源筛工具，匹配过多只报数量再收窄，不贴全清单。按标题取适用条款，同版数据合并取数。普通回包每项尽量一行结论和定位，保留必填字段、反证和缺口，续作按检查点格式。\n")
    return {"status": "reserved", "role": role, "path": path,
            "final_header": header, "dispatch_prefix": instruction + header + "\n"}


def runtime(log):
    """Use the most recent turn only. Stale completions never close a newer turn."""
    ctx, settings, done = {}, {}, {}
    with log.open("rb") as f:
        header = json.loads(f.readline())
        require(header["type"] == "session_meta", "BAD_SESSION")
        meta = header["payload"]
        turn = None
        for line in f:
            if not line.endswith(b"\n"):
                continue  # the active writer may still be appending
            if not any(tag in line for tag in (b'"task_started"', b'"turn_context"',
                                              b'"thread_settings_applied"', b'"task_complete"')):
                continue
            row = json.loads(line)
            v = row["payload"]
            if row["type"] == "turn_context":
                require(v["turn_id"] == turn, "CONTEXT_TURN_MISMATCH")
                ctx = v
            elif row["type"] == "event_msg":
                if v["type"] == "task_started":
                    turn, ctx, settings, done = v["turn_id"], {}, {}, {}
                elif v["type"] == "thread_settings_applied":
                    require(v["thread_id"] == meta["id"], "SETTINGS_SOURCE_MISMATCH")
                    settings = v["thread_settings"]
                elif v["type"] == "task_complete" and v["turn_id"] == turn:
                    done = v
    require(ctx, "TURN_CONTEXT_PENDING")
    return meta, ctx, settings, done


def verify(record, log, *, final=False):
    meta, ctx, settings, done = runtime(log)
    spawn = meta["source"]["subagent"]["thread_spawn"]
    require(spawn["parent_thread_id"] == record["sender"], "WRONG_SENDER")
    for field, wanted in (("agent_role", record["role"]), ("agent_path", record["path"])):
        require(spawn.get(field) == wanted and meta.get(field, wanted) == wanted, "WRONG_" + field.upper())
    for field, value in (("thread", meta["id"]), ("turn", ctx["turn_id"]),
                         ("root_turn", ctx["root_turn_id"])):
        require(value and (not record.get(field) or record[field] == value), "WRONG_" + field.upper())
    for obj, name, expected in [(ctx, "model", "model"), (settings, "model", "model"),
                                (ctx, "effort", "effort"), (settings, "reasoning_effort", "effort")]:
        require(not obj.get(name) or obj[name] == record[expected], "SUBAGENT_TIER_BLOCKED:" + name)
    for source in (settings, ctx):
        require(source.get("service_tier") in (None, "default"), "SUBAGENT_TIER_BLOCKED:service")
    tier = settings.get("service_tier") or ctx.get("service_tier") or UNKNOWN
    sandbox = (ctx.get("sandbox_policy") or {}).get("type") or UNKNOWN
    restricted = sandbox == "read-only" and all(
        (o.get("sandbox_policy") or {}).get("type") in (None, "read-only")
        and (o.get("permission_profile") or {}).get("type") != "disabled"
        and (o.get("active_permission_profile") or {}).get("id") in (None, ":read-only")
        for o in (ctx, settings))
    require(not record["isolate"] or restricted, "READ_ONLY_ISOLATION_UNCONFIRMED")
    access = "sandbox-read-only" if restricted else ("instruction-only" if record["readonly"] else "normal")
    observed = dict(thread=meta["id"], turn=ctx["turn_id"], root_turn=ctx["root_turn_id"],
                    model=ctx.get("model") or settings.get("model") or UNKNOWN,
                    effort=ctx.get("effort") or settings.get("reasoning_effort") or UNKNOWN,
                    tier=tier, sandbox=sandbox, access=access)
    if final:
        require(done and done.get("root_turn_id") == ctx["root_turn_id"], "FINAL_PENDING")
        require(done.get("last_agent_message"), "EMPTY_FINAL")
    return observed, done.get("last_agent_message") or ""


def update(records, key, action, log=None, stopped=False, *, thread=None, turn=None):
    entry = records.get(key, {})
    require(entry.get("status") in BUSY, "UNKNOWN_OR_CLOSED_DISPATCH")
    if action in ("accept", "stop"):
        require(not any(v.get("parent") == key and v["status"] in BUSY
                        for v in records.values()), "CHILD_BUSY")
    if action == "stop":
        require(stopped, "STOP_CONFIRMATION_REQUIRED")
        entry["status"] = "stopped"
        return {"status": "stopped"}
    require(action in ("check", "accept") and log, "LOG_REQUIRED")
    require(entry["status"] != "checkpoint", "CHECKPOINT_STOP_REQUIRED")
    if action == "accept":
        require(entry["status"] == "bound", "DISPATCH_NOT_BOUND")
    else:
        require(thread and turn, "EXPECTED_THREAD_AND_TURN_REQUIRED")
    if entry["status"] == "bound":
        require(all(entry.get(field) for field in ("thread", "turn", "root_turn")), "INCOMPLETE_BINDING")
    observed, message = verify(entry, log, final=action == "accept")
    require(not any(k != key and v.get("turn") == observed["turn"] for k, v in records.items()),
            "TURN_ALREADY_BOUND")
    if action == "check":
        require(thread == observed["thread"], "WRONG_THREAD")
        require(turn == observed["turn"], "WRONG_TURN")
        require(not any(k != key and v.get("thread") == thread
                        and (v["status"] in BUSY or entry.get("continues"))
                        for k, v in records.items()),
                "THREAD_ALREADY_BOUND")
        entry.update({k: observed[k] for k in ("thread", "turn", "root_turn")})
        entry["status"] = "bound"
    else:
        header, _, body = message.partition("\n")
        require(header.removesuffix("\r") == final_header(key, entry), "BAD_FINAL_HEADER")
        require(body.strip(), "EMPTY_FINAL_BODY")
        marker, _, details = body.partition("\n")
        if marker.removesuffix("\r") == "CONTINUATION_CHECKPOINT":
            require(details.strip(), "EMPTY_CHECKPOINT_BODY")
            entry["status"] = "checkpoint"
        else:
            entry["status"] = "accepted"
    return dict(status=entry["status"], **observed)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    sub = cli.add_subparsers(dest="action", required=True)
    start = sub.add_parser("reserve")
    start.add_argument("key")
    start.add_argument("role")
    start.add_argument("path")
    for arg in ("parent", "project", "milestone", "revision", "continues", "root-turn"):
        start.add_argument("--" + arg)
    start.add_argument("--limit", type=int, default=LIMIT)
    start.add_argument("--formal", action="store_true")
    start.add_argument("--isolate", action="store_true")
    start.add_argument("--readonly", action="store_true")
    for action in ("check", "accept"):
        cmd = sub.add_parser(action)
        cmd.add_argument("key")
        cmd.add_argument("log", type=Path)
        if action == "check":
            cmd.add_argument("--thread", required=True)
            cmd.add_argument("--turn", required=True)
    stop = sub.add_parser("stop")
    stop.add_argument("key")
    stop.add_argument("--stopped", action="store_true", required=True)
    argv = vars(cli.parse_args())
    action, key = argv.pop("action"), argv.pop("key")
    home = Path(os.getenv("CODEX_HOME") or Path.home() / ".codex")
    root = str(UUID(os.environ["CODEX_THREAD_ID"]))
    directory = home / "tmp" / "native-guard"
    directory.mkdir(parents=True, exist_ok=True)
    state = directory / (root + ".json")
    if "log" in argv:
        log = argv["log"].resolve(strict=True)
        require(log.is_relative_to((home / "sessions").resolve())
                and log.match("rollout-*.jsonl"), "NOT_LOCAL_SESSION")
        argv["log"] = log

    # Only the root owns admissions. Fail closed on overlapping commands.
    lock = state.with_suffix(".lock")
    with lock.open("x") as owner:
        try:
            records = json.loads(state.read_bytes()) if state.exists() else {}
            if action == "reserve":
                result = reserve(records, home, root, key, **argv)
            else:
                result = update(records, key, action, **argv)
            with tempfile.NamedTemporaryFile(dir=directory, delete=False) as buf:
                buf.write(json.dumps(records, ensure_ascii=False).encode("utf-8"))
            os.replace(buf.name, state)
        finally:
            owner.close()
            lock.unlink()
    print(json.dumps(dict(dispatch=key, active=sum(v["status"] in BUSY
          for v in records.values()), **result), ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, TypeError, ValueError, AttributeError) as exc:
        print(str(exc) if isinstance(exc, Blocked) else "GUARD_UNAVAILABLE:" + type(exc).__name__,
              file=sys.stderr)
        sys.exit(2)
