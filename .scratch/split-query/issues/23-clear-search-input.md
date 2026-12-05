# 23: 清空搜索输入（工具栏「清空」按钮）

**What to build:** 工具栏末尾（「排除!」之后）新增「清空」按钮：一键清空搜索框的全部文本（含多行与纯空白），并立即按空查询重渲染——回到全部条目、首屏一页、计数更新；随机模式不重滚。清空只作用于搜索文本，不改排序方式、地址前缀替换开关与最近搜索；空查询不写入最近搜索。清空后保持 textarea 焦点、光标在 0、软键盘不收起；无二次确认与撤销。按钮始终显示，输入为空时置灰禁用。

**Blocked by:** 无（可立即开始）

**Status:** resolved——`npm run check`（179 tests）、`node scripts/verify-quick-input.mjs`（67 项，ALL PASS）、`npm run smoke`（`v0.8.0+f94672b`）均通过；iPhone 14 / iOS 16.1.1 真机验收待做

- [x] 工具栏末尾新增「清空」按钮；390px 下仍保持两行、无横向溢出
- [x] 清空全部文本并立即走空查询渲染；焦点与光标保持，候选隐藏
- [x] 空输入禁用、有内容启用；输入 / 最近搜索粘贴 / 清空自身都同步禁用态
- [x] 不改排序、地址前缀替换、最近搜索与存储
- [x] 扩展 `verify-quick-input.mjs`：按钮顺序、空态禁用、多行清空、结果回到全部、焦点与光标、最近搜索程序赋值同步
- [x] `npm run check` 通过
- [x] `npm run smoke` 通过
- [x] 文档：`spec.md` v1.3 追加、`GLOSSARY.md`「清空」、`draft.md` 记录票号
- [ ] iPhone 14 / iOS 16.1.1 真机验收——待做

## 实现说明

- **`src/main.ts`**：工具栏模板在「排除!」后追加 `#btn-clear`（初始 `disabled`）。`syncClearButton()` 按 `search.value === ''` 同步禁用态，挂在 `renderFiltered()`（输入、排序、地址开关、导入、启动都经过它）与最近搜索 chip 的程序赋值路径上。`clearSearch()`：非空时写空值、重置 `savedSelection`、`renderFiltered()` 回到全部结果、`placeCaret({0,0}, '')` 保持焦点与光标（复用票 22 的 iOS 延时恢复）。
- **`src/styles.css`**：`.op:disabled` 半透明 + 默认光标，禁用时不出现按下背景。
- **`scripts/verify-quick-input.mjs`**：按钮集合加入「清空」；新增空态禁用、多行清空（值/光标/焦点/候选/全部结果）、最近搜索程序赋值后启用共 4 组断言。
- **未触碰**：查询语法与匹配语义、六个纯 seam、排序与随机重滚、地址前缀替换、最近搜索内容、存储、`sw.js` / 构建脚本 / 缓存管线。
- **版本**：按用户明确要求把 `package.json` / `package-lock.json` 从 `0.1.0` 升到 `0.8.0` 并打 `v0.8.0` 标签；这是发布动作，不是本票功能范围。

## 验证记录（2026-12-05）

| 检查 | 结果 |
| --- | --- |
| `npm run check` | tsc 无错 + 179 个测试全绿 |
| `node scripts/verify-quick-input.mjs` | ALL PASS，67 项；工具栏仍两行、无横向溢出（390px：rows 2、height 60、width 358） |
| `npm run smoke` | 通过；构建注入 `v0.8.0+f94672b`，预缓存 8 项，SW 更新管线不变量与离线承诺均成立 |
| iPhone 14 / iOS 16.1.1 真机 | 待做 |

## 设计契约

- 设计来自 2026-12-05 grilling；规格见 `spec.md` 的「v1.3 追加（2026-12-05）：清空搜索输入」。
- 不做桌面 Esc、不做撤销/确认、不加图标；不改查询、排序、地址前缀替换、存储与 Service Worker。
