# JSON 参数构建器 · 竞品调研与接入记录

> 日期：2026-12-22

## 看了哪些实现

- [React JSON Schema Form Builder](https://react-json-schema-form-builder.readthedocs.io/en/v1.2.0/Background/)：卡片化字段，有 Object Name / Display Name / Description、Input Type、必填；支持时间、密码、长文本、整数、浮点、数组等输入类型；卡片与 Section 可以拖拽或用箭头重新排序；通过 modal 设置长度、正则等约束；支持依赖显隐与 `$ref` 定义复用。
- [JSON Forms](https://jsonforms.io/)：JSON Schema + UI Schema 驱动，数据绑定、输入校验、基于规则的显隐、布局与自定义 widget 分离。
- [SurveyJS JSON Form Builder](https://surveyjs.io/json-form-builder)：拖拽式工具箱 + 设计画布 + 属性面板；JSON 配置可以描述字段、布局、校验、计算与条件逻辑。
- [Alibaba Designable](https://github.com/alibaba/designable)：强调平滑拖拽、低代码/无代码与可扩展性。

另外用搜索结果补充了 JSON 编辑器类产品的常见能力：撤销/重做、快捷键、模板、导入导出、复制与重排。不同产品的目标不一样：RJSF / JSON Forms / SurveyJS 是「设计一份可填写的表单定义」，本工具是「直接编辑并产出一份启动参数 JSON」。所以本轮只接入能直接改善 JSON 参数编辑体验的能力，不把表单发布、答卷收集、字段显隐规则等 schema-form 语义塞进参数值里。

## 本轮接入（0.2.9）

| 能力 | 竞品参考 | 本项目 |
| --- | --- | --- |
| 更丰富的原生控件 | RJSF 的 Password / Time / Integer / Number 等 Input Type | 22 种控件：新增密码、邮箱、网址、时间、日期时间、步进数字 |
| 任意层级对象 / 数组 | RJSF 的 Array + Section、JSON Forms 的嵌套布局 | 对象、数组都可继续加任意子项，支持混合类型数组；数组项可切换成任意控件 |
| 排序 | RJSF 卡片拖拽/箭头排序，Designable 拖拽 | 字段与数组项支持拖拽排序（桌面端），"更多"菜单提供上移 / 下移；移动端隐藏拖拽手柄，用菜单排序 |
| 撤销 / 重做 | JSON 编辑器类产品常见能力 | 60 步历史；工具栏按钮 + `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` |
| 复制 | form builder 常见的字段复制 | "更多"菜单的"复制一份"，复制整棵子树并生成新的唯一键与节点 id |
| 模板 | 表单构建器普遍提供模板入口 | 启动参数、服务器配置、界面偏好、空白表单 |
| 导出 | 导入导出 JSON | 已有 JSON 源码双向应用与复制到剪贴板；新增下载 `.json` 文件、`Ctrl+S` 复制 |
| 选项编辑 / 下拉多选 / 复选组 / 标签 / 滑块 / 开关 / 按钮开关 | 各类表单控件参考 | 前几轮已接入，本轮保持 |
| 校验与防错 | JSON Forms 的输入校验 | JSON 源码解析报错、重复键提示、数组转对象时自动补唯一键、日期时间格式校验 |

## 暂不在对象模型里的 schema 能力

- **Display Name / Description / Required / 自定义正则**：这些是给「填表人」看的规则；当前输出是具体的参数值，不生成表单 schema。把它们写进参数 JSON 会污染真正要启动游戏的配置。
- **条件显隐 / 多步骤 / 提交收集**：属于表单运行时行为，不是参数值编辑器的职责。

## 后续可迭代

- 本地草稿自动保存与恢复（避免误关页面）
- 字段说明 / 备注等仅用于编辑器的元数据
- 文件导入、字段搜索定位
- 可选的内置校验规则（仅提示、不改写参数值）

回归验证：`pnpm gen:check`、`pnpm typecheck`、`pnpm test`、`pnpm build`；模型测试覆盖控件映射、转换、排序、复制、模板，CDP E2E 覆盖历史、菜单、拖拽与移动端行为。
