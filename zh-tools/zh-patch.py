#!/usr/bin/env python3
"""把中文表打进上游 AscNet.SDKServer/DbTool，CI 里用（幂等、可重跑）。

用法: python3 zh-patch.py <上游仓库根目录>

做的事：
1. i18n.js —— 叠加 zhCN 词典，语言选择改为 zh* → （en 打底 + 中文覆盖）；
2. 10 个界面模块 —— 往 const STRINGS = {...} 里插 'zh-CN': {...}，
   并把 `STRINGS[X.T.lang] || STRINGS.en` 改成「英文打底 + 中文覆盖」，
   这样上游新增的键会回落英文，而不是显示 undefined；
3. notes.js —— 插入中文变更描述表 zh，语言分支改为支持 zh；
4. 数据管理面板的数据字段名（道具/构造体/装备/涂装）—— 生成 AscNet.Common/
   Database/Transfer/ZhNames.cs（国服中文名覆盖表），并把 PlayerEditor.Text()
   改成先查表、查不到回落英文。

任何一处锚点找不到就报错退出（说明上游改了结构，需要人工看一眼）。
"""
import re
import sys
from pathlib import Path

MODULES = ["bulk", "character", "content", "events", "gear",
           "handy", "modes", "more", "recommend", "rest"]

SELECT_I18N = """  // --- 简体中文补丁（pgr-dbtool-zh）起 ---
  window.DbToolStrings = (() => {
    const tag = (navigator.language || '').toLowerCase().replace(/_/g, '-');
    if (tag.startsWith('zh')) {
      const traditional = tag.startsWith('zh-tw') || tag.startsWith('zh-hk')
        || tag.startsWith('zh-mo') || tag.indexOf('hant') >= 0;
      if (traditional && typeof zhTW !== 'undefined') return zhTW;
      return Object.assign({}, en, zhCN);
    }
    if (tag.startsWith('ja')) return ja;
    return en;
  })();
"""

SELECT_RE = re.compile(r"STRINGS\[((?:[A-Za-z_$][\w$]*\.)?T\.lang)\]\s*\|\|\s*STRINGS\.en")


def find_object_end(text, start):
    """从左大括号位置向右找配对的右大括号，跳过注释与字符串。"""
    i, depth, n = start, 0, len(text)
    while i < n:
        c = text[i]
        if c == '/' and text.startswith('//', i):
            while i < n and text[i] != '\n':
                i += 1
            continue
        if c == '/' and text.startswith('/*', i):
            i += 2
            while i < n and not text.startswith('*/', i):
                i += 1
            i += 2
            continue
        if c in "'\"":
            q = c
            i += 1
            while i < n:
                if text[i] == '\\':
                    i += 2
                    continue
                if text[i] == q:
                    i += 1
                    break
                i += 1
            continue
        if c == '`':
            i += 1
            while i < n:
                if text[i] == '\\':
                    i += 2
                    continue
                if text[i] == '`':
                    i += 1
                    break
                i += 1
            continue
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return i
        i += 1
    raise ValueError("大括号未闭合")


def inject_table(text, zh, name):
    """把 'zh-CN': zh 插到 const STRINGS = {...} 的末尾。"""
    if "'zh-CN':" in text:
        return text, False
    m = re.search(r"const\s+STRINGS\s*=\s*\{", text)
    if not m:
        raise ValueError(f"{name}: 找不到 const STRINGS = {{")
    end = find_object_end(text, m.end() - 1)
    p = end - 1
    while p > 0 and text[p].isspace():
        p -= 1
    need_comma = text[p] != ','
    ins = (',' if need_comma else '') + "\n    'zh-CN': " + zh + ",\n  "
    return text[:end] + ins + text[end:], True


def patch_i18n(root, tools):
    path = root / "AscNet.SDKServer" / "DbTool" / "i18n.js"
    text = path.read_text(encoding="utf-8")
    if "简体中文补丁（pgr-dbtool-zh）" in text:
        return "i18n.js 已打过，跳过"
    zh = (tools / "zh-CN.js").read_text(encoding="utf-8").strip()
    lines = text.splitlines()
    idx = next((i for i, l in enumerate(lines)
                if l.strip().startswith("window.DbToolStrings =") and "navigator.language" in l), None)
    if idx is None:
        raise ValueError("i18n.js: 找不到末尾的语言选择行")
    body = ("\n".join(lines[:idx]) + "\n\n"
            + "  // --- 词典：简体中文（pgr-dbtool-zh）起 ---\n" + zh
            + "\n  // --- 词典：简体中文 止 ---\n\n" + SELECT_I18N)
    tail = lines[idx + 1:]
    if tail:
        body += "\n" + "\n".join(tail)
    path.write_text(body, encoding="utf-8", newline="\n")
    return f"i18n.js {len(text):,} → {len(body):,} 字节"


def patch_modules(root, tools):
    out = []
    for name in MODULES:
        path = root / "AscNet.SDKServer" / "DbTool" / f"{name}.js"
        text = path.read_text(encoding="utf-8")
        zh = (tools / "zhsrc" / f"{name}.js").read_text(encoding="utf-8").strip().rstrip(',')
        text, injected = inject_table(text, zh, name)
        rewrites = len(SELECT_RE.findall(text))
        if rewrites == 0:
            raise ValueError(f"{name}.js: 找不到 STRINGS[x.T.lang] || STRINGS.en")
        text = SELECT_RE.sub(
            lambda m: (f"(STRINGS[{m.group(1)}] ? "
                       f"Object.assign({{}}, STRINGS.en, STRINGS[{m.group(1)}]) : STRINGS.en)"),
            text)
        path.write_text(text, encoding="utf-8", newline="\n")
        out.append(f"{name}.js {'注入' if injected else '表已存在'} {rewrites} 处语言分支")
    return out


