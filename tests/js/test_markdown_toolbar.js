const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../../tools/workbench/web/markdown-toolbar.js"), "utf8"), {window});
const markdown = window.workbenchMarkdown;

// Applies an action to text where « and » mark the selection, like a user would see it.
function apply(action, marked) {
  const start = marked.indexOf("«");
  const end = marked.indexOf("»") - 1;
  const value = marked.replace("«", "").replace("»", "");
  const edit = markdown.run(action, value, start, end);
  const result = value.slice(0, edit.from) + edit.text + value.slice(edit.to);
  return {result, selected: result.slice(...edit.select)};
}

// Inline formatting toggles on and off and trims the selection.
assert.deepEqual(apply("bold", "a «word» b"), {result: "a **word** b", selected: "word"});
assert.equal(apply("bold", "a **«word»** b").result, "a word b");
assert.equal(apply("bold", "a «**word**» b").result, "a word b", "Selecting the markers too still unwraps");
assert.equal(apply("italic", "a «word» b").result, "a *word* b");
assert.equal(apply("italic", "a ***«word»*** b").result, "a **word** b", "Italic only removes its own level from ***");
assert.equal(apply("bold", "a *«word»* b").result, "a ***word*** b");
assert.equal(apply("strike", "a « word » b").result, "a  ~~word~~  b", "Surrounding spaces stay outside the markers");
assert.equal(apply("strike", "a ~~«word»~~ b").result, "a word b");
assert.equal(apply("code", "run «npm test»").result, "run `npm test`");
assert.deepEqual(apply("strike", "x «» y"), {result: "x ~~text~~ y", selected: "text"}, "An empty caret between spaces inserts a placeholder");
assert.equal(apply("bold", "ez egy sz«»ó").result, "ez egy **szó**", "A caret inside a word formats the whole word, including accents");
assert.equal(apply("strike", "«első\n\nmásodik»").result, "~~első~~\n\n~~második~~", "Every paragraph is struck separately");
assert.equal(apply("strike", "«első\n\n~~második~~»").result, "~~első~~\n\n~~második~~", "Mixed selections strike the unstruck parts");

// Headings.
assert.equal(apply("heading:2", "«Tervek»").result, "## Tervek");
assert.equal(apply("heading:2", "### «Tervek»").result, "## Tervek");
assert.equal(apply("heading:2", "## «Tervek»").result, "Tervek", "Choosing the same level returns to a paragraph");
assert.deepEqual(apply("heading:3", "«»"), {result: "### Heading", selected: "Heading"});

// Lists and quotes.
assert.equal(apply("list", "«egy\nkettő»").result, "- egy\n- kettő");
assert.equal(apply("list", "«- egy\n- kettő»").result, "egy\nkettő");
assert.equal(apply("ordered", "«- egy\n\n- kettő»").result, "1. egy\n\n2. kettő", "Switching list type renumbers and keeps blank lines");
assert.equal(apply("blockquote", "«egy\n\nkettő»").result, "> egy\n>\n> kettő");
assert.equal(apply("blockquote", "«> egy\n>\n> kettő»").result, "egy\n\nkettő");

// Alerts.
assert.equal(apply("alert:tip", "Előtte\n\n«Egy tipp»\n\nUtána").result, "Előtte\n\n> [!TIP]\n> Egy tipp\n\nUtána");
assert.equal(apply("alert:warning", "Előtte\n«Csúszós»\nUtána").result, "Előtte\n\n> [!WARNING]\n> Csúszós\n\nUtána", "Alerts are always separated from surrounding paragraphs");
assert.deepEqual(apply("alert:note", "«»"), {result: "> [!NOTE]\n> Text\n", selected: "Text"});
assert.equal(apply("alert:caution", "> [!TIP]\n> «Egy tipp»").result, "> [!CAUTION]\n> Egy tipp", "A different type recolours the existing alert");
assert.equal(apply("alert:tip", "> [!TIP]\n> Egy «tipp»\n> még").result, "Egy tipp\nmég", "The same type unwraps the whole alert");
assert.equal(apply("alert:important", "> «Régi idézet»\n> második").result, "> [!IMPORTANT]\n> Régi idézet\n> második\n", "A plain quote becomes an alert");

// Links and blocks.
assert.deepEqual(apply("link", "«túra»"), {result: "[túra](https://)", selected: "https://"});
assert.deepEqual(apply("link", "«https://ftsk.hu»"), {result: "[link](https://ftsk.hu)", selected: "link"});
const linked = "[túra](https://x.hu)";
assert.equal(markdown.run("link", linked, 0, linked.length).text, "túra", "Linking an existing link removes it");
assert.equal(apply("hr", "Szöveg«»").result, "Szöveg\n\n---\n");
assert.equal(apply("quote", "«Idézet»").result, "{{< quote >}}\nIdézet\n{{< /quote >}}\n");
assert.equal(apply("codeblock", "«x = 1»").result, "```\nx = 1\n```\n");
assert.equal(apply("table", "«»").selected, "Column 1");
assert.equal(markdown.run("nothing", "x", 0, 0), null);

// Toolbar state follows the caret.
const sample = "## Cím\n\n> [!TIP]\n> Egy ~~régi~~ **tipp**\n\n1. lépés";
assert.equal(markdown.state(sample, 3, 3).heading, 2);
const struck = markdown.state(sample, sample.indexOf("régi") + 1, sample.indexOf("régi") + 1);
assert.equal(struck.strike, true);
assert.equal(struck.alert, "tip");
assert.equal(markdown.state(sample, sample.indexOf("tipp**") + 1, sample.indexOf("tipp**") + 1).bold, true);
assert.equal(markdown.state(sample, sample.length, sample.length).ordered, true);
assert.equal(markdown.state(sample, 3, 3).strike, false);

console.log("markdown toolbar tests passed");
