# 22: 光标定位的搜索编辑与补全（任意行 / 任意 token）

**What to build:** 搜索框的补全与工具栏三个编辑（`complete` / `fieldOp` / `toggleExclude`）都改为以光标所在 token（目标 token）为准：任意行、任意 token 都能编辑；光标在 token 中间时按值的已输入前缀过滤，点选替换整个值；选区只用于定位，必须完整落在单 token 内，否则补全隐藏、按钮不误改。改写只替换目标片段，其余文本逐字保留（多余空格、行尾空白、其他行不动），光标按规则恢复。无目标时 `fieldOp` 在光标处插入前缀、`toggleExclude` 不动作。候选行随文档级 `selectionchange`、`input` 与程序改写刷新；点候选/按钮保持 textarea 焦点与光标（iOS 失焦时用 blur 快照恢复）。查询语法、匹配语义、词库来源与排序规则不变。

**Blocked by:** 无（可立即开始）

**Status:** resolved——`npm run check`（179 tests）、`node scripts/verify-quick-input.mjs`（63 项，ALL PASS）与 `node scripts/perf-search-10k.mjs`（ALL PASS）均通过；iPhone 14 / iOS 16.1.1 真机实测（2026-11-30）通过

- [x] `search-text` seam：新增选区解析与目标 token 定位（同行、空白分隔、词首/词尾、`!`/前缀/空值、空白无目标、跨 token/跨行选区无目标）
- [x] `completions(text, selection, vocabulary)`：按「值起点→光标」匹配；沿用票 20 的词库分工、大小写不敏感、半/全角冒号、排除完全相等、上限 8
- [x] `editSearchText(text, edit, selection) → { text, selection }`：`complete` 替换整个值、`fieldOp` 加/换前缀、`toggleExclude` 加/去 `!`；偏移量拼接、逐字保真；光标落点规则（值内保偏移，`!`/前缀内落到新前缀之后）；无操作时原样返回选区
- [x] `main.ts`：读/写 `selectionStart`/`selectionEnd`；`input` + 文档级 `selectionchange`（`requestAnimationFrame` 延后读取、`selectionKey` 去重、过滤 `activeElement`）+ `compositionstart/end`；失焦隐藏候选
- [x] 候选 chip / 工具栏按钮：`mousedown` `preventDefault`（不用 `pointerdown`，避免 WebKit 取消 click）+ `blur` 快照 + 延后恢复焦点与选区
- [x] `search-text` 现有测试迁移为显式选区，补齐新矩阵（中间/词首/上一行/空白/跨 token/跨行/越界、文本保真、三种编辑光标）
- [x] 扩展 `scripts/verify-quick-input.mjs`：光标定位换词/隐藏、任意行、空白、跨 token 选区、点选后文本与光标、按钮改光标处 token
- [x] `npm run check` 通过
- [x] 本地 CDP 人工验证覆盖各光标位置与点选/按钮场景
- [x] iPhone 14 / iOS 16.1.1 真机验收——2026-11-30 用户实测通过（点按换词、一次点按双 `selectionchange` 不闪回、键盘与光标保持、IME 组合期间不打断）
- [x] 文档：`spec.md` v1.2 追加段、`draft.md` 票号、`GLOSSARY.md`「目标 token」

## 实现说明

