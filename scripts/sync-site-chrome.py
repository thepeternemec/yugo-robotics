#!/usr/bin/env python3
"""Render shared navigation, footer and deployment dialog into both static pages."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
parts = root / "website-source" / "partials"
components = {
    "header": (parts / "header.html").read_text().strip(),
    "footer": (parts / "footer.html").read_text().strip(),
    "dialog": (parts / "deployment-dialog.html").read_text().strip(),
}
for route in ("index.html", "technology.html"):
    target = root / "website" / route
    html = target.read_text()
    for name, content in components.items():
        pattern = rf"<!-- site-{name}:start -->.*?<!-- site-{name}:end -->"
        replacement = f"<!-- site-{name}:start -->\n{content}\n<!-- site-{name}:end -->"
        html, count = re.subn(pattern, lambda _: replacement, html, count=1, flags=re.S)
        if count != 1:
            raise ValueError(f"{target.name} needs one site-{name} marker pair")
    target.write_text(html)
    print(f"Updated {target.relative_to(root)}")

