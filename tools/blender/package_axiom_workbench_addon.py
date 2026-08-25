"""Build the installable Blender extension from the governed Axiom workbench source."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "tools" / "blender" / "axiom_workbench_addon.py"
MANIFEST = ROOT / "tools" / "blender" / "axiom_workbench_extension" / "blender_manifest.toml"
OUTPUT = ROOT / "assets" / "workbench" / "axiom_workbench_blender_addon.zip"

with ZipFile(OUTPUT, "w", ZIP_DEFLATED) as archive:
    archive.writestr("axiom_workbench/__init__.py", SOURCE.read_text(encoding="utf-8"))
    archive.writestr("axiom_workbench/blender_manifest.toml", MANIFEST.read_text(encoding="utf-8"))
print(f"AXIOM_ADDON_READY path={OUTPUT} bytes={OUTPUT.stat().st_size}")
