"""Exercise the actual staged/merge checker in an isolated Git repository."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("changelog.py").resolve()


class ChangeLogTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.cwd = Path(tmp.name)
        self.git("init", "-q")
        self.git("config", "user.name", "ChangeLog test")
        self.git("config", "user.email", "test@example.invalid")
        policy = self.cwd / ".github/scripts/changelog.py"
        policy.parent.mkdir(parents=True)
        policy.write_bytes(SCRIPT.read_bytes())
        self.log = self.cwd / "ChangeLog.md"
        self.stage(0, "- 初始版本包含订阅管理。")
        self.original = self.log.read_text(encoding="utf-8")
        self.base = self.commit()
        self.git("update-ref", "HEAD", self.base)

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.cwd, text=True).strip()

    def stage(self, patch, changes, history=""):
        path = self.cwd / "package.json"
        path.parent.mkdir(exist_ok=True)
        path.write_text(f'{{"version":"26.12.{patch}"}}\n')
        self.log.write_text(f"## 26.12.{patch}\n\n{changes}\n\n{history}", encoding="utf-8")
        self.git("add", ".")

    def commit(self, *parents):
        args = [arg for p in parents for arg in ("-p", p)]
        return self.git("commit-tree", self.git("write-tree"), *args, "-m", "fixture")

    def check(self, valid, *args):
        result = subprocess.run([sys.executable, SCRIPT, *args], cwd=self.cwd,
                                capture_output=True, text=True)
        self.assertEqual(result.returncode == 0, valid, result.stderr or result.stdout)

    def test_staged_history(self):
        new = "- 修复断网时重试次数计算。"
        for notes, history in [("- TODO", self.original),
                               ("- 初始版本包含订阅管理。\n- TODO", self.original),
                               (new, self.original.splitlines()[0]),
                               (new, "## 26.12.1\n- 重复版本\n" + self.original)]:
            self.stage(1, notes, history)
            self.check(False, "--staged")
        self.stage(1, new, self.original)
        self.log.write_text("unstaged edits")
        self.check(True, "--staged")

    def test_merge_range(self):
        self.stage(1, "- 优化网络切换处理。", self.original)
        one = self.commit(self.base)
        self.stage(2, "- 修复订阅更新。", self.log.read_text(encoding="utf-8"))
        two = self.commit(one)
        merge = self.commit(self.base, two)
        self.check(True, "--base", self.base, "--head", merge)
        self.check(True, "--tip", "--head", merge)
        self.stage(2, "- 修复订阅更新。", self.original)
        self.check(False, "--base", self.base, "--head", self.commit(self.base, two))
        self.stage(0, "- 初始版本包含订阅管理。")
        bad = self.commit(self.base)
        self.stage(1, "- 修复日志格式。", self.original)
        tip = self.commit(bad)
        self.check(False, "--base", self.base, "--head", self.commit(self.base, tip))


if __name__ == "__main__":
    unittest.main()
