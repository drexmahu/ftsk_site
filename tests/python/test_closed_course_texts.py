"""Course wording and the applications-closed state come from configuration, not from templates.

The state itself has one source: the current course page (`current: true` +
`applications_closed: true`). Texts come from the course front matter first and
from data/tanfolyam.yaml second.
"""

import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PARTIALS = ("course-texts.html", "course-applications-closed.html", "current-course.html",
            "nav-course-button.html", "url.html")

DATA = (
    "url: /tanfolyamok/next/\nnav_text: NAV\n"
    "open:\n  badge: OPEN-BADGE\n  summary: OPEN-SUMMARY\n  details_button: OPEN-DETAILS\n"
    "  contact_title: OPEN-CONTACT\n  contact_text: OPEN-CONTACT-TEXT\n"
    "closed:\n  label: SITE-LABEL\n  badge: SITE-BADGE\n  nav_tag: SITE-TAG\n"
    "  message: Site message one. Site message two.\n  summary: SITE-SUMMARY\n  button: SITE-BUTTON\n"
    "  details_button: SITE-DETAILS\n  contact_title: SITE-CONTACT-TITLE\n  contact_text: SITE-CONTACT-TEXT\n"
)

PROBE = (
    '{{ $t := partial "course-texts.html" . }}'
    '[{{ $t.closed }}|{{ $t.badge }}|{{ $t.summary }}|{{ $t.details_button }}|{{ $t.contact_title }}'
    '|{{ $t.contact_text }}|{{ $t.current_heading }}]'
    '{{ partial "course-applications-closed.html" . }}'
    '<nav>{{ partial "nav-course-button.html" hugo.Data.tanfolyam }}</nav>'
)


@unittest.skipUnless(shutil.which("hugo"), "Hugo is required.")
class CourseTextTests(unittest.TestCase):
    def build(self, pages, data=DATA):
        """pages: {slug: front matter}. Returns {slug: html}."""
        directory = tempfile.TemporaryDirectory(prefix="ftsk-course-")
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        for folder in ("content/tanfolyamok", "data", "layouts/partials", "layouts/_default"):
            (root / folder).mkdir(parents=True)
        (root / "hugo.toml").write_text(
            'baseURL="https://example.test/"\ndisableKinds=["taxonomy","term","RSS","sitemap"]\n', encoding="utf-8")
        (root / "data" / "tanfolyam.yaml").write_text(data, encoding="utf-8")
        for name in PARTIALS:
            shutil.copyfile(ROOT / "layouts" / "partials" / name, root / "layouts" / "partials" / name)
        (root / "layouts" / "_default" / "single.html").write_text(PROBE, encoding="utf-8")
        for slug, front_matter in pages.items():
            (root / "content" / "tanfolyamok" / f"{slug}.md").write_text(
                f"---\ntitle: {slug}\ndate: 2025-01-01\n{front_matter}---\nBody\n", encoding="utf-8")
        result = subprocess.run([shutil.which("hugo"), "--source", str(root)],
                                capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        return {slug: (root / "public" / "tanfolyamok" / slug / "index.html").read_text(encoding="utf-8")
                for slug in pages}

    def test_closed_course_uses_site_defaults(self):
        html = self.build({"next": "current: true\napplications_closed: true\ncontacts:\n  - person: someone\n"})["next"]
        self.assertIn("[true|SITE-BADGE|SITE-SUMMARY|SITE-DETAILS|SITE-CONTACT-TITLE|SITE-CONTACT-TEXT|OPEN-BADGE]", html)
        self.assertIn(">SITE-LABEL<", html)
        self.assertIn(">SITE-BUTTON<", html)
        self.assertEqual(html.count("<p>Site message"), 2, "Every sentence becomes its own paragraph")
        self.assertIn('<span class="ftsk-nav-full">SITE-TAG</span>', html, "The menu button follows the current course")

    def test_course_front_matter_overrides_each_text(self):
        html = self.build({"next": (
            "current: true\napplications_closed: true\napplications_closed_label: LABEL\n"
            "applications_closed_badge: BADGE\napplications_closed_message: |-\n  First line.\n  Second **line**.\n"
            "applications_closed_summary: SUMMARY\napplications_closed_button: BUTTON\n"
            "applications_closed_contact_title: TITLE\napplications_closed_contact_text: TEXT\n"
            "contacts:\n  - person: someone\n")})["next"]
        self.assertIn("[true|BADGE|SUMMARY|SITE-DETAILS|TITLE|TEXT|OPEN-BADGE]", html)
        self.assertIn(">LABEL<", html)
        self.assertIn(">BUTTON<", html)
        self.assertIn("<p>First line.</p>", html)
        self.assertIn("<p>Second <strong>line</strong>.</p>", html)
        self.assertNotIn("Site message", html)

    def test_open_course_uses_open_wording_and_no_notice_or_tag(self):
        html = self.build({"next": "current: true\ncontacts:\n  - person: someone\n"})["next"]
        self.assertIn("[false|OPEN-BADGE|OPEN-SUMMARY|OPEN-DETAILS|OPEN-CONTACT|OPEN-CONTACT-TEXT|OPEN-BADGE]", html)
        self.assertNotIn("ftsk-course-full", html)
        self.assertNotIn("ftsk-nav-full", html)

    def test_archived_course_ignores_the_closed_flag_and_menu_ignores_it_too(self):
        pages = self.build({
            "old": "current: false\napplications_closed: true\n",
            "next": "current: true\n"})
        self.assertIn("[false|", pages["old"])
        self.assertNotIn("ftsk-course-full", pages["old"])
        self.assertNotIn("ftsk-nav-full", pages["old"], "Only the current course controls the menu tag")

    def test_no_current_course_does_not_break_the_build(self):
        html = self.build({"old": "current: false\n"})["old"]
        self.assertIn("[false|OPEN-BADGE|", html)
        self.assertNotIn("ftsk-nav-full", html)

    def test_sentence_splitting_can_be_switched_off(self):
        html = self.build({"next": "current: true\napplications_closed: true\n"},
                          data=DATA.replace("  summary: SITE-SUMMARY\n", "  split_sentences: false\n  summary: SITE-SUMMARY\n"))["next"]
        self.assertEqual(html.count("<p>Site message"), 1)
        self.assertIn("Site message one. Site message two.", html)


if __name__ == "__main__":
    unittest.main()
