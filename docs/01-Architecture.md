# 01 · 总体架构设计（VibeTools）

> **版本**：0.2.9（草案，待评审）  
> **日期**：2026-12-22  
> **状态**：设计文档随实现演进（v0.2）；Schema、命令与运行期细节以仓库代码为准  
> **相对 0.1.0 的变化**：工具不再只限于「仓库内插件」。平台定位调整为**多形态工具目录 + 启动器 + 原生工具运行时**，统一支持 `native`（内置）/ `web`（网站）/ `download`（可下载桌面程序）三类交付形态。这是一次破坏性架构修订，`docs/02` 同步重写。

---

## 1. 摘要

VibeTools 是一个开源的工具聚合平台。它的核心价值不是「再写一个工具箱」，而是同时解决三件事：

1. **发现**：把散落在各处的工具（内置小工具、独立网站、桌面程序）收进一个可搜索、可分类、有信任标注的目录。
2. **交付**：用同一套清单、详情页和启动/下载流程，承载完全不同的工具形态。
3. **治理**：用清单契约、生成式注册表、评审与校验，防止目录随规模腐化。

平台把工具分成三类：

| `kind` | 形态 | 平台做什么 | 平台不做什么 |
|---|---|---|---|
| `native` | 仓库内插件，运行在 Shell 中 | 托管 UI、WASM Worker、API 代理；提供权限、桥接、遥测 | 不允许工具改 Shell、引依赖、跨工具 import |
| `web` | 外部网站 | 目录页、详情页、启动确认页；可选沙箱 iframe | 不控制对方页面，不代登录，不注入脚本 |
| `download` | 可下载桌面程序（EXE/MSI/DMG/AppImage…） | 元数据、版本、平台/架构选择、SHA-256 与签名展示、风险提示 | **不在浏览器中执行 EXE**，不默认托管二进制，不承诺沙箱 |

> **必须先说清楚的边界**：本项目技术栈是 Next.js + Vercel，是**Web 平台**。浏览器无法运行 EXE；`download` 形态的本质是「可信分发目录」，不是「应用商店运行时」。如果未来要做能直接运行本地程序的产品，那是桌面客户端（Tauri/Electron）路线，需要另立架构，不在本设计的承诺范围内。

---

## 2. 背景：为什么「只支持内置插件」不够

0.1.0 的架构假设所有工具都是仓库内的 React/WASM/API 插件。这个假设在真实需求面前会迅速破产：

- **长尾工具不可能全部重写**。用户需要的是「那个能用的工具」，不是「用我们的框架重写一遍」。
- **大量工具本来就是网站**。强行 iframe 化会遇到 `X-Frame-Options`、CSP、登录态、支付流程等硬墙。
- **桌面工具无法在浏览器运行**。PDF 批处理、格式转换、下载器、系统工具，很多只有 EXE/DMG。
- **纯外链导航站没有护城河**。只列链接，不做版本、校验、信任、体验，最终会退化成广告目录。
- **没有统一契约，多形态一定失控**。每加一种形态就加一套页面、字段、审核流程，半年后无法维护。

因此，平台需要的是**一个清单模型 + 多种交付适配器**，而不是「一个运行时包打天下」。

---

## 3. 设计目标与非目标

### 3.1 目标

1. **一个目录，三种形态**：`native` / `web` / `download` 共享身份、分类、搜索、详情页、信任模型。
2. **统一清单契约**：同一份 `manifest.json` 描述三种工具；字段按 `kind` 条件必填，禁止「一种形态一套 JSON」。
3. **静态优先、低成本**：目录、详情页、搜索索引均可静态生成；不引入数据库与账号系统也能运行。
4. **可信分发**：外链有离开确认与域名展示；下载有 SHA-256、大小、版本、签名与风险分级；绝不静默下载或自动执行。
5. **可治理**：提交、评审、信任分级、下架、链接巡检都有明确流程与责任人。
6. **可演进**：新增形态（浏览器扩展、CLI、移动端）时，只加 `kind` 分支与适配器，不推翻底座。

### 3.2 非目标（v1 明确不做）

- 不在浏览器内运行 EXE/MSI/DMG，不做本地程序沙箱。
- 不做应用商店级二进制托管与 CDN 分发（默认外链；镜像列入 v2）。
- 不做用户账号、评论、评分、收藏（v2 评估，需要数据库）。
- 不做自动安装、自动更新、静默下载。
- 不承诺对第三方网站内容负责；平台只对「目录信息与跳转行为」负责。
- 不做 iframe 万能嵌入；`embed` 是白名单能力，不是默认能力。

---

## 4. 架构总览

### 4.1 四个平面

```mermaid
flowchart TB
  subgraph Content["内容平面（Git 仓库）"]
    N["tools/&lt;id&gt;/<br/>native 清单 + 代码"]
    C["catalog/&lt;id&gt;/<br/>web / download 清单 + 资产"]
    K["catalog/curation/<br/>trust · featured · embed-allowlist"]
  end

  subgraph Build["构建平面（CI）"]
    V["manifests:check<br/>Schema + 语义"]
    G["gen<br/>registry · search-index · routes"]
    Q["gen:check · lint · test · build"]
  end

  subgraph Delivery["交付平面（Next.js on Vercel）"]
    S["Shell<br/>目录 / 搜索 / 详情页"]
    RN["Native Runtime<br/>ToolHost"]
    RW["Web Launcher<br/>/go/:id · iframe"]
    RD["Download Manager<br/>版本 · 校验和 · 平台"]
  end

  subgraph Trust["信任平面（人 + 流程）"]
    T["评审 · 扫描 · 举报 · 下架"]
  end

  N --> V
  C --> V
  K --> V
  V --> G
  G --> Q
  Q --> S
  Q --> RN
  Q --> RW
  Q --> RD
  T --> K
  S --> RN
  S --> RW
  S --> RD
  RN --> R1["client / wasm / api"]
  RW --> X["外部网站"]
  RD --> A["外部制品<br/>GitHub Releases / 厂商 CDN"]
```

