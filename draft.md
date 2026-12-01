做一个程序，不需要服务器，在 github page 上发布
自己使用，有 github 账号，ios 上使用，做成 pwa 可离线
读取文件 app 中的文件，此文件按空行分割项，每项有多行，第一行可以用空格隔开多个词，其他行可能包含 url 连接。
可以按一定的搜索语法去搜出这些项，并且可以快捷的输入这些语法。

❯ 对了，我的iphone是14，ios 版本是 16.1.1 ，短期内不会更新，这个有影响吗？

- [x] feat: 显示此程序占用的资源空间
  - 设计已定稿（2026-11-21 grilling）→ 票 `08`（面板）、`09`（空态首用提示）；决定记在 `.scratch/split-query/spec.md` 的「v1.1 追加」
  - 原「主屏豁免提示」并入 09 的空态首用句：依据 WebKit 官方说明（主屏 web app 不属于 Safari、不受 7 天 script-writable storage 清理），**无条件陈述、不做检测**（不读 `navigator.standalone`；`(display-mode: standalone)` 在该场景下反而是坏的——BCD 标注 false/fullscreen、bug 264218，绝不使用）
- [x] 优化：ios 中点击搜索框时，会自动放大页面，导致横向内容超出页面了，不利于查看结果。
- [x] feat：更新提示与手动更新功能
  - 设计已定稿（2026-11-22 grilling）→ 票 `12`（SW 更新管线）、`13`（更新提示 UI）；决定记在 `docs/adr/0002-prompt-mode-updates.md` 与 `.scratch/split-query/spec.md` 的「v1.1 追加」
  - 实现完成（2026-11-22）：票 12、13 均已 resolved；本地 CDP 全链路验收通过，iPhone 14 / iOS 16.1.1 真机验收待做
- [x] feat: 按需随机排序（结果区排序下拉：文件顺序 / 随机 + 换一批）
  - 设计已定稿（2026-11-22 grilling）→ 票 `14`；决定记在 `.scratch/split-query/spec.md` 的「v1.1 追加」
  - 实现完成（2026-11-22）：票 14 本地 CDP 验收通过；iPhone 14 / iOS 16.1.1 真机验收待做
- [x] feat：首词为“地址”的 item，找到其每一行为 url 地址的行。在其他非首词为“地址”的 item 中，如果其中的 url 的前缀（`http[s]://host[:port]/`）这部分如果和 “地址” item url 行的前缀匹配上，那么增加一个功能，该 url 可以选择使用匹配到的 “地址” item 的其他 url 行前缀去替换并打开。
  - 设计已定稿（2026-11-25 grilling）→ 票 `17`；决定记在 `.scratch/split-query/spec.md` 的「v1.1 追加」
  - 开关位置先按 T3（结果区上方单独一行紧凑开关，仅当全部条目中至少一条非地址条目的链接能获得替代时出现）；若 T3 实测不合适，后备 T2 = 把现有「存储」按钮改为 ⚙「设置」浮层、开关放进浮层（不增顶栏占用，但要给现有入口改名、改规格）
  - 开关状态按 P2 存 `localStorage`（默认开），资源空间面板暂不统计（见下方后续项）
  - 实现完成（2026-11-25）：票 17 本地 CDP 验收通过；iPhone 14 / iOS 16.1.1 真机验收待做
- [x] 优化：如果 地址 item 的 url 中含有空格，解析会有问题，空格后面其实是描述，但被当成url的一部分
  - 设计已定稿（2026-11-25 grilling）→ 票 `18`；决定记在 `.scratch/split-query/spec.md` 的「v1.1 追加」
  - 实现完成（2026-11-25）：票 18 本地 CDP 验收通过；iPhone 14 / iOS 16.1.1 真机验收待做

## 由「地址前缀替换」这一轮引出的后续（2026-11-25 记录）

- [-] feat: 资源空间面板统计偏好数据（`localStorage`）。**2026-11-25 决定不做**：这份偏好最多 35 B（key 32 B + 值 `off` 3 B），默认开时键不存在、即 0 B；为它新增第三个桶要同时改 spec 的桶数契约、`GLOSSARY` 的「三个数」、面板说明与验收面，收益只有几 B，不划算。面板继续不统计它（`spec.md` 的两处口径已改为「不统计」）

## 由「资源空间」这一轮引出的后续功能（v1 不做，2026-11-20 记录）

