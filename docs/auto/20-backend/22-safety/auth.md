---
type: "SafetySubsystem"
title: "Safety · Auth"
description: "TrustEngine · allow/quarantine/reject · IMM-I1~I6 不变量守护。"
tags: ["backend", "safety"]
tier: "core"
---
# Safety · Auth

> TrustEngine · allow/quarantine/reject · IMM-I1~I6 不变量守护。

**Source**: `runtime/safety/auth/`

## Exports

- `ANONYMOUS_ACTOR`
- `FileWriteVerdict`
- `GuardrailConfig`
- `GuardrailDecision`
- `Identity`
- `IdentityStore`
- `JWTError`
- `MODEL_FORBIDDEN_ARGS`
- `PathVerdict`
- `ToolCallGuardrailController`
- `ToolCallSignature`
- `TrustEngine`
- `CurrentPrincipal`
- `TenantScope`
- `URLVerdict`
- `check_file_write`
- `check_path`
- `check_url`
- `classify_tool`
- `classify_tool_failure`
- `encode_jwt_hs256`
- `hash_api_key`
- `is_safe_path`
- `require_operator`
- `require_roles`
- `resolve_principal`
- `scope_from_principal`
- `scope_from_request`
- `is_safe_url`
- `safe_httpx_request`
- `is_safe_write`
- `strip_model_controlled_overrides`
- `verify_jwt_hs256`

## Modules

| Module | Summary |
| --- | --- |
| `adaptive_immunity.py` | Adaptive immunity — the immunity protocol's behavioural-anomaly tier. |
| `arg_guard.py` | Strip model-controllable privilege escalation before dispatch. |
| `attack_memory.py` | Antibody memory — the immunity protocol's Memory tier. |
| `credential.py` | The credential a request presents, for role checks outside ``resolve_principal``. |
| `file_safety.py` | — |
| `identity.py` | — |
| `internal_token.py` | Internal, same-process service token for agent→gateway calls. |
| `login_throttle.py` | Bounded, thread-safe attempt limits for public authentication endpoints. |
| `origin_policy.py` | Browser Host / Origin policy shared by the HTTP guard and WebSocket auth. |
| `path_denylist.py` | User-defined path denylist — Marvis-style "不可读取文件夹". |
| `path_guard.py` | — |
| `principal.py` | Request principal resolution and role gates for shared deployments. |
| `scope.py` | Small, framework-independent tenant scope primitives. |
| `session_revocation.py` | Revoked session fingerprints; no raw bearer credentials are persisted. |
| `tool_guardrails.py` | — |
| `trust_engine.py` | — |
| `url_guard.py` | — |
| `websocket.py` | Shared browser-safe WebSocket bearer-token transport helpers. |
| `websocket_auth.py` | One handshake gate for every WebSocket endpoint. |
| `workspace_access.py` | Recognize the server-owned task directory inside desktop application state. |

## Key classes & functions

> AST 自动提取 · 仅列公开顶层 class / function · 签名与真实代码一致。

### `adaptive_immunity.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class AdaptiveImmunity` | Per-sucker behavioural baselines + risk scoring. |

### `arg_guard.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def is_model_protected_context_key(key)` |  |
| func | `def strip_model_controlled_overrides(args)` | Return ``args`` with model-forbidden privilege escalation removed. |

### `attack_memory.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class AttackPattern` |  |
| class | `class AttackMemory` | Thread-safe antibody store with sliding-window crystallization. |

### `credential.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def request_credential(request)` | The bearer token, WebSocket bearer or session cookie a request presents. |

### `file_safety.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class FileWriteVerdict` |  |
| func | `def check_file_write(path)` |  |
| func | `def is_safe_write(path)` |  |
| func | `def denied_basenames()` |  |
| func | `def denied_home_subdirs()` |  |

### `identity.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class Identity` |  |
| class | `class IdentityStore` |  |
| class | `class DurableIdentityStore(IdentityStore)` | IdentityStore that survives process restarts. |
| func | `def hash_api_key(plaintext)` |  |
| class | `class JWTError(Exception)` |  |
| func | `def encode_jwt_hs256(claims, secret, header_extra)` |  |
| func | `def verify_jwt_hs256(token, secret, leeway_seconds, required_issuer, required_audience, now)` |  |

### `internal_token.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def configure_internal_token_signer(secret, issuer, audience)` | Install the JWT signer used for internal loopback calls. |
| func | `def internal_token_signer_configured()` | Whether an internal signer secret is currently installed. |
| func | `def mint_internal_session_token(actor, lifetime_seconds)` | Mint a short-lived internal JWT for *actor*, or ``None``. |

### `login_throttle.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class AuthAttemptLimiter` |  |

### `origin_policy.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def host_from_header(value)` | Hostname of a ``Host`` header value (``h``, ``h:p``, ``[v6]:p``). |
| func | `def is_loopback_hostname(host)` |  |
| func | `def normalize_origin(value)` | ``scheme://host[:port]`` lowercased, or ``""`` when unparsable. |
| func | `def allowed_hosts()` |  |
| func | `def allowed_origins()` |  |
| func | `def scope_header(scope, name)` | Return one raw ASGI header (latin-1 decoded), or ``None`` if absent. |
| func | `def host_rejection(scope, require_local_host)` | Reason to refuse the request's Host, or ``None`` when it is allowed. |
| func | `def origin_rejection(scope)` | Reason to refuse the browser Origin, or ``None`` when it is allowed. |