def patch_notes(root, tools):
    path = root / "AscNet.SDKServer" / "DbTool" / "notes.js"
    text = path.read_text(encoding="utf-8")
    if "const zh = {" in text:
        return "notes.js 已打过，跳过"
    zh = (tools / "zhsrc" / "notes.js").read_text(encoding="utf-8")
    m = re.search(r"\n\s*const KINDS_JA = \{", text)
    if not m:
        raise ValueError("notes.js: 找不到 const KINDS_JA 锚点")
    text = text[:m.start() + 1] + zh.rstrip() + "\n" + text[m.start() + 1:]
    pairs = [("A.T.lang === 'ja' ? ja : en",
              "(A.T.lang || '').startsWith('zh') ? Object.assign({}, en, zh) : en"),
             ("A.T.lang === 'ja' ? '取り消し: ' : 'Undo: '",
              "(A.T.lang || '').startsWith('zh') ? '撤销：' : 'Undo: '")]
    for old, new in pairs:
        if old not in text:
            raise ValueError(f"notes.js: 找不到分支 {old!r}")
        text = text.replace(old, new)
    path.write_text(text, encoding="utf-8", newline="\n")
    return "notes.js 插入中文表并改了 2 处语言分支"


ZH_NAMES_CS = """// <auto-generated>由 zh-tools/zh-patch.py 按 zh-tools/zh-names.tsv 生成，勿手改。</auto-generated>
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text;

namespace AscNet.Common.Database.Transfer
{
    /// <summary>上游客户端表只有英文名（Item/Character/Equip/Fashion），这里按 (id, 英文名) 换成国服简体中文名。</summary>
    internal static class ZhNames
    {
        // gzip + base64，每行 "id\\u001F英文名\\t中文名"
        private const string Payload =
{payload};

        private static readonly Lazy<Dictionary<string, string>> Entries = new(Load);

        private static Dictionary<string, string> Load()
        {
            byte[] packed = Convert.FromBase64String(Payload);
            using MemoryStream raw = new(packed);
            using GZipStream gzip = new(raw, CompressionMode.Decompress);
            using MemoryStream plain = new();
            gzip.CopyTo(plain);
            Dictionary<string, string> entries = new();
            foreach (string line in Encoding.UTF8.GetString(plain.ToArray()).Split('\\n'))
            {
                int tab = line.IndexOf('\\t');
                if (tab <= 0) continue;
                entries[line.Substring(0, tab)] = line.Substring(tab + 1);
            }
            return entries;
        }

        /// <summary>查中文名；表里没有就返回 null，调用方回落英文。</summary>
        internal static string? Lookup(int id, string? name)
        {
            if (string.IsNullOrWhiteSpace(name)) return null;
            return Entries.Value.TryGetValue(id.ToString() + "\\u001F" + name.Trim(), out string? zh) ? zh : null;
        }
    }
}
"""

TEXT_OLD = 'private static string Text(string? name, int id) => string.IsNullOrWhiteSpace(name) ? \"#\" + id : name.Trim();'
TEXT_NEW = 'private static string Text(string? name, int id) => ZhNames.Lookup(id, name) ?? (string.IsNullOrWhiteSpace(name) ? \"#\" + id : name.Trim());'


def build_names(tools):
    """读 zh-names.tsv，返回 (行数, gzip+base64 载荷)。"""
    import base64, gzip
    rows = []
    with (tools / "zh-names.tsv").open(encoding="utf-8") as fh:
        next(fh, None)
        for line in fh:
            parts = line.rstrip("\n").split("\t")
            if len(parts) != 4:
                continue
            _, item_id, en, zh = parts
            if not en or not zh:
                continue
            rows.append(f"{item_id}\u001f{en}\t{zh}")
    if not rows:
        raise ValueError("zh-names.tsv 没有可用条目")
    payload = base64.b64encode(gzip.compress("\n".join(rows).encode("utf-8"), 9)).decode("ascii")
    return len(rows), payload


def patch_names(root, tools):
    """生成 ZhNames.cs，并把 PlayerEditor.Text() 改成先查中文名。"""
    target = root / "AscNet.Common" / "Database" / "Transfer" / "ZhNames.cs"
    editor = root / "AscNet.Common" / "Database" / "Transfer" / "PlayerEditor.cs"
    text = editor.read_text(encoding="utf-8")
    if "ZhNames.Lookup(id, name)" in text and target.is_file():
        return "名字覆盖表已打过，跳过"
    if TEXT_OLD not in text:
        raise ValueError("PlayerEditor.cs: 找不到 Text() 锚点（上游改过结构）")
    count, payload = build_names(tools)
    chunks = [payload[i:i + 96] for i in range(0, len(payload), 96)]
    literal = "\n".join(f'            \"{chunk}\"' if i == len(chunks) - 1 else f'            \"{chunk}\" +'
                        for i, chunk in enumerate(chunks))
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(ZH_NAMES_CS.replace("{payload}", literal), encoding="utf-8", newline="\n")
    editor.write_text(text.replace(TEXT_OLD, TEXT_NEW), encoding="utf-8", newline="\n")
    return f"生成 ZhNames.cs（{count} 条名字）+ 改 PlayerEditor.Text()"


def main():
    root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path("up").resolve()
    tools = Path(__file__).resolve().parent
    if not (root / "AscNet.SDKServer" / "DbTool").is_dir():
        print(f"找不到 {root}/AscNet.SDKServer/DbTool")
        return 2
    print(patch_i18n(root, tools))
    for line in patch_modules(root, tools):
        print(line)
    print(patch_notes(root, tools))
    print(patch_names(root, tools))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
