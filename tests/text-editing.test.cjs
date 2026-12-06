const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"..","theme-control.js"),"utf8").split('\n\n(()=>{"use strict";const root=')[0];
function el(tagName,props={}){
 return {nodeType:1,tagName,type:"text",readOnly:false,disabled:false,isContentEditable:false,parentElement:null,matches(s){return s===":disabled"&&this.disabled},...props};
}
function setup(auth,fetch){
 const events={},docEvents={},style={},timers=new Map();let timerId=0;
 let selection;
 const window={tipCloud:auth,addEventListener(n,fn){events[n]=fn},getSelection(){return selection}};
 vm.runInNewContext(source,{document:{readyState:"loading",documentElement:{},head:{appendChild(){}},createElement(){return style},addEventListener(n,fn){docEvents[n]=fn}},window,fetch,AbortController,setTimeout(fn,ms){timers.set(++timerId,{fn,ms});return timerId},clearTimeout(id){timers.delete(id)}});
 return {style,timers,refresh:()=>window.OrbiTextAccess.refresh(),start:()=>docEvents.DOMContentLoaded(),fire(type,target,props={}){
  const e={target,cancelable:true,defaultPrevented:false,stopped:false,preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.stopped=true},...props};
  events[type](e);return e;
 },select(anchorNode,focusNode,isCollapsed=false){
  selection={anchorNode,focusNode,isCollapsed,removed:false,removeAllRanges(){this.removed=true}};
  docEvents.selectionchange();return selection.removed;
 }};
}
test("editable fields allow clipboard events, context menus, shortcuts and beforeinput",()=>{
 const s=setup(),host=el("DIV",{isContentEditable:true}),child=el("SPAN",{isContentEditable:true,parentElement:host});
 for(const target of [...["text","search","email","password","tel","url","number"].map(type=>el("INPUT",{type})),el("TEXTAREA"),host,child]){
  for(const type of ["copy","cut","paste","selectstart","contextmenu"])assert.equal(s.fire(type,target).defaultPrevented,false);
  for(const inputType of ["insertFromPaste","insertFromPasteAsQuotation","deleteByCut"])assert.equal(s.fire("beforeinput",target,{inputType}).defaultPrevented,false);
  for(const key of ["a","c","x","v","insert"])for(const modifier of ["ctrlKey","metaKey"]){const e=s.fire("keydown",target,{key,[modifier]:true});assert.equal(e.defaultPrevented,false);assert.equal(e.stopped,false);}
  for(const key of ["insert","delete"])assert.equal(s.fire("keydown",target,{key,shiftKey:true}).defaultPrevented,false);
 }
 assert.match(s.style.textContent,/user-select:text!important/);
 assert.match(s.style.textContent,/user-select:none!important/);
});
test("protected content, readonly and disabled fields stay restricted",()=>{
 const s=setup();
 for(const target of [el("P"),el("INPUT",{readOnly:true}),el("INPUT",{disabled:true}),el("INPUT",{type:"button"}),el("TEXTAREA",{readOnly:true}),el("SPAN",{isContentEditable:false})]){
  for(const type of ["copy","cut","paste","selectstart","contextmenu"])assert.equal(s.fire(type,target).defaultPrevented,true);
  assert.equal(s.fire("beforeinput",target,{inputType:"insertFromPaste"}).defaultPrevented,true);
  assert.equal(s.fire("beforeinput",target,{inputType:"insertText"}).defaultPrevented,false);
  const e=s.fire("keydown",target,{key:"c",ctrlKey:true});assert.equal(e.defaultPrevented,true);assert.equal(e.stopped,true);
  assert.equal(s.fire("keydown",target,{key:"a"}).defaultPrevented,false);
 }
});
test("selection remains inside one editing host, not protected content",()=>{
 const s=setup(),host=el("DIV",{isContentEditable:true}),other=el("DIV",{isContentEditable:true}),child=el("SPAN",{isContentEditable:true,parentElement:host}),text={nodeType:3,parentElement:child},outside=el("P");
 assert.equal(s.select(text,host),false);
 assert.equal(s.select(text,outside),true);
 assert.equal(s.select(host,other),true);
 assert.equal(s.select(outside,outside),true);
 assert.equal(s.select(outside,outside,true),false);
 assert.equal(s.fire("paste",outside,{composedPath:()=>[child,outside]}).defaultPrevented,false);
});

const owner=()=>({uid:"owner",getIdToken:async()=>"verified-token"});
test("only server-verified administrators bypass all clipboard and selection restrictions",async()=>{
 const auth={on:true,user:owner()};let permitted=false;
 const s=setup(auth,async(url,options)=>{assert.equal(url,"/api/admin/access");assert.equal(options.headers.authorization,"Bearer verified-token");assert.equal(options.cache,"no-store");return {ok:permitted,json:async()=>({admin:permitted})}});
 const protectedText=el("P"),readonly=el("TEXTAREA",{readOnly:true});
 assert.equal(await s.refresh(),false);
 assert.equal(s.fire("copy",protectedText).defaultPrevented,true);
 permitted=true;assert.equal(await s.refresh(),true);assert.equal(s.style.media,"not all");
 for(const target of [protectedText,readonly]){
  for(const type of ["copy","cut","paste","selectstart","contextmenu"])assert.equal(s.fire(type,target).defaultPrevented,false);
  for(const inputType of ["insertFromPaste","deleteByCut"])assert.equal(s.fire("beforeinput",target,{inputType}).defaultPrevented,false);
  for(const key of ["a","c","x","v"])assert.equal(s.fire("keydown",target,{key,metaKey:true}).defaultPrevented,false);
 }
 assert.equal(s.select(protectedText,readonly),false);
 permitted=false;assert.equal(await s.refresh(),false);assert.equal(s.style.media,"all");
 assert.equal(s.fire("copy",protectedText).defaultPrevented,true);
});
test("sign-out, account changes and stale authorization responses cannot carry the exemption over",async()=>{
 const auth={on:true,user:owner(),ready:async()=>{},onChange(fn){this.changed=fn}};
 let finish,started;const requestStarted=new Promise(resolve=>{started=resolve});
 const s=setup(auth,()=>new Promise(resolve=>{finish=resolve;started()}));
 const first=s.refresh();await requestStarted;
 auth.user={uid:"other",getIdToken:async()=>"other-token"};auth.on=false;
 assert.equal(await s.refresh(),false);
 finish({ok:true,json:async()=>({admin:true})});assert.equal(await first,false);
 assert.equal(s.style.media,"all");
 assert.equal(s.fire("copy",el("P")).defaultPrevented,true);
});
test("authorization failures and expiration restore protection",async()=>{
 const auth={on:true,user:owner()};let fail=false;
 const s=setup(auth,async()=>{if(fail)throw Error("Network down");return {ok:true,json:async()=>({admin:true})}});
 assert.equal(await s.refresh(),true);
 fail=true;assert.equal(await s.refresh(),false);assert.equal(s.style.media,"all");
 fail=false;assert.equal(await s.refresh(),true);
 auth.on=false;
 const expiry=[...s.timers.values()].find(t=>t.ms===60000);assert.ok(expiry);expiry.fn();
 assert.equal(s.style.media,"all");assert.equal(s.fire("copy",el("P")).defaultPrevented,true);
});