- [ ] feat: 清除本地数据 / 缓存（文件是唯一真源，删掉后重新导入即可恢复）。待定：删哪个桶、删完界面状态怎么收回、要不要二次确认
- [ ] feat: 导出 / 备份本地副本（把 IndexedDB 里的条目导回文本文件，与「文件是真源」互补）
- [ ] feat: 面板里给「查看 / 清理系统站点数据」的引导。需要先核实 iOS 16.1 上真实可达的路径，不能凭空写文案
- [ ] fix: 最近搜索只在内存里（`src/main.ts` 的 `recent` 数组未落盘），刷新即失 —— 不是本轮范围，读代码时发现的真实缺口
- [ ] fix（低优先，未开票）: 「应用资源」会把同 origin 兄弟站的缓存算进来。Cache Storage 按 origin 共享——在同一个浏览器数据存储里访问过 `virgosoy.github.io/git-md-pwa` / `hapi-ios` 后，它们的 Workbox 缓存会出现在 split-query 的 `caches.keys()` 里（2026-11-25 合成实测外来 13,929,184 B，而本应用仅 34,931 B；本机实际 34.1 KB 不复现）。修法：只统计 `split-query-` 前缀的 cache；但需先核实 iOS 主屏 App 与 Safari 是否共享数据存储，并考虑票 08「不硬编码缓存名」的决定
- [ ] feat: 系统配额 / 已用（`navigator.storage.estimate()` 的 `usage` / `quota`）—— iOS 16.1 上此 API 不存在（落在 Safari 17 / iOS 17：MDN BCD `api/StorageManager.json` `version_added: "17"`，WebKit 的 Safari 17 beta 公告列为 "newly supported"）。将来升到 iOS 17 后可直接读出「已用 / 上限」，届时给面板加一行；v1 不写这段探测分支（在目标设备上永远不渲染 = 无法人工验证 = 负债）
- [-] fix: 预热 URL 去重（同一 URL 在 warmup 列表出现两次——favicon 与 manifest 都指向 `icon-192.png`；per-URL `cache.add` 会重复请求，旧 `cache.addAll` 会因 `InvalidStateError: duplicate requests` 整批失败）。2026-11-21 retro 发现；2026-11-22 票 12 删除 warmup 后本项作废

## 由「随机排序」这一轮引出的后续（2026-11-22 记录）

- [x] fix: `scripts/browser.mjs` 的 `waitForPageTarget` 用 `child.exitCode !== null` 判死；本机 Chrome 157 / Edge 会把启动器进程甩掉（父进程 `code=0` 退出、浏览器继续运行），导致 `npm run smoke` 的浏览器阶段与人工 CDP 验证都无法启动。2026-11-22 已修：继续轮询 DevTools 目标、超时后再连同退出码报告；`close()` 先发 `Browser.close` 再等文件句柄释放，避免 `child.kill()` 落空留下无头进程。`npm run smoke` 全链路通过。

## 由「关键词锚点快捷按钮」这一轮引出的后续（2026-11-23 记录）

- [x] feat: 自动补全支持字段前缀——在 `k:` / `h:` / `k^:` 等算子之后仍给出候选词，点选只替换值部分（如 `k^:v` 点选得到 `k^:vue`）。票 15 未做：这是所有算子按钮共有的既有行为，改动会扩大验收面（前缀解析、裸词、`!`、全角冒号），值得单独一票。
  - 设计已定稿（2026-11-26 grilling）→ 票 `20`；决定记在 `spec.md` 的「v1.1 追加（2026-11-26）：自动补全字段前缀」
  - 实现完成（2026-11-27）：`npm run check` 通过（147 tests）；`node scripts/verify-quick-input.mjs` 新增 21 项候选出现/隐藏与点选断言，ALL PASS；iPhone 14 / iOS 16.1.1 真机验收待做

## 由「自动补全支持字段前缀」这一轮引出的后续（2026-11-26 记录）

- [-] feat: 光标感知的自动补全——目前补全永远取「末行末词」，不看光标/选区；光标停在行中间或上一行时，候选会指向错误的词。2026-11-29 并入下方「光标定位补全前缀」，由票 `22` 统一处理（光标位置解析、选区定位、字段前缀与 `!` 的交叉验收面）。
- [x] feat（2026-11-29 记录）：光标定位补全前缀——光标停在某个 token 内时，候选与该 token 的字段前缀（`k:` / `h:` 系列、`!`、大小写/全角冒号）一起解析：按光标所在 token 选词库、只替换值，而不是固定取「末行末词」。
  - 设计已定稿（2026-11-29 grilling）→ 票 `22`；决定记在 `spec.md` 的「v1.2 追加（2026-11-29）：光标定位的搜索编辑与补全」
  - 范围从「补全」扩到三种编辑（`complete` / `fieldOp` / `toggleExclude`）：目标 token 由光标/选区定位；任意行可用；按偏移量改写、逐字保真；候选行随文档级 `selectionchange` 刷新；点候选/按钮保持焦点与光标
  - 实现完成（2026-11-29）：`npm run check`（179 tests）、`node scripts/verify-quick-input.mjs`（63 项 ALL PASS）、`node scripts/perf-search-10k.mjs`（ALL PASS）均通过
  - 真机验收通过（2026-11-30）：点按移动光标后候选换词、一次点按双 `selectionchange` 不闪回、键盘与光标保持、IME 组合期间不打断

## 新想法（2026-11-25 记录）

