// Add a separate custom practice preset without changing named test modes.
const helper="function orbiCustomPractice(game){\n const presets=window.OrbiPracticePresets;\n if(game.fixed||!presets||!Object.hasOwn(presets,game.id))return null;\n const values=presets[game.id],out={...game.presets.Easy};\n if(!values||typeof values!==\"object\"||!Object.keys(values).length)return null;\n for(const [key,value] of Object.entries(values)){\n  const field=game.fields.find(f=>f.key===key&&!f.hidden&&!f.always);\n  if(!field||!Object.hasOwn(out,key)||!Number.isSafeInteger(value))return null;\n  if(field.type===\"num\"&&(value<field.min||value>field.max))return null;\n  if(field.type===\"sel\"&&!field.choices?.some(c=>c.value===value))return null;\n  if(![\"num\",\"sel\"].includes(field.type))return null;\n  out[key]=value;\n }\n // Existing game constraints remain authoritative; never weaken a real-test\n // configuration, change score logic, or enable an invalid custom setup.\n try{if(game.check?.(clampCfg(game,out,\"Custom\")))return null;}catch{return null;}\n return out;\n}";

module.exports=function practicePresets(app){
 const start=app.indexOf("function Setup({ game, go, back, backLabel })"),end=app.indexOf("var TIP_KIT =",start);
 if(start<0||end<=start)throw Error("Practice setup boundaries changed");
 let block=app.slice(start,end);
 const change=(x,y)=>{if(block.split(x).length!==2)throw Error("Practice preset insertion changed");block=block.replace(x,()=>y);};
 change("const editAll = diff === \"Custom\";","const platformPreset = orbiCustomPractice(game);\n    const editAll = diff === \"Custom\";");
 change("big.forEach((f) => tvRows.push(","if (platformPreset) tvRows.push(TH(\"div\", { key: \"__preset\", className: \"tv-row tv-preset\" }, TH(\"span\", { className: \"tv-lbl\" }, \"Practice preset\"), TH(\"button\", { type: \"button\", className: \"ghost sm\", onClick: () => { setDiff(\"Custom\"); setCfg(platformPreset); } }, \"Use platform practice preset\")));\n    big.forEach((f) => tvRows.push(");
 return app.slice(0,start)+helper+"\n"+block+app.slice(end);
};
