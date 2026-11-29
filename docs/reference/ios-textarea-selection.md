# iOS 16.1.1 Safari：textarea 光标与选区约束

目标设备：iPhone 14 / iOS 16.1.1（WebKit ~Safari 16.1）。本文件缓存 2026-11-29 为票 22 做的 WebKit / MDN 主源查证，避免下次做补全、IME、选区或键盘相关改动时重新研究。版本相关的结论以 iOS 16.1.1 为准；iOS 18 的修复在这里都不存在。

标注：`[confirmed]` 有出处；`[uncertain]` 是推断或只在他版设备验证过。引用见文末。

## 1. `selectionchange`

- 文档级 `selectionchange` 从 iOS 5 起支持，会因聚焦 textarea 内的光标移动（点按、键盘、程序 `setSelectionRange`）而触发。`[confirmed]`
- `<textarea>` 的**元素级** `selectionchange` 到 **iOS 18** 才支持（WebKit bug 271033）。iOS 16 上监听元素收不到；监听 `document` 可以。`[confirmed]`
- 程序化改选区触发的事件是异步排队的，相对 `setSelectionRange()` 会晚一拍。`[confirmed]`
- iOS 16.0.2 有实测报告：一次点按可能触发 **两次**，并短暂报告旧光标（可见的 caret snap-back）；16.1.1 是否仍存在未确认。`[confirmed on 16.0.2 / uncertain on 16.1.1]`
- 硬件方向键移动光标是否触发：从 WebKit 实现推断会，未在 16.1.1 实测。`[uncertain]`

## 2. `setSelectionRange()`

- 从 iOS 1.3 起支持。`[confirmed]`
- 聚焦时调用有效；高亮只在聚焦时可见。`[confirmed]`
- 给 `.value` 赋值（值变化时）会把光标移到文本末尾并清空选区；所以顺序是**先赋值，再 `setSelectionRange`**。`[confirmed]`
- 未聚焦时：规范上方法可用且不聚焦；但 WebKit 是「focus follows selection」——改选区可能把焦点拉回来。需要显式 focus 时按预期处理，不需要时用 `document.activeElement` 守卫。`[confirmed]`
- iOS 上在 `focus` 事件里同步写选区，可能被 WebKit 晚到的选区恢复覆盖；常见做法是 `setTimeout(…, 0)` / `requestAnimationFrame` 再写一次。`[confirmed as workaround; exact 16.1.1 behavior uncertain]`
- 不要用 `.select()` 代替；iOS 上不可靠。`[uncertain]`

## 3. 读取 `selectionStart` / `selectionEnd`

- 聚焦时按实时 frame selection 计算，正常使用不缓存、不滞后。`[confirmed]`
- 未聚焦时若存在 cached selection，getter 返回缓存值而不是 `0`；`blur` 本身不负责清零。`[confirmed]`
- 已知 bug 244976：点按钮后程序 `focus()`，在 `focus` 处理器里立刻读可能得到 `0`；延后到 `setTimeout(0)` 才能读到正确位置。`[confirmed, Safari TP]`
- 16.0.2 的双事件/闪回期间可能短暂读到旧值。`[confirmed on 16.0.2]`
- IME 组合期间可能滞后若干帧。`[uncertain]`

## 4. 点 textarea 外的 `<button>`

- 点按钮会让 textarea 失焦并触发 `blur`/`focusout`；按钮本身通常不成为 `activeElement`。`[confirmed]`
- WebKit 会缓存选区；程序 `focus()` 时走 `restoreCachedSelection()` 恢复。恢复发生在 `focus` 事件之后，所以要延后读。`[confirmed]`
- 若 textarea 没有 cached selection，聚焦回退到**文本开头**，不会跳到末尾。`[confirmed]`
- 想避免失焦：在 `mousedown`（iOS 上由触摸合成的鼠标事件）上 `preventDefault()`；`pointerdown` 也可行，但在 WebKit 上取消 `pointerdown` 有抑制后续 `click` 的风险，本应用不用。`[confirmed for mousedown path; reliability on 16.1.1 uncertain]`
- 兜底：`blur` 时快照选区 → 点击处理里 `focus()` → `setTimeout(0)` → `setSelectionRange(savedStart, savedEnd)`，并用 `document.activeElement` 守卫（因为改选区会拉焦点）。

