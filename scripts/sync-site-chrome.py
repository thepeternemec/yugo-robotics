#!/usr/bin/env python3
"""Render shared navigation, footer and deployment dialog into the static site."""
import argparse
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--footer-only", action="store_true", help="Refresh only the footer on all public pages")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
parts = root / "website-source" / "partials"
components = {
    "header": (parts / "header.html").read_text().strip(),
    "footer": (parts / "footer.html").read_text().strip(),
    "dialog": (parts / "deployment-dialog.html").read_text().strip(),
}
primary = ("index.html", "technology.html")
for route in (*primary, "about.html", "partners.html", "benchmarks.html", "blog.html", "blog/adaptive-arms.html"):
    target = root / "website" / route
    html = target.read_text()
    for name, content in components.items():
        if name != "footer" and (args.footer_only or route not in primary):
            continue
        pattern = rf"<!-- site-{name}:start -->.*?<!-- site-{name}:end -->"
        replacement = f"<!-- site-{name}:start -->\n{content}\n<!-- site-{name}:end -->"
        html, count = re.subn(pattern, lambda _: replacement, html, count=1, flags=re.S)
        if count != 1:
            raise ValueError(f"{target.name} needs one site-{name} marker pair")
    target.write_text(html)
    print(f"Updated {target.relative_to(root)}")

