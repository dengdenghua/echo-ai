from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

from runtime.platform.plugins import _cloud_catalog_support
from runtime.platform.plugins.bundled_securities import PACKAGE_VERSION, bundled_digest
from runtime.platform.plugins.cloud_catalog import CloudCatalog
from runtime.platform.plugins.workbench_package import (
    WorkbenchPackageStore,
    compute_workbench_content_provenance,
    verify_workbench_package_trust,
)


@pytest.fixture
def offline_catalog(tmp_path, monkeypatch):
    # Reproduce a frozen app without a checkout, downloaded catalog, or cache.
    app = tmp_path / "desktop"
    relative = Path("extensions/workbench-apps/securities")
    package = app / relative
    assets = package / "dist/assets"
    assets.mkdir(parents=True)
    shutil.copy2(_cloud_catalog_support.REPO / relative / "app.json", package / "app.json")
    (package / "dist/index.html").write_text(
        '<script type="module" src="./assets/main.js"></script>', "utf-8"
    )
    (assets / "main.js").write_text(f"export const version = '{PACKAGE_VERSION}';", "utf-8")
    record = app / "extensions/workbench-release-records/securities.json"
    record.parent.mkdir()
    record.write_text(
        json.dumps(
            {
                "id": "securities",
                "version": PACKAGE_VERSION,
                "digest": compute_workbench_content_provenance(package)["digest"],
            }
        ),
        "utf-8",
    )
    monkeypatch.setattr(_cloud_catalog_support, "REPO", app)
    monkeypatch.setattr(_cloud_catalog_support, "LOCAL_MIRROR_DIR", tmp_path / "mirror")
    monkeypatch.setattr(_cloud_catalog_support, "CACHE_DIR", tmp_path / "cache")
    monkeypatch.delenv("ECHO_MARKETPLACE_DEV_SOURCES", raising=False)
    catalog = CloudCatalog("plugins", use_remote=False, use_cache=False)
    plugins = tmp_path / "data/plugins"
    monkeypatch.setattr(catalog, "PLUGIN_INSTALL_ROOT", plugins)
    monkeypatch.setattr(catalog, "SKILLS_ROOT", tmp_path / "data/skills")
    monkeypatch.setattr(catalog, "CODEX_CACHE_ROOT", tmp_path / "codex")
    monkeypatch.setattr(catalog, "CONNECTOR_STATE_FILE", tmp_path / "connectors.json")
    monkeypatch.setattr(catalog, "CAPABILITY_STATE_FILE", tmp_path / "capabilities.json")
    catalog.CODEX_CACHE_ROOT.mkdir()
    monkeypatch.setattr(catalog, "_archive_path", lambda: pytest.fail("attempted a download"))
    return catalog, app / relative


def test_offline_workbench_install_disable_repair_and_uninstall(offline_catalog):
    catalog, source = offline_catalog
    assert [item["id"] for item in catalog.items()] == ["workbench_securities"]
    assert catalog.meta()["catalog_trust"]["status"] == "bundled"

    def status():
        return catalog.plugin_statuses(package_id="securities", local_only=True)["securities"]

    def install():
        return catalog.install_plugin("securities", plugin_kind="workbench")

    assert status()["installed"] is False
    result = install()
    assert result["installed"] and result["source"] == "bundled"
    assert result["runtime_plugin"] is None and result["copied_skills"] == []
    assert result["trust"]["content_digest"] == bundled_digest(_cloud_catalog_support.REPO)
    assert result["trust"]["source"] == "bundled"
    assert result["trust"]["publisher_verified"] is False
    target = Path(result["path"])
    store = WorkbenchPackageStore(target.parent, require_integrity=True)
    manifest = store.load_manifest("securities")
    assert manifest.route == "/workspace/securities" and manifest.module_id == "securities"
    assert (
        set(manifest.permissions)
        == {
            "host.same_origin",
            "backend.api",
            "workspace.storage",
            "host.assistant",
            "host.securities.official_daily",
        }
        and manifest.data_paths == ()
    )
    assert {f.relative_to(target).as_posix() for f in target.rglob("*") if f.is_file()} == {
        "app.json",
        "dist/index.html",
        "dist/assets/main.js",
    }
    assert status()["enabled"] and status()["trust"]["integrity_verified"]
    catalog.set_workbench_enabled("securities", False)
    assert status()["lifecycle_state"] == "disabled"
    catalog.set_workbench_enabled("securities", True)
    (target / manifest.entry).write_bytes(b"changed")
    assert status()["lifecycle_state"] == "broken" and not status()["enabled"]
    assert install()["operation"] == "update"
    assert status()["enabled"]
    removed = catalog.uninstall_plugin("securities", plugin_kind="workbench")
    assert removed["uninstalled"] and removed["data"] == {"status": "kept", "paths": []}
    assert not target.exists() and not status()["installed"]
    assert install()["operation"] == "install"
    assert store.load_manifest("securities").version == PACKAGE_VERSION


