---
type: "BackendIndex"
title: "后端架构 · Backend"
description: "Python runtime · 分 6 个子系统 · 左侧树展开看每个子系统详情。"
tags: ["backend"]
tier: "standard"
---
# 后端架构 · Backend

> Python runtime · 分 6 个子系统 · 左侧树展开看每个子系统详情。

| 子系统 | 目录 | 职责 |
| --- | --- | --- |
| Runtime 核心 | `runtime/execution/`, `runtime/core/` | 执行器 · 规划 · 技能注册 · 心跳 |
| Safety | `runtime/safety/` | 宪法 · 免疫 · 生命周期 hooks |
| Memory | `runtime/memory/` | Journal (genome) · Context (hemolymph) |
| Sensing | `runtime/sensing/` | Eyes (model router) · Siphon (HTTP API) |
| Adapters | `runtime/adapters/` | MCP · Channels · 第三方集成 |
| Agents | `agents/` | 预置 agent 的 profile / memory / workspace |

## 依赖关系（自动计算）

每个子系统被**多少**子系统引用 · 静态 AST 扫描 ``from runtime.X ...`` 语句得出。
前端 Wiki 面板会把下面的 ```mermaid``` 渲染成真图。

```mermaid
graph LR
  execution[execution]
  core[core]
  safety[safety]
  memory[memory]
  sensing[sensing]
  adapters[adapters]
  platform[platform]
  sensing -- 248 --> platform
  execution -- 202 --> platform
  sensing -- 197 --> safety
  sensing -- 188 --> execution
  sensing -- 137 --> memory
  execution -- 126 --> safety
  safety -- 106 --> platform
  memory -- 94 --> platform
  sensing -- 73 --> protocol
  core -- 64 --> platform
  platform -- 60 --> execution
  platform -- 59 --> safety
  sensing -- 54 --> projectos
  sensing -- 46 --> core
  execution -- 41 --> memory
  sensing -- 39 --> adapters
  core -- 38 --> safety
  core -- 33 --> execution
  memory -- 31 --> safety
  platform -- 25 --> sensing
  safety -- 22 --> memory
  execution -- 21 --> core
  platform -- 19 --> memory
  sensing -- 18 --> workspace
  projectos -- 17 --> platform
  safety -- 16 --> execution
  core -- 14 --> memory
  platform -- 14 --> adapters
  safety -- 14 --> adapters
  adapters -- 13 --> platform
  platform -- 13 --> core
  projectos -- 13 --> safety
  adapters -- 12 --> safety
  memory -- 10 --> execution
  tentacle -- 10 --> platform
  execution -- 9 --> adapters
  projectos -- 8 --> execution
  memory -- 7 --> protocol
  safety -- 7 --> core
  workspace -- 7 --> platform
  _cli_commands.py -- 6 --> platform
  platform -- 6 --> projectos
  _cli_commands.py -- 5 --> memory
  cli_serve.py -- 5 --> adapters
  core -- 5 --> adapters
  memory -- 5 --> core
  platform -- 5 --> tentacle
  tentacle -- 5 --> safety
  adapters -- 4 --> sensing
  cli_acp.py -- 4 --> execution
  cli_core.py -- 4 --> execution
  cli_execution.py -- 4 --> execution
  cli_run.py -- 4 --> execution
  cli_serve.py -- 4 --> platform
  cli_serve.py -- 4 --> safety
  execution -- 4 --> protocol
  research -- 4 --> platform
  cli.py -- 3 --> platform
  cli_antigravity.py -- 3 --> execution
  cli_core.py -- 3 --> core
  cli_dsh.py -- 3 --> execution
  cli_project.py -- 3 --> projectos
  cli_reflect.py -- 3 --> platform
  cli_run.py -- 3 --> platform
  evals -- 3 --> execution
  evals -- 3 --> memory
  execution -- 3 --> sensing
  platform -- 3 --> cli
  projectos -- 3 --> memory
  tour.py -- 3 --> core
  tour.py -- 3 --> safety
  workspace -- 3 --> safety
```

