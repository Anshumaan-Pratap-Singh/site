/* Preserve CSS token boundaries, all string and URL content, and cascade. */
module.exports=function compactCSS(css){
 const chunks=[];
 let quote="",i=0,last="";
 function append(value){chunks.push(value);last=value.at(-1);}
 while(i<css.length){
  const ch=css[i];
  if(ch==="\\"){append(css.slice(i,i+2));i+=2;continue}
  if(quote){append(ch);if(ch===quote)quote="";i++;continue}
  if(ch==='"'||ch==="'"){quote=ch;append(ch);i++;continue}
  if(css.slice(i,i+4).toLowerCase()==="url("){
    let j=i+4,q="";for(;j<css.length;j++){const x=css[j];if(x==="\\"){j++;continue}if(q){if(x===q)q="";continue}if(x==='"'||x==="'"){q=x;continue}if(x===")")break;}
    append(css.slice(i,j+1));i=j+1;continue;
  }
  if(ch==="/"&&css[i+1]==="*"){
   const end=css.indexOf("*/",i+2);if(end<0)throw Error("Unclosed CSS comment");
   if(!(/\s/.test(css[i-1]||" ")&&/\s/.test(css[end+2]||" ")))append(css.slice(i,end+2));
   i=end+2;continue;
  }
  if(ch===" "||ch==="\t"||ch==="\n"||ch==="\r"||ch==="\f"){
    if(!/[ \t\n\r\f]/.test(last))append(" ");i++;continue;
  }
  append(ch);i++;
 }
 if(quote)throw Error("Unclosed CSS string");
 return chunks.join("");
};