@pytest.mark.parametrize("previous_version", ["1.0.0", "1.1.0"])
def test_previous_workbench_updates_and_can_roll_back(offline_catalog, previous_version):
    catalog, source = offline_catalog
    installed = catalog.PLUGIN_INSTALL_ROOT / "workbench/securities"
    (installed / "dist").mkdir(parents=True)
    manifest = json.loads((source / "app.json").read_text("utf-8"))
    (installed / "app.json").write_text(
        json.dumps({**manifest, "version": previous_version}), "utf-8"
    )
    old_entry = (
        "<h1>Voyager launcher</h1>"
        if previous_version == "1.0.0"
        else '<div id="root"></div><script src="./old.js"></script>'
    )
    (installed / "dist/index.html").write_text(old_entry, "utf-8")
    if previous_version == "1.1.0":
        (installed / "dist/old.js").write_text("/* prior independent workbench */", "utf-8")
    store = WorkbenchPackageStore(installed.parent)
    previous = verify_workbench_package_trust(installed, store.load_manifest("securities"))
    trust_path = installed.parent / ".lifecycle/trust/securities.json"
    trust_path.parent.mkdir(parents=True)
    trust_path.write_text(json.dumps(previous), "utf-8")
    result = catalog.install_plugin("securities", plugin_kind="workbench")
    assert result["operation"] == "update" and result["rollback_available"]
    assert store.load_manifest("securities").version == PACKAGE_VERSION
    assert (installed / "dist/assets/main.js").is_file()
    catalog.rollback_plugin(
        "securities", plugin_kind="workbench", transaction_id=result["transaction_id"]
    )
    assert store.load_manifest("securities").version == previous_version


def test_gateway_bundled_lifecycle_without_contacting_catalog(offline_catalog, monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from runtime.safety.auth.identity import Identity, IdentityStore
    from runtime.sensing.gateway.agent_world_router import create_agent_world_router
    from runtime.sensing.gateway.workbench_packages_router import create_workbench_packages_router

    catalog, _ = offline_catalog
    for key in (
        "PLUGIN_INSTALL_ROOT",
        "SKILLS_ROOT",
        "CODEX_CACHE_ROOT",
        "CONNECTOR_STATE_FILE",
        "CAPABILITY_STATE_FILE",
    ):
        monkeypatch.setattr(CloudCatalog, key, getattr(catalog, key))
    monkeypatch.setenv("ECHO_DEPLOYMENT_MODE", "desktop")
    monkeypatch.setenv("ECHO_CLOUD_STORE_PREFER_REMOTE", "1")
    monkeypatch.setattr(_cloud_catalog_support, "_load_remote", lambda *_: pytest.fail("network"))
    monkeypatch.setattr(CloudCatalog, "_archive_path", lambda *_: pytest.fail("download"))
    identities = IdentityStore()
    identities.add(Identity(actor_id="reader", roles=("user",)), api_key_plaintext="test-reader")
    identities.add(
        Identity(actor_id="installer", roles=("admin",)), api_key_plaintext="test-installer"
    )
    auth = {"identity_store": identities, "require_auth": True, "jwt_secret": "scoped-test-secret"}
    app = FastAPI()
    app.include_router(create_agent_world_router(**auth))
    store = WorkbenchPackageStore(catalog.PLUGIN_INSTALL_ROOT / "workbench", require_integrity=True)
    app.include_router(create_workbench_packages_router(store, **auth))
    path = "/api/agent-market/cloud/plugins/workbench_securities"
    with TestClient(app) as client:
        assert client.post(f"{path}/install").status_code == 401
        client.headers["Authorization"] = "Bearer test-reader"
        assert client.post(f"{path}/install").status_code == 403
        client.headers["Authorization"] = "Bearer test-installer"
        assert client.post(f"{path}/install").json()["source"] == "bundled"
        assert client.post(f"{path}/disable").json()["enabled"] is False
        assert client.post(f"{path}/enable").json()["enabled"] is True
        assert client.delete(f"{path}/install").json()["uninstalled"] is True
        assert client.post(f"{path}/install").json()["installed"] is True
        client.headers["Authorization"] = "Bearer test-reader"
        url = "/api/workbench-packages/securities/manifest"
        grants = client.get(url).json()
        assert grants["host_assistant"] is True and grants["host_official_daily"] is True
        del client.headers["Authorization"]
        assert (
            client.get("/api/workbench-packages/securities/assets/dist/assets/main.js").status_code
            == 200
        )
        # A separately installed release cannot grant this bridge to itself.
        (
            _cloud_catalog_support.REPO / "extensions/workbench-release-records/securities.json"
        ).unlink()
        client.headers["Authorization"] = "Bearer test-reader"
        grants = client.get(url).json()
        assert grants["host_assistant"] is False and grants["host_official_daily"] is False


@pytest.mark.parametrize("relative", ["app.json", "dist/index.html", "dist/assets/main.js"])
def test_tampered_offline_source_never_replaces_installed_generation(offline_catalog, relative):
    catalog, source = offline_catalog
    result = catalog.install_plugin("securities", plugin_kind="workbench")
    with (source / relative).open("ab") as handle:
        handle.write(b" ")
    with pytest.raises(ValueError, match="package integrity check failed"):
        catalog.install_plugin("securities", plugin_kind="workbench")
    store = WorkbenchPackageStore(Path(result["path"]).parent)
    assert (
        store.verify_installed_integrity("securities")["transaction_id"] == result["transaction_id"]
    )


def test_newer_cloud_release_still_requires_publisher_signature(
    offline_catalog, tmp_path, monkeypatch
):
    catalog, source = offline_catalog
    release = dict(catalog.items()[0], version="1.3.0")
    monkeypatch.setattr(catalog, "items", lambda: [release])
    downloaded = tmp_path / "download/securities"
    shutil.copytree(source, downloaded)
    manifest_file = downloaded / "app.json"
    manifest = json.loads(manifest_file.read_text("utf-8"))
    manifest_file.write_text(json.dumps({**manifest, "version": "1.3.0"}), encoding="utf-8")
    monkeypatch.setattr(catalog, "_archive_path", lambda: tmp_path / "archive")
    monkeypatch.setattr(catalog, "_extract_member", lambda *_: downloaded)
    with pytest.raises(ValueError, match="trusted publisher signature is required"):
        catalog.install_plugin("securities", plugin_kind="workbench")
    assert not (catalog.PLUGIN_INSTALL_ROOT / "workbench/securities").exists()