- **`src/lib/search-text.ts`**：新增 `TextSelection` / `EditedText`；私有 `lineBoundsAt`（光标所在行）、`findTargetToken`（`\S+` 同行 token，`tokenStart <= caret <= tokenEnd`；非空选区须完整落在同一 token）、`normalizeSelection`（夹到文本长度）。`completions(text, selection, vocab)` 取目标 token 值的「值起点→光标」文本作前缀；`editSearchText(text, edit, selection)` 用切片拼接只替换目标片段（值 / 前缀 / `!`），并按值内偏移或新前缀之后恢复光标。无目标且折叠光标时 `fieldOp` 原地插入；跨 token/跨行选区、空白处 `toggleExclude` 与 `complete` 不动作并原样返回选区。
- **`src/main.ts`**：`savedSelection` 在 `blur` 快照，`currentSelection()` 聚焦时读 textarea、失焦时用快照；`applyEdit` + `placeCaret` 写值、恢复焦点/光标，并在下一帧重写一次（iOS 延后恢复）后刷新候选。文档级 `selectionchange` 用 `requestAnimationFrame` 合并、`selectionKey` 去重；`compositionstart/end` 期间跳过；失焦隐藏候选。工具栏与候选容器在 `mousedown` 上 `preventDefault`。最近搜索保持原逻辑（只赋值 + focus）。
- **`scripts/verify-quick-input.mjs`**：抽出 `withSelection` / `moveCaret`，新增 13 项断言：光标在 token 中间/上一行、空白隐藏、跨 token 选区隐藏、纯点按移动光标换词/隐藏、工具栏改光标处 token 与所在行、空白处插入、保留前后空白、跨 token 选区不误改、点选替换整个值。
- **`scripts/perf-search-10k.mjs`**：逐字输入模拟补上 `focus()` 与 `setSelectionRange(末尾)`，否则光标感知的候选会按快照 0/0 取空前缀，测量不再代表真实输入。
- **未触碰**：查询语法与匹配语义、词库来源/排序、候选上限、排序/随机重滚、最近搜索、地址前缀替换、存储、`sw.js` / 构建脚本 / 缓存管线。

## 验证记录（2026-11-29）

| 检查 | 结果 |
| --- | --- |
| `npm run check` | tsc 无错 + 179 个测试全绿（`search-text.test.ts` 91 个） |
| `node scripts/verify-quick-input.mjs` | ALL PASS，63 项；新增 13 项光标定位断言；390px 工具栏仍两行、无横向溢出 |
| `node scripts/perf-search-10k.mjs` | 1 万条：输入「v」21.8ms、「vu」16.9ms、「vue」16.7ms；加载更多 12.7ms；契约检查全 PASS |
| 本地 CDP（Vite dev，390×844，`scripts/fixtures/ui-quick-input.txt`） | 光标中间/上一行/空白/跨 token 选区、点选与按钮改写、光标恢复均通过 |
| iPhone 14 / iOS 16.1.1 真机 | 2026-11-30 用户实测通过：点按移动光标后候选换词；一次点按双 `selectionchange` 不闪回；点 chip/按钮后软键盘与光标保持；IME 组合期间不打断 |

Review 后收口：无操作时保留用户的选区（不折叠）；`selectionKey` 抽出并复用于去重；验证脚本的重复 setup 抽成 `withSelection` / `moveCaret`；最近搜索恢复原逻辑；`normalizeSelection` 只夹取、不处理未定义的反向选区；perf 脚本补上真实光标。复跑 `npm run check`、`verify-quick-input.mjs`、`perf-search-10k.mjs` 均通过。

## 不做

- 不做多光标、撤销栈、选区部分替换（选区只用于定位目标 token）。
- 不做跨行选区编辑。
- 不在补全后自动追加空格。
- 不改查询语法、匹配语义、词库来源/排序、候选上限、最近搜索、排序、地址前缀替换、存储与 Service Worker。
- 不为 iOS 18 的元素级 `selectionchange` 单独分支（文档级监听同时兼容）。

## 设计契约

- 详规见 `spec.md` 的「v1.2 追加（2026-11-29）：光标定位的搜索编辑与补全」；设计来自 2026-11-29 grilling。
- iOS 16.1.1 约束：元素级 `selectionchange` 到 iOS 18 才支持（WebKit bug 271033）；文档级事件在 iOS 16 可用且会因光标移动触发。点工具栏/候选按钮会让 textarea 失焦，但 WebKit 会缓存选区并在 `focus()` 后恢复；恢复要延后读取。完整证据与不确定项见 `docs/reference/ios-textarea-selection.md`。
