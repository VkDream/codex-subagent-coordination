"""Read explicit Codex model selectors without displaying unrelated settings."""

import argparse
import json
import os
from pathlib import Path
import re
import stat
import tomllib


CONFIG_FIELDS = ("model", "model_reasoning_effort", "service_tier")
AGENT_DEFAULTS = ("default_subagent_model", "default_subagent_reasoning_effort", None)
AUTOMATION_FIELDS = ("model", "reasoning_effort", "service_tier")
ARCHIVE_NAMES = {"archive", "archives", "archived", "archived_sessions", "99_archive", "backup", "backups"}
ARCHIVE_SUFFIX = re.compile(r"[.](?:archive|backup|bak)(?:[.-]|$)", re.I)
PROFILE_NAME = re.compile(r"[a-zA-Z0-9_-]+[.]config[.]toml")
SELECTOR = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,127}")
NO_DATA = object()


def is_archive(part):
    return part.lstrip(".").casefold() in ARCHIVE_NAMES or bool(ARCHIVE_SUFFIX.search(part))


def catalog_values(row, key, field):
    values = row.get(key)
    if not isinstance(values, list):
        return None
    if any(not isinstance(item, dict) or not isinstance(item.get(field), str) for item in values):
        return None
    return {item[field] for item in values}


def user_catalog_path(home, value):
    if home is None or not isinstance(value, str):
        return None
    path = Path(value)
    if (
        not path.is_absolute() or path.anchor.startswith("\\\\") or path.parent != home
        or path.suffix.casefold() != ".json" or ":" in path.name
        or is_archive(path.name) or path.name.casefold() == "auth.json"
    ):
        return None
    try:
        info = path.lstat()
    except (OSError, ValueError):
        return None
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        return None
    if getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        return None
    return path