### 4.2 关键决定：单应用 + 内容仓库

- **一个 Next.js 应用**承载 Shell、目录、详情页与 `native` 运行时；不拆微前端、不拆 monorepo。
- **Git 仓库同时是内容源**：`tools/` 放 `native` 代码，`catalog/` 放 `web`/`download` 元数据与图片。
- **构建期生成注册表**：`tools.manifest.json` 是运行期唯一路由与元数据真相；页面不直接扫描目录。
- **二进制不进仓库**：`download` 的制品放在厂商站点、GitHub Releases 或对象存储；仓库只存 URL、SHA-256、大小、版本与签名信息。

理由：目录型产品的复杂度主要在**内容治理与信任**，不在服务拆分。单应用 + 静态生成能把成本压到最低，同时保留未来拆分的边界（`src/platform` 与适配器）。

### 4.3 目录与运行时职责

| 组件 | 职责 | 禁止 |
|---|---|---|
| Shell | 首页、分类、搜索、详情页、启动/下载 UI、SEO | 直接 import 任何工具代码 |
| Registry | 生成的只读目录：身份、形态、信任、启动/下载元数据 | 手改；运行期写回 |
| Native Runtime | 加载 `client`/`wasm` 组件；托管 Worker；代理 `api` | 加载仓库外代码 |
| Web Launcher | 离开确认页 `/go/:id`；可选沙箱 iframe | 注入脚本、代登录、绕过确认 |
| Download Manager | 平台/架构识别、版本选择、校验和与签名展示、风险提示 | 自动下载、执行、静默安装 |
| Trust Plane | 信任分级、精选、嵌入白名单、举报与下架 | 由工具作者自封 |

---

## 5. 核心概念

| 概念 | 定义 |
|---|---|
| **Tool（工具）** | 目录中的一个条目，有全局唯一 `id`、清单、详情页 |
| **kind（形态）** | `native` / `web` / `download`，决定交付方式与必填字段 |
| **Manifest（清单）** | 作者维护的 `manifest.json`，描述身份、形态、展示、运行/启动/下载信息 |
| **Registry（注册表）** | 由清单 + 策展数据生成的只读 `tools.manifest.json`，运行期唯一真相 |
| **Curation（策展）** | 平台维护的信任等级、精选、嵌入白名单、分类补充等数据 |
| **Trust level（信任等级）** | `official` / `verified` / `community`，只能由平台策展数据授予 |
| **Artifact（制品）** | `download` 形态下的一个平台/架构安装包，带 URL、SHA-256、大小、版本 |
| **Launch（启动）** | 打开 `native` 工具或跳转 `web` 网站的行为 |
| **Embed（嵌入）** | 在详情页以沙箱 iframe 打开外部网站，仅限白名单域名 |
| **Publisher（发布者）** | 工具的作者/维护组织；信任评审针对发布者身份与制品完整性 |

关系：`Manifest → Registry → Detail Page → Launch/Download`。`Curation` 只进入 Registry，不进入作者清单。

---

## 6. 分层与依赖规则

### 6.1 代码分层

```text
src/
  app/                 # 路由与页面（Shell）
  platform/            # 平台能力（仅 native 工具可见）
  adapters/
    native/            # ToolHost、Worker 托管、API 代理
    web/               # 外链确认、iframe 沙箱
    download/          # 平台识别、制品选择、校验和 UI
  generated/           # 生成物（禁止手改）
tools/<id>/            # native：清单 + 代码 + assets
catalog/<id>/          # web / download：清单 + assets + README
catalog/curation/      # trust.json · featured.json · embed-allowlist.json
```

### 6.2 依赖规则（构建期强制）

| 编号 | 规则 | 执行点 |
|---|---|---|
| **R1** | `native` 代码只能位于 `tools/<id>/`；`catalog/<id>/` 只能放清单、文档与图片，禁止可执行代码。 | 目录检查 + ESLint |
| **R2** | Shell 禁止静态 import 任何工具；唯一加载入口是生成的 loader map。 | ESLint + 生成物审查 |
| **R3** | 平台代码禁止 import `tools/**` 或 `catalog/**` 的实现文件。 | ESLint |
| **R4** | `native` 工具之间禁止相互 import、禁止共享可变全局状态；跨工具数据只允许走 Bridge。 | ESLint + PR 范围检查 |
| **R5** | 工具目录禁止 `package.json`，禁止自行新增/升级依赖；只能 import `@/platform/*` 与共享库白名单。 | 目录检查 + ESLint |
| **R6** | 工具的样式必须限定在自身根节点；禁止全局选择器、reset、字体注入、`!important`。 | stylelint + 视觉回归 |
| **R7** | `native` 工具禁止直接使用 `fetch`、`localStorage`、`clipboard`、`document.body`；必须使用平台封装。 | ESLint |
| **R8** | `web` / `download` 的外部 URL 只能来自注册表；页面禁止硬编码外链。 | 代码审查 + ESLint 规则 |
| **R9** | 平台**永不**请求、代理、执行或流式传输 `download` 制品；只展示元数据并让浏览器直接访问。 | 架构审查 + 网络出口审计 |
| **R10** | 所有离开站点的链接必须经过统一的外链组件或 `/go/:id` 确认页，带 `rel="noopener noreferrer"`，并展示目标域名。 | 组件封装 + e2e |
| **R11** | 信任等级、精选、嵌入白名单只能来自 `catalog/curation/`，作者清单中不存在这些字段。 | Schema + 生成器 |
| **R12** | 新增交付形态必须新增 `kind` 分支与适配器，禁止在 `native` 上叠条件、禁止在页面里写 `if (kind === ...)` 散落逻辑。 | ADR + 评审 |

