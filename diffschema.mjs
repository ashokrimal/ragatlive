import { SCHEMA_SQL } from "./src/server/db/schema.ts";
import { readdirSync, readFileSync } from "node:fs";
const files = readdirSync("./migrations").filter(n=>n.endsWith(".sql")).sort();
const sql = files.map(n=>readFileSync("./migrations/"+n,"utf8").trim()).join("\n");
const a=SCHEMA_SQL.trim(), b=sql.trim();
console.log("equal", a===b, "lenA", a.length, "lenB", b.length);
let i=0;
while (i<a.length && i<b.length && a[i]===b[i]) i++;
console.log("first diff at", i);
console.log("A around:", JSON.stringify(a.slice(Math.max(0,i-120), i+120)));
console.log("B around:", JSON.stringify(b.slice(Math.max(0,i-120), i+120)));
'