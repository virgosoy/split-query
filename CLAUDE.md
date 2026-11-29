# CLAUDE.md

## Project

- **Spec & tickets**: `.scratch/split-query/spec.md`（构建契约）；tickets 在 `.scratch/split-query/issues/`（每档含 `Status:`）。票完成后同步 `Status:`、`## 实现说明`、`## 验证记录` 与 `draft.md`（格式见 `docs/agents/issue-tracker.md`）。
- **Backlog**: `draft.md`（最初想法 + 暂不做的后续清单；新想法先记这里，别散落在对话里）。
- **Architecture**: `docs/adr/0001-local-first-runtime-import.md`（运行时导入，文件是唯一真源）。
- **Testing policy**: 只有六个纯 seam `src/lib/parse.ts`、`src/lib/query.ts`、`src/lib/format.ts`、`src/lib/order.ts`、`src/lib/search-text.ts`、`src/lib/address.ts` 有自动化测试；UI 与 IndexedDB 是薄胶水，人工验证。
- **UI check**: `node scripts/verify-quick-input.mjs`（CI 部署 job 会跑，本地也可手动跑）覆盖工具栏按钮、文本改写、锚点语义与光标定位；导入数据固定用 `scripts/fixtures/ui-quick-input.txt`（`draft/demo.txt` 只是手工样本）。iOS 光标/选区约束见 `docs/reference/ios-textarea-selection.md`。
- **Perf check**: `node scripts/perf-search-10k.mjs`（手动，不进 CI）锁定结果区的渲染量：1 万条 fixture 下逐字输入 ≤100ms/击键，首屏只渲染一页，「加载更多」按页追加且单次点击同样在预算内。改 `renderResults` / 卡片结构 / `PAGE_SIZE` 时先跑它。
- **Integration check**: `npm run smoke` 覆盖离线承诺（一次在线后断网仍可用）与 SW 更新管线不变量（版本注入、完整预缓存、`SKIP_WAITING`、无无条件 `skipWaiting`）——这是唯一一条跨层的自动检查，改动 `sw.js` / 构建脚本 / 构建产物时先跑它。驱动浏览器用 `scripts/browser.mjs`；不要用 `--dump-dom` 读结果区，它不等 IndexedDB。
  - smoke 的浏览器阶段失败时，先修 `scripts/browser.mjs`（它属于检查本身），不要另写临时驱动绕过；修好后用 `npm run smoke` 复验。

## Agent skills

### Issue tracker

Issues are tracked as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

@.claude/preferences.md
