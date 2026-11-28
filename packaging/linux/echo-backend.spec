# -*- mode: python ; coding: utf-8 -*-
# Linux PyInstaller spec. Mirrors packaging/macos/echo-backend.spec.
# Differences from the macOS spec:
#   - entry script is the same platform-neutral `runtime.cli.main` entry
#   - UPX is kept disabled for consistency with the macOS backend (the Linux
#     backend is a glibc ELF bundle consumed inside Electron; enabling UPX here
#     is a size optimization that can be revisited without affecting packaging
#     stability)

from pathlib import Path

from PyInstaller.utils.hooks import collect_data_files, collect_submodules


repo_root = Path(SPECPATH).parents[1]
entry = repo_root / "packaging" / "windows" / "echo_backend_entry.py"

remote_plugin_prefixes = (
    "runtime.platform.plugins.bundled.narrative_studio",
    "runtime.platform.plugins.bundled.paper_trading",
)
hiddenimports = [
    module
    for module in collect_submodules("runtime")
    if not module.startswith(remote_plugin_prefixes)
] + [
    "uvicorn.logging",
    "uvicorn.loops",
    "uvicorn.loops.auto",
    "uvicorn.protocols",
    "uvicorn.protocols.http",
    "uvicorn.protocols.http.auto",
    "uvicorn.protocols.websockets",
    "uvicorn.protocols.websockets.auto",
    "uvicorn.lifespan",
    "uvicorn.lifespan.on",
    "multipart",
    "python_multipart",
]

datas = [
    item
    for item in collect_data_files("runtime", include_py_files=False)
    if not any(
        prefix in item[0].replace("\\", "/")
        for prefix in (
            "runtime/platform/plugins/bundled/narrative_studio",
            "runtime/platform/plugins/bundled/paper_trading",
        )
    )
]
# Skills invoke these helpers by filesystem path; PYZ modules cannot satisfy
# `python scripts/foo.py`. Preserve their package-relative paths as data.
datas += collect_data_files(
    "runtime",
    include_py_files=True,
    includes=["execution/all_skills/**/*.py", "sensing/gateway/agent_market_sources/**/*.py"],
)
reflex_rules = repo_root / "data" / "reflex_rules.yaml"
workbench = Path("extensions/workbench-apps/securities")
record = Path("extensions/workbench-release-records/securities.json")
datas += [
    (str(repo_root / workbench / "app.json"), workbench.as_posix()),
    (str(repo_root / workbench / "dist"), (workbench / "dist").as_posix()),
    (str(repo_root / record), record.parent.as_posix()),
]
if reflex_rules.exists():
    datas.append((str(reflex_rules), "data"))

connector_root = repo_root / "extensions" / "workbuddy-connectors"
if connector_root.exists():
    for path in sorted(connector_root.rglob("*")):
        if path.is_dir():
            continue
        parts = path.relative_to(connector_root).parts
        if "vendor" in parts:
            continue
        dest = "/".join(("extensions", "workbuddy-connectors") + parts[:-1])
        datas.append((str(path), dest))

a = Analysis(
    [str(entry)],
    pathex=[str(repo_root)],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        "pytest",
        "tests",
        "frontend",
        "torch",
        "torchvision",
        "torchaudio",
        "transformers",
        "diffusers",
        "accelerate",
        "scipy",
        "sklearn",
        "scikit-learn",
        "pandas",
        "onnxruntime",
        "onnx",
        "tensorboard",
        "tensorflow",
        "keras",
        "matplotlib",
        "seaborn",
        "statsmodels",
        "sympy",
        "nltk",
        "spacy",
        "gensim",
        "xgboost",
        "lightgbm",
        "catboost",
        "cv2",
        "opencv-python",
    ],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name="echo-backend",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
