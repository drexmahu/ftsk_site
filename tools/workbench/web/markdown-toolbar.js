"use strict";

// Pure Markdown editing rules for the Story toolbar. Every action takes the
// whole text plus the selection and returns one replacement
// ({from, to, text, select: [start, end]}); nothing here touches the DOM, so
// the same rules serve Monaco, the plain textarea fallback and the tests.
window.workbenchMarkdown = (() => {
  const ALERT_TYPES = ["note", "tip", "important", "warning", "caution"];
  const WORD = /[\p{L}\p{N}_]/u;
  const ALERT = /^(\s*>\s*)\[!(note|tip|important|warning|caution)\]([+-]?)(.*)$/i;
  const BULLET = /^(\s*)[-*+]\s+/;
  const ORDERED = /^(\s*)\d+[.)]\s+/;
  const QUOTED = /^\s*>/;
  const EMPHASIS = { bold: { bit: 2, marker: "**" }, italic: { bit: 1, marker: "*" }, strike: { marker: "~~" }, code: { marker: "`" } };

  const lineStart = (value, index) => value.lastIndexOf("\n", index - 1) + 1;
  const lineEnd = (value, index) => { const next = value.indexOf("\n", index); return next < 0 ? value.length : next; };
  const lineAt = (value, index) => value.slice(lineStart(value, index), lineEnd(value, index));

  // A selection that ends right after a newline does not include the next line.
  function lineRange(value, start, end) {
    const last = end > start && value[end - 1] === "\n" ? end - 1 : end;
    return [lineStart(value, start), lineEnd(value, last)];
  }

  function wordAt(value, index) {
    let start = index, end = index;
    while (start > 0 && WORD.test(value[start - 1])) start--;
    while (end < value.length && WORD.test(value[end])) end++;
    return start === end ? null : [start, end];
  }

  // Non-blank line pieces of a selection, trimmed: emphasis cannot span a paragraph break.
  function segments(value, start, end) {
    const result = [];
    let position = start;
    for (const line of value.slice(start, end).split("\n")) {
      const body = line.trim();
      if (body) {
        const lead = line.length - line.trimStart().length;
        result.push([position + lead, position + lead + body.length]);
      }
      position += line.length + 1;
    }
    return result;
  }

  const starsBefore = (value, index) => { let n = 0; while (value[index - 1 - n] === "*") n++; return n; };
  const starsAfter = (value, index) => { let n = 0; while (value[index + n] === "*") n++; return n; };

  // Emphasis level around a range: bit 1 = italic (*), bit 2 = bold (**), so *** is both.
  function emphasisOf(value, [start, end]) {
    let s = start, e = end;
    while (s < e && value[s] === "*") s++;
    while (e > s && value[e - 1] === "*") e--;
    if (value.slice(s, e).includes("*")) return { s: start, e: end, level: 0 };
    return { s, e, level: Math.min(starsBefore(value, s), starsAfter(value, e), 3) };
  }

  function wrapState(value, [s, e], marker) {
    const length = marker.length;
    if (e - s >= length * 2 && value.startsWith(marker, s) && value.endsWith(marker, e)) return "inside";
    if (s >= length && value.startsWith(marker, s - length) && value.startsWith(marker, e)) return "outside";
    return "";
  }

  function merge(value, edits) {
    const from = edits[0].from, to = edits.at(-1).to;
    let text = "", innerStart = 0, innerEnd = 0;
    edits.forEach((edit, index) => {
      if (index) text += value.slice(edits[index - 1].to, edit.from);
      if (!index) innerStart = edit.innerStart;
      text += edit.text;
      if (index === edits.length - 1) innerEnd = text.length - edit.text.length + edit.innerEnd;
    });
    return { from, to, text, select: [from + innerStart, from + innerEnd] };
  }

  function placeholder(position, marker) {
    return { from: position, to: position, text: `${marker}text${marker}`, select: [position + marker.length, position + marker.length + 4] };
  }

  function inline(value, start, end, kind) {
    const spec = EMPHASIS[kind];
    if (start === end) {
      const word = wordAt(value, start);
      if (!word) return placeholder(start, spec.marker);
      [start, end] = word;
    }
    const ranges = segments(value, start, end);
    if (!ranges.length) return placeholder(start, spec.marker);
    const items = ranges.map(range => spec.bit ? emphasisOf(value, range) :
      { s: range[0], e: range[1], state: wrapState(value, range, spec.marker) });
    const active = item => spec.bit ? Boolean(item.level & spec.bit) : item.state !== "";
    const remove = items.every(active);
    return merge(value, items.map(item => {
      const body = value.slice(item.s, item.e);
      if (spec.bit) {
        const next = remove ? item.level & ~spec.bit : item.level | spec.bit;
        const mark = "*".repeat(next);
        return { from: item.s - item.level, to: item.e + item.level, text: mark + body + mark, innerStart: next, innerEnd: next + body.length };
      }
      const length = spec.marker.length;
      if (remove) {
        if (item.state === "inside") {
          const inner = body.slice(length, body.length - length);
          return { from: item.s, to: item.e, text: inner, innerStart: 0, innerEnd: inner.length };
        }
        return { from: item.s - length, to: item.e + length, text: body, innerStart: 0, innerEnd: body.length };
      }
      if (item.state) return { from: item.s, to: item.e, text: body, innerStart: 0, innerEnd: body.length };
      return { from: item.s, to: item.e, text: spec.marker + body + spec.marker, innerStart: length, innerEnd: length + body.length };
    }));
  }

  function rewrite(value, start, end, transform) {
    const [from, to] = lineRange(value, start, end);
    const text = transform(value.slice(from, to).split("\n")).join("\n");
    return { from, to, text, select: start === end ? [from + text.length, from + text.length] : [from, from + text.length] };
  }

  // An empty line gets the prefix plus a selected placeholder instead of nothing.
  function emptyLine(value, start, end, prefix, label) {
    const [from, to] = lineRange(value, start, end);
    if (value.slice(from, to).trim()) return null;
    return { from, to, text: prefix + label, select: [from + prefix.length, from + prefix.length + label.length] };
  }

  function heading(value, start, end, level) {
    const blank = emptyLine(value, start, end, `${"#".repeat(level)} `, "Heading");
    if (blank) return blank;
    return rewrite(value, start, end, lines => {
      const first = (/^(#{1,6})\s/.exec(lines.find(line => line.trim()) || "") || [])[1];
      const target = (first ? first.length : 0) === level ? 0 : level;
      return lines.map(line => {
        if (!line.trim()) return line;
        const plain = line.replace(/^(\s*)#{1,6}\s+/, "$1");
        return target ? `${"#".repeat(target)} ${plain.trimStart()}` : plain;
      });
    });
  }

  function list(value, start, end, ordered) {
    const blank = emptyLine(value, start, end, ordered ? "1. " : "- ", "List item");
    if (blank) return blank;
    return rewrite(value, start, end, lines => {
      const marker = ordered ? ORDERED : BULLET;
      if (lines.filter(line => line.trim()).every(line => marker.test(line))) return lines.map(line => line.replace(marker, "$1"));
      let number = 0;
      return lines.map(line => {
        if (!line.trim()) return line;
        number++;
        return line.replace(BULLET, "$1").replace(ORDERED, "$1").replace(/^(\s*)/, `$1${ordered ? `${number}. ` : "- "}`);
      });
    });
  }

  function quote(value, start, end) {
    const blank = emptyLine(value, start, end, "> ", "Quoted text");
    if (blank) return blank;
    return rewrite(value, start, end, lines => lines.filter(line => line.trim()).every(line => QUOTED.test(line)) ?
      lines.map(line => line.replace(/^(\s*)>\s?/, "$1")) : lines.map(line => line.trim() ? `> ${line}` : ">"));
  }

  // Keeps a block-level insertion separated from its neighbours by blank lines.
  function block(value, from, to, text, inner = [text.length, text.length]) {
    const head = value.slice(0, from), tail = value.slice(to);
    const before = !head || head.endsWith("\n\n") ? "" : head.endsWith("\n") ? "\n" : "\n\n";
    const after = !tail ? "\n" : tail.startsWith("\n\n") ? "" : tail.startsWith("\n") ? "\n" : "\n\n";
    return { from, to, text: before + text + after, select: [from + before.length + inner[0], from + before.length + inner[1]] };
  }

  function alertBlock(value, start, end, type) {
    const upper = type.toUpperCase();
    let [from, to] = lineRange(value, start, end);
    if (QUOTED.test(lineAt(value, from))) {
      while (from > 0 && QUOTED.test(lineAt(value, from - 1))) from = lineStart(value, from - 1);
      while (to < value.length && QUOTED.test(lineAt(value, to + 1))) to = lineEnd(value, to + 1);
    }
    const lines = value.slice(from, to).split("\n");
    const match = ALERT.exec(lines[0]);
    if (match) {
      const out = match[2].toUpperCase() === upper ?
        lines.slice(1).map(line => line.replace(/^(\s*)>\s?/, "$1")) :
        [`${match[1]}[!${upper}]${match[3]}${match[4]}`, ...lines.slice(1)];
      const text = out.join("\n");
      return { from, to, text, select: [from, from + text.length] };
    }
    const filled = lines.filter(line => line.trim());
    const content = !filled.length ? ["Text"] : filled.every(line => QUOTED.test(line)) ?
      lines.map(line => line.replace(/^(\s*)>\s?/, "$1")) : lines;
    const header = `> [!${upper}]\n`;
    const text = header + content.map(line => line.trim() ? `> ${line}` : ">").join("\n");
    return block(value, from, to, text, filled.length ? [header.length, text.length] : [text.length - 4, text.length]);
  }

  function link(value, start, end) {
    if (start === end) {
      const word = wordAt(value, start);
      if (word) [start, end] = word;
    }
    const selected = value.slice(start, end);
    const existing = /^\[([^\]]*)\]\([^)]*\)$/.exec(selected);
    if (existing) return { from: start, to: end, text: existing[1], select: [start, start + existing[1].length] };
    if (/^https?:\/\/\S+$/.test(selected)) return { from: start, to: end, text: `[link](${selected})`, select: [start + 1, start + 5] };
    const label = selected || "link text";
    const urlStart = start + label.length + 3;
    return { from: start, to: end, text: `[${label}](https://)`, select: [urlStart, urlStart + 8] };
  }

  function insertBlock(value, start, end, text, label) {
    const selected = value.slice(start, end);
    const body = selected || label;
    const [head, tail] = text.split("%s");
    return block(value, start, end, head + body + tail, [head.length, head.length + body.length]);
  }

  function run(action, value, start, end) {
    const [name, argument] = action.split(":");
    switch (name) {
      case "bold": case "italic": case "strike": case "code": return inline(value, start, end, name);
      case "heading": return heading(value, start, end, Number(argument) || 2);
      case "list": return list(value, start, end, false);
      case "ordered": return list(value, start, end, true);
      case "blockquote": return quote(value, start, end);
      case "alert": return ALERT_TYPES.includes(argument) ? alertBlock(value, start, end, argument) : null;
      case "link": return link(value, start, end);
      case "quote": return insertBlock(value, start, end, "{{< quote >}}\n%s\n{{< /quote >}}", "Quoted text");
      case "codeblock": return insertBlock(value, start, end, "```\n%s\n```", "code");
      case "hr": return block(value, end, end, "---");
      case "table": return block(value, end, end, "| Column 1 | Column 2 |\n| --- | --- |\n| Cell | Cell |", [2, 10]);
      case "day": return block(value, end, end, "## N. nap - YYYY-MM-DD (weekday)", [3, 32]);
      default: return null;
    }
  }

  // Formatting at the caret/selection start, used to light up toolbar buttons.
  function state(value, start, end) {
    const probe = start === end ? wordAt(value, start) : segments(value, start, end)[0];
    const flags = { bold: false, italic: false, strike: false, code: false, heading: 0, list: false, ordered: false, quote: false, alert: "" };
    if (probe) {
      const level = emphasisOf(value, probe).level;
      flags.bold = Boolean(level & 2);
      flags.italic = Boolean(level & 1);
      flags.strike = wrapState(value, probe, "~~") !== "";
      flags.code = wrapState(value, probe, "`") !== "";
    }
    const line = lineAt(value, start);
    flags.heading = (/^(#{1,6})\s/.exec(line) || [])[1]?.length || 0;
    flags.list = BULLET.test(line);
    flags.ordered = ORDERED.test(line);
    flags.quote = QUOTED.test(line);
    if (flags.quote) {
      let first = lineStart(value, start);
      while (first > 0 && QUOTED.test(lineAt(value, first - 1))) first = lineStart(value, first - 1);
      flags.alert = (ALERT.exec(lineAt(value, first)) || [])[2]?.toLowerCase() || "";
    }
    return flags;
  }

  return { ALERT_TYPES, run, state };
})();
