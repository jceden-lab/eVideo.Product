// Read-only: extracts the evideo.tour.state.v1 value from the isolated WebView2
// Local Storage leveldb files (no writes, no app interaction).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) { console.error("usage: readTourState.mjs <leveldb dir>"); process.exit(2); }
const files = readdirSync(dir).filter(name => /\.(log|ldb)$/i.test(name));
const results = [];
for (const name of files) {
  const full = join(dir, name);
  let bytes;
  try { bytes = readFileSync(full); } catch (error) { results.push({ file: name, error: String(error.code ?? error) }); continue; }
  // LevelDB localStorage record: ASCII key ("_<origin>\0\1evideo.tour.state.v1") then
  // a 0x01 marker followed by the value encoded as UTF-16LE JSON.
  const key = Buffer.from("evideo.tour.state.v1", "ascii");
  let from = 0;
  while (true) {
    const at = bytes.indexOf(key, from);
    if (at < 0) break;
    from = at + 1;
    let cursor = at + key.length;
    // skip the record header bytes up to the opening brace of the JSON value
    while (cursor < bytes.length && bytes[cursor] !== 0x7b) cursor++;
    if (cursor >= bytes.length) continue;
    for (const encoding of ["utf8", "utf16le"]) {
      const text = bytes.subarray(cursor).toString(encoding);
      let depth = 0, end = -1;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === "{") depth++;
        else if (ch === "}") { depth--; if (depth === 0) { end = i; break; } }
      }
      if (end < 0) continue;
      try {
        results.push({ file: name, mtime: statSync(full).mtime.toISOString(), encoding, state: JSON.parse(text.slice(0, end + 1)) });
        break;
      } catch { /* try next encoding */ }
    }
  }
}
console.log(JSON.stringify(results, null, 2));
