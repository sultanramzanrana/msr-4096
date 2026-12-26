#!/usr/bin/env python3
"""MSR 4096 Ledger site — DO NOT REGENERATE from this file.

Audit 2026-12-26 (High): the old generator in this file was stale. It
held older, ahead-of-state wording (for example claiming the service
was complete/live and wired across all 19 projects) and an older page
set. Re-running it would have overwritten the current pages and
regressed the wording.

Current source of truth: the .html files in this directory, edited
directly (one shared theme.css, one navbar, one footer in each page).
This script therefore refuses to write anything. To change wording,
edit the .html file itself, keep the honest LIVE / IN DEVELOPMENT /
NO PUBLIC LINK YET labels, keep customer wording plain (service
words only, no technical detail), then run the site checks.
"""
import sys

if __name__ == "__main__":
    print(
        "Refusing to build: ledger-site/build.py is retired (stale, "
        "audit 2026-12-26). The .html files in this directory are the "
        "current source of truth; edit them directly. Nothing was written.",
        file=sys.stderr,
    )
    raise SystemExit(2)