### `path_denylist.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def get_user_denylist()` | User-facing list of denied paths (raw, unexpanded form). |
| func | `def add_user_denylist_entry(path)` | Append a path to the user denylist; returns the new list. |
| func | `def remove_user_denylist_entry(path)` | Remove a path; returns the new list. |
| func | `def push_turn_denylist(extra)` | Add extra denied paths for the duration of a context. |
| func | `def pop_turn_denylist(token)` |  |
| func | `def is_blocked(resolved, include_defaults)` | Whether a *resolved* (canonical absolute) path is blocked. |

### `path_guard.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class PathVerdict` |  |
| func | `def normalize_scoped_relative_path(path, scope_root)` | Strip an accidentally repeated multi-part scope prefix. |
| func | `def normalize_windows_path_str(raw)` | Strip Windows Win32 extended/device prefixes while preserving UNC servers. |
| func | `def windows_ntfs_ads_violation(raw)` | Detect NTFS Alternate Data Streams (e.g. ``.env::$DATA``, ``foo:bar``). |
| func | `def strip_windows_trailing_ambiguity(path_str)` | Normalize Win32 trailing dots/spaces on segments (e.g. ``.env.`` -> ``.env``). |
| func | `def resolve_canonical_path(raw)` | Resolve ``raw`` and normalize Windows extended-length prefixes. |
| func | `def check_path(path, sandbox_dir, allow_sensitive, must_exist)` |  |
| func | `def is_safe_path(path, sandbox_dir, allow_sensitive)` |  |

### `principal.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def authentication_error(detail)` | Return a host-session 401 distinguishable from downstream 401s. |
| func | `def set_session_cookie(response, request, token, max_age)` | Persist a browser session without exposing the JWT to JavaScript. |
| func | `def clear_session_cookie(response, request)` | Expire the browser session cookie using the same transport policy. |
| class | `class CurrentPrincipal` | Verified request identity used by authorization decisions. |
| func | `def resolve_principal(request, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, jwt_leeway_seconds)` | Resolve a principal from a known API key or a registered JWT subject. |
| func | `def require_roles(request, identity_store, require_auth, allowed_roles, jwt_secret, jwt_issuer, jwt_audience, jwt_leeway_seconds)` | Require one of *allowed_roles* when shared authentication is active. |
| func | `def require_operator(request, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, jwt_leeway_seconds)` | Require an ``operator`` or ``admin`` role for control-plane changes. |

### `scope.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TenantScope` | The minimum ownership context required by a tenant-aware store. |
| func | `def scope_from_principal(principal, allow_cross_tenant)` |  |
| func | `def scope_from_request(request, allow_cross_tenant)` | Read only the server-resolved principal from request state. |
| func | `def require_scope(scope)` |  |
| func | `def row_visible(row, scope, owner_field)` | Return whether a persisted row may be returned to ``scope``. |
| func | `def tenant_scoped_path(base_path, scope)` | Return a filesystem partition for one tenant/owner scope. |

### `session_revocation.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class SessionRevocations` |  |
| func | `def revoke_request_session(request, identity_store, secret, issuer, audience)` | Revoke a verified presented session, including legacy tokens without jti. |

### `tool_guardrails.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def classify_tool(tool_name)` |  |
| class | `class ToolCallSignature` |  |
| class | `class GuardrailDecision` |  |
| class | `class GuardrailConfig` |  |
| class | `class ToolCallGuardrailController` |  |
| func | `def classify_tool_failure(tool_name, result)` |  |

### `trust_engine.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TrustEngine` |  |

### `url_guard.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class URLVerdict` |  |
| func | `def check_url(url, allow_private, resolve_dns)` |  |
| func | `def check_host(host, allow_private, resolve_dns)` | Apply the ``check_url`` host policy to a bare hostname or IP literal. |
| func | `def is_safe_url(url, allow_private)` |  |
| func | `def safe_urlopen(url, timeout, read_cap_bytes, allow_private)` | Fetch ``url`` with rebinding-proof host pinning. |
| func | `def safe_httpx_get(url, timeout, allow_private, follow_redirects, read_cap_bytes)` | Rebinding-proof GET via httpx when the dep is available. |
| func | `def safe_httpx_request(method, url, json, data, headers, timeout, allow_private, follow_redirects, read_cap_bytes)` | Make one rebinding-resistant HTTP request. |

### `websocket.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def offered_websocket_subprotocols(connection)` | Return the handshake protocols in client order. |
| func | `def websocket_bearer_token(connection)` | Decode a bearer token offered through WebSocket subprotocols. |
| func | `def accepted_auth_subprotocol(connection)` | Select only the non-secret auth marker from the client's offer. |

