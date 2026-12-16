"""Regression checks for bilingual search and reader anchors."""
import unittest

from scripts.search_index import sections


class SearchIndexTests(unittest.TestCase):
    def test_bilingual_sections_and_inline_code(self):
        result = sections("""
            <p>Overview</p>
            <div class="vt-pair"><h2 class="vt-en" id="create">Create</h2>
            <h2 class="vt-zh" id="create">创建</h2></div>
            <p>Choose the presentation mode.</p><p>选择<span>呈现模式</span>。</p>
            <pre><code>vkCreateSwapchainKHR(device);</code></pre>
            <h3>Next</h3><p>Other text</p>""")
        self.assertEqual([s["anchor"] for s in result], ["", "create", "section-3"])
        self.assertEqual(result[1]["zh"], "创建")
        self.assertEqual(result[1]["en"], "Create")
        for query in ("presentation mode", "选择呈现模式", "vkCreateSwapchainKHR"):
            self.assertIn(query, result[1]["body"])
        self.assertNotIn("Other text", result[1]["body"])

    def test_pending_and_hidden_text(self):
        result = sections('<div class="vt-pair vt-pending"><h2 class="vt-en">Title</h2></div>'
                          '<script>secret</script><!-- comment --><p hidden>hidden</p><p>visible</p>')
        self.assertEqual(result, [{"anchor": "section-1", "en": "Title", "zh": "", "body": "visible"}])