## 5. 光标移动（无文本输入）时哪些事件触发

| 事件 | 光标移动触发？ | 备注 |
| --- | --- | --- |
| `document` 的 `selectionchange` | 是 | 异步；16 可能重复/闪回 |
| textarea 的 `selectionchange` | 否（iOS < 18） | 到 iOS 18 才有 |
| `select` | 否（仅非空选区） | 光标移动不触发；iOS 上不可靠 |
| `keyup` | 否（点按/拖动） | 软键盘常丢；方向键可能触发 |
| `click` | 是（点按） | 处理器运行时 caret 可能尚未最终化，需延后读 |
| `touchend` | 是（点按） | 读到的选区可能旧；`setTimeout(0)`/rAF 后读 |
| `focusin` | 否（仅进入焦点） | 同一 textarea 内移动不触发 |
| `input` / `beforeinput` | 否 | 只反映文本变化 |

## 对本应用的结论

- 用**文档级** `selectionchange` 作为光标移动的主信号；过滤 `document.activeElement === textarea`。
- 在 `setTimeout(0)` / `requestAnimationFrame` 后读取，按 `{start,end}` 去重，合并 iOS 16 的重复事件与旧值闪回。
- 同时监听 `input`（文本变化）与 `compositionstart`/`compositionend`（组合期间跳过读写，结束后刷新）。
- 工具栏/候选按钮：`mousedown` `preventDefault` 尽量保持焦点；`blur` 快照 + `focus()` 后延后 `setSelectionRange` 兜底。
- 任何 `.value` 写入之后都要重新放置光标。
- 这些桌面 CDP 能测到的部分由 `scripts/verify-quick-input.mjs` 覆盖；双事件、软键盘与 IME 必须在 iPhone 真机验收（票 22）。

## Sources

- https://caniuse.com/mdn-api_document_selectionchange_event
- https://github.com/mdn/browser-compat-data/blob/main/api/HTMLTextAreaElement.json
- https://developer.mozilla.org/en-US/docs/Web/API/HTMLTextAreaElement/selectionchange_event
- https://bugs.webkit.org/show_bug.cgi?id=271033（元素级 `selectionchange`，iOS 18）
- https://github.com/WebKit/WebKit/commit/0a064d401bd0a68d148be77d03cb3c157188c04b
- https://w3c.github.io/selection-api/
- https://bugs.webkit.org/show_bug.cgi?id=244976（focus 处理器里读成 0）
- https://bugs.webkit.org/show_bug.cgi?id=224425（focus follows selection）
- https://bugs.webkit.org/show_bug.cgi?id=246029（16.0.2 双事件/闪回）
- https://bugs.webkit.org/show_bug.cgi?id=207357（disconnected 元素）
- https://trac.webkit.org/changeset/269587/webkit（restoreCachedSelection）
- https://trac.webkit.org/changeset/240452/webkit/trunk/Source/WebCore/html/HTMLInputElement.cpp
- https://trac.webkit.org/changeset/294610/webkit（异步 reveal）
- https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/HTMLTextFormControlElement.cpp
- https://html.spec.whatwg.org/multipage/form-elements.html#dom-textarea-value
- https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#textFieldSelection
- https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/setSelectionRange
- https://developer.mozilla.org/en-US/docs/Web/API/Document/selectionchange_event
- https://developer.mozilla.org/en-US/docs/Web/API/Element/select_event
- https://www.quirksmode.org/blog/archives/2014/02/mouse_event_bub.html
- https://stackoverflow.com/questions/3272089/programmatically-selecting-text-in-an-input-field-on-ios-devices-mobile-safari
- https://stackoverflow.com/questions/53421798/how-to-capture-selectionstart-and-selectionend-in-safari-for-ios
- https://stackoverflow.com/questions/13492881/why-is-blur-event-not-fired-in-ios-safari-mobile-iphone-ipad
- https://www.zhangxinxu.com/wordpress/2020/10/ios-safari-input-button-focus/
- https://spencer17x.github.io/2026/06/20/iOS-Safari-%E5%A4%9A%E4%B8%AA-input-%E8%B0%83%E7%94%A8-setSelectionRange-%E5%AF%BC%E8%87%B4%E7%84%A6%E7%82%B9%E6%8A%A2%E5%8D%A0%E7%9A%84%E9%97%AE%E9%A2%98/
