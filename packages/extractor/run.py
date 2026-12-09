#!/usr/bin/env python3
"""Zero-install launcher for WeWrapped CLI."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wewrapped.cli import main

if __name__ == "__main__":
    raise SystemExit(main())