### 6.3 平台公共 API（仅 `native` 可见）

| 模块 | 内容 | 说明 |
|---|---|---|
| `@/platform/ui` | `Button` `Input` `Textarea` `Select` `Card` `Dialog` `Toast` `FileDropzone` `ResultPanel` `CodeBlock` `EmptyState` `Spinner` | 设计系统 |
| `@/platform/hooks` | `useAsyncTask` `usePermission` `useToolState` | 异步、权限、工具内状态 |
| `@/platform/bridge` | `HandoffPayload` `useBridge` | 工具间数据交接 |
| `@/platform/worker` | `runWorkerTask` | WASM Worker 生命周期 |
| `@/platform/files` | `downloadBlob` `formatBytes` `assertMime` | 文件下载与类型校验 |
| `@/platform/errors` | `ToolError` `ToolErrorCode` | 统一错误 |
| `@/platform/html` | `sanitizeHtml` | 受控 HTML 清洗 |
| `@/platform/tools` | `defineToolHandler` | 仅服务端；`api` handler 包装 |
| `@/platform/telemetry` | `track` | 结构化事件（不带用户内容） |
| `@/platform/http` | `serverFetch` | 仅服务端；allowlist + SSRF 防护 |

### 6.4 依赖策略

- `native` 工具目录内**禁止** `package.json`，不得自行引入或升级依赖。
- 确需第三方库（PDF 解析、DOCX 生成、压缩等），由平台维护者在根 `package.json` 引入、经 ADR 评审、加入**共享库白名单**；工具只能 import 白名单中的包。
- 共享库统一升级、统一安全审计；白名单在 `docs/03-Directory-Structure.md` 中冻结。
- `web` / `download` 条目不涉及代码依赖；`download` 的第三方运行时由发布者负责，平台只校验元数据与制品完整性。

---

## 7. 交付形态与隔离

### 7.1 `native`：仓库内插件

`native` 是唯一由平台托管执行的形态，分三种运行时：

| `runtime` | 执行位置 | 适用 | 关键限制 |
|---|---|---|---|
| `client` | 浏览器主线程 | 纯前端工具、表单、文本处理、轻量文件操作 | 同源、经评审，不是沙箱；大计算必须走 `wasm` |
| `wasm` | Web Worker + WASM/JS | 重计算、大文件、需要隔离主线程 | 工具不直接接触 `postMessage`；超时与取消由平台托管 |
| `api` | Vercel Node 函数 | 需要密钥、跨域抓取、服务端解析、第三方 API 编排 | 单一代理 `/api/t/[id]`；无状态；出站必须命中 `network.origins` |

隔离与默认限制（完整契约见 `docs/02`）：

- `client`：入口为 `"use client"` 的 React 组件；chunk 默认 ≤ 150 KB（gzip），上限 400 KB。
- `wasm`：入口同样是 `.tsx` UI 组件；计算放在 `worker` `.ts` 任务函数；Worker 默认 30 秒超时，上限 120 秒；输入输出必须可结构化克隆。
- `api`：入口同样是 `.tsx` UI 组件；服务端逻辑在 `server` `.ts` Handler，默认 10 秒、上限 60 秒；请求体默认 1 MB、上限 4 MB；默认限流 30 次/分钟；密钥只通过 `TOOL_<ID>_*` 环境变量注入。
- 所有 `native` 工具共享同一构建产物与同一路由；不允许运行时下载并执行远程代码。

### 7.2 `web`：外部网站

`web` 的默认行为是**离开站点**，不是嵌入。

| 模式 | 行为 | 适用 | 风险控制 |
|---|---|---|---|
| `link`（默认） | 详情页 CTA → `/go/:id` 确认页 → 新标签打开目标网站 | 绝大多数网站、SaaS、需要登录/支付的站点 | 展示完整域名与 URL；首次离开确认；`noopener noreferrer` |
| `embed`（白名单） | 详情页内嵌沙箱 iframe，保留「在新标签打开」兜底 | 明确允许被嵌入、且无敏感登录态的轻量工具 | 域名白名单 + CSP `frame-src` + `sandbox` + 不注入脚本、不代登录 |

硬约束：

- `web.url` 必须是 `https://`，禁止用户信息、IP、`localhost`、短链域名；构建期校验。
- `embed` 只是**平台授予的能力**：目标域名必须出现在 `catalog/curation/embed-allowlist.json`；作者清单只能申请 `mode: "embed"`，不能自行决定。
- 大量网站通过 `X-Frame-Options` / `frame-ancestors` 拒绝嵌入；平台必须始终提供「在新标签打开」兜底，不能把 iframe 当默认方案。
- v1 **不建立** `postMessage` 数据桥；iframe 内的网站不能读取平台数据、不能调用平台 API。需要数据交接的工具必须做成 `native`。
- 外链确认页只做安全提示与计数，不做重定向魔法、不隐藏最终域名。

### 7.3 `download`：可下载桌面程序

`download` 是**目录 + 完整性信息**，不是应用商店运行时。

