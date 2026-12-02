import { writeFileSync } from "node:fs";
import { sources } from "../tracker/registry.mjs";

writeFileSync(new URL("../tracker/sources.json", import.meta.url), JSON.stringify(sources, null, 2) + "\n");
