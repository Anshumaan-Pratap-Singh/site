"use strict";

// Split top-level rules without treating braces in strings, URLs or nested
// media queries as rule boundaries. Keep the declaration text verbatim.
function rules(source){
 const output=[];
 let start=0,quote="",depth=0,open=0;
 for(let i=0;i<source.length;i++){
  const char=source[i];
  if(quote){
   if(char==="\\")i++;
   else if(char===quote)quote="";
   continue;
  }
  if(char==='"'||char==="'"){quote=char;continue;}
  if(char==="/"&&source[i+1]==="*"){
   const end=source.indexOf("*/",i+2);
   if(end<0)throw Error("Unclosed CSS comment");
   if(depth===0&&source.slice(start,i).trim()==="")start=end+2;
   i=end+1;
   continue;
  }
  if(char==="{"){
   if(depth++===0)open=i;
  }else if(char==="}"&&--depth===0){
   output.push([source.slice(start,open).trim(),source.slice(open+1,i)]);
   start=i+1;
  }else if(char===";"&&depth===0){
   start=i+1;
  }
 }
 return output;
}

function selectors(source){
 const list=[];
 let start=0,depth=0,quote="";
 for(let i=0;i<source.length;i++){
  const char=source[i];
  if(quote){
   if(char==="\\")i++;
   else if(char===quote)quote="";
   continue;
  }
  if(char==='"'||char==="'"){quote=char;continue;}
  if(char==="("||char==="[")depth++;
  if(char===")"||char==="]")depth--;
  if(char===","&&!depth){
   list.push(source.slice(start,i).trim());
   start=i+1;
  }
 }
 list.push(source.slice(start).trim());
 return list;
}

module.exports={rules,selectors};