| 环节 | 平台行为 |
|---|---|
| 详情页 | 展示版本、大小、平台/架构、SHA-256、签名状态、发布者、信任等级 |
| 选择制品 | 根据 UA 推荐 OS/架构，用户可手动切换平台 |
| 下载确认 | 弹窗展示目标域名、文件大小、校验和；用户确认后**浏览器直接访问外部 URL** |
| 完整性 | 要求 SHA-256 与大小；签名（Authenticode / Apple notarization / GPG / minisign）为可选但影响信任等级 |
| 托管 | 默认外链（GitHub Releases、厂商站点、CDN）；git 仓库不存二进制；Release 资产由授权协作者上传；v2 才评估平台镜像 |
| 执行 | **平台从不执行、不代下、不静默安装、不自动更新** |

风险与治理：

- `community` 级制品展示「未验证」警告；`verified` 需发布者身份核验 + 人工/自动扫描 + 校验和核对；`official` 由平台核心团队维护。
- 不承诺「无病毒」；平台展示的是**可核验的元数据与扫描记录**，最终判断权在用户。
- 收到恶意样本举报时，可立即从注册表移除并保留 410 说明页；不等 90 天弃用周期。
- 下载 URL 禁止短链、禁止带用户信息、禁止 `http://`；语义阶段校验，HEAD 可达性由定时任务巡检（不阻断构建）。

### 7.4 形态选择指南

| 工具特征 | 推荐形态 |
|---|---|
| 纯浏览器可完成、需要平台 UI/权限/数据交接 | `native`（`client`） |
| 重计算、大文件、需要 WASM | `native`（`wasm`） |
| 需要密钥、跨域抓取、服务端解析 | `native`（`api`） |
| 已有独立网站，有登录/支付/复杂后端 | `web`（`link`） |
| 网站明确允许嵌入、无敏感态、轻量 | `web`（`embed`，需白名单） |
| 桌面程序、安装包、系统级能力 | `download` |
| 浏览器扩展、CLI、移动端 | v1 用 `download` 或 `web` 承载；独立 `kind` 列入后续 ADR |

### 7.5 启动/下载时序

**native**

1. 用户打开 `/tools/<id>` → 静态外壳读取注册表。
2. 客户端 `ToolHost` 按需加载入口 chunk；异常由 ErrorBoundary 捕获。
3. `wasm` 由平台创建 Worker；`api` 由 `/api/t/<id>` 代理。

**web**

1. 详情页 CTA → `/go/<id>`（静态/动态确认页）。
2. 展示目标域名、完整 URL、信任等级与风险提示。
3. 用户确认 → 新标签打开；若为 `embed`，详情页渲染沙箱 iframe，并保留外开兜底。

**download**

1. 详情页根据 UA 预选制品，展示版本、大小、校验和、签名、信任等级。
2. 用户点击下载 → 确认弹窗（目标域名、文件名、大小、SHA-256）。
3. 确认后浏览器直接请求外部 URL；平台只记录匿名下载事件，不代理文件流。

---

## 8. 构建管线与质量门

### 8.1 流水线

```mermaid
flowchart LR
  A["manifests:check<br/>Schema + 语义"] --> B["catalog:check<br/>URL / 资产 / 策展"]
  B --> C["gen<br/>registry / search-index / routes"]
  C --> D["lint + typecheck"]
  D --> E["unit test"]
  E --> F["build"]
  F --> G["budget（native） + bundle 分析"]
  G --> H["e2e 冒烟 + a11y"]
  H --> I["gen:check<br/>生成物无漂移"]
  I --> J["部署 preview / production"]
  K["links:check（定时）<br/>外链 / 制品可达性"] -. 非阻断 .-> J
```

### 8.2 命令契约

| 命令 | 作用 | 失败即阻断 |
|---|---|---|
| `pnpm manifests:check` | 清单 JSON Schema + 语义规则（MF 错误码） | 是 |
| `pnpm catalog:check` | URL 策略、资产存在性、策展数据引用、id 全局唯一 | 是 |
| `pnpm gen` | 生成注册表、搜索索引、loader/handler 映射、复制资产 | 是 |
| `pnpm gen:check` | `pnpm gen` 后 `git diff --exit-code` | 是 |
| `pnpm lint` | ESLint（导入分区、禁用 API、外链封装）+ stylelint | 是 |
| `pnpm typecheck` | TypeScript 全量检查 | 是 |
| `pnpm test` | 单元测试 + 契约测试（清单与文件系统一致性） | 是 |
| `pnpm build` | Next.js 生产构建 | 是 |
| `pnpm budget` | 校验 `native` 工具 chunk 与资源预算 | 是 |
| `pnpm test:e2e` | 三种形态的详情页/启动/下载冒烟 + axe | 是 |
| `pnpm links:check` | 外链 HEAD、下载 URL 可达性、重定向域名变化 | 否（定时任务告警） |
| `pnpm verify` | 以上阻断项的总入口 | 是 |
| `pnpm desktop:build` | 静态导出 + PyInstaller 单文件 exe（`scripts/build-desktop.ps1`） | 否（发布时执行） |

Vercel 构建执行 `manifests:check → catalog:check → gen → build` 的快速路径；完整 `verify` 在 GitHub Actions 并行执行。两边必须调用同一脚本，禁止在 Vercel 配置里另写一套。

