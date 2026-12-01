# ConflictMate — 阶段 2（MVP+定价）与阶段 4（材料）自查表

> 自查日期：2026-12-01 · 自查人：工程师 · 依据：`vscode-ext-mvp-checklist` skill

## A. 阶段 2 · MVP 范围与定价

| 项 | 内容 |
|---|---|
| 产品形态 | VS Code 扩展（LxStudio 发行，零依赖） |
| 核心功能 | 冲突检测（Git 标记解析）+ 结构化视图 + 一键 ours/theirs/both（免费） |
| Pro 功能 | AI 建议/解释（用户自带 key，OpenAI/Claude/Gemini 兼容 + 自定义 baseURL） |
| MCP server | 本地 stdio，暴露 list_conflicts / read_conflict / suggest_resolution / apply_resolution |
| 免费层 | 冲突检测 + 基础解决 + MCP 读/列/应用（无 key 可用） |
| Pro 定价 | $9 一次性买断（Paddle 结账 + 自建 license Worker 校验） |
| 里程碑 | Phase 1 = 本包（2 周窗口）；Phase 2 不适用（无后续拆分） |

## B. 阶段 4 · 商店材料清单

| 材料 | 文件 | 状态 |
|---|---|---|
| 扩展主代码 | extension.js + lib/ + mcp/ | ✅ node --check 全过 |
| package.json | package.json | ✅ JSON 有效；命令/设置/菜单/快捷键注册完整 |
| 商店描述 | materials/STORE_DESCRIPTION.md | ✅ 英文；对比表 + 3 事实 + FAQ |
| 截图 ×3 | assets/screenshots/*.png（1920×1080） | ✅ PIL 生成（确定性 mockup） |
| 图标 | icon.png（256×256） | ✅ PIL 生成 |
| README | README.md | ✅ 英文；Free/Pro 表与代码一致 |
| CHANGELOG | CHANGELOG.md | ✅ 英文 |
| LICENSE | LICENSE.md | ✅ MIT（Copyright 2026 LxStudio） |
| 隐私政策 | privacy-policy.html | ✅ 英文；披露 Paddle/CF Worker/AI provider；零上传 |
| 退款政策 | refund.html | ✅ EU 2011/83 Art.11 撤销权放弃条款 |
| 条款 | terms.html | ✅ 英文；AI 使用 + 责任限制 |
| 截图指南 | materials/screenshot-guide.md | ✅ |
| 自查表 | materials/CHECKLIST.md | ✅ 本文件 |

## C. MVP checklist 逐项核对（vscode-ext-mvp-checklist）

### 1. 功能门控一致性 — ✅
- Free/Pro 表与代码一致：detection/ours/theirs/both/MCP(列/读/应用) 无门控（Free）；AI 建议/解释有 `isPro` gate（extension.js `aiCommand`）。
- 激活成功消息仅提已实现功能（"AI suggestions unlocked"），未承诺未实现项。
- 无空壳 Pro；无数量限额（冲突检测不限，无需拦截）。
- **已知限制**：MCP `suggest_resolution` 为独立进程，无法读取 VS Code Pro 状态；其以「调用者需传自己的 API key」为门槛，工具描述已注明需 Pro + 自己 key。非空壳，属 AI-agent 入口的合理降级。

### 2. 文档与代码对齐 — ✅
- README / STORE_DESCRIPTION 的 Free/Pro 列与代码行为一致。
- 欢迎页、激活消息提及的功能均已实现。

### 3. 法律合规条款 — ✅
- refund.html：EU 2011/83 Art.11 撤销权放弃（Section 2/3）齐全。
- extension.js `activatePro`：激活前弹模态确认「I confirm that I understand that by activating my license I lose my 14-day withdrawal right under EU Directive 2011/83/EU Article 11.」（2026-12-01 补）。
- privacy-policy.html：披露 license key 存 Cloudflare KV（§2/§3）；第三方措辞限定（Paddle/CF Worker/AI provider），无绝对化否认。
- terms.html：全英文零 CJK；正式邮箱 legal@lxstudio.dev / privacy@lxstudio.dev；激活为「已使用」触发点。

### 4. 命令与设置注册 — ✅（2026-12-01 快捷键修复后复核）
- contributes.commands 覆盖全部 registerCommand（10 个）：detect/reveal/takeOurs/takeTheirs/takeBoth/aiSuggest/explainConflict/upgradeToPro/activatePro/writeMcpConfig。
- settings 字段（verifyEndpoint/buyoutLink/aiProvider/aiApiKey/aiBaseUrl）与 `readCfg()` 读取 key 完全一致；aiApiKey description 注明「Stored locally only — never transmitted to us」。
- 快捷键（Ctrl+Alt+C / 1 / 2 / 3）与 README 表一致。

#### E3 必改 #1 修复记录（体验官门禁）
- **问题**：Ctrl+Alt+1/2/3 在①冲突树焦点（`when: editorFocus` 不触发）②编辑器无参触发（block undefined）两场景失效。
- **修复（方案一）**：
  - `ConflictTreeProvider` 增加 `lastSelected`；`activate` 用 `createTreeView` + `onDidChangeSelection` 记录最后选中的冲突块（从 `TreeItem.command.arguments` 读取 uri+block）。
  - 新增 `getTargetConflict(treeProvider)`：优先 lastSelected → 否则编辑器光标所在冲突行（`parseConflicts` 行范围匹配）→ 否则 null。
  - 新增 `takeStrategy`；`takeOurs/takeTheirs/takeBoth` 命令改为兼容双入口（menu 传参走 applyStrategy；快捷键无参走 takeStrategy，无目标时提示「select a conflict first」）。
  - `package.json` keybindings `when` 改为 `editorFocus || view == conflictmate-conflicts`（树焦点可触发）。
  - README 快捷键表补说明：作用于「选中的块」或「光标所在冲突行」。
- **验证**：node --check extension.js exit 0；package.json JSON 有效；用户可见文件 CJK 0；光标行匹配逻辑实测（块内命中、边界命中）；`getTargetConflict` 优先级（lastSelected→cursor）与体验官方案一致。
- **结论**：两失效场景已覆盖（树焦点用 lastSelected；编辑器用光标），无参触发不再静默抛错（有目标执行、无目标提示）。

### 5. 占位符与凭证 — ✅
- buyoutLink priceId 为占位 `pri_placeholder_conflictmate`，package.json description 与 extension.js 均以 `// PLACEHOLDER - replace before launch` 标注。
- verifyEndpoint 用线上账号 `snapmark-license.463102527.workers.dev`（463102527 为产品 Worker 账号，正确）。

### 6. 校验 — ✅
- node --check 全部 JS exit 0（extension.js / lib/conflict.js / lib/ai.js / mcp/server.js）。
- package.json JSON 解析通过。
- CJK 扫描文本文件 0 hits（全英文；代码注释亦英文）。
- 无硬编码密钥；无 eval/new Function；无 <all_urls> host permission（未声明 host permissions）。
- 功能实测：冲突解析 2 块正确提取 ours/theirs；applyResolutions 正确应用；MCP 握手（initialize/tools/list）与工具执行（list_conflicts/apply_resolution）通过。

## D. 需用户/Chief 处理清单

| # | 事项 | 类型 | 说明 |
|---|---|---|---|
| 1 | vsce package 打包 | 联网操作 | 本机无 vsce 缓存 + 网络受限（ENOTCACHED）。命令：`npx @vscode/vsce package`（可联网环境） |
| 2 | Paddle 建价（$9 Pro） | 凭证 | 替换 buyoutLink priceId |
| 3 | license Worker 加 cm 分支 | 部署 | 复用 snapmark-license Worker，需加 `cm:` prefix + `{product:'cm', name:'lifetime', price: envPlan('PLAN_CONFLICTMATE_LIFETIME_PRICE')}` |
| 4 | 商标核查 ConflictMate | 审核 | USPTO/WIPO（未核，建议正式检索确认） |
| 5 | VS Code 市场 OIDC 发布 | 凭证 | LxStudio 市场账号（发行人员） |