### `websocket_auth.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class WebSocketCredential(StrEnum)` | What a WebSocket endpoint accepts as proof of identity. |
| class | `class WebSocketAuthConfig` | The host auth settings shared with the HTTP ``resolve_principal``. |
| class | `class WebSocketExemption` | Why a WebSocket route does not take a host session at the handshake. |
| class | `class WebSocketAuthError(_WebSocketException)` | Refuse a handshake; Starlette closes it with 1008 before ``accept()``. |
| class | `class WebSocketAuthResult` | An admitted handshake: who connected and the subprotocol to accept. |
| func | `def websocket_auth_config_from_app(app)` | The host's config, published by ``setup_app`` on ``app.state``. |
| func | `def check_websocket_auth(websocket, config, credential, roles)` | Decide a handshake without touching the socket. |
| func | `def require_connection_principal(connection, config)` | Router-dependency form for routers that mix HTTP and WebSocket routes. |
| func | `async def refuse_websocket(websocket, reason)` | Close a not-yet-accepted handshake with the shared policy code. |
| func | `async def authenticate_websocket(websocket, config, credential, roles)` | Authenticate a handshake before ``accept()``; ``None`` means refused. |

### `workspace_access.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def is_current_managed_workspace_path(path)` |  |


## Who imports this

**241** file(s) reference this package:

- **`runtime/adapters/`** · 7 file(s)
  - `runtime/adapters/integrations/local_auth/router.py`
  - `runtime/adapters/integrations/oct/router_auth.py`
  - `runtime/adapters/integrations/social_auth.py`
  - `runtime/adapters/mcp_client/client.py`
  - `runtime/adapters/mcp_client/oauth.py`
  - _… and 2 more_
- **`runtime/cli_core.py/`** · 1 file(s)
  - `runtime/cli_core.py`
- **`runtime/cli_execution.py/`** · 1 file(s)
  - `runtime/cli_execution.py`
- **`runtime/cli_run.py/`** · 1 file(s)
  - `runtime/cli_run.py`
- **`runtime/cloud_edge/`** · 2 file(s)
  - `runtime/cloud_edge/accounts.py`
  - `runtime/cloud_edge/router.py`
- **`runtime/core/`** · 3 file(s)
  - `runtime/core/nerves/reflex/actions.py`
  - `runtime/core/nerves/reflex/broadcast.py`
  - `runtime/core/nerves/reflex/tiers.py`
- **`runtime/execution/`** · 36 file(s)
  - `runtime/execution/codebuddy_roles.py`
  - `runtime/execution/codex_backend/_account_catalog.py`
  - `runtime/execution/codex_backend/account.py`
  - `runtime/execution/codex_backend/model_profile.py`
  - `runtime/execution/codex_backend/role_runner.py`
  - _… and 31 more_
- **`runtime/memory/`** · 17 file(s)
  - `runtime/memory/diagnostics/_trace_store_replay_storage.py`
  - `runtime/memory/diagnostics/_trace_store_storage.py`
  - `runtime/memory/diagnostics/_trace_store_task_runs.py`
  - `runtime/memory/hemolymph/composer.py`
  - `runtime/memory/journal/_journal_base.py`
  - _… and 12 more_
- **`runtime/platform/`** · 25 file(s)
  - `runtime/platform/capabilities/permission_grants.py`
  - `runtime/platform/capabilities/service.py`
  - `runtime/platform/capabilities/tenant_context.py`
  - `runtime/platform/config/builder.py`
  - `runtime/platform/connectors/cli_profile.py`
  - _… and 20 more_
- **`runtime/projectos/`** · 7 file(s)
  - `runtime/projectos/_store_message_actions.py`
  - `runtime/projectos/_store_project_deletion.py`
  - `runtime/projectos/_store_task_claims.py`
  - `runtime/projectos/_store_thread_bindings.py`
  - `runtime/projectos/engine.py`
  - _… and 2 more_
- **`runtime/safety/`** · 24 file(s)
  - `runtime/safety/evolution/auto_trigger.py`
  - `runtime/safety/evolution/candidate_registry.py`
  - `runtime/safety/evolution/drift_monitor.py`
  - `runtime/safety/evolution/fitness.py`
  - `runtime/safety/evolution/proposal_ledger.py`
  - _… and 19 more_
- **`runtime/sensing/`** · 109 file(s)
  - `runtime/sensing/gateway/_agent_trace_router_stores.py`
  - `runtime/sensing/gateway/_agents_endpoints.py`
  - `runtime/sensing/gateway/_config_endpoints.py`
  - `runtime/sensing/gateway/_config_endpoints_codebuddy.py`
  - `runtime/sensing/gateway/_config_endpoints_codex.py`
  - _… and 104 more_
- **`runtime/tentacle/`** · 5 file(s)
  - `runtime/tentacle/_dashboard_mcp_routes.py`
  - `runtime/tentacle/_dashboard_screen_routes.py`
  - `runtime/tentacle/coordinator.py`
  - `runtime/tentacle/dashboard.py`
  - `runtime/tentacle/transport/asgi.py`
- **`runtime/tour.py/`** · 1 file(s)
  - `runtime/tour.py`
- **`runtime/workspace/`** · 2 file(s)
  - `runtime/workspace/access.py`
  - `runtime/workspace/store.py`