> 当前实现状态（v0.5）：`manifests:check`（Schema + 语义）、`catalog:check`（策展引用/结构）、`downloads:check`（制品格式）、`gen` / `gen:check`（含 `src/generated/tool-worker-loaders.ts`）、`typecheck`、`test`、`build`、`verify` 已落地，生成器用 Ajv 校验 `public/schemas/*.schema.json`；`wasm` 运行时（Worker + 超时/取消）已接入，示例见 `tools/word-count`。`api` 运行时与 `/api/t/[id]` 代理尚未落地：它需要 server 部署形态，与桌面静态导出互斥，待部署决策（见 §14 风险/待办）。`lint`、`budget`、`test:e2e`、`links:check` 仍是后续目标。公共站点已部署在 https://vibetools-liard.vercel.app（Vercel Services：Next 前端 + FastAPI 控制面；`/api/v1/*`、`/health` 公开）。

### 8.3 生成物

| 生成物 | 内容 | 消费者 |
|---|---|---|
| `tools.manifest.json` | 平台注册表（三种形态、信任、下载制品） | Shell、CI、外部工具、AI Agent |
| `src/generated/registry.ts` | 带类型的注册表 | Shell、测试 |
| `src/generated/search-index.json` | 轻量搜索索引（可选，待实现） | 客户端搜索 |
| `src/generated/tool-loaders.tsx` | `native`：`id → dynamic(import(...))` | ToolHost |
| `server/data/registry.json` | 与 `src/generated/registry.json` 字节一致的副本；随 FastAPI 服务打包 | 控制面 API |
| `src/generated/tool-worker-loaders.ts` | `native wasm`：`id → 懒加载 worker` | Worker 运行时 |
| `src/generated/tool-handlers.ts` | `native api`：`id → () => import(handler)`（api 运行时待实现） | API 代理 |
| `public/generated/tools/<id>/…` | 图标、预览图、截图 | 详情页、OG image |

生成规则：按 `id` 升序、LF 换行、两空格缩进、无时间戳、无绝对路径。**同一输入必须产出字节级相同的输出。**

### 8.4 确定性

- 生成脚本只读取仓库内文件，不访问网络、不读环境变量（除 `PLATFORM_VERSION`）。
- 文件遍历顺序显式排序；哈希使用 SHA-256，输入为「路径 + 内容」的规范序列。
- 生成物入库；CI 用 `git diff --exit-code` 证明「清单与生成物一致」。
- 外链可达性、制品大小、远程哈希属于**运行时事实**，不得写入注册表作为构建输入（避免不可复现）。

---

## 9. 为什么这套架构能防止腐化

多形态目录的腐化向量比单一插件平台更多：

| 腐化向量 | 表现 | 机制 | 执行点 |
|---|---|---|---|
| **形态蔓延** | 每种工具加一套字段/页面/审核 | 一个 `kind` 枚举 + 条件必填 + 适配器 | Schema + 评审 |
| **代码耦合** | 工具互相 import、改 Shell、引依赖 | R1–R7、共享库白名单、导入分区 | ESLint + CODEOWNERS |
| **元数据漂移** | 页面能打开但注册表没有；字段各写各的 | 清单是唯一源，注册表生成，`gen:check` 阻断 | CI |
| **外链腐烂** | 网站下线、域名易主、短链跳转 | `/go` 确认页、域名展示、定时巡检、弃用流程 | 定时任务 + 人工 |
| **信任注水** | 作者自封“官方/已验证” | 信任只来自策展数据；作者清单无此字段 | R11 + 生成器 |
| **恶意制品** | EXE 被替换、校验和不更新 | SHA-256 + 大小 + 签名 + 扫描记录 + 举报下架 | 评审 + 定时复核 |
| **iframe 泛滥** | 到处嵌入、登录态泄漏、被拒绝后白屏 | 默认外链；embed 白名单 + sandbox + 兜底 | 策展 + e2e |
| **范围失控** | 目录变成万能导航站，质量下降 | 收录标准、分类上限、信任分级、定期清理 | 治理流程 |

三条底层原则：

1. **清单是宪法**：页面、注册表、搜索、SEO 都从清单生成；不允许“页面里另有真相”。
2. **能力要授予，不要声明**：`embed`、`verified`、`official` 都不是作者写字段就能得到，必须平台策展。
3. **高危动作默认关闭**：不自动下载、不自动执行、不默认 iframe、不静默跳转。

---

## 10. 安全、隐私与信任

### 10.1 威胁模型

| 形态 | 主要威胁 | 防线 |
|---|---|---|
| `native` | 恶意代码、越权读取、供应链投毒、密钥泄漏 | 同源评审、权限守卫、CSP、共享库白名单、构建扫描 |
| `web` | 钓鱼、域名冒充、短链跳转、嵌入页面窃取输入 | 离开确认、完整域名展示、https 强约束、embed 白名单、sandbox |
| `download` | 恶意 EXE、下载替换、伪造签名、仿冒官网 | SHA-256、大小、签名、发布者核验、扫描、信任分级、举报下架 |
| 平台自身 | 外链开放重定向、SSRF、XSS、缓存污染 | 注册表白名单、无用户输入拼 URL、sanitizer、`no-store` |

### 10.2 信任等级

| 等级 | 含义 | 授予条件 | UI |
|---|---|---|---|
| `official` | 平台核心团队维护 | 核心团队所有；代码/制品在平台控制下 | 「官方」徽标 |
| `verified` | 发布者身份与制品已核验 | 身份核验 + 校验和/签名核对 + 扫描记录 | 「已验证」徽标 |
| `community` | 社区提交，未完成核验 | 默认；通过基础评审 | 「社区」标记 + 风险提示 |

规则：

