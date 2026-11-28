---
type: "SensingSubsystem"
title: "Sensing · Gateway (HTTP API)"
description: "全部 FastAPI router · openai_gateway / meta / mcp / config / channels / thread_compat / …"
tags: ["backend", "sensing"]
tier: "standard"
---
# Sensing · Gateway (HTTP API)

> 全部 FastAPI router · openai_gateway / meta / mcp / config / channels / thread_compat / …

**Source**: `runtime/sensing/gateway/`

## Exports

- `StreamingJournal`
- `create_evolution_ops_router`
- `create_openai_router`
- `create_parallel_agents_router`
- `create_thread_state_router`

## Modules

| Module | Summary |
| --- | --- |
| `_agent_trace_router_approvals.py` | Approval, trust-denial, token-usage, checkpoint, and resume endpoint handlers for the agent trace router. |
| `_agent_trace_router_promotion.py` | Promotion and policy-review endpoint handlers for the agent trace router. |
| `_agent_trace_router_review.py` | Review, experience-ledger, and review-queue endpoint handlers for the agent trace router. |
| `_agent_trace_router_stores.py` | Shared store singletons, dependency container, and planning helpers for the agent trace router. |
| `_agent_trace_router_trace.py` | Trace-read endpoint handlers for the agent trace router. |
| `_agent_world_cloud_routes.py` | Cloud expert store, skill catalog, and plugin lifecycle routes for ``agent_world_router``. |
| `_agent_world_helpers.py` | Helper functions and data for ``agent_world_router``. |
| `_agent_world_market_routes.py` | Marketplace store and lifecycle routes for ``agent_world_router``. |
| `_agents_endpoints.py` | Endpoint handlers for the agents router. |
| `_agents_endpoints_conversations.py` | Conversation (journal) endpoints for the agents router. |
| `_agents_endpoints_crud.py` | Agent CRUD + visual + reload endpoints for the agents router. |
| `_agents_endpoints_groups.py` | Agent-group endpoints for the agents router. |
| `_agents_endpoints_shared.py` | Shared types for the ``_agents_endpoints`` submodules. |
| `_agents_endpoints_social.py` | Agent social space endpoints: personal homepage, Moments, and growth journal. |
| `_agents_endpoints_system.py` | System-level endpoints (regeneration status + capabilities) for the agents router. |
| `_agents_endpoints_tasks.py` | Task (pause/resume) endpoints for the agents router. |
| `_agents_endpoints_tools.py` | Arms + tool-registry endpoints for the agents router. |
| `_agents_helpers.py` | Pure helper functions for the agents router. |
| `_capability_icons.py` | Short-lived id -> icon file index for ``/api/capabilities/{id}/icon``. |
| `_channels_constructors.py` | — |
| `_channels_models.py` | — |
| `_channels_persist.py` | — |
| `_codex_catalog_reader.py` | Bounded Codex marketplace reads for the capability list endpoint. |
| `_computer_appshot_routes.py` | Appshot and native desktop-target routes for computer automation. |
| `_computer_observe_routes.py` | Status, activity, screenshot, and UIA observation routes for computer automation. |
| `_computer_plan_routes.py` | Preview, plan, ground, and vision routes for computer automation. |
| `_config_endpoints.py` | Endpoint handlers for the config router. |
| `_config_endpoints_antigravity.py` | Local Google Antigravity CLI (`agy`) account & model helpers. |
| `_config_endpoints_codebuddy.py` | Local CodeBuddy account helpers; the official CLI owns credentials. |
| `_config_endpoints_codex.py` | Principal-scoped Coder/Codex account and model control endpoints. |
| `_config_endpoints_codex_prewarm.py` | ``POST /api/codex/prewarm``: warm the App Server for the next Codex chat reply. |
| `_config_endpoints_custom_models.py` | Custom-model lifecycle endpoints for the config router. |
| `_config_endpoints_dsh.py` | Local DeepSeek Harness (dsh) account, API key, model catalog, and balance helpers. |
| `_config_endpoints_local_models.py` | Local-model discovery + one-click import endpoints for the config router. |
| `_config_endpoints_models.py` | Model listing & compatibility endpoints for the config router. |
| `_config_endpoints_security.py` | Security & safety config endpoints for the config router. |
| `_config_endpoints_system.py` | System / runtime-config endpoints for the config router. |
| `_config_helpers.py` | Pure helper functions for the config router. |
| `_config_models.py` | Pydantic response models for the config router. |
| `_conversation_error_diagnostics.py` | Privacy-bounded diagnostics for errors persisted in conversation snapshots. |
| `_cowork_coordination.py` | Group-scoped coordination HTTP API; identity comes only from request ACLs. |
| `_cowork_coordination_extras.py` | Plan-before-execute drafting, batch DAG dispatch, and shared Canvas routes. |
| `_cowork_group_access.py` | Authorization helpers for the cowork group HTTP router. |
| `_cowork_group_collector_endpoints.py` | Collector retry / cancel / archive endpoints for the cowork router. |
| `_cowork_group_deps.py` | Shared dependencies for the ``/api/cowork/*`` thread-group router. |
| `_cowork_group_models.py` | Pydantic request bodies for the cowork group HTTP API. |
| `_cowork_group_room_endpoints.py` | Linked-room endpoints for the cowork router: social, room link, messages. |
| `_cowork_group_room_ensure.py` | Atomic ensure-room workflow for collaboration sessions. |
| `_cowork_group_room_link.py` | Fail-safe Team Room linking for collaboration sessions. |
| `_cowork_group_run_endpoints.py` | Collaboration run, collector child, and delivery endpoints for cowork. |
| `_cowork_group_session.py` | Read-side projection helpers for unified cowork sessions. |
| `_cowork_room_projection.py` | Project completed realtime agent output into the linked cowork room. |
| `_design_studio_comfyui_routes.py` | ComfyUI manager, model, workflow, and prompt-queue routes for Design Studio. |
| `_design_studio_models.py` | Request bodies and static ComfyUI catalogs for the Design Studio router. |
| `_design_studio_security.py` | Security validation & zip-bomb-safe asset-pack extraction for Design Studio. |
| `_device_flow_models.py` | Typed wire models for connector device-flow generations. |
| `_event_bridge_tool_items.py` | Tool-event → item/description builders for the realtime bridge. |
| `_evolution_candidate_endpoints.py` | Evidence, candidate, dual-helix shadow, and fitness endpoints for evolution. |
| `_evolution_certification_endpoints.py` | Scorecard and Kimi-swarm certification endpoints for the evolution router. |
| `_evolution_helpers.py` | — |
| `_evolution_ledger_endpoints.py` | Proposal-ledger and skill-canary endpoints for the evolution router. |
| `_evolution_models.py` | — |
| `_evolution_ops_deps.py` | Shared closures for the evolution operator-console router. |
| `_evolution_ops_forge_endpoints.py` | RecipeForge alias endpoints for the evolution ops router. |
| `_evolution_ops_insights.py` | Read-model builders for the evolution operator console. |
| `_evolution_ops_learning_endpoints.py` | Learning-insight and skill-forge endpoints for the evolution ops router. |
| `_evolution_ops_proposal_endpoints.py` | Skill, model, and MCP proposal endpoints for the evolution ops router. |
| `_evolution_repair_endpoints.py` | Repair-recipe, verifier, and subagent endpoints for the evolution router. |
| `_fs_file_preview.py` | Passive, scoped file previews for conversation references. |
| `_fs_file_reads.py` | Filesystem read endpoints, retaining canonical workspace and local ACLs. |
| `_fs_reference_resolution.py` | Resolve shortened conversation references within the owning thread only. |
| `_fs_router_diff.py` | Unified-diff parsing / reverse-apply helpers for the filesystem router. |
| `_fs_router_endpoints.py` | Endpoint handlers for the filesystem router. |
| `_fs_router_helpers.py` | Shared helpers for the filesystem router factory. |
| `_fs_router_models.py` | Response models and shared constants for the filesystem router. |
| `_fs_router_paths.py` | Path / root-resolution helpers for the filesystem router. |
| `_meta_auth_routes.py` | Auth status, current-user / logout, and login-provider routes for the meta router. |
| `_meta_mentions.py` | @-mention autocomplete builder for the meta router. |
| `_meta_models.py` | Pydantic response models for the meta router. |
| `_meta_router_deps.py` | Shared inputs for the meta router's endpoint groups. |
| `_meta_skill_install.py` | Skill install / uninstall filesystem helpers for the meta router. |
| `_meta_skill_metadata.py` | Skill metadata assembly for the meta router. |
| `_meta_skill_routes.py` | Skill administration routes for the meta router: catalog, toggles, install. |
| `_observability_auth.py` | Router-level auth helpers shared by the observability endpoint groups. |
| `_observability_helpers.py` | Shared helpers for the observability router factory. |
| `_observability_journal.py` | Journal, reflect, evolution and tool-effect endpoints for the observability router. |
| `_observability_kg.py` | Knowledge-graph endpoints for the observability router. |
| `_observability_progress_stream.py` | Progress and SSE-stream endpoints for the observability router. |
| `_observability_rollback_panels.py` | File-rollback, rewind, blackboard, hemolymph, regeneration, budget and run endpoints. |
| `_observability_router_factory.py` | Factory for the observability router. |
| `_observability_state.py` | Shared state container for the observability router endpoint groups. |
| `_openai_gateway_router_helpers.py` | — |
| `_openai_gateway_router_ratelimit.py` | — |
| `_openai_gateway_router_run.py` | — |
| `_openai_gateway_router_synthesize.py` | — |
| `_projects_governance_endpoints.py` | Owner decisions for governed projects over HTTP (the project page). |
| `_projects_group_endpoints.py` | Project creation and cowork-group binding endpoints for the Project OS router. |
| `_projects_group_projections.py` | Project-group read-model projections and compensation helpers. |
| `_projects_http_execution.py` | Background HTTP project routes and execution adapter. |
| `_projects_live_updates.py` | Read-only project invalidations with the same owner ACL as HTTP execution. |
| `_projects_models.py` | Request bodies for the Project OS router. |
| `_projects_patrol.py` | Owner-scoped daily project attention, backed by scheduled sealed events. |
| `_projects_read_endpoints.py` | Read endpoints for the Project OS router: lists, state, reports, audit. |
| `_projects_router_deps.py` | Shared state and access helpers for the Project OS router. |
| `_projects_standing_endpoints.py` | Explicit authenticated owner decisions for unattended project progress. |
| `_projects_standing_service.py` | Opt-in standing grants resume through bounded, leased project workers. |
| `_realtime_cerebrum_project_os.py` | Explicit Project OS command bridge for the realtime runtime. |
| `_realtime_cerebrum_requests.py` | JSON-RPC method dispatch for the realtime runtime. |
| `_realtime_cerebrum_steering.py` | Active-turn lease + steering management for the realtime runtime. |
| `_realtime_cerebrum_thread.py` | Thread/session + emit helpers for the realtime runtime. |
| `_realtime_claim_aware_emitter.py` | Thread-claim-aware event emitter used by the realtime gateway. |
| `_realtime_cli_engine_backend.py` | Shared driver for translating external CLI/server engine sessions into realtime items. |
| `_realtime_cowork_delivery.py` | Resume an authorized coordinator once its durable member batch settles. |
| `_realtime_detached_turn.py` | Connection-detached emitter for server-resident turns (audit T-01). |
| `_realtime_event_bridge_tools.py` | Tool-lifecycle, file-edit journal, and deliverable mixin for ``_ReactBridgeState``. |
| `_realtime_gateway_approval.py` | Per-connection approval manager and gateway-wide interrupt registry. |
| `_realtime_gateway_connection.py` | Per-WebSocket RPC connection (``RpcConnection``). |
| `_realtime_gateway_frame.py` | Last-ditch frame-size guard so no single WS frame exceeds the ceiling. |
| `_realtime_gateway_session.py` | Realtime WebSocket session boundary for :mod:`realtime_gateway`. |
| `_realtime_gateway_types.py` | Shared types, protocols, exceptions and constants for the realtime gateway. |
| `_realtime_orchestrator_bridge.py` | Bridge a ``ParallelAgentOrchestrator`` batch stream onto a realtime turn. |
| `_realtime_react_stream_apply.py` | Reducer that maps bridge events to ``item/*`` notifications. |
| `_realtime_react_stream_drive.py` | ReAct loop stream driver. |
| `_realtime_react_stream_helpers.py` | Shared helpers & reactive predicates for the realtime stream drivers. |
| `_realtime_react_stream_reflection.py` | Direct-LLM reflection fast-path stream driver. |
| `_realtime_subagent_journal_items.py` | Journal-to-realtime item projections for sub-agent workbench lanes. |
| `_realtime_team_stream_mesh.py` | Mesh swarm stream driver — auto-selecting swarm (mesh vs team) + fallback. |
| `_realtime_thread_delete_probe.py` | Durable permanent-delete fence shared by realtime turn boundaries. |
| `_realtime_turn_context.py` | Explicit in-memory state shared by the phases of a single realtime turn. |
| `_realtime_turn_cowork_helpers.py` | Cowork responder resolution helper split from ``_realtime_turn_lifecycle_helpers.py``. |
| `_realtime_turn_dispatch.py` | Composer routing and coordinated delivery acceptance for realtime turns. |
| `_realtime_turn_idempotency.py` | Durable ``userItemId`` replay helpers for realtime turn startup. |
| `_realtime_turn_lifecycle_helpers.py` | Shared helpers for the realtime turn lifecycle. |
| `_realtime_turn_lifecycle_resume.py` | Resume-intent persistence for the realtime turn lifecycle. |
| `_realtime_turn_prepare.py` | Validate, anchor and prepare a realtime turn without starting its driver. |
| `_realtime_turn_reporting.py` | Terminal notifications, item closure and parked subagent report scheduling. |
| `_realtime_turn_start_phases.py` | Straight-line startup phases of ``realtime_turn_lifecycle._start_turn``. |
| `_realtime_turn_verification.py` | Verification evidence, bounded repair and terminal outcomes for one turn. |
| `_remote_backend_lifetime.py` | Own a realtime tunnel until bounded startup and cleanup have both finished. |
| `_task_approval_router.py` | One task approval route, with optional consent binding for upgraded clients. |
| `_team_room_binding.py` | Canonical Team Room thread binding helpers. |
| `_team_room_broadcast.py` | Local socket delivery plus tenant-fenced cross-worker room wake-ups. |
| `_team_room_creation.py` | Atomic Team Room creation primitives. |
| `_team_room_delete.py` | Durable, fail-closed Team Room deletion. |
| `_team_room_departure.py` | Scoped socket departure and floor maintenance, separate from WS framing. |
| `_team_room_messages.py` | Read the chosen room transcript without switching sources on empty pages. |
| `_team_room_persistence.py` | Cross-process optimistic persistence for Team Room state. |
| `_team_room_presence.py` | Worker-local heartbeat timestamps, separate from durable room membership. |
| `_team_room_store.py` | Versioned SQLite authority for rooms; JSON is a one-time import source. |
| `_team_room_transcript.py` | Compose the Room transcript authority and its HTTP/WebSocket consumers. |
| `_team_rooms_access.py` | Room membership and administration checks for the Team Rooms router. |
| `_team_rooms_state.py` | Persistence and wire-serialization helpers for Team Rooms. |
| `_team_stream_group_fanout.py` | Group fan-out stream driver — 蜂群 / 冒泡 cowork dispatch. |
| `_team_stream_group_fanout_member.py` | Member invocation, continuation, steering, and fallback mixin for cowork fan-out. |
| `_team_stream_group_fanout_trace.py` | Trace, persistent run/collector, and summary mixin for cowork group fan-out. |
| `_team_stream_topology.py` | Multi-agent team-topology stream driver — topology resolution + bridge. |
| `_team_task_events.py` | Post-commit task notifications and optional compatibility consumers. |
| `_team_task_execution.py` | Runner construction and the server-owned team execution boundary. |
| `_team_task_mobile.py` | Cancellable mobile execution for a claimed team task. |
| `_team_task_worker.py` | One claimed worker: renewal, atomic process events and fenced settlement. |
| `_team_tasks_access.py` | Authorization helpers for the persistent team-tasks router. |
| `_team_tasks_helpers.py` | Module-level helpers for the persistent team tasks router. |
| `_team_tasks_models.py` | Pydantic wire models for the persistent team tasks API. |
| `_team_tasks_runtime.py` | Authorized task actions against the single canonical TeamTask authority. |
| `_thread_history_fork.py` | Verified conversation-only forks, without live requests or native bindings. |
| `_thread_state_auto_title.py` | Auto-title service wiring shared by the thread state router. |
| `_thread_state_delete.py` | Fail-closed thread deletion with a durable Project OS binding fence. |
| `_thread_state_deps.py` | Shared state and access helpers for the thread-state router. |
| `_thread_state_endpoints.py` | Thread CRUD, search, feedback, and history endpoints for the thread router. |
| `_thread_state_search_projection.py` | Search projection helpers for the thread-state HTTP router. |
| `_tool_bridge_context_budget.py` | Bound native requests without separating tool calls from their results. |
| `_tool_bridge_exec.py` | Tool execution + semantic error + XML recovery helpers. |
| `_tool_bridge_loop.py` | The native agentic tool loop (``stream_agentic_fallback``). |
| `_tool_bridge_loop_batch.py` | Execute native tool batches with original context and cancellation scope. |
| `_tool_bridge_loop_completion.py` | Bounded final checkpoint when the native tool-round loop is exhausted. |
| `_tool_bridge_loop_context.py` | Private shared cells of one native loop; phase-local values remain local. |
| `_tool_bridge_loop_decisions.py` | Native call guards, public action handoff and terminal evidence acceptance. |
| `_tool_bridge_loop_prompt.py` | Straight-line setup and nudge helpers of the native agentic tool loop. |
| `_tool_bridge_loop_results.py` | Commit native tool results, result handoff and code convergence nudges. |
| `_tool_bridge_loop_setup.py` | Native-loop prompt contracts, tracking setup and callback registration. |
| `_tool_bridge_loop_steering.py` | Collect and deliver live steering at cooperative native-loop boundaries. |
| `_tool_bridge_loop_stream.py` | Prepare, reserve, stream and recover one native model round. |
| `_tool_bridge_loop_tracking.py` | Native-loop budget receipts, code evidence and frozen terminal trajectory writes. |
| `_tool_bridge_native.py` | Native model stream + timeout + tool-call fingerprint/dedup helpers. |
| `_tool_bridge_policy.py` | Goal / scope / budget / shell policy helpers for the native tool loop. |
| `_tool_bridge_protocol.py` | Public checkpoint / protocol-tag cleaning + narration helpers. |
| `_tool_bridge_scoring.py` | Per-turn quality scoring + auto-evolution tick helpers. |
| `_tool_bridge_session.py` | Session metadata + browser operation guidance helpers. |
| `_untrusted_content.py` | Response hardening for user/agent-generated files served inline. |
| `_upload_storage.py` | Immutable upload instances and compatibility reads for legacy flat files. |
| `_workbench_admin.py` | Admin gate for machine-wide workbench and cloud plugin lifecycle changes. |
| `_workspace_file_updates.py` | Read-only hints for authorized workspace readers, without paths or content. |
| `a2a_router.py` | A2A (Agent-to-Agent) remote agent registry + relay router. |
| `a2a_server.py` | Official A2A v1 inbound server mounted on the Echo runtime. |
| `account_usage_router.py` | — |
| `acp_engines_router.py` | HUB CRUD & handshake probe endpoints for user-configured Custom ACP engines. |
| `adaptive_delta_buffer.py` | 自适应流式刷新策略（纯决策，不存内容） |
| `agent_market_sources/financial-services/agent-plugins/model-builder/skills/dcf-model/scripts/validate_dcf.py` | DCF Model Validation Script Validates Excel DCF models for formula errors and common DCF mistakes |
| `agent_market_sources/financial-services/agent-plugins/pitch-agent/skills/dcf-model/scripts/validate_dcf.py` | DCF Model Validation Script Validates Excel DCF models for formula errors and common DCF mistakes |
| `agent_market_sources/financial-services/agent-plugins/pitch-agent/skills/ib-check-deck/scripts/extract_numbers.py` | Extract numerical values from presentation content for consistency checking. |
| `agent_modes_router.py` | Agent project/code mode detection endpoints. |
| `agent_trace_router.py` | Read-only API for the durable agent trace store. |
| `agent_world_router.py` | Agent Market router · local agent marketplace. |
| `agents_models.py` | Pydantic wire models for ``agents_router``. |
| `agents_router.py` | Agents router · public factory for the ``/api/agents`` surface. |
| `ambient_suggestions_router.py` | Ambient Suggestions router · ``/api/ambient-suggestions/*``. |
| `android_router.py` | Android device HTTP API — server-side counterpart to Echo Mobile. |
| `anthropic_compat/event_adapter.py` | Map internal ReAct loop events to Anthropic Managed Agents event shapes. |
| `anthropic_compat/models.py` | Pydantic models for the Anthropic Managed Agents compat layer. |
| `anthropic_compat/router.py` | Anthropic Managed Agents REST + SSE router. |
| `anthropic_compat/session_manager.py` | Session lifecycle manager for the Anthropic compat layer. |
| `apps_router.py` | — |
| `artifact_proposals.py` | Disk-backed HTML edit proposals. Callers hold the artifact's shared edit lock. |
| `asset_registry_router.py` | 统一资产仓库路由 —— 插件 / 技能 / 角色(WorkBuddy + Codex + 本地 + 内置)归一视图。 |
| `assistant_activity_router.py` | A read-only personal projection of existing work ledgers. |
| `bot_bridge_dispatch.py` | Outbound mention wake-ups and profile lookup for external Bot Bridge members. |
| `capability_router.py` | 统一「插件」市场路由 —— 所有外部能力(WorkBuddy MCP 服务 + Codex 插件)统一叫插件。 |
| `channels_lifecycle_router.py` | Admin-only lifecycle actions for configured channel transports. |
| `channels_router.py` | — |
| `codex_hotspot.py` | Codex task and Responses hotspot. Loopback transport; remote access via SSH. |
| `collaboration_delivery_outbox.py` | Replay collaboration delivery outbox rows into durable thread logs. |
| `collaboration_events.py` | Best-effort wake-up hints after authoritative collaboration writes. |
| `comfyui_manager.py` | User-triggered managed ComfyUI installation and update jobs. |
| `comfyui_supervisor.py` | User-triggered lifecycle control for an existing local ComfyUI installation. |
| `completion_router.py` | Inline code completion endpoint — Tab-complete skeleton. |
| `computer_actions.py` | Action normalization/execution/preview-contract + UIA goal-planning for the computer-automation router. |
| `computer_control_session.py` | Control-session bookkeeping and activity/replay logging for the computer-automation router. |
| `computer_diagnostics.py` | Diagnostic / capability payload builders for the computer-automation router family. |
| `computer_lease.py` | Exclusive-operator lease management for the computer-automation router. |
| `computer_replay_evidence.py` | Replay-evidence summary for the computer-automation router family. |
| `computer_router.py` | Computer automation API. |
| `computer_router_state.py` | Shared mutable state for the computer-automation router family. |
| `computer_runtime_readiness.py` | Runtime-readiness aggregation for the computer-automation router. |
| `computer_vision.py` | Vision-model config resolution + OpenAI-compatible vision call for the computer-automation router. |
| `computer_window_preview.py` | Read-only Windows window previews. Never activate a window or fall back to the screen. |
| `config_router.py` | Config router · identity-lock + providers + custom-models. |
| `connector_router.py` | 连接器网关路由 — 浏览/安装/认证编排/启停。 |
| `context_breakdown.py` | Thread-scoped context window breakdown for the composer ring. |
| `context_snapshot.py` | Backward-compatibility re-export of context_snapshot from platform.models. |
| `control_sessions_router.py` | Unified control-session API. |
| `cowork_group_router.py` | Thread-group API: WeChat-style membership + mode + shared blackboard. |
| `cron_router.py` | Cron settings compatibility router. |
| `dag_debugger_router.py` | — |
| `debug_router.py` | Debug diagnostics router · ``/api/debug/session-info``. |
| `deep_research_router.py` | Deep research API router. |
| `deployments_router.py` | — |
| `design_studio_router.py` | Local creative-workbench integrations used by the Design canvas. |
| `engine_packages_router.py` | Execution engines in the store: list, install, uninstall. |
| `enterprise_assets_router.py` | Agent 消费企业版角色资产库(数字分身归并 C · 消费侧,只读)。 |
| `evolution_ops/budget.py` | Budget subsystem for evolution operators. |
| `evolution_ops/curriculum.py` | Curriculum subsystem for evolution operators. |
| `evolution_ops/framework_benchmarks.py` | Framework benchmarks subsystem for evolution operators. |
| `evolution_ops/mcp_ops.py` | MCP subsystem for evolution operators. |
| `evolution_ops/protocol_drift.py` | Protocol drift subsystem for evolution operators. |
| `evolution_ops/recipe_forge.py` | RecipeForge subsystem for evolution operators. |
| `evolution_ops/skill_forge.py` | SkillForge subsystem for evolution operators. |
| `evolution_ops/utils.py` | Shared utility functions for evolution operator subsystems. |
| `evolution_ops_router.py` | Evolution operator console control-plane routes. |
| `evolution_router.py` | — |
| `execution_nodes_router.py` | Authenticated task dispatch, node claims and verified result collection. |
| `fs_router.py` | Filesystem router · ``/api/fs/{tree,read,write}``. |
| `git_worktrees_router.py` | Local Git worktree task entry points, sharing the filesystem boundary. |
| `group_bot_bridge_router.py` | HTTP routes for PaChat-style external Bot pairing, pull/reply, and management. |
| `group_reply_stream.py` | Deliver committed fan-out replies while the synchronous worker is still running. |
| `hotspot_control.py` | Local Echo control plane for the separate invitation-authenticated listener. |
| `hotspot_discovery.py` | Read an invited hotspot's models from the receiving Echo backend. |
| `hotspot_local.py` | Local listener controls without importing the optional A2A server. |
| `hotspot_store.py` | Durable, atomic invitation budgets; no upstream credentials in this store. |
| `inbound_role_execution.py` | Give an inbound role the same host task boundary as local delegation. |
| `index_router.py` | Code index router · ``/api/index/*``. |
| `intelligence_router.py` | — |
| `invariants_router.py` | Invariants router · catalog of the 34-rule constitution and which functions enforce each rule. |
| `journal_router.py` | Journal query router · ``/api/journal/*``. |
| `local_brain.py` | One-glance local-brain readiness for the work-mode setup wizard. |
| `local_brain_router.py` | Local-brain setup router · ``/api/local-brain/*``. |
| `loop_router.py` | — |
| `lsp_router.py` | Thin HTTP wrapper around the registered LSP skills. |
| `mailbox_router.py` | Authenticated mailbox API. Reading never marks a message read implicitly. |
| `mcp_router.py` | MCP router · declare / enable / disable MCP servers at runtime. |
| `media_router.py` | Media (video understanding) web API. |
| `memory_router.py` | Local memory compatibility API. |
| `meta_router.py` | Meta router · feedback / skills / auth-provider listing. |
| `meta_skill_router.py` | FastAPI router for the 能力包 / Meta-Skill catalog. |
| `metrics_router.py` | Metrics router — Prometheus text export of the in-process registry. |
| `model_catalog_refresh.py` | Cadenced re-discovery of connected model-provider catalogs. |
| `observability_router.py` | Observability router · journal / reflect / kg / progress / stream / run. |
| `openai_formatting.py` | Pure-function formatters for the OpenAI-compat gateway. |
| `openai_gateway/context_manager.py` | — |
| `openai_gateway/request_parser.py` | — |
| `openai_gateway/response_formatter.py` | — |
| `openai_gateway/stream_handler.py` | — |
| `openai_gateway/streaming_text_filter.py` | Stateful streaming text filter for direct-LLM chat replies. |
| `openai_gateway/tool_converter.py` | — |
| `openai_gateway/turn_context.py` | Shared turn/session preparation for the OpenAI compatibility gateway. |
| `openai_gateway_router.py` | — |
| `org_router.py` | Organization API router (阶段一 企业协作 · 组织 API 路由). |
| `page_translate_router.py` | Page translation for the desktop browser. |
| `parallel_agents_router.py` | — |
| `plugin_hub_router.py` | PluginHub management REST API. |
| `plugins_router.py` | — |
| `project_intent_hint.py` | Server-side project-intent detection, so every entry point gets the hint. |
| `projects_router.py` | Project OS API — drive milestone-driven projects over HTTP. |
| `prompts_router.py` | Prompts router · ``/api/prompts/*``. |
| `published_roles.py` | Owner-published role endpoints: stable identities, receiver-owned execution. |
| `realtime_acp_backend.py` | Translate a Custom ACP session into Echo's realtime items. |
| `realtime_antigravity_backend.py` | Translate an official Google Antigravity CLI session into Echo's ordinary realtime items. |
| `realtime_approval.py` | Approval bridge between the blocking react loop and the async gateway. |
| `realtime_cerebrum.py` | Cerebrum-backed realtime runtime. |
| `realtime_codebuddy_backend.py` | Translate an official CodeBuddy session into Echo's ordinary realtime items. |
| `realtime_codex_backend.py` | Realtime driver for the isolated Codex App Server execution backend. |
| `realtime_dsh_backend.py` | Translate an official DeepSeek Harness (dsh) ACP session into Echo's realtime items. |
| `realtime_echo.py` | Echo runtime — reference :class:`RealtimeRuntime` implementation. |
| `realtime_engine_history.py` | Project the authorized Echo journal into an external engine's missing context. |
| `realtime_event_bridge.py` | React-event → ``item/*`` bridge state for the realtime runtime. |
| `realtime_execution.py` | Realtime adapters for the engine-neutral execution supervisor. |
| `realtime_execution_context.py` | Project a validated realtime turn into the shared engine request. |
| `realtime_execution_node.py` | Run a chat turn on a selected execution node (work location ``node``). |
| `realtime_gateway.py` | Realtime gateway — JSON-RPC 2.0 over WebSocket. |
| `realtime_interrupt_control.py` | Authoritative cross-worker interrupt control for realtime turns. |
| `realtime_opencode_backend.py` | Translate an official OpenCode session into Echo's ordinary realtime items. |
| `realtime_permission_context.py` | Canonicalize approval and filesystem boundaries independently. |
| `realtime_preparation.py` | Role preparation before starting an engine; ownership comes from validated TurnParams. |
| `realtime_project_acceptance.py` | Review actual deliverables before advancing an owner-gated milestone. |
| `realtime_project_initiation.py` | Owner-approved staffing before a chat becomes a managed project. |
| `realtime_project_phase.py` | Activate only the reviewed phase team, after an owner decision. |
| `realtime_react_stream.py` | Single-agent stream drivers for the realtime runtime. |
| `realtime_react_stream_drive_steps.py` | Split out of :mod:`_realtime_react_stream_drive` so that module stays under the 1000-line god-file ratchet. Everything here is re-exported by the original module, so import sites do not move. |
| `realtime_react_stream_drive_verify.py` | Split out of :mod:`realtime_react_stream_drive_steps` so that module stays under the 1000-line god-file ratchet. Everything here is re-exported by the original module, so import sites do not move. |
| `realtime_remote_approval.py` | Route an approval to a message channel only once nobody is at the UI. |
| `realtime_remote_echo.py` | Run a chat turn on a remote Echo over SSH or WSL (work location ``remote``). |
| `realtime_team_stream.py` | Multi-agent team-topology stream driver for the realtime runtime. |
| `realtime_thread_history.py` | Realtime turn ↔ legacy conversation history adapters. |
| `realtime_thread_ops.py` | Thread maintenance operations for the realtime runtime. |
| `realtime_turn_input.py` | Turn-input shaping for the realtime runtime. |
| `realtime_turn_input_helpers.py` | Split out of :mod:`realtime_turn_input` so that module stays under the 1000-line god-file ratchet. Everything here is re-exported by the original module, so import sites do not move. |
| `realtime_turn_lifecycle.py` | Realtime turn validation, dispatch, resume handling, and finalization. |
| `realtime_turn_outcome.py` | Turn outcome inspection for the realtime runtime. |
| `realtime_turn_outcome_verification.py` | Verification evidence helpers for realtime turn outcomes. |
| `realtime_turn_queue.py` | Async ownership and cancellation boundary for explicit queued turn/start. |
| `realtime_turn_routing.py` | Turn-routing helpers for the realtime runtime. |
| `realtime_workbench.py` | Workbench snapshot + workspace-focus helpers for the realtime runtime. |
| `recorder_store.py` | Durable, privacy-aware event store for the optional Echo REC plugin. |
| `registry_consumer_router.py` | 资产 Registry 消费路由(母体接 registry · 只读浏览 + 安装 prompt-skill)。 |
| `remote_backends_router.py` | Remote backends router · ``/api/remote-backends/*``. |
| `remote_credentials.py` | Private bearer credentials for invitation-protected A2A endpoints. |
| `remote_group_member.py` | Explicit, membership-checked A2A lanes for group conversations. |
| `remote_transport.py` | Remote Transport · connect a desktop session to a remote echo-ai runtime over authenticated HTTP and WebSocket. |
| `retrieve_router.py` | Retrieval router · ``/api/retrieve/rank``. |
| `securities_live_router.py` | Echo securities workbench live-order API. |
| `securities_simulation_router.py` | Echo securities workbench local simulation API and its background quote clock. |
| `skill_market_router.py` | — |
| `slash_command_expansion.py` | Slash-command expansion for realtime chat input. |
| `square_router.py` | 广场(Square)只读代理 · ``/api/square/*``。 |
| `storage_proxy_router.py` | Same-origin gateway for the private echo-storage service. |
| `storage_supervisor.py` | Optional co-launch of the echo-storage sibling service. |
| `streaming_journal.py` | — |
| `stub_router.py` | — |
| `subagents_router.py` | Subagent FastAPI router. |
| `system_router.py` | System-level local maintenance endpoints. |
| `task_runs_router.py` | — |
| `teach_repeat_router.py` | Teach & Repeat API. |
| `team_connections.py` | Durable receiving-side team connections; secrets never need a browser roundtrip. |
| `team_control.py` | Local Echo settings bridge to the independent team gateway. |
| `team_gateway.py` | Standalone Echo team gateway. Run with python -m ...team_gateway. |
| `team_invitations_router.py` | Human invitation HTTP surface for Team Rooms. |
| `team_role_models_router.py` | Team role-model settings router · ``/api/team/role-models``. |
| `team_rooms_models.py` | Wire and request models shared by the Team Rooms HTTP and WS surfaces. |
| `team_rooms_router.py` | Persistent team rooms API. |
| `team_rooms_ws.py` | Realtime Team Room WebSocket handler. |
| `team_speaker_policy.py` | Pure team-room governance helpers. |
| `team_store.py` | Team model catalog and single-use invitation exchange, backed by SQLite. |
| `team_tasks_router.py` | Canonical team tasks API with process-fenced execution inside a team room. |
| `tentacle_join_router.py` | Tentacle join router · ``/api/tentacle/join-info``. |
| `terminal_router.py` | terminal_router · WebSocket-based persistent shell sessions. |
| `thread_access.py` | Shared authorization for canonical threads linked to Team Rooms. |
| `thread_share_relay.py` | Narrow server-to-server client for the public share relay. |
| `thread_share_store.py` | Durable, privacy-bounded snapshots for public thread sharing. |
| `thread_shared_spaces.py` | Owner-authorized shared-directory attachments and explicit sync actions. |
| `thread_state_router.py` | Thread state HTTP router used by the realtime UI. |
| `thread_workspace.py` | Server-managed workspace paths for authenticated thread filesystem access. |
| `tool_bridge.py` | tool_bridge · the agentic-loop helper that turns Echo skills into Claude-native ``tool_use`` calls and loops result → next turn. |
| `topology_router.py` | REST endpoints for team-topology management. |
| `turn_session.py` | Turn session metadata assembly for realtime execution. |
| `uploads_router.py` | Thread uploads / artifacts router. |
| `verify_router.py` | Verification router · ``/api/verify/*``. |
| `visuals_router.py` | Authenticated browser receipt endpoint; accepts no code or file paths. |
| `waiting_escalation.py` | Waiting-user escalation watchdog — side-channel notifications when an operator approval blocks longer than a threshold. |
| `wiki_generic.py` | Project-agnostic wiki generator · scans an arbitrary user-selected folder and writes a navigable static documentation tree under ``<root>/.echo-wiki/``. |
| `wiki_router.py` | — |
| `work_locations.py` | Where a conversation can run, besides this computer and execution nodes. |
| `workbench_packages_router.py` | Static delivery contract for installed remote workbench surfaces. |
| `workbuddy_bridge.py` | Standalone loopback A2A role backed by the installed WorkBuddy CLI. |
| `workspace_api_router.py` | Workspace HTTP API · ``/api/workspaces/*``. |
| `workspaces_router.py` | Workspace manifest API. |

## Key classes & functions

> AST 自动提取 · 仅列公开顶层 class / function · 签名与真实代码一致。

### `_agent_trace_router_approvals.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_approvals_endpoints(router, deps)` |  |

### `_agent_trace_router_promotion.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_promotion_endpoints(router, deps)` |  |

### `_agent_trace_router_review.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_review_endpoints(router, deps)` |  |

### `_agent_trace_router_stores.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class RouterDeps` | Container of the dependencies threaded through the endpoint handlers. |

### `_agent_trace_router_trace.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_trace_endpoints(router, deps)` |  |

### `_agent_world_cloud_routes.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_cloud_store_routes(router, registry, runtime, skill_registry, admin_dep)` | Register cloud expert store and read-only Echo catalog routes. |
| func | `def register_cloud_catalog_routes(router, skill_registry, admin_dep)` | Register cloud plugins/skills catalog, installed inventory, and skill install routes. |
| func | `def register_cloud_plugin_lifecycle_routes(router, plugin_admin_dep)` | Register cloud plugin install, rollback, enable/disable, and uninstall routes. |

### `_agent_world_helpers.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def template_to_agent_dict(template, installed, private_skills, available_skills, source_kind)` | 模板 → 与 ``_list_local_agents`` 同形状的 dict(供按 id 直查 / 安装用, 不进入列表)。 |

### `_agent_world_market_routes.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_market_store_routes(router, registry, skill_registry, admin_dep)` | Register local agent-market catalog, subagent promotion, detail, and readiness routes. |
| func | `def register_market_lifecycle_routes(router, registry, runtime, skill_registry, admin_dep)` | Register market template install/uninstall, profile, memory, ratings, and social routes. |

### `_agents_endpoints_social.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class UpdateSocialProfileBody(BaseModel)` |  |
| class | `class CreateMomentBody(BaseModel)` |  |
| class | `class AddCommentBody(BaseModel)` |  |
| class | `class CreateJournalBody(BaseModel)` |  |

### `_capability_icons.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CapabilityIconIndex` | Resolve local capability icons from one cached registry walk. |

### `_channels_constructors.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_channel_constructor(platform, constructor)` |  |

### `_codex_catalog_reader.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CodexCatalogReader` | Serve the Codex plugin catalog to list calls without blocking on it. |

### `_computer_appshot_routes.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_computer_appshot_routes(router, state, screenshot, preview_action, auth_dependency)` | Register screenshot-grounded semantic target routes on ``router``. |

### `_config_endpoints_codex_prewarm.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_codex_prewarm(router, stack)` |  |

### `_conversation_error_diagnostics.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def classify_conversation_error(code, message)` | Return a stable category, operator action, and retryability hint. |
| func | `def build_conversation_error_diagnostics(threads, message_limit, sample_limit)` | Summarize bounded thread snapshots without exposing error details. |

### `_cowork_coordination.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TaskBody(BaseModel)` |  |
| class | `class ReceiptBody(BaseModel)` |  |
| class | `class RecruitmentDecision(BaseModel)` |  |
| func | `def mount_coordination_routes(router, service, access, runtime, invite)` |  |

### `_cowork_coordination_extras.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class PlanDraftBody(BaseModel)` |  |
| class | `class PlanDraftItem(BaseModel)` |  |
| class | `class PlanDispatchBody(BaseModel)` |  |
| class | `class CanvasActionBody(BaseModel)` |  |
| func | `def mount_coordination_extra_routes(router, service, access, runtime)` | Mount drafting, batch DAG dispatch, and shared canvas routes. |

### `_cowork_group_access.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CoworkGroupAccess` | Apply canonical-thread and linked-room ACLs without cached membership. |

### `_cowork_group_deps.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CoworkGroupDeps` | Closures and stores shared by the cowork router's endpoint groups. |
| func | `def build_cowork_group_deps(store, async_store, collaboration_store, room_message_store, team_rooms_state_path, team_tasks_state_path, team_rooms_router, team_tasks_router, runtime, project_store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the shared state in the same order the factory used to. |

### `_cowork_group_models.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def response_mode(raw_mode)` | Canonicalize the legacy ``project`` wire value for HTTP callers. |
| class | `class GrantBody(BaseModel)` |  |
| class | `class InviteBody(BaseModel)` |  |
| class | `class ModeBody(BaseModel)` |  |
| class | `class DriverBody(BaseModel)` |  |
| class | `class RosterBody(BaseModel)` |  |
| class | `class BoardBody(BaseModel)` |  |
| class | `class AssignBody(BaseModel)` |  |
| class | `class CompleteBody(BaseModel)` |  |
| class | `class SteeringBody(BaseModel)` |  |
| class | `class CollectorChildCancelBody(BaseModel)` |  |
| class | `class CollectorRetryBody(BaseModel)` |  |
| class | `class CollectorBatchRetryBody(BaseModel)` |  |
| class | `class CollectorBatchCancelBody(BaseModel)` |  |
| class | `class CollectorBatchArchiveBody(BaseModel)` |  |
| class | `class BreakoutBody(BaseModel)` |  |
| class | `class MergeBody(BaseModel)` |  |
| class | `class ReadBody(BaseModel)` |  |
| class | `class HeartbeatBody(BaseModel)` |  |
| class | `class LinkRoomBody(BaseModel)` |  |
| class | `class RoomMessageBody(BaseModel)` |  |
| class | `class AnnotationBody(BaseModel)` |  |
| class | `class AnnotationReplyBody(BaseModel)` |  |
| class | `class AnnotationResolvedBody(BaseModel)` |  |
| class | `class ReactionBody(BaseModel)` |  |
| class | `class PinMessageBody(BaseModel)` |  |
| class | `class MessageProjectActionBody(BaseModel)` |  |
| class | `class EnsureRoomBody(BaseModel)` |  |
| class | `class CollabTaskBody(BaseModel)` |  |

### `_cowork_group_room_ensure.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def ensure_session_room_fail_safe(thread_id, body, request, group_store, team_rooms_router, room_snapshot, require_room_member, require_owned_thread, room_members_for_projection, room_members_from_group, collaboration_store, actor, ensure_project_for_thread)` | Reserve a room before exposing Team/Collaboration surfaces. |

### `_cowork_group_room_link.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def link_session_room_fail_safe(thread_id, room_id, request, actor, prior_room, room_snapshot, group_store, collaboration, team_rooms_router)` | Link a room without deleting any surface that became externally visible. |

### `_cowork_group_session.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CoworkGroupSessionView` | Combine canonical cowork data with legacy Team Room projections. |

### `_design_studio_models.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class WorkflowImport(BaseModel)` |  |
| class | `class DesignCapabilityRequest(BaseModel)` |  |
| class | `class WorkflowSave(BaseModel)` |  |
| class | `class QueueRequest(BaseModel)` |  |
| class | `class CanvasSave(BaseModel)` |  |
| class | `class CanvasPresenceHeartbeat(BaseModel)` |  |
| class | `class PluginNodeStatePut(BaseModel)` |  |
| class | `class ComfyCustomNodeAction(BaseModel)` |  |
| class | `class ComfyCustomNodeRollback(BaseModel)` |  |
| class | `class ComfyModelDownload(BaseModel)` |  |
| class | `class ComfyModelAction(BaseModel)` |  |
| class | `class ComfyModelRestore(BaseModel)` |  |

### `_design_studio_security.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def validate_comfyui_prompt_id(prompt_id)` | Restrict ComfyUI prompt IDs against path-traversal / query injection. |
| func | `def extract_design_asset_pack_sync(raw_zip, owner_dir, source_pack_name, persona_id, max_asset_bytes, asset_categories, safe_name_re, asset_kind_fn, write_metadata_fn)` | Validate and extract a design asset pack zip on a worker thread. |

### `_device_flow_models.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class DeviceFlowPayload(BaseModel)` | One server-owned device authorization generation. |
| class | `class DeviceFlowResponse(BaseModel)` | Shared connect/status envelope while preserving connector-specific fields. |
| class | `class DeviceFlowCancelResponse(BaseModel)` | Idempotent generation-scoped cancellation result. |

### `_evolution_candidate_endpoints.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class EvolutionRouterDeps` | Per-router state the factory builds once for the endpoint groups. |

### `_evolution_ops_deps.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class EvolutionOpsDeps` | Injected stores plus the factory's closures, shared by every group. |

### `_evolution_ops_insights.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def evolution_overview_payload(journal, registry, planner, include_global_intelligence)` |  |
| func | `def evolution_story_payload(journal, registry, planner, thread_store, limit)` | Build plain-language evidence for what the system actually learned. |
| func | `def evolution_memory_growth_payload(journal, registry, planner, days)` |  |
| func | `def evolution_learning_curve_payload(journal, weeks)` |  |
| func | `def evolution_recommendations_payload(journal, registry, planner)` |  |

### `_fs_file_preview.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_file_preview_endpoint(router, ctx)` |  |

### `_fs_file_reads.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_file_read_endpoints(router, ctx)` |  |

### `_fs_reference_resolution.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def resolve_conversation_file(ctx, path, thread_id, reference, workspace_path)` | Prefer the exact path; resolve a missing relative citation by unique suffix. |

### `_fs_router_endpoints.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_endpoints(router, ctx)` |  |

### `_meta_router_deps.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class MetaRouterDeps` | The factory's injected values plus its admin-check closure. |

### `_observability_auth.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def make_auth_dep(ctx)` | Router-level auth gate · mirrors create_browser_router. These endpoints expose the journal (file diffs, absolute paths, task history) over / |
| func | `def make_principal_dep(ctx)` | Authenticate without a role, for views that serve the caller's own scope. |

### `_observability_journal.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_journal_endpoints(router, ctx)` | Register journal / reflect / evolution / tool-effect endpoints. |

### `_observability_kg.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_kg_endpoints(router, ctx)` | Register the knowledge-graph / knowledge endpoints. |

### `_observability_progress_stream.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_progress_stream_endpoints(router, ctx)` | Register the progress + SSE stream endpoints. |

### `_observability_rollback_panels.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_rollback_panels_endpoints(router, ctx)` | Register the rollback / rewind / panel / budget / run endpoints. |

### `_observability_router_factory.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_observability_router(journal, registry, planner, planner_provider, effect_store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the router. |

### `_observability_state.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ObservabilityContext` | Shared runtime state threaded through the observability builders. |

### `_openai_gateway_router_synthesize.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def synthesize_reply(stack, goal, trajectory, model, agent, conversation_messages, profile_memories, user_context, usage_out, workbench_agent)` |  |

### `_projects_group_projections.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ProjectGroupProjectionContext` | Coordinate Project OS projections without owning HTTP route policy. |

### `_projects_http_execution.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def require_project_initiation(d, request, project)` | Refuse to drive a project whose initiation the owner has not approved. |
| func | `def register_project_http_execution(router, d, dispatcher)` |  |

### `_projects_live_updates.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_project_live_router(d, feed, auth_config)` |  |

### `_projects_models.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class PlanBody(BaseModel)` |  |
| class | `class ProjectGroupAgentBody(BaseModel)` |  |
| class | `class ProjectGroupBody(BaseModel)` |  |
| class | `class MoveThreadBody(BaseModel)` |  |
| class | `class RunBody(BaseModel)` |  |
| class | `class RecoverBody(BaseModel)` |  |
| class | `class TaskInterventionBody(BaseModel)` |  |
| class | `class ProjectCancelBody(BaseModel)` |  |
| class | `class FromGroupBody(BaseModel)` |  |
| class | `class OwnerDecisionBody(BaseModel)` | An owner decision on exactly what was shown (``governance`` fingerprints). |
| class | `class InitiationApprovalBody(OwnerDecisionBody)` |  |
| class | `class ProjectBudgetBody(OwnerDecisionBody)` |  |
| class | `class DetachFromGroupBody(BaseModel)` |  |

### `_projects_patrol.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ProjectPatrolNotice(BaseModel)` |  |
| class | `class ProjectPatrolResponse(BaseModel)` |  |
| func | `def register_project_patrol(router, d)` |  |

### `_projects_router_deps.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ProjectsDeps` | Per-router stores and closures shared by the endpoint groups. |
| func | `def build_projects_deps(store, group_store, collaboration_store, team_rooms_router, thread_store, workspace_root, logs_root, model_router, planning_model, subagent_runner, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the shared state in the order the factory used to. |

### `_projects_standing_endpoints.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_project_standing_authorization(router, d)` |  |

### `_projects_standing_service.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class StandingProjectService` |  |

### `_realtime_claim_aware_emitter.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class BackgroundThreadWriteFenced(RuntimeError)` | A late background projection lost thread write authority. |

### `_realtime_cli_engine_backend.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CliEngineDriverSpec` | Engine-specific strings and error behavior for :func:`drive_cli_engine`. |
| func | `def scope_for_turn_with_error(turn, error_cls)` | Validate actor/tenant symmetry for a turn and construct its TenantScope. |
| func | `async def drive_cli_engine(spec, runtime, turn, log, emitter, intent, agent, provider, text, resolve_and_format_model, stream_role_fn, get_request, get_session, engine_history_for_turn_fn)` | Drive an external CLI/server engine and apply its events onto the Echo turn. |

### `_realtime_cowork_delivery.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def delivery_service(gateway)` |  |
| func | `def authorized_connection(gateway, batch)` |  |
| func | `async def maybe_deliver(gateway, thread)` |  |

### `_realtime_gateway_approval.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ApprovalManager` | Tracks server→client requests awaiting a client response. |
| class | `class SharedTurnInterrupts` | Gateway-wide interrupt registry, shared by every connection. |

### `_realtime_gateway_connection.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class RpcConnection` | One client. Owns the WS, the approval manager, and a write lock. |

### `_realtime_gateway_types.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class EventEmitter(Protocol)` | Sink the runtime uses to push events out to a client. |
| class | `class RealtimeRuntime(Protocol)` | The contract turn loops implement to plug into the gateway. |

### `_realtime_orchestrator_bridge.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def bridge_orchestrator_batch(orchestrator, batch_id, turn, log, emitter)` | Stream ``batch_id``'s tasks onto ``turn`` as live ``SubagentItem`` tiles. |

### `_realtime_thread_delete_probe.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def assert_thread_accepts_runtime_writes(runtime, thread_id, thread_access_resolver)` | Reject a deleting/deleted thread before a runtime can append events. |
| func | `async def claimed_runtime_thread_write(runtime, thread_id)` | Claim, re-probe, and serialize one maintenance EventLog mutation. |

### `_realtime_turn_idempotency.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def turn_for_user_item_id(logs_root, thread_id, user_item_id)` | Return the durable turn that already owns one client item id. |
| func | `def turn_input_text(params)` |  |
| func | `def existing_user_item_text(turn)` |  |

### `_remote_backend_lifetime.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def realtime_backend_lifetime(backend, forwarder_factory)` |  |

### `_task_approval_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TaskApprovalDecisionRequest(BaseModel)` |  |
| func | `def register_task_approval_route(router, auth, store, supervisor, require_access)` |  |

### `_team_room_binding.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def team_thread_binding_helpers(lock, teams, require_admin, group_store, save, room_payload, http_exception)` | Bind the internal cowork bridge without exposing thread ids publicly. |

### `_team_room_broadcast.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TeamRoomBroadcast` |  |

### `_team_room_creation.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_team_for_actor(actor, tenant_id, body, exact_id, lock, teams, save, assert_creatable)` | Create once under the state lock; exact ids are idempotent, never suffixed. |

### `_team_room_delete.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def delete_team_room_fail_safe(request, team_id, teams, lock, group_store, principal, require_owner, invite_store, save, delete_reserved_state, delete_projection, notify_deleted)` | Delete a room only after winning the canonical GroupStore reservation. |

### `_team_room_departure.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def disconnect_room(ctx, ws, team_id, participant_id)` |  |

### `_team_room_messages.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_room_message_reader(router, require_member, provider, legacy_store, transcript)` |  |

### `_team_room_persistence.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def merge_team_room_state(path, local, baseline, legacy_tenant_for_owner)` | Merge only this router's delta into the latest durable snapshot. |
| func | `def delete_reserved_team_room_state(path, team_id, tenant_id, owner_id, legacy_tenant_for_owner)` | Delete the latest scoped room after GroupStore granted a durable token. |
| func | `def refresh_team_room_state(path, legacy_tenant_for_owner)` | Read one strict, cross-process-consistent durable room snapshot. |

### `_team_room_presence.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def room_presence_scope(room)` | Tenant-scoped cache keys even for independently served data homes. |
| func | `def overlay_room_presence(rooms, seen, live)` |  |

### `_team_room_store.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def room_database_path(path)` | Keep custom state filenames isolated, including filenames without suffixes. |
| func | `def read_rooms(conn)` |  |
| func | `def write_room_delta(conn, upserts, deleted)` | Write only the caller's changed rows inside its existing transaction. |
| func | `def commit_room_delta(conn, upserts, deleted)` | Commit the CAS check and delta together; exceptions roll back before commit. |
| func | `def room_connection(path, resolver, strict)` |  |

### `_team_room_transcript.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_team_transcript(router, ctx, state_path, canonical_store, legacy_store, provider, message_projection, receipt_projection, require_member)` |  |

### `_team_rooms_access.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TeamRoomAccess` | Keep room ACL decisions independent from HTTP route registration. |

### `_team_rooms_state.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def legacy_room_tenant(owner_id, require_auth, identity_store)` | Freeze the original owner's tenant on import, retaining unknown-owner isolation. |

### `_team_task_events.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TeamTaskEvents` |  |

### `_team_task_mobile.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def mobile_records(task, prepared, source, loop)` |  |

### `_team_task_worker.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def task_wire(snapshot)` |  |
| class | `class TeamTaskWorker` |  |

### `_team_tasks_access.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TeamTaskAccess` | Resolve principals and room roles for team-task endpoints. |

### `_team_tasks_models.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TaskAssigneeWire(BaseModel)` | Who the task is assigned to. Polymorphic so a task can target AI roster members AND human participants in the same field. |
| class | `class TeamTaskWire(BaseModel)` |  |
| class | `class CreateTeamTaskRequest(BaseModel)` |  |
| class | `class UpdateTeamTaskRequest(BaseModel)` |  |

### `_team_tasks_runtime.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def state_conflict(exc)` |  |
| func | `def authority_unavailable(exc)` |  |
| func | `def validate_sop(value)` |  |
| class | `class TeamTaskRuntime` |  |

### `_thread_history_fork.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def seed_history(logs_root, parent_id, child)` |  |

### `_thread_state_auto_title.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def build_auto_title_service(store, model_router)` | Wire a session-title service for first-turn automatic titles. |

### `_thread_state_delete.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def delete_thread_state(store, thread_id, existing, actor_id, tenant_id, require_auth, workspace_root, logs_root, is_archived, project_store, group_store, logger)` | Serialize deletion against every live realtime turn before re-reading state. |

### `_thread_state_deps.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ThreadStateDeps` | Per-router stores, flags, and closures shared by the endpoint groups. |
| func | `def build_thread_state_deps(store, logs_root, session_titles, identity_store, require_auth, managed_workspace_required, jwt_secret, jwt_issuer, jwt_audience, workspace_root, group_store, project_store, access_resolver, share_store, share_relay)` | Build the closures exactly as the factory used to define them. |

### `_thread_state_endpoints.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ThreadExistsResponse(BaseModel)` |  |

### `_thread_state_search_projection.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def search_select_fields(payload)` | Return the public and authorization-safe internal field selections. |
| func | `def project_visible_search_page(visible, select, offset, limit, require_auth)` | Paginate visible threads and apply the exact caller projection. |

### `_tool_bridge_context_budget.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class NativeContextBudgetError(ValueError)` | Essential instructions, schemas or latest evidence exceed the budget. |
| func | `def estimate_native_request_tokens(request)` |  |
| func | `def fit_native_request(request)` | Compact complete old exchanges or reject before any provider call. |

### `_tool_bridge_loop.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def stream_agentic_fallback(stack, intent, agent, model, sub_event_queue, steering_drain)` | Run the native tool loop with a fail-closed terminal finalizer. |

### `_tool_bridge_protocol.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def strip_leaked_protocol_tags(text)` | Remove structural protocol tags that leaked into literal text. |

### `_untrusted_content.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def is_html_media_type(media_type)` |  |
| func | `def guess_media_type(path)` | Mirror Starlette's ``FileResponse`` guess so headers match the body. |
| func | `def untrusted_content_headers(media_type, allow_scripts, download)` | Headers for serving untrusted file bytes from the app origin. |
| func | `def untrusted_file_response(path, filename, download, media_type, allow_scripts, headers, **kwargs)` | ``FileResponse`` for user/agent-generated content with sandbox headers. |

### `_upload_storage.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class UploadStorage` |  |

### `_workbench_admin.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def require_workbench_admin(request, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Require the ``admin`` role, answering a refusal with a sentence people can act on. |
| func | `def workbench_admin_dependency(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | A FastAPI dependency bound to one router's auth configuration. |

### `_workspace_file_updates.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_workspace_file_updates_router(ctx, feed, auth_config)` |  |

### `a2a_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_a2a_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `a2a_server.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def mount_a2a_server(app, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, data_dir, role_id, role_name, public_prefix)` | Mount official Agent Card, JSON-RPC and REST A2A endpoints. |

### `account_usage_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_account_usage_router(journal, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `acp_engines_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CustomAcpEngineUpsertBody(BaseModel)` |  |
| class | `class CustomAcpEngineUpdateBody(BaseModel)` |  |
| class | `class ManagedAcpApiKeyBody(BaseModel)` |  |
| func | `def create_acp_engines_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, registry)` |  |
| func | `def mount_acp_engines_router(ctx)` | Mount custom ACP engine endpoints and register pool cleanup at app shutdown. |

### `adaptive_delta_buffer.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class BufferMetrics` | 批处理策略性能指标（快照，getter 不改状态） |
| class | `class AdaptiveFlushPolicy` | 自适应刷新策略 |

### `agent_market_sources/financial-services/agent-plugins/model-builder/skills/dcf-model/scripts/validate_dcf.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class DCFModelValidator` | Validates DCF models for errors and quality issues |
| func | `def validate_dcf_model(excel_path)` | Validate a DCF model Excel file |
| func | `def main()` | Command-line interface |

### `agent_market_sources/financial-services/agent-plugins/pitch-agent/skills/dcf-model/scripts/validate_dcf.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class DCFModelValidator` | Validates DCF models for errors and quality issues |
| func | `def validate_dcf_model(excel_path)` | Validate a DCF model Excel file |
| func | `def main()` | Command-line interface |

### `agent_market_sources/financial-services/agent-plugins/pitch-agent/skills/ib-check-deck/scripts/extract_numbers.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class NumberInstance` | A numerical value found in the presentation. |
| func | `def normalize_number(value_str, unit)` | Convert a number string with unit to a normalized float value. |
| func | `def detect_category(context, unit)` | Detect the category of a number based on context and unit. |
| func | `def extract_numbers(content)` | Extract all numbers from presentation content. |
| func | `def find_inconsistencies(numbers)` | Find potential inconsistencies in extracted numbers. |
| func | `def main()` |  |

### `agent_modes_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_agent_modes_router(identity_store, require_auth, allow_local_workspace_access, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `agent_trace_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_agent_trace_router(store, db_path, experience_ledger, experience_ledger_path, review_queue, review_queue_path, promotion_audit_path, proposal_ledger_path, approval_policy_path, journal, registry, auto_persist_dir, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `agent_world_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_agent_world_router(registry, runtime, skill_registry, identity_store, require_auth, allow_local_user_plugin_lifecycle, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `agents_models.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CreateAgentRequest(BaseModel)` |  |
| class | `class UpdateAgentRequest(BaseModel)` |  |
| class | `class GenerateAgentVisualsRequest(BaseModel)` |  |
| class | `class AgentVisualsWire(BaseModel)` |  |
| class | `class AgentWire(BaseModel)` |  |
| class | `class ArmWire(BaseModel)` |  |
| class | `class AgentDetailWire(AgentWire)` |  |
| class | `class ArmOptionWire(BaseModel)` |  |
| class | `class ToolRegistryWire(BaseModel)` |  |
| class | `class CapabilitiesWire(BaseModel)` |  |
| class | `class PauseTaskBody(BaseModel)` |  |
| class | `class ResumeTaskBody(BaseModel)` |  |
| class | `class GroupCreate(BaseModel)` |  |
| class | `class GroupUpdate(BaseModel)` |  |
| class | `class GroupWire(BaseModel)` |  |

### `agents_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_agents_router(registry, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, journal, group_registry, runtime, thread_store, allow_local_workspace_access)` |  |

### `ambient_suggestions_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_ambient_suggestions_router(base_dir, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Factory. ``base_dir`` override is for tests; production uses ``<data>/ambient_suggestions/`` via the module default. |

### `android_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_android_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `anthropic_compat/event_adapter.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def turn_started_event()` |  |
| func | `def turn_completed_event(interrupted)` |  |
| func | `def requires_action_event(blocking_event_ids)` |  |
| func | `def adapt_react_event(event)` | Convert a single ReAct event dict into Anthropic-shaped events. |

### `anthropic_compat/models.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class SessionStatus(StrEnum)` |  |
| class | `class UsageInfo(BaseModel)` |  |
| class | `class CreateSessionRequest(BaseModel)` |  |
| class | `class SessionResponse(BaseModel)` |  |
| class | `class UserMessageContent(BaseModel)` |  |
| class | `class UserMessageEvent(BaseModel)` |  |
| class | `class UserInterruptEvent(BaseModel)` |  |
| class | `class UserToolConfirmationEvent(BaseModel)` |  |
| class | `class UserCustomToolResultEvent(BaseModel)` |  |
| class | `class SendEventsRequest(BaseModel)` |  |
| class | `class StopReason(BaseModel)` |  |
| class | `class OutboundEvent(BaseModel)` | Base for all server-emitted events. |
| class | `class SessionStatusEvent(OutboundEvent)` |  |
| class | `class SessionErrorEvent(OutboundEvent)` |  |
| class | `class AgentMessageEvent(OutboundEvent)` |  |
| class | `class AgentThinkingEvent(OutboundEvent)` |  |
| class | `class AgentToolUseEvent(OutboundEvent)` |  |
| class | `class AgentToolResultEvent(OutboundEvent)` |  |
| class | `class AgentCustomToolUseEvent(OutboundEvent)` |  |

### `anthropic_compat/router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_anthropic_compat_router(stack, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, agent_registry)` | Build the ``/v1/sessions`` FastAPI router. |

### `anthropic_compat/session_manager.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class SessionState` |  |
| class | `class SessionManager` | In-memory session registry. |

### `apps_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def discover_apps(roots)` |  |
| func | `def create_apps_router(app_roots, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `artifact_proposals.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def digest(content)` |  |
| class | `class ArtifactProposals` |  |

### `asset_registry_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_asset_registry_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `assistant_activity_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class AssistantActivityItem(BaseModel)` |  |
| class | `class AssistantActivitySummary(BaseModel)` |  |
| class | `class AssistantActivityResponse(BaseModel)` |  |
| func | `def create_assistant_activity_router(supervisor, project_store, collaboration_store, thread_store, group_store, team_rooms_router, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `bot_bridge_dispatch.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def bot_bridge_profile(member_id, store)` |  |
| func | `def resolve_bot_bridge_mentions(text, roster_ids, store)` | Resolve unique active bot display names to explicit ``@agent:<id>`` tokens. |
| func | `def sign_webhook_payload(secret, payload)` |  |
| func | `async def call_webhook_bot_member(runtime, turn, agent_id, text, history, authorization, timeout_s, should_cancel, store)` | Fail-closed wake-up for paired external bots (webhook push or poll queue). |

### `capability_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_capability_router(registry, codex_accounts, model_provider_plugins, identity_store, require_auth, allow_local_user_plugin_lifecycle, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `channels_lifecycle_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ChannelRestartResponse(BaseModel)` |  |
| func | `def create_channels_lifecycle_router(manager, require_admin)` |  |

### `channels_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class LocalChannelManager` | Small channel manager for dashboard-only sessions. |
| func | `def create_channels_router(manager, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, state_path)` |  |

### `codex_hotspot.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_hotspot(root, source_home, port, auth, transport, task_runner)` |  |
| func | `def main()` |  |

### `collaboration_delivery_outbox.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def persist_collaboration_delivery(store, delivery, log, worker_id)` | Write one claimed row to the event log and acknowledge it atomically enough. |
| func | `def drain_collaboration_delivery_outbox(store, logs_root, session_id, limit, worker_id)` | Deliver all currently due rows; retain failures for scheduled retry. |

### `collaboration_events.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def broadcast_thread_update(router, room_id, thread_id, reason)` |  |

### `comfyui_manager.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def managed_root()` |  |
| func | `def managed_home()` |  |
| func | `def managed_python()` |  |
| func | `def manager_status()` |  |
| func | `def start_manager_job(action, node_id, model_url, model_group)` | Start an install/update job without waiting for large dependencies. |
| func | `def cancel_manager_job()` | Cancel only the install/update process tree started by Echo. |
| func | `def list_node_backups(node_id)` |  |
| func | `def uninstall_managed_node(node_id)` |  |
| func | `def rollback_managed_node(node_id, backup_id)` |  |
| func | `def list_managed_models()` |  |
| func | `def remove_managed_model(group, name)` |  |
| func | `def list_model_backups()` |  |
| func | `def restore_managed_model(backup_id)` |  |

### `comfyui_supervisor.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def resolve_comfyui_home()` |  |
| func | `def resolve_comfyui_command()` |  |
| func | `def process_status()` |  |
| func | `def start_comfyui()` | Start a detected installation with a fixed shell-free argv. |
| func | `def stop_comfyui()` | Stop only the child launched by this process; never touch external ComfyUI. |

### `completion_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_completion_router(stack, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `computer_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_computer_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, escalation)` |  |

### `computer_router_state.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ComputerRouterState` |  |

### `computer_window_preview.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def list_window_targets()` |  |
| func | `def foreground_window_target()` |  |
| func | `def capture_window_preview(target)` |  |

### `config_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ConfigRouter` | Bundle returned by ``create_config_router``. |
| func | `def create_config_router(stack, custom_models_path, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, codex_account_service, codex_preference_store, codex_update_service, codex_state_root, codex_preferences_path, codex_legacy_source_home, deployment_mode, credential_store)` | Build the FastAPI router + state bundle. |

### `connector_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_connector_router(registry, orchestrator, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, auth_injection_rules)` |  |

### `context_breakdown.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def estimate_tokens(text)` |  |
| func | `def breakdown_messages(messages)` | Return Claude-style segment totals for one thread's messages. |
| func | `def breakdown_for_thread(thread_id, messages)` | Segments for one thread, preferring the last measured request. |
| func | `def handle_thread_context_breakdown(request, thread_id, auth_fn, tenant_fn, require_store_fn, require_thread_id_fn, get_thread_fn)` |  |

### `control_sessions_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ControlSessionBody(BaseModel)` |  |
| class | `class ControlSessionStateBody(BaseModel)` |  |
| class | `class ControlActionBody(BaseModel)` |  |
| class | `class ControlActionUpdateBody(BaseModel)` |  |
| class | `class ControlEvidenceBody(BaseModel)` |  |
| func | `def create_control_sessions_router(store, base_dir, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Create the unified ``/api/control-sessions/*`` router. |

### `cowork_group_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_cowork_group_router(store, async_store, collaboration_store, room_message_store, team_rooms_state_path, team_tasks_state_path, team_rooms_router, team_tasks_router, runtime, project_store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Create the ``/api/cowork/*`` thread-group router. |

### `cron_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_cron_router(jobs_path, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Create the ``/api/cron`` compatibility router. |

### `dag_debugger_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_dag_debugger_router(journal, planner)` |  |

### `debug_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_debug_router(store, stack, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `deep_research_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_deep_research_router(orchestrator, workspace_root, upload_root, agents_root, job_store_path, review_queue_path, prefetcher, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Create `/api/research/deep/*` endpoints. |

### `deployments_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_deployments_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `design_studio_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_design_studio_router(skill_registry, project_store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, plugin_node_state_store)` |  |

### `engine_packages_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class EngineInstallJob(BaseModel)` |  |
| class | `class EngineStatus(BaseModel)` |  |
| class | `class EngineListResponse(BaseModel)` |  |
| class | `class CheckEngineUpdatesBody(BaseModel)` |  |
| func | `def create_engine_packages_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, installer, auto_check_updates)` |  |
| func | `def mount_engine_packages_router(ctx)` | Mount the endpoints on the app being assembled by ``create_app``. |

### `enterprise_assets_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_enterprise_assets_router(registry, runtime, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `evolution_ops_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_evolution_ops_router(journal, registry, planner, planner_provider, thread_store, forged_skill_dir, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, jwt_leeway_seconds)` | Create evolution operator control-plane routes. |

### `evolution_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_evolution_router(stack, agent_registry, project_root, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `execution_nodes_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class NodeAdvertisement(BaseModel)` |  |
| class | `class NodeTaskRequest(BaseModel)` |  |
| class | `class NodeClaim(BaseModel)` |  |
| class | `class NodeArtifact(BaseModel)` |  |
| class | `class NodeResult(NodeClaim)` |  |
| class | `class TaskAction(BaseModel)` |  |
| func | `def create_execution_nodes_router(collaboration_store, workspace_store, lease_store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `fs_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_fs_router(thread_store, identity_store, require_auth, allow_local_workspace_access, jwt_secret, jwt_issuer, jwt_audience, workspace_root, workspace_store, lease_store, mount_registry, group_store, file_updates, require_remote_flag)` | Build the FastAPI router. State is per-request (the path parameter); auth, when an identity store is wired and ``require_auth`` is set, is e |

### `git_worktrees_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class WorktreeCreateRequest(BaseModel)` |  |
| class | `class GitWorktree(BaseModel)` |  |
| class | `class GitWorktreeList(BaseModel)` |  |
| class | `class GitWorktreeCreated(BaseModel)` |  |
| func | `def register_git_worktree_endpoints(router, ctx)` |  |

### `group_bot_bridge_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CreateBotBridgeBody(BaseModel)` |  |
| class | `class PairBotBridgeBody(BaseModel)` |  |
| class | `class BotReplyBody(BaseModel)` |  |
| func | `def create_group_bot_bridge_router(store, async_store, collaboration_store, room_message_store, team_rooms_state_path, team_tasks_state_path, team_rooms_router, team_tasks_router, runtime, project_store, bridge_store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Create routes for inviting, pairing, reading, and replying as external bots. |

### `group_reply_stream.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def stream_worker_replies(worker, *args, emit_reply, should_cancel, max_pending, **kwargs)` | Bridge worker callbacks onto the owner loop; never emit from provider threads. |
| class | `class FanoutReplyEmitter` | Emit member bubbles once in arrival order, then safely replay the final snapshot. |

### `hotspot_control.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def require_local_owner(request)` |  |
| func | `async def running()` |  |
| func | `async def ensure_running()` |  |
| func | `async def control(method, path, body)` |  |
| func | `def mount_control(router)` |  |
| func | `async def register_local_role(engine, owner)` |  |

### `hotspot_discovery.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def normalize_hotspot_url(value)` |  |
| func | `async def discover_hotspot(body, transport)` |  |

### `hotspot_local.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def owner_token(root)` |  |
| func | `async def bounded_body(request)` |  |

### `hotspot_store.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class HotspotStore` |  |

### `inbound_role_execution.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def execute_role(call, role_id, prompt, data_dir, actor_id)` |  |

### `index_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_index_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `intelligence_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def run_enabled_subscriptions_once(store_path, search_fn, fetch_fn, remember_reports, include_disabled, due_only, max_subscriptions, max_results_per_query)` |  |
| func | `def create_intelligence_router(store_path, search_fn, fetch_fn, remember_reports, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `invariants_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_invariants_router(stack, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the FastAPI router for the invariants catalog. |

### `journal_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_journal_router(db_path, default_jsonl_path, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Factory. |

### `local_brain.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def ollama_url()` |  |
| func | `def probe_ollama()` | List local Ollama models via ``/api/tags``; ``None`` when not running. |
| func | `def local_brain_status(ollama_probe, storage_probe, embed_info, index_db)` | Build the plain-language readiness checklist. All external lookups are injectable (defaults probe the real services). |

### `local_brain_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_local_brain_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build + return the router. Call site: ``app.include_router(create_local_brain_router())``. |

### `loop_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_loop_router(store, controller, dispatcher, task_supervisor, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `lsp_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_lsp_router(registry, thread_store, workspace_root, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `mailbox_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ConnectBody(BaseModel)` |  |
| class | `class GoogleClientBody(BaseModel)` |  |
| class | `class DraftBody(BaseModel)` |  |
| class | `class SendBody(DraftBody)` |  |
| class | `class FlagsBody(BaseModel)` |  |
| class | `class AssistBody(BaseModel)` |  |
| func | `def create_mailbox_router(stack, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `mcp_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class McpRouter` | Package the router with the state dicts callers need to introspect. Keeps the external ``app.include_router`` pattern while still giving app |
| func | `def create_mcp_router(registry, initial_mcp_servers, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the MCP router. |

### `media_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class VideoIndexRequest(BaseModel)` |  |
| class | `class VideoWatchRequest(BaseModel)` |  |
| class | `class VideoSearchRequest(BaseModel)` |  |
| class | `class VideoFaceSearchRequest(BaseModel)` |  |
| class | `class VideoClassifyRequest(BaseModel)` |  |
| class | `class VideoSpeechSearchRequest(BaseModel)` |  |
| class | `class VideoImageSearchRequest(BaseModel)` |  |
| class | `class VideoOcrRequest(BaseModel)` |  |
| func | `def create_media_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `memory_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_memory_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `meta_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_meta_router(registry, tool_registry, mobile_skills_root, feedback_path, skill_library_dirs, include_default_skill_library, oct_config, local_auth_config, identity_store, jwt_secret, jwt_issuer, jwt_audience, require_auth)` | Build the FastAPI router. |

### `meta_skill_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_meta_skill_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build a FastAPI router over the MetaSkill catalog. |

### `metrics_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_metrics_router(registry, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, public)` | Build the FastAPI router exposing process metrics. |

### `model_catalog_refresh.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ModelCatalogRefreshLoop` | Keep provider catalogs fresh without blocking startup or traffic. |

### `openai_formatting.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def chat_completion_envelope(reply, model, actor, agent, extra)` | Wrap a plain assistant reply string in the OpenAI-compat ``chat.completion`` response shape. |

### `openai_gateway/stream_handler.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def workbench_stream_context(frames)` | Keep one request context across Starlette's thread-pool iterator calls. |

### `openai_gateway/turn_context.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class PreparedChatTurn` | The one authoritative Session and workspace for an API turn. |
| func | `def prepare_chat_turn(stack, turn_id, actor, agent, conversation_id, tenant_id, owner_actor_id)` | Allocate an opaque, scope-partitioned workspace and bind its Session. |
| func | `def candidate_outcome_for_trajectory(trajectory)` | Map a runtime trajectory to governed-canary evidence semantics. |
| func | `def settle_candidate_outcomes(turn_id, success)` | Best-effort canary settlement which never changes API availability. |

### `openai_gateway_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_openai_router(stack, default_arm, reflex_router, prompt_optimizer, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, jwt_leeway_seconds, agent_registry, max_concurrent_completions_per_actor, max_completions_per_minute_per_actor)` |  |

### `org_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_org_router(org_store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, audit_chain_path, audit_chain_secret)` |  |

### `page_translate_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def system_prompt(target)` |  |
| class | `class PageTranslateSegment(BaseModel)` |  |
| class | `class PageTranslateRequest(BaseModel)` |  |
| class | `class PageTranslation(BaseModel)` |  |
| class | `class PageTranslateResponse(BaseModel)` |  |
| class | `class PageTranslateError(RuntimeError)` | A failure whose message is shown to the user as is. |
| func | `def piece_kinds(segment)` | Valid kinds for every piece. Without them, each piece of a multi-piece paragraph is tagged so its boundary survives. |
| func | `def tagged_text(pieces, kinds)` | The paragraph as the model sees it: formatted pieces in numbered tags. |
| func | `def map_translation(pieces, kinds, translated)` | Spread a tagged translation over the page's text nodes, in page order. |
| func | `def parse_translations(text)` | ``{id: text}`` from the model's reply; tolerates code fences and prose. |
| func | `def translate_segments(call, model, segments, target, cache)` | Translate ``segments`` with one model call for the ones not cached. |
| func | `def create_page_translate_router(stack, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |
| func | `def mount_page_translate_router(ctx)` | Mount the endpoint on the app being assembled by ``create_app``. |

### `parallel_agents_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_parallel_agents_router(orchestrator, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `plugin_hub_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_plugin_hub_router(hub, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Create a FastAPI router with PluginHub management endpoints. |

### `plugins_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def is_public_plugin_asset_request(method, path, plugin_dirs)` | Return whether ``path`` is a public asset of a discovered plugin. |
| func | `def create_plugins_router(plugin_roots, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, approval_policy_path, promotion_audit_path, publisher_trust_store_path, plugin_registry_path)` |  |

### `project_intent_hint.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def detect_project_intent(text)` | Return the normalized text when it reads like proposing a new project. |

### `projects_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_projects_router(store, group_store, collaboration_store, team_rooms_router, thread_store, workspace_root, logs_root, model_router, planning_model, subagent_runner, task_supervisor, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, shared_bus)` | Create the ``/api/projects/*`` router. |

### `prompts_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_prompts_router(registry, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Factory. Bind a router to a specific ``PromptRegistry`` instance. |

### `published_roles.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def mount_published_roles(app, data_dir, **auth)` |  |

### `realtime_acp_backend.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def scope_for_turn(turn)` | Validate actor/tenant symmetry for a custom ACP turn. |
| func | `async def drive_acp(runtime, turn, log, emitter, intent, agent, provider, text)` | Drive a Custom ACP turn using module globals (monkeypatch-friendly). |

### `realtime_antigravity_backend.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def scope_for_turn(turn)` | Validate actor/tenant symmetry for an Antigravity turn. |
| func | `async def drive_antigravity(runtime, turn, log, emitter, intent, agent, provider, text)` | Drive an Antigravity CLI turn using module globals (monkeypatch-friendly). |

### `realtime_approval.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class GatewayApprovalProvider(ApprovalProvider)` | Blocking provider that delegates to a running asyncio gateway. |

### `realtime_cerebrum.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CerebrumRuntime` | Realtime runtime backed by the project's ReAct planner. |

### `realtime_codebuddy_backend.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def scope_for_turn(turn)` | Validate actor/tenant symmetry for a CodeBuddy turn. |
| func | `async def drive_codebuddy(runtime, turn, log, emitter, intent, agent, provider, text)` | Drive a CodeBuddy turn using module globals (monkeypatch-friendly). |

### `realtime_codex_backend.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def agent_is_codex_app_server_partner(agent)` | Return whether routing should enter the Codex App Server boundary. |
| func | `async def drive_codex_app_server(runtime, turn, log, emitter, intent, agent, provider, text)` | Run one outer turn through Codex and stream it into native UI items. |

### `realtime_dsh_backend.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def scope_for_turn(turn)` | Validate actor/tenant symmetry for a DSH turn. |
| func | `async def drive_dsh(runtime, turn, log, emitter, intent, agent, provider, text)` | Drive a DeepSeek Harness (DSH) ACP turn using module globals (monkeypatch-friendly). |

### `realtime_echo.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class EchoRuntime` | Single-process runtime with file-backed event logs. |

### `realtime_engine_history.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class EngineHistory` |  |
| func | `def engine_history_for_turn(log, turn, engine, lane)` | ``lane`` names a separate inner session of the same engine. |

### `realtime_execution.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def is_coding_task(intent)` | Use explicit work modes and parsed intent, not an extra model hop. |
| func | `def turn_requires_vision(turn, intent)` | True when the turn carries an image the model is expected to look at. |
| func | `def turn_capability_request(turn, intent)` | What this turn structurally needs from its engine. |
| func | `def codex_readiness_for_turn(runtime, turn, agent)` |  |
| func | `def native_model_ready(runtime, turn)` | Whether Echo's own path has a model for this turn. |
| func | `async def select_turn_execution(runtime, turn, agent, intent, project_command, group_fanout, topology_id, codex_partner, reflection_fast_path, coordinated, requested_model)` | ``requested_model`` is the caller's pick before smart routing rewrote ``turn.params.model`` for the native path; external engines run that p |
| class | `class TurnExecutionRequest` |  |
| class | `class NativeExecutionAdapter` |  |
| class | `class CodexExecutionAdapter` |  |
| class | `class OpenCodeExecutionAdapter` |  |
| class | `class CodeBuddyExecutionAdapter` |  |
| class | `class AntigravityExecutionAdapter` |  |
| class | `class DshExecutionAdapter` |  |
| class | `class AcpExecutionAdapter` |  |
| func | `def bind_turn_execution(runtime, turn, log, emitter, provider, agent, route, topology_id)` | Bind an authenticated turn and persist every invocation before dispatch. |

### `realtime_execution_context.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class RealtimeExecutionContext` | One task and Session per bound turn; no additional lifecycle store. |

### `realtime_execution_node.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def node_work_location(context)` | Return the requested node location, or ``None`` for this computer. |
| func | `async def drive_execution_node(runtime, turn, log, emitter, intent, text)` |  |

### `realtime_gateway.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class RealtimeGateway(_RealtimeGatewaySessionMixin)` | Mountable FastAPI router exposing a single WebSocket endpoint. |

### `realtime_interrupt_control.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class InterruptControlError(RuntimeError)` | Base class for fail-closed interrupt-control errors. |
| class | `class InterruptTargetNotFound(InterruptControlError)` | The caller may not observe the requested thread/turn. |
| class | `class InterruptTargetInactive(InterruptControlError)` | The requested turn is not the resident owner of its thread claim. |
| class | `class InterruptAuthorityUnavailable(InterruptControlError)` | The shared filesystem could not prove or persist the control request. |
| class | `class PersistedInterrupt` | Accepted durable request (claim epoch intentionally stays server-side). |
| func | `def thread_store_principal(thread_store, thread_id)` | Read the server-owned thread principal when the runtime has one. |
| func | `def persist_interrupt_request(logs_root, log, thread_id, turn_id, actor_id, tenant_id, auth_required, authoritative_principal, collaboration_access_granted)` | Authorize, prove and fsync one cross-worker interrupt request. |
| func | `def tail_contains_interrupt(log, after_offset, thread_id, turn_id, claim_epoch)` | Consume appended controls and match only this exact claim epoch. |
| func | `def claim_is_held_for_turn(logs_root, thread_id, turn_id)` | No-TTL liveness check used by stale-turn recovery. |
| func | `def acquire_stale_recovery_claim(logs_root, thread_id)` | Acquire recovery authority; conflict means a live owner, never stale. |

### `realtime_opencode_backend.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def scope_for_turn(turn)` | Validate actor/tenant symmetry for an OpenCode turn. |
| func | `async def drive_opencode(runtime, turn, log, emitter, intent, agent, provider, text)` | Drive an OpenCode turn using module globals (monkeypatch-friendly). |

### `realtime_permission_context.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def canonical_permission_context(context_payload, approval_policy)` |  |

### `realtime_preparation.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def require_role_connections(turn, agent, registry)` |  |

### `realtime_project_acceptance.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def accept_delivery(runtime, turn, log, emitter, project_store, thread_id, milestone_id, owner_id, tenant_id)` |  |

### `realtime_project_initiation.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def initiate_project(runtime, turn, log, emitter, thread_id, goal, owner_id, tenant_id, leader, prepare, explicit_project_request, review_id, refine_id, feedback)` |  |

### `realtime_project_phase.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def adjust_budget(runtime, turn, log, emitter, store, project, value, owner_id, tenant_id)` |  |
| func | `async def approve_initiation_in_chat(runtime, turn, log, emitter, store, project, owner_id, tenant_id)` | A project created on the project page waits for the owner's initiation. |
| func | `async def authorize_phase(runtime, turn, log, emitter, store, project, owner_id, tenant_id)` |  |

### `realtime_remote_approval.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def client_is_connected(emitter)` | Whether any live client could answer an approval right now. |
| class | `class ReconnectGraceProvider(ApprovalProvider)` | The gateway provider, but only while somebody can actually answer. |
| func | `def wrap_with_remote_notification(gateway_provider, emitter, transport, grace_s)` | Add the channel leg when — and only when — a transport is installed. |

### `realtime_remote_echo.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def remote_work_location(context)` | Return the selected SSH/WSL connection id, or ``None``. |
| func | `async def drive_remote_echo(runtime, turn, log, emitter, intent, text, open_upstream)` |  |

### `realtime_thread_ops.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def compact_thread(runtime, thread_id, emitter)` | Manually compact a thread using the same durable event-log path as automatic compaction. |

### `realtime_turn_input.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def external_model_owner(params)` | Identify model ownership for shaping input, not execution admission. |

### `realtime_turn_queue.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def wait_for_turn_claim(logs_root, thread_id, is_connected)` |  |

### `realtime_turn_routing.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def looks_like_plain_chat(goal)` | Return true for turns that are safe to answer without tools. |
| func | `def looks_like_tool_intent(goal)` | Return true when a turn should enter tool-capable execution. |
| func | `def looks_like_contextual_tool_followup(goal, conversation_messages)` | Detect short follow-ups that confirm a prior tool/research offer. |
| func | `def local_non_tool_reply(goal)` | Last-resort reply when no model router exists for simple chat. |

### `recorder_store.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class RecorderStore` | File-backed recording sessions with at most one active session/thread. |

### `registry_consumer_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_registry_consumer_router(skill_registry, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, registry_base, skills_root, plugin_root, publisher_trust_store_path)` |  |

### `remote_backends_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_remote_backends_router(store_path, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Factory. ``store_path`` defaults to ``<data>/remote_backends.json``; tests pass a tmp path. |

### `remote_credentials.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def validate_a2a_url(url, allow_loopback_http, resolve_dns)` |  |
| func | `def save_token(token)` |  |
| func | `def read_token(entry)` |  |
| func | `async def remote_client(entry, token)` |  |

### `remote_group_member.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def remote_profile(agent_id)` |  |
| func | `def resolve_remote_mentions(text, roster_ids)` | Resolve unique registered display names only within the durable roster. |
| func | `async def call_remote_group_member(runtime, turn, agent_id, text, history, authorization, timeout_s, should_cancel)` | Never send private runtime metadata or resume a stale permission context. |

### `remote_transport.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class SshTunnel` | SSH transport descriptor. Mirrors ``SshBackend`` config so an existing SSH-trusted host can be reused without re-entering credentials. |
| class | `class WslTarget` | An Echo runtime inside a local WSL distro, reached on loopback. |
| class | `class RemoteBackend` | One named remote echo-ai runtime. |
| class | `class SshTunnelError(RuntimeError)` | Raised when a configured SSH transport cannot be established. |
| class | `class SshTunnelForwarder` | Own one fail-closed OpenSSH local forward for a remote backend. |
| func | `def connect_remote_backend(backend, forwarder_factory)` | Yield a directly reachable backend, opening SSH when configured. |
| class | `class BackendRegistry` | Process-wide cache of registered remote backends, persisted to ``<data>/remote_backends.json``. |
| func | `def health_check(backend, timeout_seconds, http_client, auth_token)` | Hit ``<url>/api/health`` and return (status, detail). |
| func | `def proxy_request(backend, method, path, json, timeout_seconds, http_client, auth_token)` | Forward a request to a remote backend. |
| func | `async def proxy_websocket(backend, client_ws, path, upstream_factory, auth_token)` | Bidirectionally relay a WebSocket session to the remote backend's realtime gateway. |

### `retrieve_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class RankRequest(BaseModel)` |  |
| func | `def create_retrieve_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the router. ``app.include_router(create_retrieve_router())``. |

### `securities_live_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class BridgeUnavailable(Exception)` | The terminal bridge is not running or did not answer. |
| class | `class ThsBridgeClient` | One request per connection: ``{"token", "op", ...}`` in, one JSON line out. |
| class | `class PlaceOrderRequest(BaseModel)` |  |
| class | `class CancelOrderRequest(BaseModel)` |  |
| func | `def create_securities_live_router(client, audit_path, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `securities_simulation_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ConditionRequest(BaseModel)` |  |
| func | `def create_securities_simulation_router(database, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `skill_market_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_skill_market_router(skill_market, skills_dir, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `slash_command_expansion.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def maybe_expand_slash_command(goal)` | Expand a leading ``/<name>`` command into its configured template. |

### `square_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def is_allowed_upstream_path(path)` | True when ``path`` is one of the allowlisted templates with valid ids filled in. |
| class | `class SquarePost(BaseModel)` |  |
| class | `class SquareFeedResponse(BaseModel)` |  |
| class | `class SquareComment(BaseModel)` |  |
| class | `class SquareCommentsResponse(BaseModel)` |  |
| class | `class SquareUser(BaseModel)` |  |
| class | `class SquareUserResponse(BaseModel)` |  |
| class | `class SquareMarketItem(BaseModel)` |  |
| class | `class SquareMarketResponse(BaseModel)` |  |
| func | `def resolve_square_base_url(value)` | The configured Square root: an http(s) origin with an optional path, no trailing slash. |
| func | `def create_square_router(base_url, transport, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the ``/api/square`` read-only proxy. |
| func | `def mount_square_router(ctx)` | Mount the proxy on the app being assembled by ``create_app``. |

### `storage_proxy_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_storage_proxy_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, http_client)` |  |

### `storage_supervisor.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def resolve_storage_command()` | Resolve the argv that launches ``echo-storage serve``, or ``None`` if it can't be found. Priority: ``ECHO_STORAGE_CMD`` (explicit) → the sib |
| func | `def storage_status()` | Snapshot of storage liveness for a status endpoint / UI light. Returns the heartbeat-cached value when the heartbeat is running; otherwise p |
| func | `def maybe_start_storage(force)` | Co-launch storage when opt-in + not already up + resolvable. Returns a status: ``disabled`` / ``already_running`` / ``not_found`` / ``starte |
| func | `def start_storage_heartbeat()` | Start the ongoing supervision heartbeat once (idempotent, daemon thread). |
| func | `def stop_storage_heartbeat(timeout)` | Stop the supervision heartbeat and join it (idempotent). |
| func | `def shutdown_storage()` | App-shutdown hook: stop supervising, then terminate our own child. |
| func | `def stop_storage()` | Terminate the co-launched child (if we started one). Idempotent. |

### `streaming_journal.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class StreamingJournal(Journal)` |  |

### `stub_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_stub_router(enabled, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `subagents_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class SubagentDispatchRequest(BaseModel)` |  |
| func | `def create_subagents_router(registry, thread_store, workspace_root, logs_root, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `system_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_system_router(project_root, user_home, identity_store, memory_reset_callback, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `task_runs_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TaskTakeoverRequest(BaseModel)` |  |
| class | `class TaskResumeExecutionRequest(BaseModel)` | One explicit operator request to continue a checkpointed objective. |
| func | `def create_task_runs_router(supervisor, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `teach_repeat_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class StartRecordingRequest(BaseModel)` |  |
| class | `class AppendRecordingEventsRequest(BaseModel)` |  |
| class | `class StopRecordingRequest(BaseModel)` |  |
| class | `class TemplateUpdateRequest(BaseModel)` |  |
| func | `def create_teach_repeat_router(journal, registry, auto_persist_dir, capability_registry, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, recording_store)` |  |

### `team_connections.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TeamConnections` |  |

### `team_control.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def control(method, path, body)` |  |
| func | `async def ensure_running()` |  |
| func | `def mount_team_control(router, require_admin, connections)` |  |

### `team_gateway.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ModelConfig(BaseModel)` |  |
| class | `class Invitation(BaseModel)` |  |
| func | `def create_team_gateway(root, transport)` |  |

### `team_invitations_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def register_team_invitation_routes(router, teams, lock, store, require_auth, principal_for, tenant_for, require_admin, require_member, save_rooms, room_payload, join_policy_for, project_id_for, refresh_rooms, group_store)` | Attach create/list/revoke/preview/join routes to a Team Room router. |
| func | `def scrub_legacy_room_invites(path)` | Remove plaintext invite fields from old room snapshots in place. |

### `team_role_models_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class RoleModelsBody(BaseModel)` |  |
| func | `def create_team_role_models_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build + return the router. |

### `team_rooms_models.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class TeamMemberWire(BaseModel)` |  |
| class | `class TeamParticipantWire(BaseModel)` |  |
| class | `class TeamRoomWire(BaseModel)` |  |
| class | `class CreateTeamRoomRequest(BaseModel)` |  |
| class | `class JoinInviteRequest(BaseModel)` |  |
| class | `class CreateTeamInviteRequest(BaseModel)` |  |
| class | `class UpdateTeamJoinPolicyRequest(BaseModel)` |  |
| class | `class RejectTeamJoinRequest(BaseModel)` |  |
| class | `class UpdateTeamParticipantRequest(BaseModel)` |  |
| class | `class UpdateSpeakerPolicyRequest(BaseModel)` |  |
| class | `class UpdateDelegationRequest(BaseModel)` |  |

### `team_rooms_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_team_rooms_router(state_path, shared_bus, live_presence, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, reset_callback, room_message_store, collaboration_store, room_projection, room_delete_projection, room_message_projection, room_receipt_projection, room_message_provider, invitation_store, project_store, group_store, twin_responder)` | Create `/api/teams/*` routes. |

### `team_rooms_ws.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `async def broadcast_authorized_team_sockets(team_id, payload, teams, lock, live_sockets, socket_loops, refresh, exclude, include)` | Broadcast only to participants authorized by the durable roster. |
| class | `class TeamRoomWsContext` | The room store, lock, live-socket registry, and the router's broadcast/persistence/auth helpers — everything the WS handler needs to operate |
| func | `async def team_room_ws(ctx, ws, team_id)` | Realtime Team Room presence and lightweight event broadcast. |

### `team_speaker_policy.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def apply_floor_request(team, participant_id)` | Queue a raised hand for the moderator (``moderated`` policy only). None when there's nothing to do — no room, wrong policy, or the hand is a |
| func | `def apply_floor_yield(team, participant_id)` | Release the floor ``participant_id`` holds: round_robin advances to the next seat, the other turn modes re-open the floor. None when the cal |
| func | `def apply_floor_grant(team, actor_participant, target)` | Moderator hands the floor to ``target`` (None re-opens it). roll_call + moderated only. None when the policy doesn't apply OR the caller isn |
| func | `def advance_round_robin(team, participant_id)` | Hand the round_robin floor to the next eligible speaker after ``participant_id`` — called once a message lands. |

### `team_store.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def digest(value)` |  |
| class | `class TeamStore(HotspotStore)` |  |

### `team_tasks_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_team_tasks_router(state_path, collaboration_store, workspace_root, logs_root, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, reset_callback, team_event_broadcaster, task_projection, task_delete_projection, runner_factory, room_membership_resolver, room_participant_resolver, max_concurrent_runs, claim_lease_seconds, heartbeat_interval_seconds)` | Create routes on the existing canonical collaboration database. |

### `tentacle_join_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_tentacle_join_router(ws_port, auth_token, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the router. ``ws_port``/``auth_token`` come from the coordinator the main app started; the auth arguments gate the token behind an ope |

### `terminal_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ShellSession` | One persistent shell process bound to a session_id. |
| func | `def get_session(session_id, cwd)` |  |
| func | `async def kill_session(session_id)` |  |
| func | `async def kill_all_sessions()` |  |
| func | `async def reap_sessions(exclude_id)` | Drop dead/idle terminal sessions to bound ``_sessions`` growth. |
| func | `def mount_terminal_routes(app, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Attach /api/terminal/ws/{session_id} to a FastAPI app. |

### `thread_access.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ThreadAccessDecision` | One fresh authorization decision for a canonical thread. |
| class | `class ThreadAccessResolver` | Resolve owner and linked-room access without caching membership. |

### `thread_share_relay.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ThreadShareRelayError(RuntimeError)` | A safe, non-credential-bearing relay failure. |
| class | `class ThreadShareRelayClient` |  |

### `thread_share_store.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def build_public_thread_snapshot(thread, state)` | Project a thread state onto the intentionally small public contract. |
| class | `class ThreadShareStore` | Small file-backed share store with hashed capability-token lookup. |

### `thread_shared_spaces.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class SyncRequest(BaseModel)` |  |
| func | `def shared_spaces_router(store, authorize, managed, workspace_root, workspace_store, lease_store)` |  |

### `thread_state_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_thread_state_router(store, logs_root, session_titles, identity_store, require_auth, allow_local_workspace_access, jwt_secret, jwt_issuer, jwt_audience, workspace_root, group_store, collaboration_store, team_rooms_router, project_store, workspace_store, lease_store)` |  |

### `thread_workspace.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class ManagedWorkspaceDeletion` | A server-derived, retryable workspace deletion staging area. |
| func | `def stage_managed_workspace_deletion(workspace_root, thread_id, metadata)` | Atomically isolate a verified workspace below the managed trash root. |
| func | `def discard_staged_managed_workspace(token)` | Remove one staged managed workspace, raising on any residual data. |
| func | `def ensure_managed_thread_workspace(workspace_root, thread_id, actor_id, tenant_id, store)` | Return (and, for a new thread, allocate) its authenticated workspace. |

### `topology_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_topology_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, agent_registry)` |  |

### `turn_session.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def is_conversation_mode(mode)` | Return True when ``mode`` names a pure conversation mode. |
| func | `def thread_owner_agent_id(thread_id, store)` | Return the immutable persona bound to an existing solo thread. |
| func | `def build_turn_metadata(thread_id, body, store, authoritative_workspace, owner_actor_id, tenant_id)` | Merge per-turn context with persisted thread metadata. |
| func | `def build_turn_session(actor, agent, thread_id, body, store)` | Assemble the per-turn ``Session`` object from request and state. |

### `uploads_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_uploads_router(thread_store, workspace_root, legacy_upload_root, upload_root, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build the FastAPI router. |

### `verify_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_verify_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `visuals_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class VisualReceipt(BaseModel)` |  |
| func | `def create_visuals_router(identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` |  |

### `waiting_escalation.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class EscalationPolicy` |  |
| class | `class WaitingEscalationWatchdog` | Tracks actions in ``waiting_user`` and calls a sink when they stall. |

### `wiki_generic.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def wiki_dir(root)` |  |
| func | `def status(root)` | Cheap check used by the frontend to decide between "show generate CTA" vs "load docs". |
| func | `def list_docs(root)` | Flat listing the WikiPanel renders into a tree. |
| func | `def read_doc(root, rel)` | Read a doc, with traversal protection. |
| func | `def generate(root)` | Walk, summarize, write. Returns a manifest dict. |
| func | `def get_settings(root)` | Return the autosync flag etc. · safe defaults when file missing. |
| func | `def set_settings(root, autosync)` | Persist per-project wiki settings. |
| func | `def watcher_set(root, on)` | Idempotent · True if the desired state is now active. |
| func | `def watcher_status(root)` |  |
| func | `def boot_existing_watchers(search_dirs)` | Scan a list of candidate workspace dirs at backend startup · re-arm watchers for any whose ``settings.json`` has ``autosync=true``. |

### `wiki_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_wiki_router(model_router, model, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Build + return the FastAPI router. Call site: ``app.include_router(create_wiki_router(model_router=..., model=...))``. |

### `work_locations.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def parse_wsl_list(text)` | Parse ``wsl.exe --list --verbose`` output. |
| func | `def wsl_distros(refresh)` | Installed WSL distros on this Windows host (cached briefly). |
| func | `def remote_connections(registry)` | SSH and WSL entries of the remote backend registry, for the picker. |

### `workbench_packages_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_workbench_packages_router(store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience)` | Serve installed workbench packages behind the standard auth dependency. |

### `workbuddy_bridge.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class RoleBridgeConfig(Protocol)` |  |
| class | `class WorkBuddyExecutor(AgentExecutor)` |  |
| func | `def create_app(config, public_url, executor, label, path_prefix)` |  |
| func | `def main()` |  |
| func | `async def register_local_role(port)` | Register a running bridge in the existing local Echo role directory. |

### `workspace_api_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| class | `class CreateWorkspaceBody(BaseModel)` |  |
| class | `class AddMemberBody(BaseModel)` |  |
| class | `class AcquireLeaseBody(BaseModel)` |  |
| class | `class RenewLeaseBody(BaseModel)` |  |
| func | `def create_workspace_api_router(workspace_store, lease_store, registry, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, mount_host_allowlist)` | Create the ``/api/workspaces/*`` router for the Workspace entity. |
| func | `def register_workspace_api_router(app, **kwargs)` | Build the router and attach it to ``app``. |

### `workspaces_router.py`

| Kind | Symbol | Doc |
| --- | --- | --- |
| func | `def create_workspaces_router(workspace_root, thread_store, identity_store, require_auth, jwt_secret, jwt_issuer, jwt_audience, include_legacy_info_route)` |  |


## Who imports this

**22** file(s) reference this package:

- **`runtime/_cli_commands.py/`** · 1 file(s)
  - `runtime/_cli_commands.py`
- **`runtime/cli_serve.py/`** · 1 file(s)
  - `runtime/cli_serve.py`
- **`runtime/cli_serve_tasks.py/`** · 1 file(s)
  - `runtime/cli_serve_tasks.py`
- **`runtime/evals/`** · 2 file(s)
  - `runtime/evals/multi_agent_benchmark.py`
  - `runtime/evals/multi_agent_benchmark_scenarios.py`
- **`runtime/kernel/`** · 1 file(s)
  - `runtime/kernel/kernel.py`
- **`runtime/platform/`** · 15 file(s)
  - `runtime/platform/plugins/bundled/comfyui_bridge/__init__.py`
  - `runtime/platform/plugins/cloud_expert_store.py`
  - `runtime/platform/ui/_app_agents.py`
  - `runtime/platform/ui/_app_collab.py`
  - `runtime/platform/ui/_app_health.py`
  - _… and 10 more_
- **`runtime/projectos/`** · 1 file(s)
  - `runtime/projectos/group_service.py`

