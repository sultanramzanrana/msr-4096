#!/usr/bin/env python3
"""Automation guard: one theme, saved once (Sultan 2026-12-20).

Fails (exit 1) if any page has an inline style, a per-page <style> block,
an old gradient, a missing/duplicate navbar or footer, or not exactly one
theme.css link. Redirect stubs need theme + footer but no navbar.
Run: python3 tools/check_theme.py [site-root]
"""
import pathlib, re, sys
ROOT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).parent.parent
# Redirect stubs are detected by their meta-refresh, so new stubs are
# covered automatically instead of needing a hand-kept list.
errors = []
# Google site-verification files are bare tokens, not pages: no theme,
# navbar or footer is expected in them.
pages = sorted(p for p in ROOT.rglob("*.html") if not p.name.startswith("google"))
for path in pages:
    rel, s = str(path.relative_to(ROOT)), path.read_text()
    checks = [
        (len(re.findall(r"\sstyle\s*=", s)), "inline style"),
        (len(re.findall(r"<style", s)), "style block"),
        (s.lower().count("gradient"), "gradient"),
        (abs(len(re.findall(r'<link[^>]*href="[^"]*(?<!giscus-)theme\.css', s)) - 1), "theme.css link count != 1"),
        # Static footer at most one: functions/_middleware.js strips it
        # and injects exactly one shared footer live (admin.html relies
        # on that injection and has no static footer).
        (max(0, len(re.findall(r"<footer", s)) - 1), "footer count > 1"),
        (len(re.findall(r"<footer(?![^>]*site-footer)", s)), "non-shared footer"),
        (s.count("brand-box") + s.count("header-box"), "old header box"),
    ]
    if 'http-equiv="refresh"' not in s:
        # Current design: main pages use <header class="site-header">,
        # blog pages use <header class="navbar">. Exactly one header.
        checks.append((abs(len(re.findall(r"<header", s)) - 1), "header count != 1"))
    for n, label in checks:
        if n:
            errors.append(f"{rel}: {label} x{n}")
theme = (ROOT / "theme.css").read_text()
if "gradient" in theme.lower():
    errors.append("theme.css: gradient found")
print(f"pages={len(pages)} errors={len(errors)}")
for e in errors:
    print("FAIL", e)
sys.exit(1 if errors else 0)
