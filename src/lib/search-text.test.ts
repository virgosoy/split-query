import { describe, expect, it } from 'vitest';
import {
  completions,
  editSearchText,
  FIELD_OPS,
  type FieldOp,
  type TextSelection,
} from './search-text';
import { splitToken } from './query';

/** 折叠光标。 */
const collapsed = (n: number): TextSelection => ({ start: n, end: n });
/** 文本末尾的折叠光标。 */
const endOf = (text: string): TextSelection => collapsed(text.length);

describe('editSearchText — fieldOp（光标在行尾）', () => {
  // 矩阵：[类别, 原文本, 算子, 预期文本, 预期光标]
  const matrix: Array<[string, string, FieldOp, string, number]> = [
    ['空文本直接接算子', '', 'k^:', 'k^:', 3],
    ['行尾换行直接接算子', 'foo\n', 'k^:', 'foo\nk^:', 7],
    ['裸词前置算子', 'vue', 'k^:', 'k^:vue', 6],
    ['替换已有 k: 前缀', 'k:vue', 'k^:', 'k^:vue', 6],
    ['h: 替换为 k:', 'h:vue', 'k:', 'k:vue', 5],
    ['保留取反', '!vue', 'k$:', '!k$:vue', 7],
    ['保留取反并替换已有前缀', '!h:vue', 'k:', '!k:vue', 6],
    ['空 value 只换前缀', 'k:', 'k^:', 'k^:', 3],
    ['多行改光标所在行', 'foo\nbar', 'k:', 'foo\nk:bar', 9],
    ['行尾空白处无目标则插入', 'a   b  ', 'k:', 'a   b  k:', 9],
    ['非法锚点顺序按裸词前置', 'k$^:vue', 'k^:', 'k^:k$^:vue', 10],
    ['保留 token 间多个空格', 'a   b', 'k:', 'a   k:b', 7],
  ];

  it.each(matrix)('%s：%j + %s → %j', (_label, text, op, expected, caretAt) => {
    expect(editSearchText(text, { kind: 'fieldOp', op }, endOf(text))).toEqual({
      text: expected,
      selection: collapsed(caretAt),
    });
  });
});

describe('editSearchText — fieldOp（光标在 token 内）', () => {
  // 矩阵：[类别, 原文本, 算子, 选区, 预期文本, 预期光标]
  const matrix: Array<[string, string, FieldOp, TextSelection, string, number]> = [
    ['光标在值内保持相对偏移', 'k^:vue', 'k$:', collapsed(4), 'k$:vue', 4],
    ['光标在前缀内落到新前缀之后', 'k:vue', 'h^:', collapsed(1), 'h^:vue', 3],
    ['光标在取反符前落到新前缀之后', '!k:vue', 'k^:', collapsed(0), '!k^:vue', 4],
    ['选区完整落在值内时以 selectionStart 为光标', 'k:vue', 'h:', { start: 2, end: 5 }, 'h:vue', 2],
    ['保留值前后的空白', 'a   b  ', 'k:', collapsed(5), 'a   k:b  ', 7],
    ['空白中无目标则原地插入', 'foo   bar', 'k:', collapsed(5), 'foo  k: bar', 7],
  ];

  it.each(matrix)('%s：%j + %s', (_label, text, op, selection, expected, caretAt) => {
    expect(editSearchText(text, { kind: 'fieldOp', op }, selection)).toEqual({
      text: expected,
      selection: collapsed(caretAt),
    });
  });

  it.each([
    ['选区跨 token', 'k:vue foo', { start: 2, end: 8 }],
    ['选区跨行', 'k:vue\nfoo', { start: 2, end: 6 }],
  ])('%s 时无操作', (_label, text, selection) => {
    expect(editSearchText(text, { kind: 'fieldOp', op: 'h:' }, selection)).toEqual({
      text,
      selection,
    });
  });
});

describe('editSearchText — toggleExclude（光标在行尾）', () => {
  // 矩阵：[类别, 原文本, 预期文本, 预期光标]
  const matrix: Array<[string, string, string, number]> = [
    ['裸词取反', 'vue', '!vue', 4],
    ['已取反则取消', '!vue', 'vue', 3],
    ['字段算子前取反', 'k:vue', '!k:vue', 6],
    ['多行改光标所在词', 'foo\nvue', 'foo\n!vue', 8],
    ['无 token 不变', '', '', 0],
    ['仅空白不变', 'foo\n   ', 'foo\n   ', 7],
    ['保留 token 间多个空格', 'a   b', 'a   !b', 6],
  ];

  it.each(matrix)('%s：%j → %j', (_label, text, expected, caretAt) => {
    expect(editSearchText(text, { kind: 'toggleExclude' }, endOf(text))).toEqual({
      text: expected,
      selection: collapsed(caretAt),
    });
  });
});

