"""Install the same built securities workbench that ships in the signed marketplace."""

import json
import re
import shutil
from pathlib import Path

from runtime.platform.plugins.workbench_package import compute_workbench_content_provenance

PACKAGE_ID = "securities"
PACKAGE_VERSION = "1.2.0"


def bundled_digest(repo: Path) -> str | None:
    record = repo / "extensions" / "workbench-release-records" / "securities.json"
    if not record.is_file() or record.is_symlink() or record.stat().st_size > 128 * 1024:
        return None
    try:
        value = json.loads(record.read_text("utf-8"))
    except (OSError, ValueError):
        return None
    if (
        not isinstance(value, dict)
        or value.get("id") != PACKAGE_ID
        or value.get("version") != PACKAGE_VERSION
    ):
        return None
    digest = value.get("digest")
    return digest if isinstance(digest, str) and re.fullmatch("[0-9a-f]{64}", digest) else None


def stage_bundled_package(source: Path, staging_root: Path, expected_digest: str) -> Path:
    """Only the application manifest and its Vite output are installable resources."""
    if (
        not expected_digest
        or compute_workbench_content_provenance(source)["digest"] != expected_digest
    ):
        raise ValueError("bundled workbench package integrity check failed")
    target = staging_root / PACKAGE_ID
    target.mkdir()
    shutil.copy2(source / "app.json", target / "app.json", follow_symlinks=False)
    shutil.copytree(source / "dist", target / "dist", symlinks=True)
    if compute_workbench_content_provenance(target)["digest"] != expected_digest:
        raise ValueError("bundled workbench package integrity check failed")
    return target
