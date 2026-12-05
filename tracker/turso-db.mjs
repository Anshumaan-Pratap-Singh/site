// Narrow D1-compatible facade. An HTTP client is created and closed per invocation,
// never shared across Worker request I/O contexts. Never retry ambiguous writes.
const statement=Symbol("libsql statement");
export function tursoConfig(url,token){
  if(typeof url!=="string"||typeof token!=="string"||!token.trim())throw Error("Missing Turso credentials");
  const parsed=new URL(url.trim().replace(/^libsql:/i,"https:"));
  if(parsed.protocol!=="https:"||!parsed.hostname.endsWith(".turso.io")||parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=="/"||parsed.port)throw Error("Invalid Turso endpoint");
  return {url:parsed.href,authToken:token.trim(),intMode:"number"};
}
function result(value){
  return {success:true,results:value.rows.map(row=>Object.fromEntries(value.columns.map(key=>[key,row[key]]))),
    meta:{changes:value.rowsAffected,last_row_id:value.lastInsertRowid==null?null:Number(value.lastInsertRowid)}};
}
export function tursoDatabase(client,{cacheIdentity}={}){
  let calls=0,statements=0;
  function prepare(sql,args=[]){
    const q={sql,args};
    const execute=async()=>{calls++;statements++;return result(await client.execute(q));};
    return {[statement]:q,bind(...values){return prepare(sql,values);},all:execute,run:execute,
      async first(column){const row=(await execute()).results[0];return column===undefined?row??null:row?.[column]??null;}};
  }
  return {cacheIdentity,prepare,metrics:()=>({calls,statements}),
    async batch(prepared){
      if(!prepared.length)return [];
      const queries=prepared.map(s=>{if(!s[statement])throw Error("Foreign prepared statement");return s[statement];});
      calls++;statements+=queries.length;
      // A write-mode batch provides the same all-or-nothing contract as D1.batch,
      // including mixed SELECT, RETURNING, and mutation statements.
      const values=await client.batch(queries,"write");
      return values.map(result);
    }};
}