describe('editSearchText — toggleExclude（光标在 token 内）', () => {
  // 矩阵：[类别, 原文本, 选区, 预期文本, 预期光标]
  const matrix: Array<[string, string, TextSelection, string, number]> = [
    ['光标在值内保持相对偏移', 'k:vue', collapsed(4), '!k:vue', 5],
    ['光标在前缀内落到新前缀之后', 'k:vue', collapsed(1), '!k:vue', 3],
    ['取消取反时值内偏移左移', '!k:vue', collapsed(5), 'k:vue', 4],
    ['选区完整落在 token 内', 'k:vue', { start: 0, end: 5 }, '!k:vue', 3],
  ];

  it.each(matrix)('%s：%j', (_label, text, selection, expected, caretAt) => {
    expect(editSearchText(text, { kind: 'toggleExclude' }, selection)).toEqual({
      text: expected,
      selection: collapsed(caretAt),
    });
  });

  it('选区跨 token 时无操作', () => {
    const text = 'k:vue foo';
    const selection = { start: 2, end: 8 };
    expect(editSearchText(text, { kind: 'toggleExclude' }, selection)).toEqual({
      text,
      selection,
    });
  });
});

describe('editSearchText — complete（光标在行尾）', () => {
  // 矩阵：[类别, 原文本, 补全词, 预期文本, 预期光标]。只替换值；`!` 与原前缀逐字保留。
  const matrix: Array<[string, string, string, string, number]> = [
    ['替换裸词', 'vu', 'vue', 'vue', 3],
    ['多行改光标所在词', 'foo\nvu', 'vue', 'foo\nvue', 7],
    ['保留取反', '!vu', 'vue', '!vue', 4],
    ['保留字段前缀', 'k:vu', 'vue', 'k:vue', 5],
    ['保留锚点前缀', 'k^:vu', 'vue', 'k^:vue', 6],
    ['保留取反与字段前缀', '!k:vu', 'vue', '!k:vue', 6],
    ['全角冒号原样保留', 'k：vu', 'vue', 'k：vue', 5],
    ['大写前缀与全角冒号原样保留', 'K^：VU', 'vue', 'K^：vue', 6],
    ['空值前缀只补值', 'k:', 'vue', 'k:vue', 5],
    ['空值取反只补值', '!', 'vue', '!vue', 4],
    ['多 token 只改光标所在词', 'k:百度 vu', 'vue', 'k:百度 vue', 8],
    ['空文本不变', '', 'vue', '', 0],
    ['空白末行不变', 'foo\n   ', 'vue', 'foo\n   ', 7],
  ];

  it.each(matrix)('%s：%j + %j → %j', (_label, text, word, expected, caretAt) => {
    expect(editSearchText(text, { kind: 'complete', word }, endOf(text))).toEqual({
      text: expected,
      selection: collapsed(caretAt),
    });
  });
});

describe('editSearchText — complete（光标在 token 内）', () => {
  // 矩阵：[类别, 原文本, 补全词, 选区, 预期文本, 预期光标]
  const matrix: Array<[string, string, string, TextSelection, string, number]> = [
    ['光标在值中间仍替换整个值', 'k:vue', 'vuejs', collapsed(4), 'k:vuejs', 7],
    ['选中整个值后替换', 'k:vue', 'vuejs', { start: 2, end: 5 }, 'k:vuejs', 7],
    ['保留 token 前后空白', 'a   k:vu  ', 'vue', collapsed(8), 'a   k:vue  ', 9],
    ['越界选区夹到文本末尾', 'k:vu', 'vue', { start: 99, end: 99 }, 'k:vue', 5],
  ];

  it.each(matrix)('%s：%j', (_label, text, word, selection, expected, caretAt) => {
    expect(editSearchText(text, { kind: 'complete', word }, selection)).toEqual({
      text: expected,
      selection: collapsed(caretAt),
    });
  });

  it('选区跨 token 时无操作', () => {
    const text = 'k:vue foo';
    const selection = { start: 2, end: 8 };
    expect(editSearchText(text, { kind: 'complete', word: 'vuejs' }, selection)).toEqual({
      text,
      selection,
    });
  });
});

