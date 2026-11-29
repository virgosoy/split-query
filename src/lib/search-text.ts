/**
 * search-text seam：搜索文本的当前行编辑与自动补全候选（纯函数，text + selection → text + selection）。
 *
 * 与 query seam 共享 token grammar（`splitToken`）。这里只管文本与光标改写，
 * 不碰 DOM、focus、render——那些留给 `main.ts` 的薄胶水。
 *
 * 编辑目标一律是「目标 token」：光标（或完整落在单个 token 内的选区）所在的、
 * 同行内以空白分隔的片段。光标在空白处或选区跨 token/跨行时没有目标。
 */
import { splitToken } from './query';

/** 工具栏字段算子按钮；数组顺序即展示顺序。 */
export const FIELD_OPS = [
  { op: 'k:', label: '关键词' },
  { op: 'k^:', label: '关键词^' },
  { op: 'k$:', label: '关键词$' },
  { op: 'k^$:', label: '关键词^$' },
  { op: 'h:', label: '首词' },
  { op: 'h^:', label: '首词^' },
  { op: 'h$:', label: '首词$' },
  { op: 'h^$:', label: '首词^$' },
] as const;

export type FieldOp = (typeof FIELD_OPS)[number]['op'];

export type SearchEdit =
  | { kind: 'fieldOp'; op: FieldOp }
  | { kind: 'toggleExclude' }
  | { kind: 'complete'; word: string };

/** 搜索框内的选区，与 `HTMLTextAreaElement.selectionStart/End` 同语义（start=end 即折叠光标）。 */
export interface TextSelection {
  start: number;
  end: number;
}

/** 一次编辑的结果：新文本与光标；无操作时原样返回选区。 */
export interface EditedText {
  text: string;
  selection: TextSelection;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** 把选区夹到文本范围内。 */
function normalizeSelection(text: string, selection: TextSelection): TextSelection {
  return {
    start: clamp(selection.start, 0, text.length),
    end: clamp(selection.end, 0, text.length),
  };
}

/** 光标所在行的起止（不含换行符）；行尾光标记在换行符之前。 */
function lineBoundsAt(text: string, caret: number): { lineStart: number; lineEnd: number } {
  let lineStart = 0;
  for (;;) {
    const newline = text.indexOf('\n', lineStart);
    const lineEnd = newline === -1 ? text.length : newline;
    if (caret <= lineEnd) return { lineStart, lineEnd };
    lineStart = lineEnd + 1;
  }
}

interface TargetToken {
  /** token 在全文中的起止（end 不含）。 */
  start: number;
  end: number;
  /** 定位用的光标：有选区时取 selectionStart。 */
  caret: number;
  /** 值在全文中的起点（`!` 与前缀之后）。 */
  valueStart: number;
}

/**
 * 定位目标 token：同行内以空白分隔、包含光标（词首/词尾都算）的片段。
 * 选区非空时必须完整落在同一个 token 内。光标在空白处时返回 null。
 */
function findTargetToken(text: string, selection: TextSelection): TargetToken | null {
  const { start: selStart, end: selEnd } = normalizeSelection(text, selection);
  const { lineStart, lineEnd } = lineBoundsAt(text, selStart);
  const line = text.slice(lineStart, lineEnd);
  const tokenRe = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(line)) !== null) {
    const start = lineStart + match.index;
    const end = start + match[0].length;
    const contains =
      selStart === selEnd
        ? start <= selStart && selStart <= end
        : start <= selStart && selEnd <= end;
    if (!contains) continue;
    const { negate, prefix } = splitToken(match[0]);
    const valueStart = start + (negate ? 1 : 0) + prefix.length;
    return { start, end, caret: selStart, valueStart };
  }
  return null;
}

