// Fetch university crests from Wikimedia Commons into logos/universities/ (run by
// .github/workflows/university-crests.yml; the app never loads third-party images at runtime).
// For each university: Wikidata coat of arms (P94), else seal (P158, SVG), else logo (P154).
// scripts/university-crests.json can pin a Commons file ("file") or drop one ("skip": true).
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import sharp from "sharp";
import {UNIVERSITIES} from "../worker/universities.mjs";
const overrides=JSON.parse(readFileSync(new URL("./university-crests.json",import.meta.url),"utf8"));
const out=new URL("../logos/universities/",import.meta.url);mkdirSync(out,{recursive:true});
const UA={"user-agent":"OrbiTradingBadgeFetch/1.0 (https://orbitrading.org; support@orbitrading.org)"};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url,as="json"){
 for(let t=0;t<5;t++){
  const res=await fetch(url,{headers:UA});
  if(res.ok){try{return as==="json"?await res.json():Buffer.from(await res.arrayBuffer())}catch{}}
  else if(res.status===404)throw Error("HTTP 404");
  await sleep(3000*(t+1));
 }
 throw Error("failed "+url);
}
const api=p=>get("https://www.wikidata.org/w/api.php?format=json&"+p);
const claim=(e,p)=>e?.claims?.[p]?.[0]?.mainsnak?.datavalue?.value||"";
const usable=f=>f&&!/\.(jpe?g|gif)$/i.test(f);
const manifest={},failed=[],tiles=[];
for(const [id,,name] of UNIVERSITIES){
 if(id==="other"||overrides._only&&!overrides._only.includes(id))continue;
 const o=overrides[id]||{};
 if(o.skip){continue;}
 let file=o.file,kind=o.kind||"pinned";
 try{
  if(!file){
   const qid=o.qid||(await api("action=wbsearchentities&language=en&type=item&limit=1&search="+encodeURIComponent(o.search||name))).search?.[0]?.id;
   if(!qid)throw Error("no Wikidata item");
   const e=(await api("action=wbgetentities&props=claims&ids="+qid)).entities[qid];
   const crest=claim(e,"P94"),seal=claim(e,"P158"),logo=claim(e,"P154");
   [file,kind]=usable(crest)?[crest,"crest"]:usable(seal)&&/\.svg$/i.test(seal)?[seal,"seal"]:usable(logo)?[logo,"logo"]:[];
   if(!file)throw Error("no usable image on "+qid);
  }
  const input=await get("https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(file)+"?width=1024","buffer");
  const trimmed=await sharp(input).ensureAlpha().trim({threshold:6}).png().toBuffer();
  const img=await sharp(trimmed).resize({height:192,width:576,fit:"inside",kernel:"lanczos3"}).webp({quality:96,alphaQuality:100,smartSubsample:true,effort:6}).toBuffer({resolveWithObject:true});
  writeFileSync(new URL(id+".webp",out),img.data);
  manifest[id]={w:img.info.width,h:img.info.height,kind,file};
  tiles.push({id,buf:img.data,w:img.info.width,h:img.info.height});
  console.log(id,kind,img.info.width+"x"+img.info.height,img.data.length+"B",file);
 }catch(e){failed.push(id);console.log("FAILED",id,String(e.message||e));}
 await sleep(200);
}
writeFileSync(new URL("manifest.json",out),JSON.stringify(manifest,null,1)+"\n");
// Review sheet (not shipped): every image on dark and light backgrounds with its id.
const cols=8,cw=600,ch=240,rows=Math.ceil(tiles.length/cols);
for(const [bg,fg,name] of [["#171820","#c5c7d7","dark"],["#f5f6fa","#171820","light"]]){
 const comps=[];
 tiles.forEach((t,i)=>{const x=(i%cols)*cw,y=Math.floor(i/cols)*ch;
  comps.push({input:t.buf,left:x+Math.round((cw-t.w)/2),top:y+8});
  comps.push({input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="20"><text x="${cw/2}" y="14" font-family="sans-serif" font-size="12" fill="${fg}" text-anchor="middle">${t.id}</text></svg>`),left:x,top:y+205});});
 await sharp({create:{width:cols*cw,height:rows*ch,channels:4,background:bg}}).composite(comps).png().toFile(new URL("./university-crests-review-"+name+".png",import.meta.url).pathname);
}
console.log("done",Object.keys(manifest).length,"failed",failed.join(","));
