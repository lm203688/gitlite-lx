# RegexForge — 阶段 2（MVP+定价）与阶段 4（材料）自查表

> 自查日期：2026-12-01 · 自查人：工程师 · 依据：`vscode-ext-mvp-checklist` skill

## A. 阶段 2 · MVP 范围与定价

| 项 | 内容 |
|---|---|
| 产品形态 | VS Code 扩展（LxStudio 发行，零依赖） |
| 核心功能 | 零-key 本地 playground：正则+flags+测试文本 → 实时匹配/分组/命名捕获/替换预览；错误提示（无效正则 + 灾难性回溯警示） |
| 辅助功能 | 口味转换（JS→Python/Go/Rust，命名组/flags 映射） |
| Pro 功能 | AI 解释 / 生成（用户自带 key，OpenAI/Claude/Gemini 兼容 + 自定义 baseURL） |
| MCP server | 本地 stdio，暴露 test_regex / match_regex / explain_regex / generate_regex |
| 免费层 | Playground + 口味转换 + MCP test/match（无 key 可用） |
| Pro 定价 | $9 一次性买断（Paddle 结账 + 自建 license Worker 校验，license 前缀 `rg-`） |
| 里程碑 | Phase 1 = 本包 |

## B. 阶段 4 · 商店材料清单

| 材料 | 文件 | 状态 |
|---|---|---|
| 扩展主代码 | extension.js + lib/ + mcp/ | ✅ node --check 全过 |
| package.json | package.json | ✅ JSON 有效；命令/设置/快捷键注册完整 |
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
- Free/Pro 表与代码一致：playground/flavor/MCP(test, match) 无门控（Free）；AI explain/generate 有 `ensureAIReady` gate（extension.js）。
- 激活成功消息仅提已实现功能（"AI explain/generate unlocked"），未承诺未实现项。
- 无空壳 Pro。
- **已知限制**：MCP `explain_regex`/`generate_regex` 为独立进程，无法读取 VS Code Pro 状态；以「调用者需传自己的 API key」为门槛，工具描述已注明需 Pro + 自己 key。非空壳，属 AI-agent 入口的合理降级。

### 2. 文档与代码对齐 — ✅
- README / STORE_DESCRIPTION 的 Free/Pro 列与代码行为一致。
- 欢迎页、激活消息提及的功能均已实现。

### 3. 法律合规条款 — ✅
- refund.html：EU 2011/83 Art.11 撤销权放弃（Section 2/3）齐全。
- extension.js `activatePro`：激活前弹模态确认「I confirm that I understand that by activating my license I lose my 14-day withdrawal right under EU Directive 2011/83/EU Article 11.」。
- privacy-policy.html：披露 license key 存 Cloudflare KV（§2/§3）；第三方措辞限定（Paddle/CF Worker/AI provider），无绝对化否认。
- terms.html：全英文零 CJK；正式邮箱 legal@lxstudio.dev / privacy@lxstudio.dev；激活为「已使用」触发点。

### 4. 命令与设置注册 — ✅
- contributes.commands 覆盖全部 registerCommand（6 个）：openPlayground/aiExplain/aiGenerate/upgradeToPro/activatePro/writeMcpConfig。
- settings 字段（verifyEndpoint/buyoutLink/aiProvider/aiApiKey/aiBaseUrl）与 `readCfg()` 读取 key 完全一致；aiApiKey description 注明「Stored locally only — never transmitted to us」。
- 快捷键 Ctrl+Alt+R = openPlayground，与 README 一致。

### 5. 占位符与凭证 — ✅
- buyoutLink priceId 为占位 `pri_placeholder_regexforge`，package.json description 与 extension.js 均以 `// PLACEHOLDER - replace before launch` 标注。
- verifyEndpoint 用线上账号 `snapmark-license.463102527.workers.dev`。

### 6. 校验 — ✅
- node --check 全部 JS exit 0（extension.js / lib/regex.js / lib/ai.js / mcp/server.js）。
- package.json JSON 解析通过。
- **Node UTF-8 CJK 扫描全文件 0 hits**（此前 PowerShell Select-String 因 GBK 误读 `──`/`→`/`⚠` 报假阳性，已用 Node 复核确认；extension.js 已重写为纯 ASCII 注释 + HTML 实体规避非 ASCII 符号）。
- 无硬编码密钥；无 eval/new Function；无 <all_urls> host permission（未声明 host permissions）。
- 功能实测：regex.js 匹配 2 组正确（555-1234/555-9876）、无效正则捕获错误、灾难性回溯检测（(a+)+ 命中 / \d+ 安全）、口味转换（Python/Go 命名组 → (?P<year>...)）；MCP 握手（initialize/tools/list）+ test_regex 工具执行通过。

## D. 需用户/Chief 处理清单

| # | 事项 | 类型 | 说明 |
|---|---|---|---|
| 1 | vsce package 打包 | 联网操作 | 本机无 vsce 缓存 + 网络受限（ENOTCACHED）。命令：`npx @vscode/vsce package`（可联网环境） |
| 2 | Paddle 建价（$9 Pro） | 凭证 | 替换 buyoutLink priceId |
| 3 | license Worker 加 rg 分支 | 部署 | 复用 snapmark-license Worker，加 `rg:` prefix + `{product:'rg', name:'lifetime', price: envPlan('PLAN_REGEXFORGE_LIFETIME_PRICE')}` |
| 4 | 商标核查 RegexForge | 审核 | USPTO/WIPO（未核，建议正式检索确认） |
| 5 | VS Code 市场 OIDC 发布 | 凭证 | LxStudio 市场账号（发行人员） |
