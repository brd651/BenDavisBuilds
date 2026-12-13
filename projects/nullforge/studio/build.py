"""Rebuild GLBs and an optional Blender scene. See the pinned generation environment."""

import runpy
import sys
from pathlib import Path

for step in ["guardian", "machines", "sets", "reduce"]:
    runpy.run_path(str(Path(__file__).with_name(step + ".py")), run_name="__main__")
if len(sys.argv) > 1:
    from blend import assembly

    assembly(sys.argv[1])
