// Derive a protected admin catalogue from the exact compiled lesson data.
// The only code evaluated at build time is trusted, checked-in lesson definitions.
const {Script}=require("node:vm");
const fields=["title","desc","intro","sections","examples","traps","tips"];
const normal="const LESSONS = [...TIP_LP1, ...TIP_LP2, ...TIP_LP4];",course="const COURSE_LESSONS = TIP_LP3;";
const overlay="function orbiApplyLessonEdits(rows){\n const overrides=window.OrbiLessonOverrides;\n if(!overrides||typeof overrides!==\"object\")return rows;\n const allowed=new Set([\"title\",\"desc\",\"intro\",\"sections\",\"examples\",\"traps\",\"tips\"]);\n return rows.map(row=>{\n  if(!Object.hasOwn(overrides,row.id))return row;\n  const revision=overrides[row.id],patch=revision?.patch,original=revision?.original;\n  if(!patch||!original||Object.keys(patch).some(k=>!allowed.has(k)||JSON.stringify(original[k])!==JSON.stringify(row[k])))return row;\n  return {...row,...patch};\n });\n}";
module.exports=function prepareLessons(app,write){
 const from=app.indexOf("var TIP_LP1 ="),to=app.indexOf("var TIP_LEARN_DATA =",from);
 if(from<0||to<=from)throw Error("Lesson manifest boundaries changed");
 const raw=new Script(app.slice(from,to)+"\nJSON.stringify([...TIP_LP1,...TIP_LP2,...TIP_LP3,...TIP_LP4]);",{filename:"lesson-manifest.js"}).runInNewContext(Object.create(null),{timeout:2000});
 const lessons=JSON.parse(raw).map(row=>({id:row.id,group:row.group,topic:row.group,difficulty:"Lesson",...Object.fromEntries(fields.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]))}));
 if(lessons.length<1||new Set(lessons.map(x=>x.id)).size!==lessons.length||lessons.some(x=>!x.id||!x.group||!x.title))throw Error("Invalid lesson catalogue");
 write("data/lessons.json",JSON.stringify({lessons}));
 if(app.split(normal).length!==2||app.split(course).length!==2)throw Error("Lesson overlay insertion points changed");
 return app.replace(normal,()=>overlay+"\n  const LESSONS = orbiApplyLessonEdits([...TIP_LP1, ...TIP_LP2, ...TIP_LP4]);").replace(course,"const COURSE_LESSONS = orbiApplyLessonEdits(TIP_LP3);");
};