describe('completions — 按值匹配与词表分工', () => {
  const vocab = {
    keyword: ['vue', 'vite', 'Vuex', 'vues', 'router', 'v'],
    head: ['vue', 'Vuex', 'vhead', '常用搜索'],
  };

  // 矩阵：[类别, 搜索文本, 预期候选]
  const matrix: Array<[string, string, string[]]> = [
    ['裸词用关键词行词库', 'v', ['vue', 'vite', 'Vuex', 'vues']],
    ['k: 用关键词行词库', 'k:v', ['vue', 'vite', 'Vuex', 'vues']],
    ['k^: 用关键词行词库', 'k^:v', ['vue', 'vite', 'Vuex', 'vues']],
    ['大写前缀+全角冒号用关键词行词库', 'K^：v', ['vue', 'vite', 'Vuex', 'vues']],
    ['取反不再屏蔽候选', '!v', ['vue', 'vite', 'Vuex', 'vues']],
    ['取反+字段前缀不再屏蔽候选', '!k:v', ['vue', 'vite', 'Vuex', 'vues']],
    ['h: 用首词词库', 'h:v', ['vue', 'Vuex', 'vhead']],
    ['h^: 锚点前缀同样用首词词库', 'h^:v', ['vue', 'Vuex', 'vhead']],
    ['取反+h: 用首词词库', '!h:v', ['vue', 'Vuex', 'vhead']],
    ['h: 中文值匹配首词', 'h:常', ['常用搜索']],
    ['多 token 取光标所在词（行尾）', 'k:百度 vu', ['vue', 'Vuex', 'vues']],
    ['多行取光标所在行', 'foo\nh:vu', ['vue', 'Vuex']],
    ['值为空→关键词词表前 8', 'k:', ['vue', 'vite', 'Vuex', 'vues', 'router', 'v']],
    ['锚点+空值→关键词词表前 8', 'k^:', ['vue', 'vite', 'Vuex', 'vues', 'router', 'v']],
    ['h: 空值→首词词表前 8', 'h:', ['vue', 'Vuex', 'vhead', '常用搜索']],
    ['裸 ! 空值→关键词词表前 8', '!', ['vue', 'vite', 'Vuex', 'vues', 'router', 'v']],
  ];

  it.each(matrix)('%s：%j', (_label, text, expected) => {
    expect(completions(text, endOf(text), vocab)).toEqual(expected);
  });

  it('输入大小写不敏感，排除与输入完全相等', () => {
    expect(completions('VUE', endOf('VUE'), vocab)).toEqual(['Vuex', 'vues']);
    expect(completions('k:VUE', endOf('k:VUE'), vocab)).toEqual(['Vuex', 'vues']);
  });

  it('上限 8', () => {
    const many = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'a10'];
    expect(completions('a', collapsed(1), { keyword: many, head: [] })).toEqual(many.slice(0, 8));
  });

  it.each([
    ['空文本', ''],
    ['仅空白', '   '],
    ['行尾空白', 'vue '],
  ])('%s 返回空', (_label, text) => {
    expect(completions(text, endOf(text), vocab)).toEqual([]);
  });
});

describe('completions — 光标定位', () => {
  const vocab = {
    keyword: ['vue', 'vite', 'Vuex', 'vues', 'router', 'v'],
    head: ['vue', 'Vuex', 'vhead', '常用搜索'],
  };

  // 矩阵：[类别, 搜索文本, 选区, 预期候选]
  const matrix: Array<[string, string, TextSelection, string[]]> = [
    ['光标在值中间按已输入前缀匹配', 'k:vue', collapsed(4), ['vue', 'Vuex', 'vues']],
    ['光标在值第一个字符后匹配', 'k:vue', collapsed(3), ['vue', 'vite', 'Vuex', 'vues']],
    ['光标在值起点给前 8', 'k:vue', collapsed(2), ['vue', 'vite', 'Vuex', 'vues', 'router', 'v']],
    ['光标在 token 起点给前 8', 'k:vue', collapsed(0), ['vue', 'vite', 'Vuex', 'vues', 'router', 'v']],
    ['光标在取反符上给前 8', '!k:vue', collapsed(1), ['vue', 'vite', 'Vuex', 'vues', 'router', 'v']],
    ['光标在上一行', 'k:vue\nfoo', collapsed(4), ['vue', 'Vuex', 'vues']],
    ['光标在两段空白之间无目标', 'foo  k:vue', collapsed(4), []],
    ['光标在行首空白无目标', '  vue', collapsed(1), []],
    ['选区完整落在值内时以 selectionStart 匹配', 'k:vue', { start: 3, end: 5 }, ['vue', 'vite', 'Vuex', 'vues']],
    ['选区跨 token 无目标', 'k:vue foo', { start: 2, end: 8 }, []],
    ['选区跨行无目标', 'k:vue\nfoo', { start: 2, end: 6 }, []],
    ['越界光标夹到文本末尾', 'k:vue', { start: 99, end: 99 }, ['Vuex', 'vues']],
  ];

  it.each(matrix)('%s：%j', (_label, text, selection, expected) => {
    expect(completions(text, selection, vocab)).toEqual(expected);
  });
});

describe('FIELD_OPS 与共享 grammar 一致', () => {
  it.each(FIELD_OPS)('$op 被 splitToken 识别为同值前缀', ({ op }) => {
    expect(splitToken(op + 'x')).toEqual({ negate: false, prefix: op, value: 'x' });
  });
});