- [x] feat: 排序支持「文件倒序」排列
  - 设计已定稿（2026-11-25 grilling）→ 票 `19`；决定记在 `.scratch/split-query/spec.md` 的「v1.1 追加（2026-11-25）：文件倒序」
  - 只反转条目整体顺序；下拉三项 `文件顺序 / 文件倒序 / 随机`；会话内视图状态（刷新回文件顺序），重新导入保持选择
  - 实现完成（2026-11-25）：`npm run check` 通过（126 tests）；本地 CDP 文件倒序场景通过；iPhone 真机验收待做

## 由「1 万条输入卡顿」这一轮引出的后续（2026-11-28 记录）

- [x] fix: 导入约 1 万条目后搜索框逐字输入卡顿（约 600ms/击键）
  - 诊断已定稿（2026-11-28 `/diagnosing-bugs`）→ 票 `21`；决定记在 `.scratch/split-query/spec.md` 的「v1.2 追加（2026-11-28）：结果区按页渲染」
  - 根因：每次 input 同步重建约 1 万个卡片 DOM（120–580ms）并触发布局（420–500ms）；查询过滤仅 4–6ms，自动补全 <5ms
  - 实现完成（2026-11-28）：首屏 200 条 +「加载更多」按页追加；`node scripts/perf-search-10k.mjs` 1 万条 16.8–82.5ms/击键、加载更多 12.2ms，2 万条 18.3–25.9ms，ALL PASS；iPhone 14 / iOS 16.1.1 真机实测（2026-11-29）确认卡顿已解决
- [x] 待真机验证后再定（未开票）：iPhone 上 200 条卡片的滚动流畅度；若仍卡，先评估把 `PAGE_SIZE` 降到 100，再考虑虚拟列表
  - 2026-11-29 真机确认滚动流畅，维持 `PAGE_SIZE = 200`，不引入虚拟列表
- [ ] 观察（未开票）：首击键偶发 80ms+ 的冷启动抖动（JIT / GC），稳定后为 17–28ms；不影响当前预算，真机上可能更明显

## 由「快捷指令集成」这一轮引出的后续（2026-11-30 记录）

- [ ] feat: 从主屏 PWA 触发「快捷指令」（iOS 16.1.1）
  - 调研结论：没有 Web API；唯一手段是 `shortcuts://run-shortcut?name=<名>&input=text&text=<参数>`，必须由用户手势触发，会切到「快捷指令」App
  - 2026-12-01 真机（iPhone 14 / iOS 16.1.1）全部通过：A–E 基础跳转全部成功（裸 scheme / `<a href>` / `location.href` / `window.open` / `x-callback-url`），PWA 与 Safari 均可用；`input=text` / `input=clipboard` 传参正常；`x-success` 的 `result` 参数正确送达，但**回调永远在 Safari 打开**——从主屏 PWA 触发也回不到 PWA
  - 决策：正式实现走 `shortcuts://`；分享表方案不再作为主路径（且它同样无法把结果回传到 PWA）
  - 分享表方案（原兜底，已不需要）：快捷指令接收类型须为「URL」/「文本」；「Safari 网页」类型只有 Safari 能提供，PWA 给不了
  - 设计含义：PWA → 快捷指令 可以带参、可以拿结果，但结果只能在 Safari 落地；若产品要求结果回到 PWA，只能走旁路（快捷指令写剪贴板，用户返回 PWA 后手动读取），或接受「跳 Safari 即结束」
  - 回程（快捷指令 → 主屏 PWA）不可行：PWA 不能注册自定义 scheme（iOS 无对应 manifest/API），Universal Link 需原生 App + AASA；系统 `webapp://<host>/<path>` 据社区资料需 iOS 16.4+（未公开接口），16.1.1 在门槛下。即使 16.4+ 也只能冷启动到首页、不能把 `result` 带进去
  - 未定：传什么（查询串 / 结果 URL / 选中卡片）、快捷指令名写死还是可配置、失败时的提示文案

- [ ] feat（另一需求，2026-11-30 提出）: 用快捷指令在网页里跑 JS 读取数据并做操作
  - 能力存在：iOS 快捷指令有「在网页上运行 JavaScript」动作。前置：设置 → 快捷指令 → 高级 → 允许运行脚本；快捷指令勾「在共享表单中显示」、接收类型限「Safari 网页」；只能从 **Safari 的分享按钮**触发；脚本里要调 `completion(result)` 返回结果
  - 硬限制：只作用于 Safari 里打开的那个页面，**不能作用于主屏 PWA**（PWA 的分享面板不提供「Safari 网页」对象，动作不会匹配）；也不能「先打开 URL 再在同一条快捷指令里跑 JS」
  - 若改在 Safari 里打开同一 URL 跑 JS：需先核实 iOS 16.1.1 主屏 App 与 Safari 是否共享存储（与上方「应用资源」条目的同一未决问题），否则 Safari 里读不到 PWA 导入的数据
  - 推荐方向：让页面自己读数据、以文本/URL 交出去（剪贴板 / 分享表），快捷指令只消费结果；不要在 Shortcuts 侧碰 DOM