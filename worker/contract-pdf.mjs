// Deterministic ASCII PDF with fixed-width line wrapping and bounded pages.
const ascii=s=>String(s??"").normalize("NFKD").replace(/\p{M}/gu,"").replace(/£/g,"GBP ").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,"-").replace(/[^\x20-\x7e\n]/g,"?");
const esc=s=>s.replace(/[\\()]/g,"\\$&");
export function contractPdf(row){
 const title="OrbiTrading | Contract confirmation";
 const content=ascii("Account: "+row.email+"\nContract reference: "+row.session_id+"\nPolicy version: "+row.policy_version+"\nRecorded consent (UTC): "+new Date(row.consent_at).toISOString()+"\nConfirmation created (UTC): "+new Date(row.created_at).toISOString()+"\n\n"+row.body);
 const lines=[];for(const paragraph of content.split("\n")){if(!paragraph){lines.push("");continue;}let s=paragraph;while(s.length>80){let cut=s.lastIndexOf(" ",80);if(cut<1)cut=80;lines.push(s.slice(0,cut));s=s.slice(cut).trimStart();}lines.push(s);}
 const pages=[];for(let i=0;i<lines.length;i+=44)pages.push(lines.slice(i,i+44));
 const objs=["<< /Type /Catalog /Pages 2 0 R >>","", "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"];
 const kids=[];pages.forEach((ls,i)=>{const page=objs.length+1,stream=page+1;kids.push(page+" 0 R");const ops=["0.13 0.12 0.22 rg","BT /F2 18 Tf 46 790 Td ("+esc(title)+") Tj ET","0.45 0.34 0.72 RG 46 775 m 549 775 l S","0.12 0.12 0.15 rg","BT /F1 10 Tf 15 TL 46 750 Td",...ls.map((l,j)=>(j?"T* ":"")+"("+esc(l)+") Tj"),"ET","BT /F1 9 Tf 46 39 Td (Page "+(i+1)+" of "+pages.length+") Tj ET"].join("\n");objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+stream+" 0 R >>","<< /Length "+ops.length+" >>\nstream\n"+ops+"\nendstream");});
 objs[1]="<< /Type /Pages /Count "+pages.length+" /Kids ["+kids.join(" ")+"] >>";
 let out="%PDF-1.4\n",offsets=[0];objs.forEach((o,i)=>{offsets.push(out.length);out+=(i+1)+" 0 obj\n"+o+"\nendobj\n";});const xref=out.length;out+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";return new TextEncoder().encode(out);
}
