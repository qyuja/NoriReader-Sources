import json
from pathlib import Path
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from source_protocol.nori_validation import HOST_DESCRIPTION, validate_package


class CurrentVersionContractTests(unittest.TestCase):
    def package(self, name="offline.nori.json"):
        return json.loads((ROOT / "docs/nori-source/examples" / name).read_text())

    def test_current_examples_use_unversioned_capabilities(self):
        for name in ["offline.nori.json", "html.nori.json", "script-aggregate.nori.json"]:
            with self.subTest(name=name):
                package = self.package(name)
                report = validate_package(package)
                self.assertTrue(report.valid, report.diagnostics)
                self.assertEqual(report.diagnostics, [])
                self.assertIn("core", package["requires"])

    def test_previous_dependency_names_do_not_satisfy_current_declarations(self):
        package = self.package()
        package["requires"] = ["core-v2"]
        report = validate_package(package)
        self.assertFalse(report.valid)
        self.assertTrue(any(item["path"] == "/requires" for item in report.diagnostics))

    def test_form_sessions_still_require_their_authentication_capability(self):
        package = self.package("script-aggregate.nori.json")
        package["sites"][0]["requires"].remove("auth-form")
        report = validate_package(package)
        self.assertFalse(report.valid)
        self.assertTrue(any("auth-form" in item["message"] for item in report.diagnostics))

    def test_distributed_versions_and_capabilities_follow_the_current_contract(self):
        version = re.compile(r"^[0-9]{2}\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$")
        capabilities = set(HOST_DESCRIPTION["capabilities"])
        self.assertRegex(HOST_DESCRIPTION["sdkVersion"], version)
        self.assertEqual(HOST_DESCRIPTION["protocolVersion"], HOST_DESCRIPTION["sdkVersion"])
        self.assertFalse(any(re.search(r"-v[0-9]+$", name) for name in capabilities))
        packages = [ROOT / "nori-sources.nori.json", *sorted((ROOT / "dist").glob("*.nori.json")),
                    *sorted((ROOT / "drafts").glob("*.nori.json"))]
        for path in packages:
            document = json.loads(path.read_text())
            with self.subTest(path=path.name):
                self.assertRegex(document["version"], version)
            for package in document.get("sources", [document]):
                with self.subTest(path=path.name, source=package["id"]):
                    self.assertRegex(package["version"], version)
                    declared = set(package["requires"])
                    for site in package["sites"]:
                        declared.update(site["requires"])
                    self.assertLessEqual(declared, capabilities)


if __name__ == "__main__":
    unittest.main()
