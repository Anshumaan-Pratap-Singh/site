// Role Fit "fix and recheck" in the uploaded format: line diff, zip round trip, PDF edits.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {diffLines,pdfText,editPdf,zip,unzip} from "../role-fit-edit.mjs";

test("diffLines finds changed, inserted and removed lines",()=>{
  assert.deepEqual(diffLines(["a","b","c"],["a","B","c"]),[{a0:1,a1:2,b0:1,b1:2}]);
  assert.deepEqual(diffLines(["a","b"],["a","b"]),[]);
  // A pure insertion joins the line before it.
  assert.deepEqual(diffLines(["a","b"],["a","x","b"]),[{a0:0,a1:1,b0:0,b1:2}]);
  assert.deepEqual(diffLines(["a","b","c"],["a","c"]),[{a0:1,a1:2,b0:1,b1:1}]);
});

test("zip and unzip round trip, including a deflated entry",async()=>{
  const enc=new TextEncoder(),files=[{name:"[Content_Types].xml",data:enc.encode("<x/>")},{name:"word/document.xml",data:enc.encode("héllo ".repeat(50))}];
  const back=await unzip(zip(files));
  assert.deepEqual(back.map(f=>[f.name,new TextDecoder().decode(f.data)]),files.map(f=>[f.name,new TextDecoder().decode(f.data)]));
  const {deflateRawSync}=await import("node:zlib");
  // Hand-build a one-entry deflated zip by patching a stored one.
  const raw=enc.encode("abcabcabc".repeat(20)),d=new Uint8Array(deflateRawSync(raw));
  const z=zip([{name:"a.txt",data:d}]),v=new DataView(z.buffer);
  const cd=z.length-22-(46+5);v.setUint16(8,8,true);v.setUint16(cd+10,8,true);v.setUint32(cd+24,raw.length,true);
  assert.equal(new TextDecoder().decode((await unzip(z))[0].data),new TextDecoder().decode(raw));
  await assert.rejects(unzip(enc.encode("not a zip at all, just some text here")),/Not a zip/);
});

test("editPdf writes the edited line into the PDF and removes the old wording",async()=>{
  const {readPdfLayout}=await import("../role-fit-pdf.mjs");
  const pdfjs=await import("../pdfjs/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc=new URL("../pdfjs/pdf.worker.min.mjs",import.meta.url).href;
  const lib=await import("../pdfjs/pdf-lib.min.mjs");
  const read=b=>readPdfLayout(pdfjs,b);
  for(const name of ["clean","twocol","cramped"]){
    const bytes=new Uint8Array(fs.readFileSync(new URL("./fixtures/role-fit/"+name+".pdf",import.meta.url)));
    const layout=await read(bytes.slice()),ls=pdfText(layout).split("\n");
    const i=ls.reduce((b,l,j)=>l.length>ls[b].length?j:b,0),old=ls[i];
    ls[i]="EDITED LINE raised returns by 12%";
    const out=await editPdf(lib,bytes.slice(),layout,ls.join("\n"),read);
    const after=pdfText(await read(out.bytes.slice()));
    assert.ok(after.includes("EDITED LINE"),name+": new text drawn");
    assert.ok(!after.includes(old),name+": old text removed");
    // Lines that were not edited are still there.
    for(const [j,l] of ls.entries())if(j!==i&&l.length>12)assert.ok(after.includes(l),name+": kept "+l);
    // Unchanged text gives the same file back.
    const same=await editPdf(lib,bytes.slice(),layout,pdfText(layout),read);
    assert.equal(same.changed,0);
  }
});
