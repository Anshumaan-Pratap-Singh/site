import { randomUUID } from "node:crypto";
import { sourceById, firmById, sources } from "../tracker/registry.mjs";

const [selector, value = "", size = "20"] = process.argv.slice(2);
const limit = Number(size);
const valid = selector==="all" || selector==="failed" || selector==="source" && sourceById.has(value) ||
  selector==="firm" && firmById.has(value) || selector==="adapter" && sources.some(source=>source.adapter===value);
if (!valid || !Number.isSafeInteger(limit) || limit<1 || limit>100 || (["all","failed"].includes(selector)&&value!=="")) {
  process.stderr.write("Usage: node scripts/tracker-validation.mjs all|failed '' [1–100] or source|firm|adapter <registry ID> [1–100]\n");
  process.exitCode=1;
} else {
  const quote = value => "'"+value.replaceAll("'","''")+"'";
  const now=Date.now(), id=randomUUID();
  process.stderr.write("Validation request "+id+" expires in 24 hours. The scheduler processes eligible due sources only.\n");
  process.stdout.write(`INSERT INTO tracker_manual(id,selector,value,created,expires,max_sources)
VALUES (${quote(id)},${quote(selector)},${quote(value)},${now},${now+86400000},${limit});
`);
}