/** 自动补全的两份词表；由前缀的字段算子决定用哪一份。 */
export interface CompletionVocabulary {
  /** 关键词行词库：裸词与 `k:` 系列使用。 */
  keyword: readonly string[];
  /** 首词词库：`h:` 系列使用（首词匹配范围，避免给出必然零结果的候选）。 */
  head: readonly string[];
}

/**
 * 目标 token 的补全候选：按值的「值起点→光标」文本做大小写不敏感前缀匹配、
 * 排除完全相等、上限 8、保持词库顺序。
 *
 * 光标在值起点或 `!`/前缀上视为空前缀，取对应词表前 8；`h` 系列用首词词库，
 * 其余用关键词行词库。没有目标 token（空白处、跨 token/跨行选区）时无候选。
 */
export function completions(
  text: string,
  selection: TextSelection,
  vocabulary: CompletionVocabulary,
): string[] {
  const target = findTargetToken(text, selection);
  if (!target) return [];

  const { prefix, value } = splitToken(text.slice(target.start, target.end));
  const words = prefix[0]?.toLowerCase() === 'h' ? vocabulary.head : vocabulary.keyword;
  const typedLength = clamp(target.caret - target.valueStart, 0, value.length);
  const key = value.slice(0, typedLength).toLowerCase();
  return words
    .filter((word) => {
      const lower = word.toLowerCase();
      return lower.startsWith(key) && lower !== key;
    })
    .slice(0, 8);
}

/**
 * 对搜索文本应用一次编辑，返回新文本与光标；不适用时原样返回文本与选区。
 * - 只动包含光标的 token（任意行），其余文本逐字保留。
 * - `fieldOp`：给目标 token 加/替换字段前缀（保留 `!` 与值）；折叠光标无目标时在光标处插入前缀。
 * - `toggleExclude`：目标 token 取反 / 取消取反；无目标不变。
 * - `complete`：只替换目标 token 的值，保留 `!` 与原字段前缀原文，光标落到新值末尾。
 *
 * 非空选区跨 token/跨行时三种编辑都不动作，以免误改。
 */
export function editSearchText(
  text: string,
  edit: SearchEdit,
  selection: TextSelection,
): EditedText {
  const normalized = normalizeSelection(text, selection);
  const target = findTargetToken(text, normalized);

  if (!target) {
    // 非空选区跨 token/跨行：按钮不误改。折叠光标在空白处：字段按钮原地插入。
    if (edit.kind === 'fieldOp' && normalized.start === normalized.end) {
      const { start } = normalized;
      const nextCaret = start + edit.op.length;
      return {
        text: text.slice(0, start) + edit.op + text.slice(start),
        selection: { start: nextCaret, end: nextCaret },
      };
    }
    return { text, selection: normalized };
  }

  const token = text.slice(target.start, target.end);

  switch (edit.kind) {
    case 'fieldOp': {
      const { negate } = splitToken(token);
      const prefixStart = target.start + (negate ? 1 : 0);
      const newValueStart = prefixStart + edit.op.length;
      const caret =
        target.caret >= target.valueStart
          ? newValueStart + (target.caret - target.valueStart)
          : newValueStart;
      return {
        text: text.slice(0, prefixStart) + edit.op + text.slice(target.valueStart),
        selection: { start: caret, end: caret },
      };
    }

    case 'toggleExclude': {
      const { negate } = splitToken(token);
      const delta = negate ? -1 : 1;
      const newValueStart = target.valueStart + delta;
      const caret =
        target.caret >= target.valueStart ? target.caret + delta : newValueStart;
      const nextText = negate
        ? text.slice(0, target.start) + text.slice(target.start + 1)
        : text.slice(0, target.start) + '!' + text.slice(target.start);
      return { text: nextText, selection: { start: caret, end: caret } };
    }

    case 'complete': {
      const caret = target.valueStart + edit.word.length;
      return {
        text: text.slice(0, target.valueStart) + edit.word + text.slice(target.end),
        selection: { start: caret, end: caret },
      };
    }
  }
}
