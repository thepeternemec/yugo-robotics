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
            "about.html": "Think of a short order you’d like to take. Set a target for each changeover and see how much production time that could free up.",
            "blog.html": "Try the numbers from your line. See how a few minutes saved between orders add up over a week.",
            "blog/adaptive-arms.html": "For the tool kits, count two changeovers per custom batch. Include the switch back to the standard kit in your weekly total.",
            "partners.html": "Try a week on one line. Set a target for downtime between orders and see how the minutes add up.",
            "index.html": "Compare engineering time and downtime at the same quality. Would a year of savings cover setup and the per-robot subscription?",
            "technology.html": "If you could reuse the robot’s moves and change just the inspection rule, how much sooner could the line restart? Try a target for one week.",
            "benchmarks.html": "Use your line’s downtime and changeover frequency to set a weekly target. The benchmark scores don’t predict time savings.",
            "pitch/index.html": "Set a downtime target. A pilot would test whether the line can meet it at the same quality.",
        }[route]
        label = "01 / Changeover planner" if route == "partners.html" else "Changeover planner"
        action = "" if route == "pitch/index.html" else '<button type="button" class="t-link" data-open-contact data-estimate>Discuss this target <span aria-hidden="true">↗</span></button>'
        content = content.replace("{{planner_label}}", label).replace("{{planner_intro}}", intro)
        content = content.replace("    {{planner_action}}\n", ("    " + action + "\n") if action else "")
    if name == "changeover":
        sample = '<button type="button" data-rule="sample" aria-pressed="true">Inspect every fifth part.</button>'
        if route == "technology.html":
            sample = """<div class="sample-controls">
                  <button type="button" data-rule="sample" aria-pressed="true">Inspect every <strong data-ordinal>5th</strong> part.</button>
                  <button type="button" data-adjust="-1" aria-label="Decrease inspection interval">−</button>
                  <button type="button" data-adjust="1" aria-label="Increase inspection interval">+</button>
                </div>"""
        content = content.replace("{{sample_rule}}", sample)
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
        names = ("fleet", "changeover", "software-flow", "planner")
    elif route in secondary:
        names = ("footer", "dialog", "planner")
    else:
        names = tuple(components)
    if args.only == "software":
        if route in secondary:
            continue
        names = tuple(name for name in names if name in ("changeover", "software-flow", "case-chart"))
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
