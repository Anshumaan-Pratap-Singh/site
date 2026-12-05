// Builds the CONTRACT_SNAPSHOT text (stored in contract confirmations) from the terms and
// subscription policy pages. Run `node scripts/contract-snapshot.mjs` and paste the output into
// worker/billing.mjs, then bump POLICY_VERSION. tests/legal-snapshot.test.mjs keeps them in sync.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const entities={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&#39;":"'","&nbsp;":" "};
export function legalBlocks(html){
  const article=html.slice(html.indexOf("<article>")+9,html.indexOf("</article>"));
  const out=[];
  for(const m of article.matchAll(/<(h2|p|dt|dd|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/g)){
    const t=m[2].replace(/<[^>]+>/g,"").replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g,e=>entities[e]).replace(/\s+/g," ").trim();
    if(t)out.push(t);
  }
  return out;
}
export function contractSnapshot(root=new URL("../",import.meta.url)){
  const read=p=>readFileSync(new URL(p,root),"utf8");
  return [...legalBlocks(read("legal/terms/index.html")),"SUBSCRIPTION AND REFUND POLICY",...legalBlocks(read("legal/subscriptions/index.html"))].join("\n\n");
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(contractSnapshot()));
