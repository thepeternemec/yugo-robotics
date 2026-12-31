#!/usr/bin/env python3
"""Render shared navigation, footer, deployment dialog and fleet preview into the static site."""
import argparse
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--fleet-only", action="store_true", help="Refresh only the three rollout simulations")
mode.add_argument("--footer-only", action="store_true", help="Refresh only the footer on all public pages")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
parts = root / "website-source" / "partials"
components = {
    "header": (parts / "header.html").read_text().strip(),
    "footer": (parts / "footer.html").read_text().strip(),
    "dialog": (parts / "deployment-dialog.html").read_text().strip(),
    "fleet": (parts / "fleet-preview.html").read_text().strip(),
}
primary = ("index.html", "technology.html")
secondary = ("about.html", "partners.html", "benchmarks.html", "blog.html", "blog/adaptive-arms.html")


def render_component(html, name, content, route):
    pattern = rf"^( *)<!-- site-{name}:start -->.*?<!-- site-{name}:end -->"
    block = f"<!-- site-{name}:start -->\n{content}\n<!-- site-{name}:end -->"

    def replace(match):
        if name == "fleet":
            return "\n".join(match[1] + line for line in block.splitlines())
        return match[1] + block

    html, count = re.subn(pattern, replace, html, flags=re.M | re.S)
    if count != 1:
        raise ValueError(f"{route} needs one site-{name} marker pair")
    return html


for route in (*primary, *secondary, "pitch/index.html"):
    if args.fleet_only and route in secondary:
        continue
    if args.fleet_only or route == "pitch/index.html":
        if args.footer_only:
            continue
        names = ("fleet",)
    elif args.footer_only or route in secondary:
        names = ("footer",)
    else:
        names = components
    target = root / "website" / route
    html = target.read_text()
    for name in names:
        html = render_component(html, name, components[name], route)
    target.write_text(html)
    print(f"Updated {target.relative_to(root)}")