- 信任等级**只存在于** `catalog/curation/trust.json`，由维护者 PR 修改；作者清单中写 `trust` 直接判为非法字段。
- `native` 代码即使来自社区，也必须通过代码评审；「社区」标签描述的是发布者/制品核验状态，不是“代码没看过”。
- `download` 的 `verified` 不接受“作者自述”，必须有可复核的扫描/签名记录；记录格式与责任人写入 `docs/03`。
- GitHub 的 write/developer 权限只代表“可以提交”，不代表 `verified`/`official`；信任等级仍必须由维护者评审后写入策展文件。
- 信任等级可以降级；降级必须写理由。

### 10.3 外链安全（`web`）

- 只允许 `https://`；禁止 `http://`、`javascript:`、`data:`、用户信息（`user:pass@`）、IP 字面量、`localhost`。
- 禁止已知短链域名（bit.ly、t.co、tinyurl 等）；构建期维护名单，命中即失败。
- 确认页展示**完整目标域名**（含 punycode 原样），不隐藏、不美化；IDN 域名额外提示。
- 链接统一 `target="_blank" rel="noopener noreferrer"`；禁止 `window.opener` 回传。
- 外链 URL 只从注册表读取；页面不得用用户输入拼接跳转地址。
- `/go/:id` 只做确认与计数，不做 302 自动跳转；用户必须点击才会离开。

### 10.4 下载安全（`download`）

- 每个制品必须提供 `sha256` 与 `sizeBytes`；缺失即构建失败。
- GitHub Releases 资产必须使用 `https://github.com/<owner>/<repo>/releases/download/<tag>/<file>`；禁止 `releases/latest` 与 release 页面链接；tag 必须与 `artifactVersion` 对应（可忽略 `v` 前缀），便于哈希复核。
- 可选签名：Authenticode、Apple notarization、GPG、minisign；`verified` 级要求至少一种可核验签名或扫描记录。
- 下载确认弹窗展示：文件名、大小、版本、SHA-256、签名状态、目标域名、信任等级。
- **不自动下载**：必须用户点击确认；不预取、不预热连接、不用 `<a download>` 静默触发。
- 平台不代理二进制；若未来镜像，必须由平台重新计算哈希并与清单一致（v2）。
- 恶意举报 → 立即从注册表移除；保留 `/tools/<id>` 410 说明页；通知发布者；必要时公开说明。
- 禁止在清单中放入 `data:`、`file:`、内网地址、带凭据的 URL。

### 10.5 嵌入式 iframe（`web` + `embed`）

- 仅允许 `catalog/curation/embed-allowlist.json` 中的域名；清单里的 `mode: "embed"` 未命中白名单 → 构建失败。
- iframe 必须带 `sandbox`（默认 `allow-scripts allow-forms allow-popups allow-downloads`，是否加 `allow-same-origin` 由白名单逐域名决定）与 `referrerpolicy="no-referrer"`。
- CSP `frame-src` 只放白名单域名；`frame-ancestors` 平台自身保持 `none`。
- 不向 iframe 注入脚本、不传平台 token、不代登录；v1 不做 `postMessage` 桥。
- 始终展示「在新标签打开」；iframe 被 `X-Frame-Options` 拒绝时不得白屏。

### 10.6 隐私

- `native` 默认本地处理；`api` 必须在详情页明示“数据将发送到服务端”。
- 遥测只上报白名单事件与结构化字段（工具 id、形态、版本、耗时、错误码、尺寸分桶）；**禁止上报用户输入、输出、文件名、URL 内容**。
- `web` / `download` 只记录匿名启动/下载事件，不记录用户身份；不设置跨站跟踪参数。
- 日志保留期与脱敏规则由平台统一配置；工具不得自行落盘。

---

## 11. 可观测性、生命周期与治理

### 11.1 事件与指标

| 事件 | 用途 |
|---|---|
| `tool_view` | 详情页访问 |
| `tool_launch` | `native` 启动 / `web` 确认跳转 |
| `download_click` | `download` 确认下载（按 id、平台、架构、版本） |
| `external_exit` | 离开站点（目标域名） |
| `embed_blocked` | iframe 被拒绝/加载失败 |
| `tool_error` | `native` 运行错误（错误码） |
| `report` | 用户举报（恶意/失效/侵权） |

指标：启动/下载转化率、外链失效率、举报处理时长、`native` 错误率与预算使用率、信任分布。

### 11.2 生命周期

```text
提交 → 自动校验 → 人工评审 → 信任分级 → 发布
  → 定期巡检（外链/制品/举报）
  → 标记 deprecated（≥90 天）→ 移除
  → 恶意/侵权 → 立即下架（不受 90 天限制）
```

- `deprecated` 仅适用于“仍可用但不再推荐”；恶意、侵权、失效直接下架。
- 下架后保留 410 说明页，避免 404 造成死链；必要时登记重定向。
- 每季度清理长期无维护、失效、低质量的 `community` 条目；清理标准写入 `docs/03`。

### 11.3 提交与评审

- 仓库模型：`main` 为受保护分支；只有被授予 write/developer 权限的协作者可推送分支、上传 Release 资产、发起 PR；外部贡献者走 fork + PR。
- 所有变更必须 PR：`native` 至少 2 名评审者；`web` / `download` 至少 1 名 + 策展评审；CI `pnpm verify` 全绿才可合并。
- `download` 二进制通过 GitHub Releases 上传，不提交到 git；Release tag 与 `artifactVersion` 对齐；发布者在 Release 说明/清单中给出 SHA-256，评审复核。
- `catalog/curation/**` 由维护者通过 `CODEOWNERS` 独占；write 权限不等于 `trust` / `featured` / `embed` 授权。
- 作者不得自行设置 `trust`、`featured`、`embed`；策展数据由维护者单独 PR。
- 举报入口：详情页「举报」→ 表单/Issue 模板；恶意样本优先处理。

