"""Strikethrough and Markdown alerts render through the site's blockquote hook."""

import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


@unittest.skipUnless(shutil.which("hugo"), "Hugo is required.")
class MarkdownAlertTests(unittest.TestCase):
    def build(self, body):
        directory = tempfile.TemporaryDirectory(prefix="ftsk-alert-")
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        (root / "content").mkdir()
        (root / "layouts" / "_default" / "_markup").mkdir(parents=True)
        (root / "data").mkdir()
        shutil.copyfile(ROOT / "data" / "alerts.yaml", root / "data" / "alerts.yaml")
        (root / "hugo.toml").write_text(
            'baseURL="https://example.test/"\n'
            'disableKinds=["taxonomy","term","RSS","sitemap"]\n', encoding="utf-8")
        shutil.copyfile(ROOT / "layouts" / "_default" / "_markup" / "render-blockquote.html",
                        root / "layouts" / "_default" / "_markup" / "render-blockquote.html")
        (root / "layouts" / "_default" / "single.html").write_text("{{ .Content }}", encoding="utf-8")
        (root / "content" / "page.md").write_text(f"---\ntitle: Page\n---\n{body}", encoding="utf-8")
        result = subprocess.run([shutil.which("hugo"), "--source", str(root)],
                                capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        return (root / "public" / "page" / "index.html").read_text(encoding="utf-8")

    def test_strikethrough_renders_del(self):
        self.assertIn("<del>régi ár</del>", self.build("Az ~~régi ár~~ már nem érvényes.\n"))

    def test_alert_types_titles_and_icons(self):
        html = self.build("\n\n".join(f"> [!{kind}]\n> Szöveg **{kind}**" for kind in
                                      ("NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION")) + "\n")
        for kind, title, icon in (("note", "Jegyzet", "note-pencil"), ("tip", "Jó tudni", "flashlight"),
                                  ("important", "Ne feledd", "push-pin"), ("warning", "Figyelj!", "eye"),
                                  ("caution", "Vigyázz!", "warning")):
            with self.subTest(kind=kind):
                self.assertIn(f'class="ftsk-alert ftsk-alert--{kind}" role="note"', html)
                self.assertIn(f"<span>{title}</span>", html)
                self.assertIn(f'<i class="ph ph-{icon} ftsk-alert-icon"', html)
        self.assertIn("<strong>NOTE</strong>", html, "Alert bodies keep rendering Markdown")

    def test_custom_title_collapsible_and_plain_quote(self):
        html = self.build("> [!TIP] Saját cím\n> Tipp\n\n> [!NOTE]-\n> Zárt\n\n> [!WARNING]+\n> Nyitott\n\n> Sima idézet\n")
        self.assertIn("<span>Saját cím</span>", html)
        self.assertIn('<details class="ftsk-alert ftsk-alert--note" role="note">', html)
        self.assertIn('<details class="ftsk-alert ftsk-alert--warning" role="note" open>', html)
        self.assertEqual(html.count("<blockquote>"), 1, "Plain quotes stay blockquotes")


if __name__ == "__main__":
    unittest.main()