class Inventory:
    def __init__(self, retired):
        self.retired = retired
        self.failed = False

    def report(self, code, path, field="", *, error=False):
        self.failed |= error
        print(f"{code}\t{json.dumps(str(path))}\t{field}")

    def physical(self, path):
        # Limit visits to the given paths, excluding links and Windows junctions.
        try:
            if path.resolve() == path:
                return True
        except (OSError, RuntimeError, ValueError):
            self.report("READ_ERROR", path, error=True)
            return False
        self.report("LINK_SKIPPED", path)
        return False

    def children(self, path):
        if not self.physical(path):
            return []
        try:
            return sorted(entry for entry in path.iterdir() if not is_archive(entry.name))
        except FileNotFoundError:
            return []
        except OSError:
            self.report("READ_ERROR", path, error=True)
            return []

    def read(self, path, parse, *, optional=False):
        if not self.physical(path):
            return NO_DATA
        try:
            with path.open("rb") as stream:
                return parse(stream)
        except FileNotFoundError:
            if not optional:
                self.report("MISSING", path, error=True)
        except (ValueError, OSError, RecursionError):
            # Parser errors can include arbitrary source text.
            self.report("PARSE_OR_READ_ERROR", path, error=True)
        return NO_DATA

    def catalog(self, path):
        data = self.read(path, json.load, optional=True)
        if data is NO_DATA:
            self.report("CATALOG_UNAVAILABLE", path)
            return None
        rows = data.get("models") if isinstance(data, dict) else None
        if not isinstance(rows, list) or any(
            not isinstance(row, dict) or not isinstance(row.get("slug"), str) for row in rows
        ):
            self.report("INVALID_CATALOG", path, error=True)
            return None
        return {row["slug"]: row for row in rows}

    def selectors(self, path, table, catalog, fields=CONFIG_FIELDS, prefix=""):
        model_key, effort_key, tier_key = fields
        values = {}
        for key in fields:
            if key is None:
                continue
            name = prefix + key
            if key not in table:
                self.report("UNSET", path, name)
            elif not isinstance(table[key], str) or not SELECTOR.fullmatch(table[key]):
                self.report("INVALID_SELECTOR", path, name, error=True)
            else:
                values[key] = table[key]

        model = values.get(model_key)
        row = catalog.get(model, {})
        if model in self.retired:
            self.report("RETIRED_MODEL", path, prefix + model_key, error=True)
        elif model is not None:
            if model in catalog:
                self.report("MODEL_LISTED", path, f"{prefix}{model_key}={model}")
            else:
                self.report("MODEL_UNLISTED", path, prefix + model_key)

        effort = values.get(effort_key)
        if effort is not None:
            levels = catalog_values(row, "supported_reasoning_levels", "effort")
            self.check_level(path, prefix + effort_key, effort, levels)

        tier = values.get(tier_key)
        if tier is not None and tier != "default":
            tiers = catalog_values(row, "service_tiers", "id")
            self.check_level(path, prefix + tier_key, "priority" if tier == "fast" else tier, tiers)

    def check_level(self, path, name, level, supported):
        if supported is None:
            self.report("LEVEL_UNVERIFIED", path, name)
        elif level not in supported:
            self.report("UNSUPPORTED_LEVEL", path, name, error=True)
        else:
            self.report("LEVEL_LISTED", path, name)

    def config(self, path, data, catalog, *, legacy=True, home=None):
        if "model_catalog_json" in data:
            override = user_catalog_path(home, data["model_catalog_json"])
            selected = self.catalog(override) if override is not None else None
            if selected is None:
                self.report("CATALOG_OVERRIDE_UNVERIFIED", path, "model_catalog_json")
                catalog = {}
            else:
                self.report("CATALOG_OVERRIDE_LOADED", path, "model_catalog_json")
                catalog = selected
        self.selectors(path, data, catalog)
        agents = data.get("agents", {})
        if isinstance(agents, dict):
            self.selectors(path, agents, catalog, AGENT_DEFAULTS, "agents.")
        else:
            self.report("INVALID_SELECTOR_TABLE", path, "agents", error=True)
        if legacy and "profile" in data:
            self.report("LEGACY_PROFILE_SELECTOR", path, "profile", error=True)
        if legacy and "profiles" in data:
            profiles = data["profiles"]
            if not isinstance(profiles, dict):
                self.report("INVALID_SELECTOR_TABLE", path, "profiles", error=True)
            else:
                for name, profile in sorted(profiles.items()):
                    prefix = f"profiles[{json.dumps(name)}]."
                    if isinstance(profile, dict):
                        self.selectors(path, profile, catalog, prefix=prefix)
                    else:
                        self.report("INVALID_SELECTOR_TABLE", path, prefix, error=True)
        return catalog

    def agents(self, scope, catalog):
        for path in self.children(scope / "agents"):
            if path.suffix == ".toml":
                data = self.read(path, tomllib.load)
                if data is not NO_DATA:
                    self.selectors(path, data, catalog)

    def run(self, home):
        catalog = self.catalog(home / "models_cache.json") or {}
        path = home / "config.toml"
        config = self.read(path, tomllib.load, optional=True)
        if config is NO_DATA:
            config = {}
        user_catalog = self.config(path, config, catalog, home=home)

        for path in self.children(home):
            if PROFILE_NAME.fullmatch(path.name):
                profile = self.read(path, tomllib.load)
                if profile is not NO_DATA:
                    self.config(path, profile, user_catalog, legacy=False, home=home)
        self.agents(home, user_catalog)

        for directory in self.children(home / "automations"):
            if not self.physical(directory) or not directory.is_dir():
                continue
            path = directory / "automation.toml"
            data = self.read(path, tomllib.load, optional=True)
            if data is not NO_DATA and data.get("status") not in ("ARCHIVED", "DELETED"):
                self.selectors(path, data, catalog, AUTOMATION_FIELDS)

        projects = config.get("projects", {})
        if not isinstance(projects, dict):
            self.report("INVALID_SELECTOR_TABLE", home / "config.toml", "projects", error=True)
            return
        visited = set()
        for name, settings in sorted(projects.items()):
            if not isinstance(settings, dict) or settings.get("trust_level") != "trusted":
                continue
            project = Path(name)
            if (
                not project.is_absolute()
                or project.anchor.startswith("\\\\")
                or any(is_archive(part) for part in project.parts)
                or project in visited
            ):
                continue
            visited.add(project)
            scope = project / ".codex"
            path = scope / "config.toml"
            data = self.read(path, tomllib.load, optional=True)
            project_catalog = user_catalog
            if data is not NO_DATA:
                project_catalog = self.config(path, data, user_catalog)
            self.agents(scope, project_catalog)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--home", type=Path, default=Path(os.environ.get("CODEX_HOME") or "~/.codex"))
    parser.add_argument("--retired", action="append", default=[], metavar="MODEL", help="also flag this model as retired")
    args = parser.parse_args(argv)
    inventory = Inventory({"gpt-6.2-astra", *args.retired})
    try:
        home = args.home.expanduser().resolve(strict=True)
        if not home.is_dir():
            raise NotADirectoryError
    except (OSError, RuntimeError, ValueError):
        inventory.report("INVALID_HOME", args.home, error=True)
    else:
        inventory.run(home)
    return int(inventory.failed)


if __name__ == "__main__":
    raise SystemExit(main())
