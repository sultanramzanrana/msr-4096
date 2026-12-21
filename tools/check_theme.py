#!/usr/bin/env python3
"""Automation guard: one theme, saved once (Sultan 2026-12-20).

Fails (exit 1) if any page has an inline style, a per-page <style> block,
an old gradient, a missing/duplicate navbar or footer, or not exactly one
theme.css link. Redirect stubs need theme + footer but no navbar.
Run: python3 tools/check_theme.py [site-root]
"""
import pathlib, re, sys
ROOT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).parent.parent
REDIRECTS = {"human/device.html", "human/fingerprint.html", "human/nfc.html",
             "blog/quantum-resistant-human-encryption.html"}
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
        (abs(len(re.findall(r'<footer class="site-footer">', s)) - 1), "footer count != 1"),
        (len(re.findall(r"<footer(?![^>]*site-footer)", s)), "non-shared footer"),
        (s.count("brand-box") + s.count("header-box"), "old header box"),
    ]
    if rel not in REDIRECTS:
        checks.append((abs(s.count('class="navbar"') - 1), "navbar count != 1"))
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
