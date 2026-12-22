# 启动参数 · 自定义表单方案（JSON 参数构建器）

> 交互原型：直接打开 [index.html](./index.html)（单文件，无依赖，可离线运行）。  
> 截图：[主视图](./screenshot-main.png) · [JSON 源码模式](./screenshot-json-source.png)

## 你说的"自定义表单"是什么

Element UI / Element Plus 生态里通常称为 **自定义表单 / form-generator**：用一份"字段配置"（每个字段有组件类型、标签、属性、校验规则）驱动渲染出真正的表单控件，用户看到的是输入框、选择器、开关，而不是直接面对 JSON。

同思路的成熟方案还有 Formily（阿里）、React JSON Schema Form、Ant Design ProForm、Retool / Appsmith 的 key-value 参数编辑器。核心都是：**把结构化数据交给表单控件来编辑**。

## 本方案：左边填表，右边实时长出原生 JSON

![主视图](./screenshot-main.png)

具体做法：

- **每个字段是一张卡片**：参数名 / 类型 / 值 / 删除四列；同类型用同一套颜色和图标，扫一眼就能分清是文本、数字还是对象。
- **类型**：字符串、数字、布尔、对象、数组、null。类型徽标带图标（`T`、`#`、`◐`、`{ }`、`[ ]`、`∅`），切换类型时自动变成对应控件：文本输入、数字输入、开关等。
- **对象 / 数组**可以折叠、嵌套：对象加子字段，数组加元素；嵌套区域用浅蓝底和左侧层级线区分，里面仍是独立卡片。
- **添加区域**用虚线框包住，主按钮「＋ 添加参数」之外，常用类型可以一键快捷添加。
- **右侧原生 JSON** 随每次输入实时更新：语法高亮、行号、字符统计、一键复制。
- **JSON 源码模式**：高级用户可以直接粘贴原生 JSON，点"解析并应用到表单"回到结构化表单（双向）。

![JSON 源码模式](./screenshot-json-source.png)

## 两种落地形态，怎么选

| 形态 | 适合场景 | 用户体验 |
| --- | --- | --- |
| **Schema 驱动表单** | 启动参数的键是固定的，比如就是 `package_version`、`ServerName` | 可显示中文标签「游戏版本」「服务器名称」、默认值、必填、校验，最简洁 |
| **通用键值构建器（本原型）** | 不同用例 / 不同游戏 / 不同设备参数键都不一样 | 任意 JSON 都能表单化，键名可自由输入 |
| **混合（推荐）** | 已知常用参数 + 允许追加自定义字段 | 常用字段用 Schema 模板渲染成普通表单控件，其余放进「自定义参数」区，JSON 源码模式兜底 |

如果在这里的「启动参数」里固定就是截图中的两个字段，**Schema 表单会更短更直观**：直接显示「游戏版本」和「服务器名称」两个输入框，其余参数折叠到高级区。如果每次任务的参数都不同，本原型的通用键值构建器更合适。

## 落地到 Element Plus / Vue 的建议

- 数据模型用节点树：`{ id, key, type, value, children?, collapsed? }`，配 `toPlain()` / `fromPlain()` 做 JSON 转换。
- 递归组件 `ParamField`：
  - 文本 / 数字：`el-input`、`el-input-number`
  - 类型选择：`el-select`
  - 布尔：`el-switch`
  - 删/加/折叠：`el-button` + `el-collapse-transition`
  - 右侧预览：`pre` + Prism / shiki 高亮，`el-scrollbar` 滚动
- 校验：key 非空、同级唯一、数字合法；空对象 / 空数组可直接提交。
- 原型的交互与样式与具体框架无关，逻辑可以直接照搬到 Vue 组件；使用 Ant Design（比如 VibeTools 当前的 AntD 6）则对应 `Input` / `Select` / `Switch` / `Button` / `Collapse`。

## 原型里可以试的操作

1. 修改 `package_version` 或 `ServerName`，右侧 JSON 实时同步。
2. 点「＋ 添加参数」或快捷类型按钮，再切换类型（例如把新字段改成"布尔"并用开关）。
3. 在 `launch` 对象下方点「＋ 添加字段」，做一个嵌套参数（例如数字 `retry: 3`）。
4. 切到「JSON 源码」，粘贴任意合法 JSON，点击「解析并应用到表单」。
5. 点「复制」复制当前 JSON；折叠/展开对象查看层级。

> 说明：这是用于评审的独立交互原型，不接入 VibeTools 站点构建；确认方案后再按目标项目（Vue + Element Plus 或 Ant Design）实现正式组件。
