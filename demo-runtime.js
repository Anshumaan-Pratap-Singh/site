/* Public-only state adapter for the same catalogue and Setup used by Premium.
 * Guest progress never enters the signed-in store or leaderboard. */
const publicDemoBase=new URL(".",document.currentScript.src);
let demoDiceLoad;
function demoDice(props){
 const [ready,setReady]=R.useState(()=>!!window.TIP_DICE3D);
 R.useEffect(()=>{
  if(ready)return;
  let mounted=true;
  if(!demoDiceLoad)demoDiceLoad=new Promise((resolve,reject)=>{
   const script=document.createElement("script");script.src=new URL("dice3d.js",publicDemoBase).href;
   script.onload=resolve;script.onerror=()=>{script.remove();reject(Error("Dice artwork unavailable"))};
   document.head.append(script);
  }).catch(()=>{demoDiceLoad=null;});
  demoDiceLoad.then(()=>{if(mounted&&window.TIP_DICE3D)setReady(true)});
  return ()=>{mounted=false};
 },[ready]);
 return ready&&window.TIP_DICE3D?TH(window.TIP_DICE3D.Row,props):props.fallback;
}
const defs=TIP_GAMES.defs.concat(window.OrbiDemoExtra||[]).filter(g=>g.presets?.Easy).map(g=>({...g,lessons:undefined,presets:{Easy:Object.freeze({...g.presets.Easy})}}));
const _n=defs, Vc=id=>defs.find(g=>g.id===id);
const GuestContext=R.createContext(null);
function Lt(){return R.useContext(GuestContext)}
let guestProgress={games:{}};
function DemoApp(){
 const [sub,setSub]=R.useState(null),[progress,setProgress]=R.useState(()=>guestProgress);
 const go=(_tab,next)=>{setSub(next||null);document.querySelector('[data-public-view-pane="demo"]')?.scrollTo(0,0)};
 const recordGame=(id,result)=>setProgress(prev=>{
  const old=prev.games[id]?.plays||[],ts=Math.max(Date.now(),(old.at(-1)?.ts||0)+1);
  guestProgress={...prev,games:{...prev.games,[id]:{plays:[...old,{...result,diff:"Easy",ts}].slice(-100)}}};return guestProgress;
 });
 const deletePlays=(id,ids)=>setProgress(prev=>{guestProgress={...prev,games:{...prev.games,[id]:{plays:(prev.games[id]?.plays||[]).filter(p=>!ids.includes(p.ts))}}};return guestProgress});
 const game=Vc(sub),section=game&&GAME_SECTIONS.find(s=>s.ids.includes(game.id));
 const back=(tab,next)=>go(tab,next|| (section?"group"+section.id:null));
 return TH(GuestContext.Provider,{value:{progress,recordGame,deletePlays}},game?TH(Setup,{key:game.id,game,go:back,back:"games",backLabel:"Back to games"}):TH(GamesView,{sub,go}));
}
let publicDemoRoot=null,publicDemoGeneration=0;
function mountPublicDemo(host=document.getElementById("demo-root")){
 if(!host||publicDemoRoot)return;
 host.classList.add("orbi-demo-workspace");
 const theme=document.getElementById("demo-theme");if(theme&&!theme.firstChild)theme.append(window.OrbiTheme.button());
 publicDemoRoot=oe(a5()).createRoot(host);
 oe(a5()).flushSync ? oe(a5()).flushSync(()=>publicDemoRoot.render(TH(DemoApp,{key:publicDemoGeneration}))) : publicDemoRoot.render(TH(DemoApp,{key:publicDemoGeneration}));
}
function unmountPublicDemo(){if(publicDemoRoot){publicDemoRoot.unmount();publicDemoRoot=null}}
function resetPublicDemo(){if(publicDemoRoot){publicDemoGeneration++;const render=()=>publicDemoRoot.render(TH(DemoApp,{key:publicDemoGeneration}));if(oe(a5()).flushSync)oe(a5()).flushSync(render);else render()}}
window.OrbiDemo=Object.freeze({mount:mountPublicDemo,unmount:unmountPublicDemo,reset:resetPublicDemo});
mountPublicDemo();