---

## 12. 关键决策记录（ADR）

| 编号 | 决策 | 理由 | 代价 |
|---|---|---|---|
| **ADR-001** | 单 Next.js 应用 + 根内容仓库，不用 monorepo | 目录产品复杂度在内容治理；Vercel 部署最简单 | 工具不能独立发版 |
| **ADR-002** | 清单是唯一事实源，注册表由构建生成 | 防止页面/注册表/搜索各有一套真相 | 每次变更要重新生成并提交 |
| **ADR-003** | `native` 保留 `client` / `wasm` / `api` 三种运行时 | 覆盖纯前端、重计算、服务端三类需求 | 三套契约与测试 |
| **ADR-004** | 工具零 `package.json`；共享库白名单 | 防依赖分裂与供应链失控，同时让 PDF 类工具可实现 | 新库需平台评审 |
| **ADR-005** | 生成物入库，`gen:check` 阻断漂移 | PR diff 可见、`git bisect` 有意义 | 提交体积略增 |
| **ADR-006** | `native` 单一 API 代理 `/api/t/[id]` | 无开放代理、统一限流/超时/鉴权 | 路由与函数有耦合 |
| **ADR-007** | 平台 semver 从 `1.0.0` 起，`native` 工具同样 semver | 契约可预期 | 早期升级成本 |
| **ADR-008** | 引入 `kind`：`native`/`web`/`download` | 覆盖长尾形态，避免重写所有工具 | 清单与页面分支变多 |
| **ADR-009** | `web` 默认外链；`embed` 仅白名单 | iframe 不可靠且有安全风险 | 部分工具体验不如嵌入 |
| **ADR-010** | `download` 制品走 GitHub Releases 或外部直链，git 仓库不存二进制 | GitHub Releases 支持授权上传与版本追溯，git/Vercel 不适合大文件 | 依赖 GitHub/外部托管稳定性 |
| **ADR-011** | 信任等级只由策展数据授予 | 防作者自封、防信任注水 | 维护者工作量 |
| **ADR-012** | 浏览器内不执行 EXE；不做应用商店运行时 | 技术边界与安全责任 | 无法满足“平台直接运行 EXE”的期待 |
| **ADR-013** | 提交 = GitHub 协作者权限 + PR 评审，不做公开自助上传 | 只允许被授权的人上传，控制上传面与供应链风险 | 收录依赖人工授权与评审 |
| **ADR-014** | 前端 Ant Design 6 + React 19；控制面用 Python 3.13 + FastAPI，与公共站点同仓双部署 | AntD 组件生态与中文场景成熟；FastAPI 负责桌面静态托管与只读目录 API，清单校验/注册表生成在 Node 构建链（Ajv + 生成器），公共站点保持静态、请求不依赖后端 | 两套语言与部署需同时纳入 CI |
| **ADR-015** | 桌面交付 = 静态导出 + 本机 FastAPI + pywebview 窗口，PyInstaller 打成单文件 exe | 用户需要一个可双击、前后端一体的 GUI；复用同一 Web 代码与目录契约，不另写客户端 | 体积约 18.6MB；依赖 Windows WebView2、打包在 Windows 上执行 |

---

## 13. 风险登记

| 风险 | 影响 | 缓解 |
|---|---|---|
| 外链大面积失效 | 目录质量下降 | 定时 `links:check`；失效标记；季度清理 |
| iframe 被目标站拒绝 | 嵌入白屏 | 默认外链；始终提供外开兜底；e2e 检测 |
| 恶意 EXE 通过 `community` 分发 | 用户中招、平台声誉受损 | 强警告、校验和、签名、扫描、举报下架；不承诺“安全” |
| 信任评审成为瓶颈 | 收录变慢 | 分级评审：`community` 快速通道，`verified` 深度评审 |
| Vercel 构建/带宽限制 | 大目录或大资产受限 | 二进制外链；图片压缩；生成物精简 |
| 法律/侵权（DMCA） | 下架请求、责任风险 | 举报与下架流程；保留记录；必要时法务介入 |
| 范围蔓延（评论、账号、镜像） | 偏离核心 | 非目标清单 + ADR 把关 |
| 作者伪造下载 URL/哈希 | 用户下载到错误文件 | 评审 + 定期复核 + 用户校验和展示 |

---

## 14. 演进路线与阶段性验收

### 14.1 路线

| 阶段 | 内容 | 出口标准 |
|---|---|---|
| **Phase 2** | Shell + `native` Hello World + 注册表/生成器 | 一个 `client` 工具跑通；`gen:check` 通过 |
| **Phase 3** | `web` + `download` 目录与详情页 | 三种形态各一个条目；外链确认、下载确认可用 |
| **Phase 4** | 搜索索引、分类、精选、链接巡检 | 搜索可用；失效链接有告警 |
| **Phase 5** | 评论/评分、镜像（评估）；公开自助提交门户不在路线内 | 需单独立项与 ADR |

### 14.2 Phase 2/3 验收（硬标准）

