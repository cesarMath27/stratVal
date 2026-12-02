// node tests/test_i18n.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const I18n = require("../web/i18n.js");

assert.strictEqual(I18n.language, "en");
assert.strictEqual(I18n.t("index.emptyTitle"), "Select a match");
assert.strictEqual(I18n.t("app.round", { n: 4 }), "Round 4");
assert.strictEqual(I18n.setLanguage("es"), true);
assert.strictEqual(I18n.t("index.emptyTitle"), "Selecciona un partido");
assert.strictEqual(I18n.t("app.round", { n: 4 }), "Ronda 4");
assert.strictEqual(I18n.setLanguage("fr"), false);
assert.strictEqual(I18n.language, "es");

const files = ["index.html", "board.html", "app.js", "board.js", "replay.js", "model.js", "abilities.js"];
const keys = new Set();
for (const file of files) {
  const source = fs.readFileSync(path.join(__dirname, "..", "web", file), "utf8");
  for (const match of source.matchAll(/["']((?:language|index|app|reason|model|board|replay|api)\.[\w]+)["']/g)) keys.add(match[1]);
}
for (const language of ["en", "es"]) {
  I18n.setLanguage(language);
  for (const key of keys) assert.notStrictEqual(I18n.t(key), key, `${key} is missing for ${language}`);
}
I18n.setLanguage("en");
console.log("test_i18n ok");