"""Exercise the real inventory CLI with isolated Codex configuration fixtures."""

import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest


SCRIPT = Path(__file__).with_name("model_inventory.py")
CURRENT = "gpt-6.3-astra"
RETIRED = "gpt-6.2-astra"
SECRET = "synthetic-secret-do-not-display"
BODY = "synthetic-automation-body-do-not-display"


class ModelInventoryTest(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.home = self.root / "home"
        self.home.mkdir()

    def write(self, relative, content, *, root=None):
        path = (self.home if root is None else root) / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return path

    def write_catalog(self, relative="models_cache.json", *, model=CURRENT, effort="max"):
        return self.write(relative, json.dumps({"models": [{
            "slug": model,
            "supported_reasoning_levels": [{"effort": effort}],
            "service_tiers": [{"id": "priority"}],
            "model_messages": {"instructions": BODY},
        }]}))

    def invoke(self, *args, use_env=False):
        cmd = [sys.executable, "-B", str(SCRIPT)]
        if not use_env:
            cmd.extend(("--home", str(self.home)))
        result = subprocess.run(
            [*cmd, *args],
            env={**os.environ, "CODEX_HOME": str(self.home if use_env else self.root / "wrong")},
            capture_output=True,
            encoding="utf-8",
            timeout=20,
        )
        self.assertNotIn(SECRET, result.stdout + result.stderr)
        self.assertNotIn(BODY, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "")
        return result, result.stdout.splitlines()

    def trusted_project(self, name):
        project = self.root / name
        return project, f'[projects.{json.dumps(str(project))}]\ntrust_level = "trusted"\n'

    def test_only_active_scopes_contribute_findings(self):
        project, trusted = self.trusted_project("trusted")
        archived_project, archived = self.trusted_project("99_Archive/old")
        ignored = self.root / "untrusted"
        selected = f'model = "{RETIRED}"\n'
        self.write("config.toml", f'{selected}api_key = "{SECRET}"\n[agents]\n'
                   f'default_subagent_model = "{RETIRED}"\n[profiles.legacy]\n'
                   f'{selected}{trusted}{archived}'
                   f'[projects.{json.dumps(str(ignored))}]\ntrust_level = "untrusted"\n')
        self.write("review.config.toml", selected)
        self.write("agents/fixed.toml", selected)
        self.write("automations/active/automation.toml", f'{selected}prompt = "{BODY}"\n')
        self.write(".codex/config.toml", selected, root=project)
        self.write(".codex/agents/project-local.toml", selected, root=project)
        self.write("agents/old.backup.toml", selected)
        self.write("agents/backup/worker.toml", selected)
        self.write("automations/archive/automation.toml", selected)
        self.write("automations/old/automation.toml", f'{selected}status = "ARCHIVED"\n')
        self.write(".codex/config.toml", selected, root=archived_project)
        self.write(".codex/config.toml", selected, root=ignored)
        self.write("sessions/synthetic.toml", f'{selected}prompt = "{BODY}"\n')
        self.write("auth.json", f'{{"key": "{SECRET}"}}')

        result, lines = self.invoke("--retired", RETIRED)

        self.assertEqual(result.returncode, 1)
        findings = [line for line in lines if line.startswith("RETIRED_MODEL\t")]
        self.assertEqual(len(findings), 8, findings)
        for marker in ("agents.default_subagent_model", 'profiles["legacy"].model',
                       "review.config.toml", "fixed.toml", "active", "project-local.toml"):
            self.assertTrue(any(marker in line for line in findings), marker)
        self.assertNotIn("old.backup.toml", result.stdout)
        self.assertNotIn("99_Archive", result.stdout)
        self.assertNotIn("untrusted", result.stdout)

    def test_catalog_support_and_only_explicit_combinations(self):
        self.write_catalog()
        self.write("config.toml", f'model = "{CURRENT}"\nmodel_reasoning_effort = "max"\n'
                   'service_tier = "fast"\n')
        self.write("agents/no-model.toml", 'model_reasoning_effort = "unavailable"\n')
        self.write("agents/unlisted.toml", f'model = "{SECRET}"\nmodel_reasoning_effort = "max"\n')
        self.write("automations/current/automation.toml", f'model = "{CURRENT}"\n'
                   f'reasoning_effort = "max"\nprompt = "{BODY}"\nstatus = "PAUSED"\n')

        result, lines = self.invoke(use_env=True)

        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertTrue(any(line.startswith("LEVEL_LISTED") and line.endswith("service_tier") for line in lines))
        self.assertTrue(any(line.startswith("LEVEL_LISTED") and line.endswith("\treasoning_effort") for line in lines))
        self.assertTrue(any(line.startswith("UNSET") and "no-model.toml" in line for line in lines))
        self.assertTrue(any(line.startswith("MODEL_UNLISTED") and "unlisted.toml" in line for line in lines))
        self.assertTrue(any(line.startswith("LEVEL_UNVERIFIED") and "no-model.toml" in line for line in lines))

        self.write("agents/unsupported.toml", f'model = "{CURRENT}"\n'
                   f'model_reasoning_effort = "{SECRET}"\nservice_tier = "daybreak"\n')
        result, lines = self.invoke()
        self.assertEqual(result.returncode, 1)
        unsupported = [line for line in lines if line.startswith("UNSUPPORTED_LEVEL\t")]
        self.assertEqual({line.rsplit("\t", 1)[-1] for line in unsupported},
                         {"model_reasoning_effort", "service_tier"})

    def test_invalid_inputs_report_codes_without_parser_text(self):
        self.write("config.toml", f'profile = "legacy"\n[agents]\ndefault_subagent_model = 42\n')
        self.write("agents/bad.toml", f'[{SECRET} invalid]\n')
        self.write("models_cache.json", "null")
        result, lines = self.invoke()
        self.assertEqual(result.returncode, 1)
        codes = {line.split("\t", 1)[0] for line in lines}
        self.assertTrue({"PARSE_OR_READ_ERROR", "INVALID_CATALOG", "INVALID_SELECTOR",
                         "LEGACY_PROFILE_SELECTOR"} <= codes)

    def test_custom_retired_id_and_catalog_override(self):
        self.write_catalog()
        self.write("config.toml", f'model = "{CURRENT}"\n'
                   f'model_catalog_json = "{SECRET}"\nmodel_reasoning_effort = "high"\n')

        result, lines = self.invoke()

        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertTrue(any(line.startswith("CATALOG_OVERRIDE_UNVERIFIED") for line in lines))
        self.assertTrue(any(line.startswith("LEVEL_UNVERIFIED") for line in lines))

        result, lines = self.invoke("--retired", CURRENT)
        self.assertEqual(result.returncode, 1)
        self.assertTrue(any(line.startswith("RETIRED_MODEL") for line in lines))

    def test_user_and_profile_load_only_their_explicit_local_catalogs(self):
        self.write_catalog()
        primary = self.write_catalog("user-models.json", model="custom-primary", effort="high")
        profile = self.write_catalog("models.json", model="custom-profile", effort="low")
        self.write("config.toml", 'model = "custom-primary"\nmodel_reasoning_effort = "high"\n'
                   f'model_catalog_json = {json.dumps(str(primary))}\n')
        self.write("kimi.config.toml", 'model = "custom-profile"\nmodel_reasoning_effort = "low"\n'
                   f'model_catalog_json = {json.dumps(str(profile))}\n')

        result, lines = self.invoke()

        self.assertEqual(result.returncode, 0, result.stdout)
        for source, model in (("config.toml", "custom-primary"), ("kimi.config.toml", "custom-profile")):
            for marker in ("CATALOG_OVERRIDE_LOADED", "MODEL_LISTED", "LEVEL_LISTED"):
                self.assertTrue(any(line.startswith(marker) and source in line for line in lines))
            self.assertTrue(any(line.startswith("MODEL_LISTED") and line.endswith(f"model={model}") for line in lines))
        self.assertNotIn("UNVERIFIED", result.stdout)

    def test_catalog_path_exclusions_do_not_read_target_files(self):
        valid = self.write_catalog("models.json")
        project, trusted = self.trusted_project("trusted")
        self.write("config.toml", trusted)
        self.write(".codex/config.toml", f'model_catalog_json = {json.dumps(str(valid))}\n', root=project)
        excluded = {
            "relative": "models.json",
            "outside": str(self.write("outside.json", SECRET, root=self.root)),
            "nested": str(self.write("sessions/state.json", BODY)),
            "credential": str(self.write("auth.json", SECRET)),
            "archive": str(self.write("models.backup.json", SECRET)),
        }
        for name, catalog_path in excluded.items():
            self.write(f"{name}.config.toml", f'model_catalog_json = {json.dumps(catalog_path)}\n')

        result, lines = self.invoke()

        self.assertEqual(result.returncode, 0, result.stdout)
        unverified = [line for line in lines if line.startswith("CATALOG_OVERRIDE_UNVERIFIED\t")]
        self.assertEqual(len(unverified), len(excluded) + 1, unverified)
        self.assertNotIn("CATALOG_OVERRIDE_LOADED", result.stdout)

    def test_hard_link_is_not_a_catalog_override(self):
        actual = self.write("outside.json", SECRET, root=self.root)
        link = self.home / "linked.json"
        os.link(actual, link)
        self.write("config.toml", f'model_catalog_json = {json.dumps(str(link))}\n')

        result, lines = self.invoke()

        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertTrue(any(line.startswith("CATALOG_OVERRIDE_UNVERIFIED") for line in lines))


if __name__ == "__main__":
    unittest.main()
