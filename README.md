<div align="center">

<img src="docs/assets/banner.svg" alt="VibeTools — 清单驱动的工具目录" width="100%" />

# VibeTools

**清单驱动的工具目录：浏览器内工具、外部网站与桌面程序，一个界面发现、比较、进入。**

**[🌐 线上版本](https://vibetools-liard.vercel.app)** · **控制面 API** `/api/v1/tools`（支持 `category` / `kind` / `q` / `featured`）、`/api/v1/tools/{id}`、`/api/v1/categories`、`/api/v1/stats`、`/health` · **[API 文档](/api/docs)**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-087EA4?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![Ant Design](https://img.shields.io/badge/Ant_Design-6-1677FF?style=flat-square&logo=antdesign&logoColor=white)](https://ant.design)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![License](https://img.shields.io/badge/License-Apache_2.0-D22128?style=flat-square&logo=apache&logoColor=white)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-2EA44F?style=flat-square&logo=github&logoColor=white)](CONTRIBUTING.md)

[✨ 特性](#-特性) · [📸 界面](#-界面预览) · [🧩 工具形态](#-工具形态) · [🚀 快速开始](#-快速开始) · [📚 文档](#-文档)

</div>

---

## ✨ 特性

- 🧾 **清单是唯一事实源** — 每个工具一份 `manifest.json`，注册表、路由、动态加载映射都由构建生成，不靠手写页面。
- 🛡️ **信任可追溯** — `official` / `verified` / `community` 三级信任只由策展数据授予，并记录评审人、评审日期；作者不能自封。
- 🌐 **多形态统一入口** — 浏览器内工具、已审核的外部网站、可下载的桌面程序，在同一条目里呈现，按形态给出不同的进入方式。
- 🧱 **生成物入库** — `registry.json` 与 loader 映射提交到仓库，PR diff 可审、`git bisect` 有意义，CI 用 `gen:check` 阻断漂移。
- 🔒 **平台不越界** — 浏览器里不执行 EXE，不为下载文件背书；需要服务的工具走统一代理，不开放任意跨域请求。
- ❤️ **本地收藏** — 工具卡片与详情页一键收藏，`/favorites` 集中查看；数据只存在本机浏览器，不上传。
- 🖥️ **可打包成桌面应用** — 同一套前端 + FastAPI 控制面用 pywebview/PyInstaller 打成单文件 exe，双击即用。
- 🧩 **JSON 参数构建器** — 用可视化表单编写 JSON：16 种字段控件（文本、开关、按钮开关、下拉单选/多选、复选组、单选按钮、滑块、日期、颜色、标签、分组等）；对象字段和数组元素都能继续添加数字、开关、多选、对象、数组等任意子项，支持多层嵌套；右侧实时生成原生 JSON，也可切换 JSON 源码双向应用。

## 📸 界面预览

| 工具目录 | 工具详情 |
| --- | --- |
| ![工具目录](docs/assets/screenshots/home.png) | ![Hello World 工具详情](docs/assets/screenshots/detail-hello.png) |

| 外链确认 | 桌面版 |
| --- | --- |
| ![外链确认](docs/assets/screenshots/go-confirm.png) | 静态前端 + 本机 FastAPI + pywebview 窗口，打包为 `dist/VibeTools.exe`。 |

| JSON 参数构建器 |
| --- |
| ![JSON 参数构建器](docs/assets/screenshots/tool-json-parameter-builder.png) |

> 截图来自站内工具示例；桌面版运行同一套界面。

## 🧩 工具形态

| 形态 | 图标 | 运行位置 | 清单与代码 |
| --- | --- | --- | --- |
| `native` / `client` | ⚡ | 浏览器内 | `entry` 指向一个 `.tsx`，可 import 白名单共享库 |
| `native` / `wasm` | 🧮 | 浏览器 Worker | `.tsx` + `worker.ts`（规划中） |
| `native` / `api` | 🔌 | 服务端 | `.tsx` + `server.ts`，经 `/api/t/[id]` 代理（规划中） |
| `web` | 🌐 | 外部网站 | `url`，默认外链，`embed` 仅白名单 |
| `download` | 📦 | 本机安装 | 制品 URL + SHA-256，GitHub Releases 或外部直链 |

所有形态共用一份清单契约；完整字段、JSON Schema 与语义错误码见 [清单规范](docs/02-Manifest-Spec.md)。

## 🚀 快速开始

### 环境

- Node.js 24+ 与 pnpm 12+
- Python 3.13（仅控制面与桌面打包需要）

### 开发

```powershell
pnpm install
pnpm dev
# http://localhost:3000
```

`src/generated/` 已提交，克隆后可直接启动。修改 `tools/` 或清单后重新生成：

```powershell
pnpm gen        # 生成 src/generated/registry.json 与 tool-loaders.tsx
pnpm test       # Schema 一致性、清单与注册表校验
pnpm verify     # gen:check + tsc + test + next build
```

### 控制面（可选）

```powershell
py -3.13 -m venv server\.venv
server\.venv\Scripts\python -m pip install -e server
server\.venv\Scripts\python -m uvicorn vibetools.api:app --app-dir server --reload --port 8000
# http://127.0.0.1:8000/api/docs
```

### 桌面版

```powershell
pnpm desktop:build
# 产物：dist/VibeTools.exe
```

首次构建会创建 `server/.venv-desktop`。运行需要 Windows + Edge WebView2（缺失时回退 Edge 应用窗口），日志在 `%LOCALAPPDATA%\VibeTools\vibetools.log`。

## 🏗️ 技术栈

| 层 | 技术 | 说明 |
| --- | --- | --- |
| 前端 | Next.js 16 + React 19 | App Router、静态导出；目录与详情页 SSG |
| UI | Ant Design 6 | 目录、筛选、详情、外链确认与下载确认 |
| 类型 | TypeScript 5 | 清单/注册表类型与运行时契约 |
| 控制面 | Python 3.13 + FastAPI | 桌面发行版的静态托管与只读目录 API；清单校验由生成器（Ajv Schema）完成 |
| 打包 | pywebview + PyInstaller | 单文件桌面 exe |
| 工具链 | pnpm 12 | 生成、校验、测试、构建统一入口；GitHub Actions 跑同一套检查 |

## 📁 目录结构

```text
.
├─ src/app/              Next.js 路由（目录、详情、/go 跳转确认）
├─ src/components/       AntD 组件（目录、详情、运行器、确认页）
├─ src/generated/        registry.json 与 tool-loaders.tsx（生成物，勿手改）
├─ src/lib/              类型、标签与 ToolProps 契约
├─ tools/<id>/           manifest.json + 入口代码与资源
├─ catalog/curation/     trust / featured / embed-allowlist
├─ scripts/              generate-registry.mjs、build-desktop.ps1
├─ server/               FastAPI 控制面（vibetools）
├─ desktop/              pywebview 启动器与图标
└─ docs/                 架构、清单规范与文档索引
```

## 📚 文档

| 文档 | 内容 |
| --- | --- |
| 🏛️ [01 · 架构](docs/01-Architecture.md) | 形态、分层、构建管线、信任模型、ADR、路线图 |
| 📋 [02 · 清单与注册表规范](docs/02-Manifest-Spec.md) | 字段、JSON Schema、生成规则、语义错误码、示例 |
| 🧭 [文档索引](docs/README.md) | 面向不同读者的阅读路径 |
| 🤝 [贡献指南](CONTRIBUTING.md) | 环境、提交工具、评审与安全约定 |

## 🗺️ 路线图

- [x] Ant Design 6 工具目录、筛选与详情页
- [x] 清单 → 注册表 / loader 生成器与漂移检查
- [x] `native` / `web` / `download` 三形态展示与进入
- [x] FastAPI 控制面与静态站点托管
- [x] 桌面单文件 exe
- [x] 清单 / 注册表 JSON Schema 落盘，生成器 Ajv 校验
- [x] CI：Web 检查、桌面导出构建、控制面 pytest
- [x] `wasm` 运行时与 Worker 契约（`tools/word-count` 示例，含超时/取消）
- [ ] `api` 运行时与 `/api/t/[id]` 代理（需要 server 部署形态，见 docs/01）
- [x] `pnpm new` 脚手架、`manifests:check` / `catalog:check` / `downloads:check`
- [x] GitHub Release 资产格式校验（`downloads:check`，不访问网络）
- [x] Vercel 部署（Next 前端 + FastAPI 控制面，https://vibetools-liard.vercel.app）
- [x] 站内搜索（导航栏关键词 → 目录筛选）
- [x] 基础安全响应头（nosniff / Referrer-Policy / Permissions-Policy / frame-ancestors）
- [x] 本地收藏与 `/favorites` 收藏页（localStorage，无后端）
- [x] 标签筛选与详情页标签跳转
- [x] 最近浏览（localStorage，首页展示最近 3 个）
- [x] 更多浏览器内工具：JSON 格式化、Base64 编解码
- [x] JSON 参数构建器：可视化增删字段、16 种字段控件（文本、开关、按钮开关、下拉单选/多选、复选组、单选按钮、滑块、日期、颜色、标签、分组等）、任意层级的对象/数组子项（数字、开关、下拉多选、对象、数组、空值等）、实时原生 JSON 预览与源码双向应用
- [ ] 评分与评论（可选）

## 🤝 参与贡献

欢迎提交工具条目、文档修订与实现改进：

1. 从 `dev-x` 切出 `feat/tool-<id>` 或 `docs/<topic>`（协作开发者从 `dev-l` 切），PR 合入 `dev-x`。
2. 按 [清单规范](docs/02-Manifest-Spec.md) 编写 `tools/<id>/manifest.json`，需要代码时补入口 `.tsx`。
3. 运行 `pnpm gen && pnpm verify`，提交生成物。
4. 发起 PR，按 [贡献指南](CONTRIBUTING.md) 的检查清单自查。

信任等级、精选与 embed 白名单由维护者策展，**不要在 PR 中自行设置 `trust` 为 `official` / `verified`**。

## 📄 License

[Apache License 2.0](LICENSE) · 内容与清单同样以仓库中的许可证为准。
