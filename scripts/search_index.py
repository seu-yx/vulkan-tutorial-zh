"""Build the optional reader index from the final, polished pages."""
import json
from pathlib import Path

from bs4 import BeautifulSoup, Comment, NavigableString


HEADINGS = {"h2", "h3", "h4", "h5", "h6"}
BLOCKS = {"div", "p", "pre", "li", "td", "th", "br", "dt", "dd", "tr", "h1"}


def sections(html):
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup.select("script, style, template, noscript, [hidden]"):
        tag.decompose()

    result = []
    heading_count = 0
    current = {"anchor": "", "en": "", "zh": ""}
    parts = []

    def flush():
        body = " ".join("".join(parts).split())
        if body or current["en"] or current["zh"]:
            result.append({**current, "body": body})
        parts.clear()

    def walk(node):
        nonlocal heading_count, current
        if isinstance(node, Comment):
            return
        if isinstance(node, NavigableString):
            parts.append(str(node))
            return
        if node.name in HEADINGS:
            heading_count += 1
            # Match buildToc's anchor even for headings without an upstream ID.
            if "vt-zh" in node.get("class", []) and node.find_parent(class_="vt-pair"):
                current["zh"] = node.get_text(strip=True)
                return
            flush()
            current = {"anchor": node.get("id") or f"section-{heading_count}",
                       "en": node.get_text().strip(), "zh": ""}
            return
        block = node.name in BLOCKS or "vt-pair" in node.get("class", [])
        if block:
            parts.append(" ")
        for child in node.children:
            walk(child)
        if block:
            parts.append(" ")

    walk(soup)
    flush()
    return result


def build(data):
    catalog = json.loads((data / "catalog.json").read_text(encoding="utf-8"))
    index = {}
    for page in catalog["pages"]:
        path = data / "pages" / (page["id"] + ".json")
        index[page["id"]] = sections(json.loads(path.read_text(encoding="utf-8"))["html"])
    target = data / "search.json"
    target.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    build(Path(__file__).resolve().parents[1] / "public" / "data")
