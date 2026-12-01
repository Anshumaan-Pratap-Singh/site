/* Preserve CSS token boundaries, all string and URL content, and cascade. */
module.exports=function compactCSS(css){
 let out="",quote="",i=0;
 while(i<css.length){
  const ch=css[i];
  if(ch==="\\"){out+=css.slice(i,i+2);i+=2;continue}
  if(quote){out+=ch;if(ch===quote)quote="";i++;continue}
  if(ch==='"'||ch==="'"){quote=ch;out+=ch;i++;continue}
  if(css.slice(i,i+4).toLowerCase()==="url("){
    let j=i+4,q="";for(;j<css.length;j++){const x=css[j];if(x==="\\"){j++;continue}if(q){if(x===q)q="";continue}if(x==='"'||x==="'"){q=x;continue}if(x===")")break;}
    out+=css.slice(i,j+1);i=j+1;continue;
  }
  if(ch==="/"&&css[i+1]==="*"){
   const end=css.indexOf("*/",i+2);if(end<0)throw Error("Unclosed CSS comment");
   if(!(/\s/.test(css[i-1]||" ")&&/\s/.test(css[end+2]||" ")))out+=css.slice(i,end+2);
   i=end+2;continue;
  }
  if(ch===" "||ch==="\t"||ch==="\n"||ch==="\r"||ch==="\f"){
    if(!/[ \t\n\r\f]/.test(out.at(-1)||""))out+=" ";i++;continue;
  }
  out+=ch;i++;
 }
 if(quote)throw Error("Unclosed CSS string");
 return out;
};
