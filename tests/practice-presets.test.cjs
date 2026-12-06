const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{Script}=require("node:vm"),apply=require("../scripts/practice-presets.cjs");
test("custom practice settings are separate from standard game presets",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../app-orbital-v21.js"),"utf8"),s=apply(src),from=s.indexOf("function orbiCustomPractice("),end=s.indexOf("function Setup(",from),helper=s.slice(from,end);
 new Script(s);
 const game={id:"seq",presets:{Easy:{count:12,time:45},Hard:{count:25,time:18}},fields:[{key:"count",type:"num",min:5,max:50},{key:"time",type:"num",min:5,max:90}]};
 const get=values=>new Script(helper+"\norbiCustomPractice(game);").runInNewContext({window:{OrbiPracticePresets:{seq:values}},game,clampCfg:(_,x)=>x});
 assert.equal(get({count:15}).count,15);assert.equal(get({count:15}).time,45);assert.equal(game.presets.Easy.count,12);assert.equal(get({count:999}),null);assert.equal(get({unrecognised:1}),null);
});
