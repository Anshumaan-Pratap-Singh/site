import {createClient} from "@libsql/client/web";
import {tursoConfig} from "../tracker/turso-db.mjs";
const name="tracker_migration_manifest";
let client;
try{
  client=createClient(tursoConfig(process.env.TURSO_DATABASE_URL,process.env.TURSO_AUTH_TOKEN));
  const schema=await client.execute("SELECT type,name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name");
  const count=schema.rows.length;
  if(count===0){
    console.log("Preflight: empty destination (0 user schema objects).");
    // Reserve the empty database atomically so historical benchmark runs cannot
    // repopulate it. The old benchmark refuses unrecognised nonempty databases.
    await client.batch([
      "CREATE TABLE tracker_migration_manifest(id INTEGER PRIMARY KEY CHECK(id=1),state TEXT NOT NULL CHECK(state IN ('reserved','verified')))",
      "INSERT INTO tracker_migration_manifest(id,state) VALUES(1,'reserved')"
    ],"write");
  }else if(count!==1||schema.rows[0].type!=="table"||schema.rows[0].name!==name){
    throw Object.assign(Error("Destination is not empty or reserved"),{code:"DESTINATION_NOT_EMPTY"});
  }
  const rows=await client.execute("SELECT id,state FROM tracker_migration_manifest");
  if(rows.rows.length!==1||rows.rows[0].id!==1||rows.rows[0].state!=="reserved")throw Object.assign(Error("Unexpected marker"),{code:"INVALID_RESERVATION"});
  console.log("PASS: original Turso credentials work; destination reserved for production migration.");
  console.log("No synthetic fixture, production records, or destructive statements were executed.");
}catch(error){
  // Never print a client exception, endpoint, SQL result, token, or existing data.
  const code=typeof error?.code==="string"&&/^[A-Z0-9_]{1,80}$/.test(error.code)?error.code:"PREFLIGHT_FAILED";
  console.error("Turso destination preflight: "+code);
  process.exitCode=1;
}finally{client?.close();}
