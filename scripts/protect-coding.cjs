const {readFileSync}=require("node:fs"),{join}=require("node:path");

module.exports=function protectCoding(source){
  let from=0;
  const replace=(old,value)=>{
    const i=source.indexOf(old,from);
    if(i<0)throw Error("Coding Bank integration marker missing: "+old.slice(0,80));
    source=source.slice(0,i)+value+source.slice(i+old.length);
  };
  replace('return tipMergeExtra(a,t),a.settings=',`a.orbiCodingEvidence=a.orbiCodingEvidence||{};
  for(const [id,attempt] of Object.entries(t.orbiCodingEvidence||{})){
    if(/^[a-z0-9][a-z0-9-]{0,127}$/.test(id)&&Number.isFinite(attempt?.ts)&&(!Object.hasOwn(a.orbiCodingEvidence,id)||attempt.ts>a.orbiCodingEvidence[id]?.ts))
      a.orbiCodingEvidence[id]=attempt;
  }
  return tipMergeExtra(a,t),a.settings=`);
  replace('return tipMergeExtra(a,t),a.settings=',`a.orbiCodingBookmarks=a.orbiCodingBookmarks||{};
  for(const [id,bookmark] of Object.entries(t.orbiCodingBookmarks||{})){
    if(/^[a-z0-9][a-z0-9-]{0,127}$/.test(id)&&Number.isFinite(bookmark?.ts)&&typeof bookmark.saved==="boolean"&&
       (!Object.hasOwn(a.orbiCodingBookmarks,id)||bookmark.ts>a.orbiCodingBookmarks[id]?.ts))
      a.orbiCodingBookmarks[id]=bookmark;
  }
  return tipMergeExtra(a,t),a.settings=`);
  replace('m(W.codingQuestions||[])','m((W.codingQuestions||[]).map(q=>q.protected?{...q,bankVersion:W.bankVersion}:q))');
  replace('const supports=(q,l)=>l==="Python"?', 'const supports=(q,l)=>q.protected?q.languages.includes(l):l==="Python"?');
  replace('status==="All"||(status==="Solved")===!!progress.solvedC[q.id]',
    'status==="All"||(status==="Bookmarked"?!!progress.orbiCodingBookmarks?.[q.id]?.saved:(status==="Solved")===!!progress.solvedC[q.id])');
  replace('options:["All","Solved","Unsolved"],value:status,onChange:setStatus',
    'options:["All","Solved","Unsolved","Bookmarked"],value:status,onChange:setStatus');
  replace('if(active)return H(Lg,{key:active.id,p:active,onBack:()=>setSelected(null),crumb:title,color});',
    'if(active)return H(CodingQuestionView,{key:active.id+":"+(active.bankVersion||""),question:active,onBack:()=>setSelected(null),crumb:title,color});');
  from=source.indexOf('function Lg({p:e,onBack:t,crumb:qt,color:qc}){');
  replace('function Lg({p:e,onBack:t,crumb:qt,color:qc}){',readFileSync(join(__dirname,"../src/coding-library.js"),"utf8")+
  `\nfunction Lg({p:baseQuestion,onBack:t,crumb:qt,color:qc}){
   const [loadedHints,setLoadedHints]=lt.useState(null),[loadedEditorial,setLoadedEditorial]=lt.useState(null);
   const [libraryMessage,setLibraryMessage]=lt.useState("");
   const e=attachCodingParts(baseQuestion,loadedHints,loadedEditorial);
   async function nextHint(){
     try{
       setLibraryMessage("");
       if(baseQuestion.protected&&!loadedHints){setLibraryMessage("Loading hints…");setLoadedHints((await fetchCodingPart(baseQuestion,"hints")).hints);setLibraryMessage("");}
       g(count=>Math.min(count+1,baseQuestion.hintCount??e.hints.length));
     }catch(error){setLibraryMessage(error.message);}
   }
   async function openEditorial(){
     if(b){x(false);return;}
     try{
       setLibraryMessage("");
       if(baseQuestion.protected&&!loadedEditorial){setLibraryMessage("Loading editorial…");setLoadedEditorial(await fetchCodingPart(baseQuestion,"editorial"));setLibraryMessage("");}
       x(true);
     }catch(error){setLibraryMessage(error.message);}
   }`);
  replace('K=!!a.solvedC[e.id];','K=!!a.solvedC[e.id],marked=!!a.orbiCodingBookmarks?.[e.id]?.saved;');
  replace('onClick:()=>l(e.id),children:[(0,N.jsx)(se,{name:K?"x":"check"}),K?"Mark Unsolved":"Mark Solved"]})',
  `onClick:()=>l(e.id),children:[(0,N.jsx)(se,{name:K?"x":"check"}),K?"Mark Unsolved":"Mark Solved"]}),
   (0,N.jsx)("button",{className:"btn sm","aria-pressed":marked,onClick:()=>tipUpdate(P=>{
     P.orbiCodingBookmarks={...P.orbiCodingBookmarks,[e.id]:{saved:!marked,ts:Date.now()}};
   }),children:marked?"Bookmarked":"Bookmark"})`);
  replace('d==="Python"?lm().catch(()=>{}):TIP.cpp.warm()', 'if(!baseQuestion.protected){d==="Python"?lm().catch(()=>{}):TIP.cpp.warm()}');
  replace('function RC(){E(null);TIP.cpp.run(M,G=>q(G),G=>{',
  `async function RC(all=true){
    E(null);
    let code=M,expectedChecks=0;
    if(baseQuestion.protected&&e.cpp.driver){
      q(all?"Loading evaluation cases…":"Loading sample cases…");
      try{
        const spec=await fetchCodingPart(baseQuestion,all?"evaluation":"sample");
        code+="\\n"+spec.cppDriver;
        expectedChecks=spec.checkCount;
      }catch(error){q(null);E({lang:"C++",fatal:error.message});return;}
    }
    TIP.cpp.run(code,G=>q(G),G=>{`);
  replace('ne&&!K&&(l(e.id,!0),o("All tests passed \\u2014 marked as solved"))})}',
  `if(all&&ne&&(!expectedChecks||Z.length===expectedChecks)){
     if(expectedChecks)tipUpdate(P=>{P.orbiCodingEvidence={...P.orbiCodingEvidence,[e.id]:{ts:Date.now(),lang:"C++",tests:expectedChecks}};return P;});
     if(!K){l(e.id,!0);o("All tests passed — marked as solved");}
   }
  })}`);
  replace('let Z=await o6(e,M,G,H=>q(H));','const problem=baseQuestion.protected?{...e,python:(await fetchCodingPart(baseQuestion,G?"evaluation":"sample")).python}:e;let Z=await o6(problem,M,G,H=>q(H));');
  replace('E({lang:"Python",all:G,...Z});', `E({lang:"Python",all:G,...Z,
    results:Z.results.map(row=>{if(!row.hidden)return row;const {got,expected,...summary}=row;return summary;}),
    tests:problem.python.tests.map(test=>test.hidden?{hidden:true}:test)
  });`);
  replace('Z.results.length===(e.python.tests||[]).length','Z.results.length===(problem.python.tests||[]).length');
  replace('let I=e.python&&e.python.tests||[],U=I.filter(G=>!G.hidden),Y=I.length-U.length;',
    'let I=e.python&&e.python.tests||[],U=I.filter(G=>!G.hidden),Y=e.evaluationCount??I.length-U.length;');
  replace('U.length," sample test",U.length===1?"":"s",Y?` + ${Y} hidden test${Y===1?"":"s"} on Submit`',
    '(e.sampleCount??U.length)," sample test",(e.sampleCount??U.length)===1?"":"s",Y?` + ${Y} evaluation case${Y===1?"":"s"} on Submit`');
  replace('(e.hints||[]).length>0&&','(e.hintCount??(e.hints||[]).length)>0&&');
  replace('w<e.hints.length&&','w<(e.hintCount??e.hints.length)&&');
  replace('onClick:()=>g(w+1)','onClick:nextHint');
  replace('w+1," of ",e.hints.length','w+1," of ",e.hintCount??e.hints.length');
  replace('onClick:()=>x(G=>!G)','onClick:openEditorial');
  replace('children:[(0,N.jsxs)("div",{className:"row",children:[(0,N.jsxs)("button",{className:"btn",onClick:openEditorial',
    'children:[libraryMessage&&(0,N.jsx)("div",{className:"small muted",role:"status",children:libraryMessage}),(0,N.jsxs)("div",{className:"row",children:[(0,N.jsxs)("button",{className:"btn",onClick:openEditorial');
  replace('disabled:!!D,onClick:RC,children:[(0,N.jsx)(se,{name:"play"}),"Run Tests"]})',
  'disabled:!!D,onClick:()=>RC(!e.cpp.driver),children:[(0,N.jsx)(se,{name:"play"}),e.cpp.driver?"Run Sample Tests":"Run Tests"]}),e.cpp.driver&&(0,N.jsxs)("button",{className:"btn",disabled:!!D,onClick:()=>RC(true),children:[(0,N.jsx)(se,{name:"check"}),"Submit (all tests)"]})');
  replace('n=t.python.tests||[];','n=e.tests||t.python.tests||[];');
  return source;
};
