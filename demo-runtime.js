const defs=TIP_GAMES.defs.concat(window.OrbiDemoExtra||[]).filter(g=>g.presets?.Easy);

function DemoApp(){
 const [game,setGame]=R.useState(null),[run,setRun]=R.useState(0),[count,setCount]=R.useState(0),[playing,setPlaying]=R.useState(false);
 const choose=g=>{setGame(g);setPlaying(false);setCount(0);(document.querySelector('[data-public-view-pane="demo"]')||window).scrollTo(0,0)};
 const start=()=>{setRun(k=>k+1);setCount(3);setPlaying(true);(document.querySelector('[data-public-view-pane="demo"]')||window).scrollTo(0,0)};
 const cancel=()=>{setCount(0);setPlaying(false)};
 R.useEffect(()=>{if(!playing||count<=0)return;const t=setTimeout(()=>setCount(c=>c-1),1000);return()=>clearTimeout(t)},[playing,count,run]);
 R.useEffect(()=>{const h=e=>{if(e.key==="Escape"&&count>0){e.preventDefault();cancel()}};window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h)},[count]);
 if(!game)return TH("div",{className:"view demo-game-list"},TH("div",{className:"demo-intro"},TH("p",{className:"small muted"},"FREE MARKET GAMES"),TH("h1",null,"Market Games"),TH("p",{className:"muted"},"The same games, interface and rules as Premium, with Easy settings locked and a sample of Fermi questions. Choose a game to begin.")),TH("div",{className:"demo-game-grid"},defs.map((g,i)=>TH("button",{key:g.id,className:"card demo-game-tile",onClick:()=>choose(g)},TH("span",{className:"demo-game-number"},String(i+1).padStart(2,"0")),TH("span",{className:"demo-tile-title"},g.name),TH("span",{className:"muted demo-tile-copy"},g.blurb),TH("span",{className:"demo-tile-end"},TH("span",{className:"chip"},"Easy"),TH("span",null,"Play →"))))));
 if(!playing)return TH("div",{className:"view game-view demo-setup"},TH("button",{className:"ghost sm",onClick:()=>choose(null)},"← Back to games"),TH("div",{className:"card demo-setup-card"},TH("div",{className:"sec-h"},TH("h2",null,game.name),TH("span",{className:"tag"},"Easy · Free demo")),TH("p",{className:"muted"},game.blurb),TH("div",{className:"tip-settings-grid demo-settings"},game.fields.filter(f=>!f.hidden&&(!f.showIf||f.showIf(game.presets.Easy))).map(f=>{const v=game.presets.Easy[f.key];const label=f.type==="bool"?(v?"On":"Off"):f.type==="sel"?(f.choices.find(x=>x.value===v)?.label??v):String(v??"—")+(f.unit||"");return TH("div",{key:f.key,className:"tip-tile"},TH("span",null,f.label),TH("b",null,label))})),TH("p",{className:"small muted"},game.note),TH("button",{className:"start",onClick:start},"Start Game"),TH("p",{className:"small muted"},"Easy settings are fixed in the free demo.")));
 const G=game.component;return TH("div",{className:"view game-view playing-view tip-play"},TH("div",{className:"hud"},TH("div",{className:"hud-l"},TH("button",{className:"ghost sm",onClick:cancel},"← Settings"),TH("span",{className:"tag"},game.name),TH("span",{className:"tag dim"},"Easy")),TH("div",{className:"tm-clock clock"}),TH("div",{className:"hud-r"},TH("button",{className:"link",onClick:start},"Restart"))),TH("div",{className:"bar tm-bar",key:"bar"+run}),count>0?TH("div",{className:"card tip-cd-stage","aria-hidden":"true"}):TH(G,{key:run,settings:{...game.presets.Easy},diff:"Easy",onRestart:start,onFinish:()=>{}}),count>0?TH("div",{className:"tip-cd",role:"status","aria-live":"assertive"},TH("div",{className:"tip-cd-lbl"},"Get ready"),TH("div",{className:"tip-cd-n",key:count},count),TH("button",{className:"ghost tip-cd-q",onClick:cancel},"Cancel")):null);
}
let publicDemoRoot=null,publicDemoGeneration=0;
function mountPublicDemo(host=document.getElementById("demo-root")){
 if(!host||publicDemoRoot)return;
 const theme=document.getElementById("demo-theme");if(theme&&!theme.firstChild)theme.append(window.OrbiTheme.button());
 publicDemoRoot=oe(a5()).createRoot(host);
 oe(a5()).flushSync ? oe(a5()).flushSync(()=>publicDemoRoot.render(TH(DemoApp,{key:publicDemoGeneration}))) : publicDemoRoot.render(TH(DemoApp,{key:publicDemoGeneration}));
}
function unmountPublicDemo(){if(publicDemoRoot){publicDemoRoot.unmount();publicDemoRoot=null}}
function resetPublicDemo(){if(publicDemoRoot){publicDemoGeneration++;const render=()=>publicDemoRoot.render(TH(DemoApp,{key:publicDemoGeneration}));if(oe(a5()).flushSync)oe(a5()).flushSync(render);else render()}}
window.OrbiDemo=Object.freeze({mount:mountPublicDemo,unmount:unmountPublicDemo,reset:resetPublicDemo});
mountPublicDemo();