1. 新增一个 `native` 工具只改 `tools/<id>/`，不碰 `src/app`、根配置、锁文件。
2. 删除该工具后，构建、路由、注册表、搜索索引无残留。
3. `gen:check` 在干净克隆上通过；生成物与清单一致。
4. `web` 条目：`/go/:id` 展示完整域名；未确认不跳转；短链/`http`/IP 在构建期被拒。
5. `download` 条目：缺 `sha256`/`sizeBytes` 构建失败；确认弹窗展示校验和；平台无二进制代理请求。
6. `embed` 条目：未命中白名单构建失败；iframe 带 sandbox；外开兜底存在。
7. 信任等级只能来自策展文件；作者清单写 `trust` 构建失败。
8. `native` 预算、权限、错误码、可删除性验收与 0.1.0 一致。

---

## 15. 附录

### 15.1 禁止事项（MUST NOT）

1. 在 `src/app` 下手写工具路由。
2. 在 `native` 工具中 import 其他工具。
3. 新增第三方依赖（含 `devDependencies`），或绕过共享库白名单。
4. 修改根 `package.json`、`next.config.*`、`tsconfig.json`、`pnpm-lock.yaml` 等平台构建文件。
5. 引入全局 CSS、reset、字体或覆盖平台 token。
6. 直接使用 `fetch`、`localStorage`、`navigator.clipboard`、`document.body` 等宿主能力。
7. 在客户端持有或读取密钥。
8. 使用 `eval`、`new Function`、未经过平台 sanitizer 的 `dangerouslySetInnerHTML`。
9. 在清单中写入绝对文件路径、密钥、环境变量或任何可执行表达式。
10. 绕过权限声明发起网络请求。
11. 注册未清理的全局监听器、定时器或未终止的 Worker。
12. 修改任何生成物（`tools.manifest.json`、`src/generated/**`、`public/generated/**`）。
13. 在 `catalog/` 中放可执行代码；在页面中硬编码外部 URL。
14. 自动下载、自动执行、静默安装、代下二进制。
15. 作者自行声明 `trust`、`featured` 或 `embed` 白名单。
16. 未经确认页直接跳转外部网站，或隐藏最终域名。

### 15.2 术语表

| 术语 | 含义 |
|---|---|
| Shell | 平台外壳：路由、布局、设计系统、目录与详情页 |
| Tool | 目录中的一个工具条目，有唯一 `id` |
| kind | `native` / `web` / `download` |
| Manifest | 作者维护的清单，声明身份、形态、展示与交付信息 |
| Registry | 由清单与策展数据生成的只读目录 |
| Curation | 信任、精选、嵌入白名单等平台维护数据 |
| Trust level | `official` / `verified` / `community` |
| Artifact | `download` 下的一个平台/架构安装包 |
| Embed | 白名单域名下的沙箱 iframe |
| Launch | 打开 `native` 工具或跳转 `web` 网站 |
| Drift | 生成物与清单源不一致 |

### 15.3 变更记录

| 版本 | 日期 | 变更 |
|---|---|---|
| 0.1.0 | 2026-12-12 | 首版：仅支持仓库内 `native` 插件 |
| 0.2.0 | 2026-12-12 | 破坏性修订：引入 `native`/`web`/`download` 三形态、信任分级、外链确认、下载完整性、策展数据与多形态验收；提交=GitHub 协作者 + PR，EXE 走 GitHub Releases/外链 |
| 0.2.1 | 2026-12-12 | 桌面模式：`VIBETOOLS_DESKTOP=1` 静态导出、FastAPI 托管前端与 API、pywebview 窗口、`scripts/build-desktop.ps1` 产出单文件 exe |
| 0.2.2 | 2026-12-12 | 平台 UX：新增 `/standards` 收录标准页、页脚、相关工具、URL 同步筛选（搜索/形态/分类/排序）、移动端导航、`sitemap.xml`/`robots.txt` 与工具页 JSON-LD |
| 0.2.3 | 2026-12-12 | 补全 `/tools` 全部工具页、`/categories` 分类索引与 `/categories/[slug]` 分类页；导航/页脚/sitemap 接入 |
| 0.2.4 | 2026-12-12 | 目录标签筛选与详情标签跳转；新增 JSON 格式化、Base64 编解码两个浏览器内示例 |
| 0.2.5 | 2026-12-12 | 最近浏览（localStorage），首页展示最近 3 个工具 |
| 0.2.6 | 2026-12-22 | 新增浏览器内工具 `json-parameter-builder`：表单化增删/切换字段类型、嵌套对象与数组、折叠、实时 JSON 预览与复制、JSON 源码双向应用；补充模型单元测试与工具页截图 |
| 0.2.7 | 2026-12-22 | JSON 参数构建器扩展为 16 种字段控件（单行/多行文本、下拉单选、单选按钮、日期、颜色、数字、滑块、开关、按钮开关、下拉多选、复选组、标签输入、数组、对象、null），选项可编辑；表单样式改为堆叠卡片并更新工具截图 |
| 0.2.8 | 2026-12-22 | JSON 参数构建器：对象与数组可继续添加任意子项（数字、开关、下拉多选、对象、数组、空值等）并支持多层嵌套；数组转对象时自动分配唯一键；示例 ServerName 改为中性的「示例服务器」，同步更新截图 |
| 0.2.9 | 2026-12-22 | 参考 React JSON Schema Form Builder、JSON Forms、SurveyJS 与 Alibaba Designable 的编辑器能力，JSON 参数构建器新增 22 种字段控件（密码、邮箱、网址、时间、日期时间、步进数字）、60 步撤销/重做与 Ctrl+Z/Y/S 快捷键、字段与数组项拖拽排序、菜单上下移动/复制子树、场景模板、下载 JSON；竞品调研与接入说明见 `docs/proposals/json-parameter-builder/competitive-notes.md` |
