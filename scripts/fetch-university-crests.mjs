// Fetch university crests from Wikimedia Commons into logos/universities/ (run by
// .github/workflows/university-crests.yml; the app never loads third-party images at runtime).
// For each university: Wikidata coat of arms (P94), else seal (P158, SVG), else logo (P154).
// scripts/university-crests.json can pin a Commons file ("file") or drop one ("skip": true).
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import sharp from "sharp";
import {optimize} from "svgo";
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
// Most recent image: preferred-rank statement first, then the latest start time (P580), then the last listed.
const claim=(e,p)=>{
 const all=(e?.claims?.[p]||[]).filter(c=>c.rank!=="deprecated"&&c.mainsnak?.datavalue?.value);
 if(!all.length)return "";
 const when=c=>{const t=c.qualifiers?.P580?.[0]?.datavalue?.value?.time;return t?Date.parse(t.replace(/^\+/,"").replace(/-00/g,"-01"))||0:0;};
 const pref=all.filter(c=>c.rank==="preferred"),pool=pref.length?pref:all;
 return pool.map((c,i)=>[c,when(c),i]).sort((a,b)=>b[1]-a[1]||b[2]-a[2])[0][0].mainsnak.datavalue.value;
};
const usable=f=>f&&!/\.gif$/i.test(f);
async function vectorCrest(file,host="commons.wikimedia.org"){
   // Vector: keep the original drawing (optimised), cropped to the visible artwork.
   const raw=(await get("https://"+host+"/wiki/Special:FilePath/"+encodeURIComponent(file),"buffer")).toString("utf8");
   let svg=optimize(raw,{multipass:true,plugins:[{name:"preset-default",params:{overrides:{removeViewBox:false}}},"removeDimensions",{name:"removeAttrs",params:{attrs:["data-.*"]}}]}).data;
   if(/<script|\son\w+=|<foreignObject|href="(?!#)/i.test(svg))throw Error("unsafe SVG content");
   const vb=svg.match(/viewBox="([-\d.e]+)[ ,]+([-\d.e]+)[ ,]+([-\d.e]+)[ ,]+([-\d.e]+)"/);
   if(!vb)throw Error("SVG without viewBox");
   const [x0,y0,vw,vh]=vb.slice(1).map(Number),R=1024/Math.max(vw,vh);
   const t=await sharp(Buffer.from(svg),{density:72*R}).ensureAlpha().trim({threshold:6}).toBuffer({resolveWithObject:true});
   const fullW=Math.round(vw*R),fullH=Math.round(vh*R);
   const left=-(t.info.trimOffsetLeft||0),top=-(t.info.trimOffsetTop||0);
   const nx=x0+left/R,ny=y0+top/R,nw=t.info.width/R,nh=t.info.height/R;
   const r=v=>+v.toFixed(2);
   svg=svg.replace(vb[0],`viewBox="${r(nx)} ${r(ny)} ${r(nw)} ${r(nh)}"`);
   if(svg.length>400000)throw Error("SVG too large: "+svg.length);
   return [Buffer.from(svg),Math.round(192*nw/nh),192];
}
// Merge with an earlier run so a partial (_only) rerun keeps the other entries.
const manifest=(()=>{try{return JSON.parse(readFileSync(new URL("manifest.json",out),"utf8"))}catch{return {}}})(),failed=[],tiles=[];
for(const [id,,name] of UNIVERSITIES){
 if(id==="other"||overrides._only&&!overrides._only.includes(id))continue;
 const o=overrides[id]||{};
 if(o.skip){continue;}
 let file=o.file,kind=o.kind||"pinned";
 try{
  if(!file){
   const qid=o.qid||(await api("action=wbsearchentities&language=en&type=item&limit=1&search="+encodeURIComponent(o.search||name))).search?.[0]?.id;
   if(!qid)throw Error("no Wikidata item");
   const e=(await api("action=wbgetentities&props=claims|sitelinks&ids="+qid)).entities[qid];
   const crest=claim(e,"P94"),seal=claim(e,"P158"),logo=claim(e,"P154");
   [file,kind]=usable(crest)?[crest,"crest"]:usable(logo)?[logo,"logo"]:usable(seal)?[seal,"seal"]:[];
   if(!file){
    // Fallback: the lead (infobox) image of the English Wikipedia article, usually the current crest, seal or logo.
    const title=e?.sitelinks?.enwiki?.title;
    if(title){
     const q=await get("https://en.wikipedia.org/w/api.php?format=json&action=query&prop=pageimages&piprop=name&pilicense=any&redirects=1&titles="+encodeURIComponent(title));
     const page=Object.values(q?.query?.pages||{})[0];
     if(usable(page?.pageimage)){file=page.pageimage;kind="enwiki";}
    }
   }
   if(!file)throw Error("no usable image on "+qid);
  }
  const host=kind==="enwiki"||o.host==="en"?"en.wikipedia.org":"commons.wikimedia.org";
  let data,w,h,ext,vector=null;
  if(/\.svg$/i.test(file))try{vector=await vectorCrest(file,host);}catch(e){console.log("raster fallback",id,String(e.message||e));}
  if(vector){[data,w,h]=vector;ext="svg";}
  if(!vector){
   const input=await get("https://"+host+"/wiki/Special:FilePath/"+encodeURIComponent(file)+"?width=1024","buffer");
   const trimmed=await sharp(input).ensureAlpha().trim({threshold:6}).png().toBuffer();
   const img=await sharp(trimmed).resize({height:192,width:576,fit:"inside",kernel:"lanczos3"}).webp({quality:96,alphaQuality:100,smartSubsample:true,effort:6}).toBuffer({resolveWithObject:true});
   data=img.data;w=img.info.width;h=img.info.height;ext="webp";
  }
  writeFileSync(new URL(id+"."+ext,out),data);
  manifest[id]={w,h,ext,kind,file,bytes:data.length};
  const preview=ext==="svg"?await sharp(data,{density:300}).resize({height:192,width:576,fit:"inside"}).png().toBuffer({resolveWithObject:true}):{data,info:{width:w,height:h}};
  tiles.push({id,buf:preview.data,w:preview.info.width,h:preview.info.height});
  console.log(id,kind,ext,w+"x"+h,data.length+"B",file);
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
