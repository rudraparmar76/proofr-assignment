import json
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class CatalogBuildTest(unittest.TestCase):
    def test_repeatable_build_and_rejected_source_preserve_valid_snapshot(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as temp:
            checkout = Path(temp)
            for subdir in ("data", "scripts"):
                (checkout / subdir).mkdir()
            script = checkout / "scripts" / "build_catalog.py"
            seed = checkout / "data" / "startups.json"
            snapshot = seed.with_suffix(".sqlite")
            shutil.copyfile(root / "scripts" / script.name, script)
            shutil.copyfile(root / "data" / seed.name, seed)
            command = [sys.executable, str(script)]
            for flags in ([], [], ["--check"]):
                subprocess.run(command + flags, check=True, capture_output=True)
            valid = snapshot.read_bytes()
            broken = json.loads(seed.read_text(encoding="utf-8-sig"))
            broken["companies"][0]["founders"][0]["source"] = "missing-source"
            seed.write_text(json.dumps(broken), encoding="utf-8")
            rejected = subprocess.run(command, capture_output=True, text=True)
            self.assertNotEqual(rejected.returncode, 0)
            self.assertIn("FOREIGN KEY", rejected.stderr)
            self.assertEqual(valid, snapshot.read_bytes())
            db = sqlite3.connect(snapshot.as_uri() + "?mode=ro", uri=True)
            try:
                self.assertEqual(db.execute("PRAGMA integrity_check").fetchone(), ("ok",))
                self.assertGreater(db.execute("SELECT count(*) FROM founder").fetchone()[0], 0)
            finally:
                db.close()


if __name__ == "__main__":
    unittest.main()
