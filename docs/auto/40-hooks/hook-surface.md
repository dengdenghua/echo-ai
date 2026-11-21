---
type: "Graph"
title: "Hook surface"
description: "每个 lifecycle-hook 的 dispatch 调用点 · 社区 handler 通过 `@register_hook(EventType)` 订阅。"
tags: ["hooks"]
tier: "standard"
---
# Hook surface

> 每个 lifecycle-hook 的 dispatch 调用点 · 社区 handler 通过 `@register_hook(EventType)` 订阅。

## `notification` · 10 处

- `runtime/execution/suckers/plan_mode.py:205`
- `runtime/execution/tool_engine/_executor_helpers.py:886`
- `runtime/execution/tool_engine/executor.py:552`
- `runtime/execution/tool_engine/executor.py:555`
- `runtime/execution/tool_engine/executor.py:590`
- `runtime/execution/tool_engine/executor.py:593`
- `runtime/sensing/model_router/anthropic_router.py:240`
- `runtime/sensing/model_router/anthropic_router.py:251`
- `runtime/sensing/model_router/anthropic_router.py:532`
- `runtime/sensing/model_router/anthropic_router.py:537`

## `post_tool` · 1 处

- `runtime/execution/tool_engine/executor.py:1018`

## `pre_tool` · 1 处

- `runtime/execution/tool_engine/_executor_fileops.py:308`

## `session_start` · 2 处

- `runtime/sensing/gateway/_realtime_turn_start_phases.py:165`
- `runtime/sensing/gateway/_realtime_turn_start_phases.py:173`

## `stop` · 2 处

- `runtime/sensing/gateway/_realtime_turn_reporting.py:146`
- `runtime/sensing/gateway/_realtime_turn_reporting.py:153`

## `user_prompt` · 2 处

- `runtime/sensing/gateway/_realtime_turn_start_phases.py:166`
- `runtime/sensing/gateway/_realtime_turn_start_phases.py:175`

