#!/usr/bin/env python3
"""Render shared navigation, footer, deployment dialog and fleet preview into the static site."""
import argparse
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--dialog-only", dest="only", action="store_const", const="dialog", help="Refresh both inquiry forms on all public pages")
mode.add_argument("--fleet-only", dest="only", action="store_const", const="fleet", help="Refresh only the three rollout simulations")
mode.add_argument("--footer-only", dest="only", action="store_const", const="footer", help="Refresh only the footer on all public pages")
mode.add_argument("--software-only", dest="only", action="store_const", const="software", help="Refresh the shared changeover and software architecture")
mode.add_argument("--planner-only", dest="only", action="store_const", const="planner", help="Refresh the shared changeover planner")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
parts = root / "website-source" / "partials"
components = {
    "header": (parts / "header.html").read_text().strip(),
    "footer": (parts / "footer.html").read_text().strip(),
    "dialog": (parts / "deployment-dialog.html").read_text().strip(),
    "fleet": (parts / "fleet-preview.html").read_text().strip(),
    "software-flow": (parts / "software-flow.html").read_text().rstrip(),
    "changeover": (parts / "changeover.html").read_text().rstrip(),
    "planner": (parts / "changeover-planner.html").read_text().strip(),
    "case-chart": (parts / "case-chart.html").read_text().strip(),
}
primary = ("index.html", "technology.html")
secondary = ("about.html", "partners.html", "benchmarks.html", "blog.html", "blog/adaptive-arms.html")


def render_component(html, name, content, route):
    pattern = rf"^( *)<!-- site-{name}:start -->.*?<!-- site-{name}:end -->"
    if name == "dialog":
        partner = route == "partners.html"
        title = "Partner with <em>Yugo.</em>" if partner else "Talk to <em>Yugo.</em>"
        hint = ("Which changeover should we test together? Rough estimates are welcome."
                if partner else "Ask a question or tell us about your changeover costs and downtime. Estimates are fine.")
        content = content.replace("{{contact_title}}", title).replace("{{contact_hint}}", hint)
    if name == "planner":
        intro = {
            "about.html": "A shorter setup could make a small order worth taking. Here’s what saving 15 minutes on each changeover could mean for one line.",
            "blog.html": "Small programming changes can keep a line idle between orders. Reusing the parts of a program that still work could give that time back to production.",
            "blog/adaptive-arms.html": "Each custom batch needs two switches, one to the new tool kit and one back. Five batches a week would mean ten chances to save setup time.",
            "partners.html": "A pilot would compare the time from the last good part of one order to the first good part of the next. Here’s what a shorter changeover could be worth.",
            "index.html": "Suppose reusing a program cuts each setup from 45 minutes to 30. At ten changeovers a week, that would free up two and a half hours of production.",
            "technology.html": "When an inspection rule changes, the team can reuse the robot’s existing moves. Here’s what cutting 15 minutes from each setup could mean for one line.",
            "benchmarks.html": "A benchmark measures a specific task. On the factory floor, the test is whether the next order starts sooner at the same quality. Consider one line.",
            "pitch/index.html": "On a line with ten changeovers a week, saving 15 minutes each time could recover 130 production hours a year. A pilot would test that target at the same quality.",
        }[route]
        label = "02 / Changeover example" if route == "partners.html" else "Changeover example"
        content = content.replace("{{planner_label}}", label).replace("{{planner_intro}}", intro)
    if name == "changeover":
        sample = '<button type="button" data-rule="sample" aria-pressed="true">Inspect every fifth part.</button>'
        if route == "technology.html":
            sample = """<div class="sample-controls">
                  <button type="button" data-rule="sample" aria-pressed="true">Inspect every <strong data-ordinal>5th</strong> part.</button>
                  <button type="button" data-adjust="-1" aria-label="Decrease inspection interval">−</button>
                  <button type="button" data-adjust="1" aria-label="Increase inspection interval">+</button>
                </div>"""
        view = (parts / "part-view.html").read_text()
        content = content.replace("{{part_view}}", view).replace("{{sample_rule}}", sample)
    block = f"<!-- site-{name}:start -->\n{content}\n<!-- site-{name}:end -->"

    def replace(match):
        # Preserve whitespace inside the Python example's <pre>.
        if name in ("software-flow", "changeover"):
            return f"{match[1]}<!-- site-{name}:start -->\n{content}\n{match[1]}<!-- site-{name}:end -->"
        if name in ("fleet", "case-chart", "planner"):
            return "\n".join(match[1] + line for line in block.splitlines())
        return match[1] + block

    html, count = re.subn(pattern, replace, html, flags=re.M | re.S)
    if count != 1:
        raise ValueError(f"{route} needs one site-{name} marker pair")
    return html


for route in (*primary, *secondary, "pitch/index.html"):
    if route == "pitch/index.html":
        names = ("fleet", "changeover", "software-flow", "planner", "dialog")
    elif route == "blog/adaptive-arms.html":
        names = ("footer", "dialog", "planner")
    elif route in secondary:
        names = ("footer", "dialog", "changeover", "planner")
    else:
        names = tuple(components)
    if args.only == "software":
        names = tuple(name for name in names if name in ("changeover", "software-flow", "case-chart"))
        if not names:
            continue
    elif args.only:
        if args.only not in names:
            continue
        names = (args.only,)
    target = root / "website" / route
    html = target.read_text()
    for name in names:
        html = render_component(html, name, components[name], route)
    target.write_text(html)
    print(f"Updated {target.relative_to(root)}")
