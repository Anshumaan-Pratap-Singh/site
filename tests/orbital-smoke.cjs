// Browser smoke test uses a local, device-only copy. It never touches a real account.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    for (const [width,height] of [[1366,850],[1194,748],[1024,768]]) {
      const context = await browser.newContext({viewport:{width,height},colorScheme:'dark',serviceWorkers:'block'});
      await context.route('**/cloud.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
      await context.route('**/auth.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
      const page=await context.newPage();
      page.on('pageerror',e=>console.log('page error:',e.message));
      await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
      await page.locator('.hero .tip-ring').waitFor({timeout:30000});
      await page.waitForFunction(()=>document.querySelector('.hero .tip-ring svg')?.hasAttribute('viewBox'));
      await page.locator('.hero[data-orb-ready]').waitFor();
      await page.waitForTimeout(700);
      await page.screenshot({path:'smoke-'+width+'-dashboard.png'});
      const check=await page.evaluate(()=>({width:innerWidth,height:innerHeight,body:document.documentElement.scrollHeight,app:document.querySelector('.app').getBoundingClientRect().height,build:getComputedStyle(document.querySelector('.brand .logo'),'::after').content,ring:document.querySelector('.hero .tip-ring svg').getAttribute('viewBox')}));
      console.log(JSON.stringify(check));
      if(check.body>height+2||check.app>height+2||check.build!=='none'&&check.build!=='normal'||!check.ring)throw Error('Orbital viewport or build check failed');
      const satellite=await page.evaluate(()=>[...document.querySelectorAll('.hero .grid4>.stat')].slice(1).map(el=>{const a=el.getBoundingClientRect(),b=el.lastElementChild.getBoundingClientRect();return {label:el.querySelector('.stat-lbl').textContent,overflow:Math.max(0,b.bottom-a.bottom)}}));console.log('satellite bounds',JSON.stringify(satellite));if(satellite.some(x=>x.overflow>2))throw Error('Satellite text overflow');
      const checkOrbit=async()=>{const geometry=await page.evaluate(()=>{
 const grid=document.querySelector('.hero .grid4'),nodes=[...grid.querySelectorAll(':scope > .stat')],sat=nodes.slice(1);
 const transforms=sat.map(n=>n.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>typeof k.transform==='string'&&k.transform.includes('translate3d'))));
 const layers=sat.map(n=>n.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>k.zIndex!==undefined)));
 const ring=grid.querySelector('.dash-orbit-track')?.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>String(k.transform).includes('matrix3d')));
 if(!ring||transforms.some(a=>!a)||layers.some(a=>!a))return {missing:true};
 const matrices=ring.effect.getKeyframes().map(k=>/matrix3d\(([^)]+)\)/.exec(k.transform)?.[1].split(',').map(Number)).filter(Boolean);
 const spread=k=>Math.max(...matrices.map(m=>m[k]))-Math.min(...matrices.map(m=>m[k]));
 const signed=k=>Math.min(...matrices.map(m=>m[k]))<0&&Math.max(...matrices.map(m=>m[k]))>0;
 if(matrices.length<100||spread(3)<.000015||spread(7)<.000015)return {missing:true,flat:true,tilt:spread(5),yaw:spread(3),pitch:spread(7)};
 // Verify every precomputed sample, including the loop boundary: the
 // projected satellites must keep moving in the same angular direction
 // and adjacent velocity vectors must not develop sharp corners.
 const smooth=transforms.map(a=>{
  const pts=a.effect.getKeyframes().map(k=>/translate3d\(([-.\d]+)px,\s*([-.\d]+)px,\s*0(?:px)?\)/.exec(k.transform)).filter(Boolean).map(m=>[+m[1],+m[2]]);
  if(pts.length<100)return {valid:false};
  const end=pts.pop(),first=pts[0],loop=Math.hypot(end[0]-first[0],end[1]-first[1]);
  let minAngle=Infinity,maxTurn=0,maxRatio=0;
  for(let i=0;i<pts.length;i++){
   const p=pts[(i+pts.length-1)%pts.length],q=pts[i],r=pts[(i+1)%pts.length],u=[q[0]-p[0],q[1]-p[1]],v=[r[0]-q[0],r[1]-q[1]],s=Math.hypot(...u),t=Math.hypot(...v);
   minAngle=Math.min(minAngle,Math.atan2(q[0]*r[1]-q[1]*r[0],q[0]*r[0]+q[1]*r[1]));
   maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])));
   maxRatio=Math.max(maxRatio,s/Math.max(.001,t),t/Math.max(.001,s));
  }
  return {valid:loop<.05&&minAngle>0&&maxTurn<.22&&maxRatio<1.22,loop,minAngle,maxTurn,maxRatio};
 });
 if(smooth.some(x=>!x.valid))return {missing:true,smooth};
 // Compare the rendered satellite at a real depth transition with the
 // previous orbit's neutral-depth diameter (not the oversized CSS box).
 // The full target is 1.5x; a constrained viewport may require a smaller
 // increase to preserve full crossing clearance and avoid edge clipping.
 const growth=sat.map((node,i)=>{
  const baseline=Number(node.dataset.orbiSatelliteBaseline),target=Number(node.dataset.orbiSatelliteGrowth),ks=transforms[i].effect.getKeyframes(),zs=layers[i].effect.getKeyframes(),cz=Number(getComputedStyle(nodes[0]).zIndex);
  const switches=zs.filter((k,j)=>j>0&&(Number(k.zIndex)>cz)!==(Number(zs[j-1].zIndex)>cz));
  const ratios=switches.map(k=>{
   const key=ks[Math.round(k.computedOffset*(ks.length-1))];
   const scale=Number(/scale\(([-.\d]+)\)/.exec(key.transform)?.[1]);
   return node.offsetWidth*scale/baseline;
  });
  return {target,ratios,valid:baseline>0&&target>=1.05-.0001&&target<=1.5001&&ratios.length>0&&ratios.every(r=>Math.abs(r-target)<.035)};
 });
 if(growth.some(x=>!x.valid))return {missing:true,growth};
 const all=[ring,...transforms,...layers],times=all.map(a=>a.currentTime),states=all.map(a=>a.playState);
 all.forEach(a=>a.pause());let minEdge=Infinity,maxTextOverflow=0,minRearVisible=1,maxCoreCovered=0;
 const area=(R,S,d)=>{if(d>=R+S)return 0;if(d<=Math.abs(R-S))return Math.PI*Math.min(R,S)**2;const acos=x=>Math.acos(Math.max(-1,Math.min(1,x)));return R*R*acos((d*d+R*R-S*S)/(2*d*R))+S*S*acos((d*d+S*S-R*R)/(2*d*S))-.5*Math.sqrt(Math.max(0,(-d+R+S)*(d+R-S)*(d-R+S)*(d+R+S)))};
 const depth=sat.map(()=>({front:0,back:0,frontOverlap:0,backOverlap:0,nearMin:Infinity,farMax:0}));
 for(let i=0;i<96;i++){all.forEach(a=>a.currentTime=i*64000/96);const g=grid.getBoundingClientRect(),rects=nodes.map(n=>n.getBoundingClientRect()),core=rects[0],cz=Number(getComputedStyle(nodes[0]).zIndex);let covered=0;
  for(let j=0;j<rects.length;j++){const a=rects[j];minEdge=Math.min(minEdge,a.left-g.left,g.right-a.right,a.top-g.top,g.bottom-a.bottom);
   if(j){const d=depth[j-1],front=Number(getComputedStyle(nodes[j]).zIndex)>cz,dist=Math.hypot(a.x+a.width/2-core.x-core.width/2,a.y+a.height/2-core.y-core.height/2),overlap=dist<(a.width+core.width)/2-2,A=area(core.width/2,a.width/2,dist);if(front){d.front++;d.nearMin=Math.min(d.nearMin,a.width);if(overlap)d.frontOverlap++;covered+=A;}else{d.back++;d.farMax=Math.max(d.farMax,a.width);if(overlap)d.backOverlap++;minRearVisible=Math.min(minRearVisible,1-A/(Math.PI*(a.width/2)**2));}}
   for(const el of nodes[j].querySelectorAll('.stat-lbl,.stat-big,.small')){const b=el.getBoundingClientRect();maxTextOverflow=Math.max(maxTextOverflow,a.left-b.left,b.right-a.right,a.top-b.top,b.bottom-a.bottom);}
  }
  maxCoreCovered=Math.max(maxCoreCovered,covered/(Math.PI*(core.width/2)**2));
 }
 // Every depth change must occur with the complete satellite clear of the core.
 let switchGap=Infinity,switches=0;
 for(let i=0;i<layers.length;i++){
  const ks=layers[i].effect.getKeyframes(),cz=Number(getComputedStyle(nodes[0]).zIndex);
  for(let j=1;j<ks.length;j++){
   if((Number(ks[j].zIndex)>cz)===(Number(ks[j-1].zIndex)>cz))continue;
   switches++;
   for(const delta of [-64,-.5,0,.5,64]){
    const when=Math.max(0,Math.min(64000,ks[j].computedOffset*64000+delta));
    all.forEach(a=>a.currentTime=when);
    const c=nodes[0].getBoundingClientRect(),s=sat[i].getBoundingClientRect();
    switchGap=Math.min(switchGap,Math.hypot(s.x+s.width/2-c.x-c.width/2,s.y+s.height/2-c.y-c.height/2)-(s.width+c.width)/2);
   }
  }
 }
 all.forEach((a,i)=>{a.currentTime=times[i];if(states[i]!=='paused')a.play()});
 return {minEdge,maxTextOverflow,depth,minRearVisible,maxCoreCovered,switchGap,switches}
 });if(geometry.missing||geometry.minEdge<0||geometry.maxTextOverflow>1||geometry.minRearVisible<.15||geometry.maxCoreCovered>.60||geometry.switches<6||geometry.switchGap<1||geometry.depth.some(d=>!d.front||!d.back||d.nearMin<d.farMax-2))throw Error('Dashboard depth or clipping '+JSON.stringify(geometry));};
      await checkOrbit();
      const rankButton=page.locator('.rd-daily .orbi-rank-trigger');await rankButton.waitFor();if(await page.locator('.app>.view>.orbi-rankings').count())throw Error('Rankings must not consume a dashboard grid cell');await rankButton.click();await page.getByRole('dialog',{name:'Global rankings'}).waitFor();await page.getByRole('button',{name:'Close',exact:true}).click();await page.getByRole('dialog',{name:'Global rankings'}).waitFor({state:'detached'});
      if(await page.getByText('Weakest areas',{exact:true}).count()||await page.getByRole('button',{name:/Export Backup|Load Question Pack/i}).count())throw Error('Removed dashboard controls still present');
      await page.locator('.view > .orb-dashboard-categories .tip-key-i').first().waitFor();
      const dashboardProportions=await page.evaluate(()=>{const grid=document.querySelector('.hero .grid4'),main=grid.querySelector('.stat'),g=grid.getBoundingClientRect(),m=main.getBoundingClientRect();const key=[...document.querySelectorAll('.orb-dashboard-categories .tip-key-i')].map(row=>{const label=row.querySelector('span'),count=row.querySelector('b');if(!label||!count)return 0;return count.getBoundingClientRect().left-label.getBoundingClientRect().right});return {core:m.width/g.width,legendGap:Math.max(...key)};});
      if(dashboardProportions.core<.43||dashboardProportions.legendGap>15)throw Error('Dashboard core or key spacing '+JSON.stringify(dashboardProportions));

      const nativeScale=await page.locator('.app>.view').evaluate(el=>({scale:getComputedStyle(el).scale,width:el.getBoundingClientRect().width,layout:el.offsetWidth}));
      if(nativeScale.scale!=='1'&&nativeScale.scale!=='none'||Math.abs(nativeScale.width-nativeScale.layout)>2)throw Error('Dashboard must not shrink to fit '+JSON.stringify(nativeScale));
      const spacing=await page.evaluate(()=>{const m=document.querySelector('.rd-mist,.orb-empty-mist').getBoundingClientRect(),a=document.querySelector('.view:has(>.hero)>.tip-dash2:not(.rd-dash)').getBoundingClientRect(),w=document.querySelector('.view:has(>.hero)>.orb-dashboard-categories').getBoundingClientRect();return {gap:a.top-m.bottom,ratio:(a.top-m.top)/m.width,actionsOverlapWeak:a.bottom-w.top}});console.log('right stack',JSON.stringify(spacing));if(spacing.gap<0||spacing.actionsOverlapWeak>2)throw Error('Right stack spacing differs from reference');
      const readBrand=()=>page.locator('.top .brand .logo').evaluate(el=>{const s=getComputedStyle(el),before=getComputedStyle(el,'::before'),after=getComputedStyle(el,'::after'),r=el.getBoundingClientRect();return {text:el.textContent,position:[r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10),padding:s.paddingLeft,font:s.fontSize,line:s.lineHeight,mark:before.display,markImage:before.backgroundImage,subtitle:after.content};});
      const brandReference=await readBrand();
      if(brandReference.mark==='none'||brandReference.markImage==='none')throw Error('Missing common brand logo');
      const checkBrand=async label=>{const next=await readBrand();if(JSON.stringify(next)!==JSON.stringify(brandReference))throw Error(label+' changes top-left branding '+JSON.stringify({expected:brandReference,actual:next}));};
      const navGeometry=await page.locator('.top .tabs .tab').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
      // Hover must not change the rail's centre or its selected-label geometry.
      const hoverNode=page.locator('.top .tabs .tab:not(.on)').first();
      const hoverGeometry=()=>hoverNode.evaluate(el=>{const r=el.getBoundingClientRect(),b=getComputedStyle(el,'::before'),a=getComputedStyle(el,'::after');return {box:[r.x,r.y,r.width,r.height],transform:b.transform,shadow:b.boxShadow,label:a.visibility};});
      const beforeHover=await hoverGeometry();await hoverNode.hover();await page.waitForTimeout(300);const afterHover=await hoverGeometry();
      if(beforeHover.box.some((n,i)=>Math.abs(n-afterHover.box[i])>.5)||beforeHover.transform!==afterHover.transform||afterHover.label!=='visible'||beforeHover.shadow===afterHover.shadow)throw Error('Navigation hover must be stationary and paint-only '+JSON.stringify({beforeHover,afterHover}));
      await page.mouse.move(width-2,2);await page.waitForTimeout(300);
      const sizeControl=await page.locator('.top>.orb-hide-text-size').count();if(!sizeControl||await page.locator('.top>.orb-hide-text-size:visible').count())throw Error('Text enlargement control is not hidden');
      const navCheck=await page.evaluate(()=>{const tabs=[...document.querySelectorAll('.top .tabs .tab')],controls=[...document.querySelectorAll('.top>.orb-settings-control')];return {labels:tabs.map(b=>b.getAttribute('aria-label')),controls:controls.map(b=>({right:innerWidth-b.getBoundingClientRect().right,top:b.getBoundingClientRect().top})),daily:document.querySelector('.rd-daily').getBoundingClientRect().height}});console.log('navigation',JSON.stringify(navCheck));if(navCheck.labels.some(x=>!x)||navCheck.controls.some(x=>x.right>180||x.top>30))throw Error('Navigation or control position failed');
      for(const theme of ['dark','light']){
        await page.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
        await page.waitForTimeout(250);
        const detail=await page.evaluate(()=>{const ss=[...document.querySelectorAll('.hero .grid4>.stat')].slice(1),d=document.querySelector('.rd-daily'),b=d.querySelector('.btn').getBoundingClientRect(),w=document.querySelector('.view:has(>.hero)>.orb-dashboard-categories').getBoundingClientRect();return {rimBars:ss.map(s=>getComputedStyle(s,'::before').display),fermiGauge:getComputedStyle(ss[1].querySelector(':scope > svg')).display,guideMask:getComputedStyle(document.querySelector('.hero .grid4'),'::before').maskImage,buttonClearance:w.top-b.bottom,buttonVisible:b.bottom<=d.getBoundingClientRect().bottom+1,headingGap:d.querySelector('.tip-act-h b').getBoundingClientRect().top-document.querySelector('.hero .grid4>.stat').getBoundingClientRect().bottom,weakWidth:w.width,weakLeft:w.left,weakRight:w.right,heroRight:document.querySelector('.hero').getBoundingClientRect().right,actionWidth:document.querySelector('.view:has(>.hero)>.tip-dash2:not(.rd-dash)').getBoundingClientRect().width,actionLeft:document.querySelector('.view:has(>.hero)>.tip-dash2:not(.rd-dash)').getBoundingClientRect().left,weakBottom:w.bottom,viewBottom:document.querySelector('.app').getBoundingClientRect().bottom,dashboardScroll:document.querySelector('.app>.view').scrollTop,overflow:getComputedStyle(document.querySelector('.app>.view')).overflowY}});
        console.log(theme+' dashboard detail',JSON.stringify(detail));if(detail.rimBars.some(x=>x!=='none')||detail.fermiGauge==='none'||detail.buttonClearance<8||!detail.buttonVisible||Math.abs(detail.weakWidth-detail.actionWidth)>3||Math.abs(detail.weakLeft-detail.actionLeft)>3||detail.weakLeft<detail.heroRight-2||detail.weakBottom>detail.viewBottom+2||detail.dashboardScroll!==0)throw Error(theme+' dashboard decoration or challenge clearance failed');
        await page.screenshot({path:'smoke-'+width+'-dashboard-'+theme+'.png'});
      }
      await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));
      const dashboardHub=await page.locator(".hero .grid4>.stat").first().evaluate(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height}));
      const libraryHubs={};
      for(const tab of ['Trading Questions','Coding Bank','Lessons','Trainers','Market Games','Firms']){
        await page.locator('.top .tabs .tab').filter({hasText:tab}).click();
        await page.waitForTimeout(100);
        if(tab==='Trading Questions'){
          const motion=await page.evaluate(()=>{const h=document.querySelector('.orb-nav-halo');return {running:h?.getAnimations().some(a=>a.playState==='running'),mask:getComputedStyle(document.querySelector('.top .tabs'),'::after').maskImage}});
          console.log('orbit motion',JSON.stringify(motion));if(!motion.running||!motion.mask.includes('to right'))throw Error('Orbital guide mask or navigation animation missing');
        }
        await page.waitForTimeout(600);
        await checkBrand(tab);
        const symmetry=await page.evaluate(()=>{const h=document.querySelector(".orb-lesson-hub").getBoundingClientRect(),p=document.querySelector(".orb-lesson-topics").getBoundingClientRect();return {w:h.width,h:h.height,delta:Math.abs(h.top+h.height/2-p.top-p.height/2)}});if(Math.abs(symmetry.w-dashboardHub.w)>3||Math.abs(symmetry.h-dashboardHub.h)>3||symmetry.delta>3)throw Error(tab+" hub geometry mismatch "+JSON.stringify({dashboardHub,symmetry}));
        if(['Trading Questions','Coding Bank','Lessons'].includes(tab)){libraryHubs[tab]=await page.locator('.orb-lesson-hub').evaluate(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});if(tab==='Lessons'){for(const other of ['Trading Questions','Coding Bank']){if(libraryHubs[other].some((v,i)=>Math.abs(v-libraryHubs.Lessons[i])>3))throw Error('Library hub geometry differs '+JSON.stringify(libraryHubs));}}}
        const clearance=await page.evaluate(()=>{const t=document.querySelector('.top .tabs').getBoundingClientRect(),v=document.querySelector('.app>.view'),r=v.getBoundingClientRect();return r.left+parseFloat(getComputedStyle(v).paddingLeft)-t.left-t.width*.72});
        if(clearance<10)throw Error(tab+' navigation arc intersects content gutter');
        const nextNav=await page.locator('.top .tabs .tab').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
        if(nextNav.some((r,i)=>r.some((v,j)=>Math.abs(v-navGeometry[i][j])>1)))throw Error(tab+' changes sidebar geometry');
        if(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight+2))throw Error(tab+' has outer scrolling');
        const shelf=await page.evaluate(async()=>{const v=document.querySelector('#root .app>.view'),f=v?.querySelector(':scope > .fbar');if(!v||!f)return null;v.scrollTop=0;await new Promise(requestAnimationFrame);const y=f.getBoundingClientRect().top;v.scrollTop=160;await new Promise(requestAnimationFrame);const delta=f.getBoundingClientRect().top-y;const scrolled=v.scrollTop;v.scrollTop=0;return {delta,scrolled,position:getComputedStyle(f).position}});console.log(tab+' filter shelf',JSON.stringify(shelf));if(shelf&&(shelf.position==='sticky'||(shelf.scrolled>5&&Math.abs(shelf.delta+shelf.scrolled)>2)))throw Error(tab+' search/filter shelf fails to scroll with results');
        const header=await page.evaluate(()=>{const view=document.querySelector('#root .app>.view'),bar=document.querySelector('#root .app>.stats-top'),controls=[...document.querySelectorAll('.top>.orb-settings-control')];if(!view)return null;view.scrollTop=160;const v=view.getBoundingClientRect(),b=bar.getBoundingClientRect();const bottom=Math.max(b.bottom,...controls.map(el=>el.getBoundingClientRect().bottom));const hit=document.elementFromPoint(v.left+v.width/2,b.bottom-3);return {viewTop:v.top,headerBottom:bottom,scrollTop:view.scrollTop,contentInBar:!!hit?.closest('.view')}});console.log(tab+' header clearance',JSON.stringify(header));if(header&&(header.viewTop<header.headerBottom+4||header.contentInBar))throw Error(tab+' overlaps fixed header');
        if(tab==='Coding Bank'||tab==='Trading Questions'||tab==='Lessons'||tab==='Trainers')await page.screenshot({path:'smoke-'+width+'-'+tab.replaceAll(' ','-')+'-scrolled.png'});
        await page.evaluate(()=>{const view=document.querySelector('#root .app>.view');if(view)view.scrollTop=0});
      }
      // Sample from before the navigation click, including the very first
      // visible animation frame. No large-to-small flash is permitted.
      for(const from of ['Firms','Trading Questions']){
        await page.locator('.top .tabs .tab').filter({hasText:from}).click();
        await page.locator('.app>.view:not(:has(>.hero))').waitFor();
        await page.waitForTimeout(300);
        await page.evaluate(()=>{
          window.__orbReturnFrames=[];
          window.__orbReturnDone=false;
          const started=performance.now();
          let first=null;
          function sample(now){
            const v=document.querySelector('.app>.view:has(>.hero)'),hero=v?.querySelector('.hero'),main=hero?.querySelector('.grid4>.stat');
            if(v&&main&&getComputedStyle(v).visibility==='visible'&&Number(getComputedStyle(v).opacity)>0.015){
              if(first===null)first=now;
              const r=main.getBoundingClientRect(),d=v.querySelector('.rd-daily')?.getBoundingClientRect(),w=v.querySelector('.orb-dashboard-categories')?.getBoundingClientRect();
              window.__orbReturnFrames.push({width:r.width,x:r.x,y:r.y,daily:d?.top,weak:w?.top,ready:hero.hasAttribute('data-orb-ready')});
            }
            if((first!==null&&now-first>650)||now-started>2500){window.__orbReturnDone=true;return}
            requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
        });
        await page.locator('.top .tabs .tab').filter({hasText:'Dashboard'}).click();
        await page.waitForFunction(()=>window.__orbReturnDone===true);
        const frames=await page.evaluate(()=>window.__orbReturnFrames);
        if(frames.length<5||frames.some(f=>!f.ready))throw Error('Dashboard not gated before reveal');
        const first=frames[0],last=frames[frames.length-1];
        const drift=Math.max(...frames.flatMap(f=>['width','x','y','daily','weak'].map(k=>Math.abs(f[k]-last[k]))));
        console.log('Dashboard return from '+from,JSON.stringify({first,last,drift,frames:frames.length}));
        if(drift>2)throw Error('Dashboard changes geometry after first visible frame');
      }
      await page.locator('.top .tabs .tab').filter({hasText:'Lessons'}).click();
      await page.locator('.orb-lesson-topic').first().waitFor();
      if(await page.locator('.orb-lesson-topic').count()!==9)throw Error('Lesson groups missing');
      await page.waitForTimeout(350);
      await page.screenshot({path:'smoke-'+width+'-lessons-overview.png'});

      const checkHeaderPalette=async()=>{const result=await page.locator('.orb-qbanner,.orb-lesson-library>.orb-topic-header').first().evaluate(el=>{const root=document.documentElement,original=root.getAttribute('data-theme'),results=[];try{for(const theme of ['light','dark']){root.setAttribute('data-theme',theme);const style=getComputedStyle(el);results.push({theme,image:style.backgroundImage,bg:style.backgroundColor,tint:style.getPropertyValue('--orb-topic-tint').trim(),border:style.borderTopColor});}}finally{if(original===null)root.removeAttribute('data-theme');else root.setAttribute('data-theme',original);}return results;});if(result.some(r=>r.image!=='none'||!r.bg||r.bg==='rgba(0, 0, 0, 0)'||r.bg==='transparent'||!r.tint)||result[0].bg===result[1].bg||result[0].border===result[1].border)throw Error('Solid topic title palette missing '+JSON.stringify(result));};
      const checkTopicHeader=async()=>{
        await checkHeaderPalette();
        const result=await page.locator('.orb-lesson-library>.orb-topic-header').evaluate(el=>{
          const s=getComputedStyle(el),h=el.querySelector('h2'),d=h.querySelector('.orb-topic-dot'),b=el.previousElementSibling.lastElementChild,p=el.querySelector('.orb-topic-progress');
          return {radius:s.borderTopLeftRadius,border:s.borderTopWidth,dot:getComputedStyle(d).display,crumb:getComputedStyle(b).fontWeight,separator:getComputedStyle(b,'::before').content,progress:!!p&&p.getBoundingClientRect().height>0,width:el.getBoundingClientRect().width,scroll:document.documentElement.scrollHeight,viewport:innerHeight};
        });
        if(result.radius!=='20px'||result.border!=='1px'||result.dot!=='none'||Number(result.crumb)<600||!result.separator.includes('›')||!result.progress||result.width<200||result.scroll>result.viewport+2)throw Error('Shared topic header failed '+JSON.stringify(result));
      };

      // Resolve a fresh DOM node on every poll while React commits the route.
      // This checks every original SVG, including cards initially offscreen.
      const checkCardArt=async(selector,count)=>{
        await page.waitForFunction(({selector,count})=>document.querySelectorAll(selector).length===count,{selector,count});
        for(let i=0;i<count;i++){
          await page.waitForFunction(({selector,i})=>{
            const row=document.querySelectorAll(selector)[i];
            if(!row||!row.isConnected)return false;
            row.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
            const svg=row.querySelector('.tart-svg'),g=svg?.querySelector(':scope > g');
            return !!g&&g.childElementCount>0&&svg.getBoundingClientRect().height>0&&Math.abs(parseFloat(getComputedStyle(svg).scale)-1.30)<.001;
          },{selector,i},{timeout:15000});
        }
        await page.waitForFunction(selector=>{const row=document.querySelector(selector);if(!row)return false;row.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return true},selector);
      };
      await page.locator('[data-lesson-group="prob"]').click();
      await checkCardArt('.orb-lesson-library .orb-lesson-row',3);
      await page.waitForTimeout(350);
      await checkTopicHeader();
      await page.screenshot({path:'smoke-'+width+'-lessons-topic.png'});
      await page.locator('[data-lesson-id="counting"] .start').click();
      await page.locator('.orb-lesson-detail .wb-lh h2').waitFor();
      if(!(await page.locator('.orb-lesson-detail .wb-lh h2').innerText()).includes('Counting and combinations')||await page.locator('.orb-lesson-detail-art').count()!==0)throw Error('Lesson content missing or duplicate top artwork remains');
      await page.waitForTimeout(350);
      await page.screenshot({path:'smoke-'+width+'-lesson-detail.png'});
      if(!await page.locator('.orb-lesson-back').evaluate(el=>{const st=getComputedStyle(el),r=el.getBoundingClientRect(),svg=el.querySelector("svg"),g=svg?.getBoundingClientRect();return !!g&&Math.abs(g.y+g.height/2-r.y-r.height/2)<1.1&&Math.abs(g.width-16)<.6&&st.paddingTop==="5px"&&st.paddingBottom==="5px"&&st.paddingLeft==="10px"&&st.fontSize==="13px"&&st.lineHeight==="15.6px"&&st.borderRadius==="999px"}))throw Error('Lessons back control geometry changed');
      await page.locator('.orb-lesson-back').click();
      await page.locator('[data-lesson-id="counting"]').waitFor();
      await page.locator('.orb-lesson-back').click();
      await page.locator('[data-lesson-group="prob"]').waitFor();
      // Formula reference: same back button as Lessons, permanently expanded,
      // and the shared page scrollport reaches the last formula.
      await page.evaluate(()=>localStorage.setItem('tip-sheet-open','0'));
      await page.getByRole('button',{name:'Formula sheet',exact:true}).click();
      await page.locator('.orb-lesson-formulas .tip-sheet-sec').last().waitFor({state:'attached'});
      const sheet=await page.locator('.orb-lesson-formulas').evaluate(view=>{
        const b=view.querySelector('.orb-lesson-breadcrumb>.orb-lesson-back'),s=getComputedStyle(b),r=b.getBoundingClientRect(),g=b.querySelector('svg').getBoundingClientRect();
        const last=view.querySelector('.tip-sheet-sec:last-child');
        view.scrollTop=0;
        const before=last.getBoundingClientRect().bottom;
        view.scrollTop=view.scrollHeight;
        const v=view.getBoundingClientRect(),after=last.getBoundingClientRect().bottom;
        const result={back:s.paddingTop==='5px'&&s.paddingLeft==='10px'&&s.fontSize==='13px'&&s.borderRadius==='999px'&&Math.abs(g.y+g.height/2-r.y-r.height/2)<1.1&&r.width<180,sections:view.querySelectorAll('.tip-sheet-sec').length,collapsible:!!view.querySelector('.tip-sheet-h,.tip-sheet-wrap,[aria-expanded]'),scroll:view.scrollTop,overflow:getComputedStyle(view).overflowY,reachable:after<=v.bottom+2,displacement:before-after};
        view.scrollTop=0;return result;
      });
      if(!sheet.back||sheet.sections<2||sheet.collapsible||sheet.overflow!=='auto'||sheet.scroll<=0||!sheet.reachable||sheet.displacement<1)throw Error('Formula sheet layout '+JSON.stringify(sheet));
      await page.locator('.orb-lesson-formulas .orb-lesson-back').click();
      await page.locator('[data-lesson-group="prob"]').waitFor();
      await page.evaluate(()=>document.documentElement.setAttribute('data-theme','light'));
      await page.screenshot({path:'smoke-'+width+'-lessons-overview-light.png'});

      // Refined shared orbital artwork: all navigator and hub glyphs are custom.
      const iconCheck=await page.evaluate(()=>({nav:[...document.querySelectorAll('.top .tabs .tab svg')].filter(s=>s.getAttribute('data-orb-art')==='aero-32-v8'&&s.getAttribute('viewBox')==='0 0 32 32'&&s.querySelectorAll('path').length>=2&&!!s.querySelector('path[fill="currentColor"]')).length,hub:!!document.querySelector('.orb-lesson-hub-text>.orb-refined-hub-icon'),dots:[...document.querySelectorAll('.orb-lesson-topic>.orb-topic-dot')].every(d=>getComputedStyle(d).display==='none'),guide:getComputedStyle(document.querySelector('.top .tabs'),'::after').backgroundImage}));
      if(iconCheck.nav!==7||!iconCheck.hub||!iconCheck.dots||iconCheck.guide.includes('%3Ccircle'))throw Error('Refined orbital artwork missing '+JSON.stringify(iconCheck));
      const backplates=await page.locator('.top .tabs .tab').evaluateAll(nodes=>nodes.every(b=>{const s=getComputedStyle(b.querySelector('svg')),p=getComputedStyle(b,'::before');return s.backgroundImage==='none'&&s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.boxShadow==='none'&&s.filter==='none'&&p.borderRadius==='50%'}));if(!backplates)throw Error('Navigation glyph has non-circular backplate');
      const checkPaintedNav=async()=>{const result=await page.locator('.top .tabs .tab').evaluateAll(nodes=>nodes.map(b=>{const p=getComputedStyle(b,'::before');return {image:p.backgroundImage,size:p.backgroundSize,visible:p.visibility}}));if(result.length!==7||result.some(x=>!x.image.includes('data:image/svg+xml')||x.visible!=='visible')||new Set(result.map(x=>x.image)).size!==7)throw Error('Missing painted navigation glyph '+JSON.stringify(result));};
      for(const theme of ['dark','light']){await page.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);await checkPaintedNav();}
      const neon=await page.locator('.top .tabs .tab.on').evaluate(b=>getComputedStyle(b,'::before').boxShadow);if(neon==='none')throw Error('Selected orbital neon glow missing');
      const checkSharedIcon=async()=>{const snapshot=await page.evaluate(()=>{const hub=document.querySelector('.orb-lesson-hub-text>.orb-refined-hub-icon');const active=document.querySelector('.top .tabs .tab.on');const nav=active?.querySelector('svg');const paths=s=>s?[...s.querySelectorAll('path')].map(p=>['d','fill','stroke','fill-opacity','stroke-width','opacity'].map(k=>p.getAttribute(k))):[];return {hubLabel:hub?.getAttribute('data-orb-icon'),navLabel:active?.getAttribute('aria-label'),hubArt:hub?.getAttribute('data-orb-art'),navArt:nav?.getAttribute('data-orb-art'),same:!!hub&&!!nav&&JSON.stringify(paths(hub))===JSON.stringify(paths(nav))}});if(snapshot.hubLabel!==snapshot.navLabel||snapshot.hubArt!=='aero-32-v8'||snapshot.navArt!=='aero-32-v8'||!snapshot.same)throw Error('Shared icon mismatch '+JSON.stringify(snapshot));};
      const checkLinks=async count=>{
        await page.waitForTimeout(350);
        await checkSharedIcon();
        await checkPaintedNav();
        const colorCards=await page.locator('.orb-lesson-topic').evaluateAll(rows=>rows.map(b=>({image:getComputedStyle(b).backgroundImage,bg:getComputedStyle(b).backgroundColor,dot:b.querySelector('.orb-topic-dot')?getComputedStyle(b.querySelector('.orb-topic-dot')).display:'none'})));if(colorCards.some(x=>x.image!=='none'||!x.bg||x.bg==='rgba(0, 0, 0, 0)'||x.bg==='transparent'||x.dot!=='none')||new Set(colorCards.map(x=>x.bg)).size<2)throw Error('Missing solid category-specific card colours '+JSON.stringify(colorCards));
        const links=await page.evaluate(()=>{const m=document.querySelector('.orb-lesson-orbit'),s=m.querySelector('svg.orb-lesson-connectors'),b=s.getBoundingClientRect(),rows=[...m.querySelectorAll('.orb-lesson-topic')];return [...s.querySelectorAll('path')].map((p,i)=>{const end=p.getPointAtLength(p.getTotalLength()),r=rows[i].getBoundingClientRect();return {length:p.getTotalLength(),dy:Math.abs(end.y-(r.top+r.height/2-b.top)),dx:Math.abs(end.x-(r.left-b.left+3)),paint:getComputedStyle(p).stroke,units:s.querySelector('linearGradient')?.getAttribute('gradientUnits')}})});
        if(links.length!==count||links.some(x=>x.length<10||x.dx>2||x.dy>2||x.paint==='none'||x.units!=='userSpaceOnUse'))throw Error('Orbital connectors incomplete '+JSON.stringify(links));
      };
      await checkLinks(9);
      for(const [label,key,count,group,id] of [['Trainers','trainers',5,'mental','mmt'],['Market Games','games',4,'make','trading']]){
        await page.locator('.top .tabs .tab').filter({hasText:label}).click();
        await page.locator('.orb-practice-home[data-orb-library="'+key+'"]').waitFor();
        await checkLinks(count);
        await page.screenshot({path:'smoke-'+width+'-'+key+'-overview.png'});
        const category=page.locator('.orb-practice-home[data-orb-library="'+key+'"] [data-practice-group="'+group+'"]');
        await category.waitFor();
        console.log('Opening practice category',key,group,await page.evaluate(()=>window.OrbiRoute.hash));
        await category.click();
        try{
          await page.waitForFunction(({key,group})=>window.OrbiRoute.hash==='#'+key+'-group'+group&&!!document.querySelector('.orb-practice-library[data-orb-library="'+key+'"]'),{key,group},{timeout:8000});
        }catch(e){
          console.error('Category navigation diagnostic',JSON.stringify(await page.evaluate(()=>({hash:window.OrbiRoute.hash,url:location.href,active:document.querySelector('.top .tabs .tab.on')?.textContent,view:document.querySelector('.app>.view')?.className,body:document.querySelector('.app>.view')?.textContent.slice(0,600),errors:document.querySelector('.err-screen')?.textContent,groups:[...document.querySelectorAll('[data-practice-group]')].map(x=>x.dataset.practiceGroup)}))));
          await page.screenshot({path:'smoke-'+width+'-'+key+'-category-failure.png'});
          throw e;
        }
        await checkCardArt('.orb-practice-library[data-orb-library="'+key+'"] .orb-lesson-row',key==='trainers'?4:3);
        await page.locator('[data-practice-id="'+id+'"]').waitFor();
        await page.waitForTimeout(300);
        await checkTopicHeader();
        await page.screenshot({path:'smoke-'+width+'-'+key+'-topic.png'});
        await page.locator('[data-practice-id="'+id+'"] .start').click();
        await page.locator('.view.game-view').waitFor();
        await page.locator('.view .tm-titlebar button').first().click();
        await page.locator('[data-practice-id="'+id+'"]').waitFor();
        await page.locator('.orb-lesson-back').click();
        await page.locator('.orb-practice-home').waitFor();
      }
      // Trading Questions: topic navigation, stationary results, answer view and return.
      await page.locator('.top .tabs .tab').filter({hasText:'Trading Questions'}).click();
      await page.locator('.orb-trading-home').waitFor();
      await checkLinks(await page.locator('[data-trading-topic]').count());
      await page.screenshot({path:'smoke-'+width+'-trading-overview.png'});
      await page.locator('[data-trading-topic="Probability"]').click();
      await page.locator('.orb-trading-library .orb-question-row').first().waitFor();
      await page.waitForTimeout(350);
      await checkHeaderPalette();
      const bounds=await page.evaluate(()=>{const v=document.querySelector('.orb-trading-library'),s=v.querySelector('.orb-qscroll'),f=v.querySelector('.orb-qfilters'),r=s.getBoundingClientRect();return {outer:document.documentElement.scrollHeight,view:v.scrollHeight-v.clientHeight,scroll:s.scrollHeight-s.clientHeight,bottom:r.bottom,filterBottom:f.getBoundingClientRect().bottom,top:r.top}});
      if(bounds.outer>height+2||bounds.view>2||bounds.scroll<=0||bounds.bottom>height+1||bounds.filterBottom>bounds.top+1)throw Error('Question library viewport fit failed '+JSON.stringify(bounds));
      const firstTitle=await page.locator('.orb-question-row .qt').first().innerText();
      await page.screenshot({path:'smoke-'+width+'-trading-probability.png'});
      await page.locator('.orb-question-row').first().click();
      await page.locator('.orb-qdetail-card .prob').waitFor();
      if(!(await page.locator('.orb-qdetail-header h3').innerText()).includes(firstTitle))throw Error('Wrong question opened');
      const detailBounds=await page.locator('.orb-qdetail-card').boundingBox();
      if(!detailBounds||detailBounds.y+detailBounds.height>height+1)throw Error('Question detail viewport fit failed');
      await page.screenshot({path:'smoke-'+width+'-trading-question.png'});
      await page.locator('.orb-question-back').click();
      await page.locator('.orb-question-row').first().waitFor();
      await page.locator('.orb-lesson-back').click();
      await page.locator('.orb-trading-home').waitFor();

      // Coding Bank: same orbital navigation and independent question list.
      await page.locator('.top .tabs .tab').filter({hasText:'Coding Bank'}).click();
      await page.locator('.orb-coding-home').waitFor();
      await checkLinks(await page.locator('[data-coding-topic]').count());
      await page.screenshot({path:'smoke-'+width+'-coding-overview.png'});
      await page.locator('[data-coding-topic]').first().click();
      await page.locator('.orb-coding-library .orb-question-row').first().waitFor();
      await page.waitForTimeout(250);
      await checkHeaderPalette();
      const codingBounds=await page.evaluate(()=>{const v=document.querySelector('.orb-coding-library'),s=v.querySelector('.orb-qscroll'),f=v.querySelector('.orb-qfilters'),r=s.getBoundingClientRect();const before=f.getBoundingClientRect().top;s.scrollTop=140;const drift=Math.abs(f.getBoundingClientRect().top-before);s.scrollTop=0;return {outer:document.documentElement.scrollHeight,view:v.scrollHeight-v.clientHeight,bottom:r.bottom,height:r.height,drift,overflow:getComputedStyle(s).overflowY}});
      if(codingBounds.outer>height+2||codingBounds.view>2||codingBounds.bottom>height+1||codingBounds.height<120||codingBounds.drift>1||codingBounds.overflow!=='auto')throw Error('Coding library viewport fit failed '+JSON.stringify(codingBounds));
      await page.getByRole('textbox',{name:'Search problems'}).fill('zzzznotarealproblemzzzz');
      await page.getByText('No problems match these filters.').waitFor();
      await page.getByRole('textbox',{name:'Search problems'}).fill('');
      await page.locator('.orb-coding-library .orb-question-row').first().waitFor();
      await page.screenshot({path:'smoke-'+width+'-coding-topic.png'});
      await page.locator('.orb-coding-library .orb-question-row').first().click();
      await page.locator('.orb-coding-detail .editor textarea').waitFor();
      await page.screenshot({path:'smoke-'+width+'-coding-question.png'});
      await page.getByRole('button',{name:'Back to problems'}).click();
      await page.locator('.orb-coding-library .orb-question-row').first().waitFor();
      await page.locator('.orb-coding-library .orb-lesson-back').click();
      await page.locator('.orb-coding-home').waitFor();

      // Firms retain real names and animations, with the banner and cards sharing one scrollport.
      await page.locator('.top .tabs .tab').filter({hasText:'Firms'}).click();
      await page.locator('.orb-firms-map .orb-lesson-topics').waitFor();
      if(await page.locator('.orb-firms-map .orb-lesson-topic').count()!==5)throw Error('Missing Firms categories');
      const panelPalette=await page.locator('.orb-firms-map').evaluate(view=>{
        const root=document.documentElement,original=root.getAttribute('data-theme'),errors=[];
        const tokens={'prop-trading':'--k3','hedge-funds':'--k5','banks':'--k6','tracker':'--k2'};
        for(const theme of ['light','dark']){
          root.setAttribute('data-theme',theme);
          for(const [id,token] of Object.entries(tokens)){
            const panel=view.querySelector('[data-practice-group="'+id+'"]'),probe=document.createElement('span');
            panel.append(probe);
            probe.style.color='var(--lesson-color)';const actual=getComputedStyle(probe).color;
            probe.style.color='var('+token+')';const expected=getComputedStyle(probe).color;
            probe.remove();
            if(actual!==expected)errors.push({theme,id,actual,expected});
          }
        }
        if(original===null)root.removeAttribute('data-theme');else root.setAttribute('data-theme',original);
        return errors;
      });
      if(panelPalette.length)throw Error('Firm category palette mismatch '+JSON.stringify(panelPalette));
      if(await page.locator('.orb-firms-map .orb-lesson-hub').count()!==1||await page.locator('.orb-firms-map .orb-lesson-connectors path').count()!==5||await page.locator('.firm-orbit-tabs').count())throw Error('Firms must use the shared library hub and five connectors');
      await page.getByRole('button',{name:/Market makers/}).click();
      await page.locator('.firm-category-library .rd-card').first().waitFor();
      if(await page.locator('.firm-category-library .rd-card .tbody p').evaluateAll(rows=>rows.some(p=>!p.textContent.startsWith('Market maker'))))throw Error('Wrong firm category');
      await page.locator('.firm-category-library .orb-lesson-back').click();
      await page.getByRole('button',{name:'Search all firms',exact:true}).click();
      await page.locator('.rd-view>.rd-cards .rd-card').first().waitFor();
      await page.waitForTimeout(400);
      const firmsFit=await page.evaluate(()=>{
        const view=document.querySelector('.rd-view:has(>.rd-head)'),grid=view.querySelector('.rd-cards'),header=view.querySelector('.rd-head'),filters=view.querySelector('.fbar'),seg=view.querySelector('.orb-lesson-breadcrumb'),cards=[...grid.querySelectorAll('.rd-card')],nav=document.querySelector('.top .tabs'),toolbar=document.querySelector('.app>.stats-top');
        view.scrollTop=0;
        const moving=[header,filters,seg,grid],fixed=[nav,toolbar],before=moving.map(el=>el.getBoundingClientRect().top),fixedBefore=fixed.map(el=>el.getBoundingClientRect().top);
        view.scrollTop=240;const distance=view.scrollTop;
        const drift=Math.max(...moving.map((el,i)=>Math.abs(before[i]-el.getBoundingClientRect().top-distance)));
        const fixedDrift=Math.max(...fixed.map((el,i)=>Math.abs(fixedBefore[i]-el.getBoundingClientRect().top)));
        view.scrollTop=0;
        return {count:cards.length,names:cards.every(c=>c.querySelector('.tbody h3')?.textContent.trim()),logos:cards.every(c=>c.querySelector('.lgx i')),radius:getComputedStyle(header).borderRadius,outer:document.documentElement.scrollHeight,viewport:innerHeight,scroll:getComputedStyle(view).overflowY,gridScroll:getComputedStyle(grid).overflowY,distance,drift,fixedDrift};
      });
      if(firmsFit.count<50||!firmsFit.names||!firmsFit.logos||firmsFit.radius!=='20px'||firmsFit.outer>height+2||firmsFit.scroll!=='auto'||firmsFit.gridScroll!=='visible'||firmsFit.distance<200||firmsFit.drift>2||firmsFit.fixedDrift>1)throw Error('Firms shared scroll failed '+JSON.stringify(firmsFit));
      const motifs=await page.locator('.rd-view>.rd-cards .rd-card').evaluateAll(cards=>{const rows=cards.map(c=>{const style=getComputedStyle(c),art=c.querySelector('.rd-art'),logo=c.querySelector('.lgx');return {id:logo.className,motif:style.getPropertyValue('--firm-motif').trim(),pattern:style.getPropertyValue('--firm-pattern').trim(),mask:getComputedStyle(art,'::before').maskImage,animated:[...logo.querySelectorAll('i')].some(el=>getComputedStyle(el).animationName!=='none')}});return {count:rows.length,unique:new Set(rows.map(r=>r.pattern)).size,types:new Set(rows.map(r=>r.motif)).size,all:rows.every(r=>r.pattern.includes('data:image/svg+xml')&&r.mask.includes('data:image/svg+xml')),animations:rows.some(r=>r.animated),imc:rows.find(r=>r.id.includes('lgx-imc'))?.motif,citadel:rows.find(r=>r.id.split(' ').includes('lgx-citadel'))?.motif,citsec:rows.find(r=>r.id.includes('lgx-citsec'))?.motif,tower:rows.find(r=>r.id.includes('lgx-tower'))?.motif,flow:rows.find(r=>r.id.includes('lgx-flow'))?.motif,complex:rows.every(r=>r.pattern.length>2000)}});
      if(!motifs.all||!motifs.complex||motifs.tower!=='stacked-blocks'||motifs.flow!=='offset-tiles'||motifs.unique!==motifs.count||motifs.types!==motifs.count||!motifs.animations||motifs.imc!=='dot-matrix'||motifs.citadel!=='fortress-blocks'||motifs.citsec!=='ascending-bars')throw Error('Firm motifs missing '+JSON.stringify(motifs));
      // Compare actual resolved theme colours for every firm, in both themes.
      const colorMismatch=await page.locator('.rd-view>.rd-cards').evaluate(grid=>{
        const root=document.documentElement,original=root.getAttribute('data-theme'),errors=[];
        for(const theme of ['light','dark']){
          root.setAttribute('data-theme',theme);
          for(const card of grid.querySelectorAll('.rd-card')){
            const logo=card.querySelector('.lgx'),probe=document.createElement('span');
            logo.appendChild(probe);
            probe.style.color='var(--tc)';const animation=getComputedStyle(probe).color;
            probe.style.color='var(--firm-glow)';const background=getComputedStyle(probe).color;
            probe.remove();
            if(animation!==background)errors.push({theme,firm:card.querySelector('h3').textContent,animation,background});
          }
        }
        if(original===null)root.removeAttribute('data-theme');else root.setAttribute('data-theme',original);
        return errors;
      });
      if(colorMismatch.length)throw Error('Firm motif colour mismatches '+JSON.stringify(colorMismatch));
      const logoScale=await page.locator('.rd-view>.rd-cards .rd-card .lgx i').evaluateAll(logos=>logos.every(logo=>Math.abs(parseFloat(getComputedStyle(logo).scale)-1.30)<.001));
      if(!logoScale)throw Error('Firm card logo artwork scale mismatch');
      const artOpacity=await page.locator('.rd-view>.rd-cards .rd-card .rd-art').first().evaluate(art=>{
        const root=document.documentElement,original=root.getAttribute('data-theme'),values={};
        for(const theme of ['light','dark']){
          root.setAttribute('data-theme',theme);
          values[theme]=Number(getComputedStyle(art,'::before').opacity);
        }
        if(original===null)root.removeAttribute('data-theme');else root.setAttribute('data-theme',original);
        return values;
      });
      if(Math.abs(artOpacity.light-.43)>.001||Math.abs(artOpacity.dark-.49)>.001)throw Error('Firm artwork opacity mismatch '+JSON.stringify(artOpacity));
      await page.screenshot({path:'smoke-'+width+'-firms-redesign.png'});
      await page.locator('.rd-view>.rd-cards .rd-card .start').first().click();
      await page.locator('.rd-view .tm-titlebar .tm-gname').waitFor();
      await page.locator('.rd-view .tm-titlebar button').first().click();
      await page.locator('.rd-view>.rd-cards .rd-card').first().waitFor();
      await page.locator('.firm-category-library .orb-lesson-back').click();
      await page.getByRole('button',{name:/Tracker Applications/}).click();
      const typeBar=page.locator('.trk2-sec>.trk2-h').first();
      await typeBar.waitFor();
      const initial=await typeBar.getAttribute('aria-expanded');
      await typeBar.click();
      await page.waitForTimeout(550);
      const firstState=await typeBar.evaluate(el=>({open:el.getAttribute('aria-expanded'),opacity:Number(getComputedStyle(el,'::before').opacity),duration:parseFloat(getComputedStyle(el,'::before').transitionDuration),mask:getComputedStyle(el,'::before').maskImage}));
      await typeBar.click();
      await page.waitForTimeout(550);
      const secondState=await typeBar.evaluate(el=>({open:el.getAttribute('aria-expanded'),opacity:Number(getComputedStyle(el,'::before').opacity)}));
      if(firstState.open===initial||secondState.open!==initial||firstState.duration<=0||!firstState.mask.includes('data:image/svg+xml')||Math.abs(firstState.opacity-secondState.opacity)<.3)throw Error('Tracker accordion artwork transition failed '+JSON.stringify({firstState,secondState}));
      const originalTrackerTheme=await page.evaluate(()=>document.documentElement.getAttribute('data-theme'));
      for(const [theme,expected] of [['light','rgb(0, 0, 0)'],['dark','rgb(255, 255, 255)']]){
        await page.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
        for(let state=0;state<2;state++){
          await page.waitForTimeout(400);
          const actual=await page.locator('.trk2-sec>.trk2-h').evaluateAll(nodes=>nodes.flatMap(h=>[h,...h.querySelectorAll('b,.trk-chev,.small.muted')].map(n=>({label:n.textContent.trim(),color:getComputedStyle(n).color}))));
          if(!actual.length||actual.some(x=>x.color!==expected))throw Error('Tracker '+theme+' accordion text contrast failed '+JSON.stringify(actual));
          await typeBar.click();
        }
      }
      await page.evaluate(t=>{if(t===null)document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',t)},originalTrackerTheme);
      await page.screenshot({path:'smoke-'+width+'-tracker-accordion.png'});
      await page.locator('.firm-tracker-library .orb-lesson-back').click();
      await page.locator('.orb-firms-map .orb-lesson-topics').waitFor();
      await context.close();
    }
    // Phone and small-tablet layouts: all seven nodes on the curved bottom rail.
    for(const [width,height] of [[360,800],[390,844],[430,932],[844,390],[820,1180]]){
      const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block',colorScheme:'dark'});
      await context.route('**/cloud.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
      await context.route('**/auth.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
      const page=await context.newPage();await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
      await page.locator('.hero[data-orb-ready]').waitFor({timeout:30000});
      const labels=['Dashboard','Trading Questions','Coding Bank','Lessons','Trainers','Market Games','Firms'];
      for(const [i,tab] of labels.entries()){
        const btn=page.locator('.top .tabs .tab').filter({hasText:tab});
        await btn.waitFor({state:'visible'});
        await btn.click();await page.waitForTimeout(350);
        const phone=await page.evaluate(()=>{const dock=document.querySelector('.top .tabs'),v=document.querySelector('.app>.view'),r=dock.getBoundingClientRect(),vr=v.getBoundingClientRect(),buttons=[...dock.querySelectorAll('.tab')],visible=buttons.filter(b=>getComputedStyle(b).display!=='none');return {dock:getComputedStyle(dock).position,buttonCount:buttons.length,visible:visible.length,icons:visible.every(b=>getComputedStyle(b,'::before').backgroundImage.includes('data:image/svg+xml')),allInView:visible.every(b=>{const q=b.getBoundingClientRect();return q.left>=-1&&q.right<=innerWidth+1&&q.top>=0&&q.bottom<=innerHeight+1}),contentFits:vr.bottom<=r.top+1&&vr.width<=innerWidth&&vr.height>30,bodyFits:document.documentElement.scrollWidth<=innerWidth+1,active:buttons.find(b=>b.classList.contains('on'))?.getAttribute('aria-label'),moreOpen:dock.classList.contains('orb-more-open'),arc: getComputedStyle(dock,'::after').backgroundImage.includes('data:image/svg+xml'),curve:buttons[0].getBoundingClientRect().top-buttons[3].getBoundingClientRect().top,rail:(()=>{
          const style=getComputedStyle(dock,'::after'), image=style.backgroundImage;
          const match=image.match(/data:image\/svg\+xml,([^"]+)/);
          if(!match)return {error:'Missing SVG rail'};
          const svg=new DOMParser().parseFromString(decodeURIComponent(match[1]),'image/svg+xml');
          const box=svg.documentElement.getAttribute('viewBox')?.split(/\s+/).map(Number);
          const d=svg.querySelector('path')?.getAttribute('d')||'';
          const coords=d.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
          if(!box||box.length!==4||!coords||coords.length!==6||!/^M.*Q/i.test(d))return {error:'Unexpected rail geometry',d};
          const [x0,y0,cx,cy,x1,y1]=coords, railWidth=parseFloat(style.width),railHeight=parseFloat(style.height);
          if(Math.abs(cx-(x0+x1)/2)>.01||x1<=x0||cy>=Math.min(y0,y1)||!railWidth||!railHeight)return {error:'Invalid upward rail',d};
          const left=r.left+(parseFloat(style.left)||0),top=r.top+(parseFloat(style.top)||0);
          const centers=buttons.map(b=>{const q=b.getBoundingClientRect();return {x:q.left+q.width/2,y:q.top+q.height/2};});
          const errors=centers.map(p=>{const x=box[0]+(p.x-left)*box[2]/railWidth,t=(x-x0)/(x1-x0);const y=(1-t)**2*y0+2*(1-t)*t*cy+t*t*y1;return Math.abs(p.y-(top+(y-box[1])*railHeight/box[3]));});
          const symmetry=Math.max(...centers.slice(0,4).map((p,i)=>Math.abs(p.y-centers[centers.length-1-i].y)));
          return {maxError:Math.max(...errors),symmetry};
        })()}});
        if(phone.dock!=='fixed'||phone.buttonCount!==7||phone.visible!==7||!phone.icons||!phone.allInView||!phone.contentFits||!phone.bodyFits||phone.active!==tab||phone.moreOpen||!phone.arc||phone.curve<15||phone.rail.error||!Number.isFinite(phone.rail.maxError)||phone.rail.maxError>2||phone.rail.symmetry>2)throw Error('Mobile '+width+' '+tab+' '+JSON.stringify(phone));
        // Exercise native Android-style edge-to-edge insets as well as ordinary web.
        await page.evaluate(()=>{document.documentElement.style.setProperty('--sat','28px');document.documentElement.style.setProperty('--sab','24px');});
        const edges=await page.evaluate(()=>{const v=document.querySelector('.app>.view'),nav=document.querySelector('.top .tabs'),vr=v.getBoundingClientRect(),nr=nav.getBoundingClientRect(),h=document.querySelector('.orb-lesson-hub');const hb=h?.getBoundingClientRect();return {gap:nr.top-vr.bottom,hubTop:hb?hb.top-vr.top:null,hubSquare:hb?Math.abs(hb.width-hb.height):0,header:vr.top,viewport:innerHeight};});
        if(edges.gap<8||edges.hubTop!==null&&edges.hubTop<0||edges.hubSquare>2)throw Error('Native safe area / hub geometry '+JSON.stringify(edges));
        if(tab==='Dashboard'){
      const checkOrbit=async()=>{const geometry=await page.evaluate(()=>{
 const grid=document.querySelector('.hero .grid4'),nodes=[...grid.querySelectorAll(':scope > .stat')],sat=nodes.slice(1);
 const transforms=sat.map(n=>n.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>typeof k.transform==='string'&&k.transform.includes('translate3d'))));
 const layers=sat.map(n=>n.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>k.zIndex!==undefined)));
 const ring=grid.querySelector('.dash-orbit-track')?.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>String(k.transform).includes('matrix3d')));
 if(!ring||transforms.some(a=>!a)||layers.some(a=>!a))return {missing:true};
 const matrices=ring.effect.getKeyframes().map(k=>/matrix3d\(([^)]+)\)/.exec(k.transform)?.[1].split(',').map(Number)).filter(Boolean);
 const spread=k=>Math.max(...matrices.map(m=>m[k]))-Math.min(...matrices.map(m=>m[k]));
 const signed=k=>Math.min(...matrices.map(m=>m[k]))<0&&Math.max(...matrices.map(m=>m[k]))>0;
 if(matrices.length<100||spread(3)<.000015||spread(7)<.000015)return {missing:true,flat:true,tilt:spread(5),yaw:spread(3),pitch:spread(7)};
 // Verify every precomputed sample, including the loop boundary: the
 // projected satellites must keep moving in the same angular direction
 // and adjacent velocity vectors must not develop sharp corners.
 const smooth=transforms.map(a=>{
  const pts=a.effect.getKeyframes().map(k=>/translate3d\(([-.\d]+)px,\s*([-.\d]+)px,\s*0(?:px)?\)/.exec(k.transform)).filter(Boolean).map(m=>[+m[1],+m[2]]);
  if(pts.length<100)return {valid:false};
  const end=pts.pop(),first=pts[0],loop=Math.hypot(end[0]-first[0],end[1]-first[1]);
  let minAngle=Infinity,maxTurn=0,maxRatio=0;
  for(let i=0;i<pts.length;i++){
   const p=pts[(i+pts.length-1)%pts.length],q=pts[i],r=pts[(i+1)%pts.length],u=[q[0]-p[0],q[1]-p[1]],v=[r[0]-q[0],r[1]-q[1]],s=Math.hypot(...u),t=Math.hypot(...v);
   minAngle=Math.min(minAngle,Math.atan2(q[0]*r[1]-q[1]*r[0],q[0]*r[0]+q[1]*r[1]));
   maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])));
   maxRatio=Math.max(maxRatio,s/Math.max(.001,t),t/Math.max(.001,s));
  }
  return {valid:loop<.05&&minAngle>0&&maxTurn<.22&&maxRatio<1.22,loop,minAngle,maxTurn,maxRatio};
 });
 if(smooth.some(x=>!x.valid))return {missing:true,smooth};
 // Compare the rendered satellite at a real depth transition with the
 // previous orbit's neutral-depth diameter (not the oversized CSS box).
 // The full target is 1.5x; a constrained viewport may require a smaller
 // increase to preserve full crossing clearance and avoid edge clipping.
 const growth=sat.map((node,i)=>{
  const baseline=Number(node.dataset.orbiSatelliteBaseline),target=Number(node.dataset.orbiSatelliteGrowth),ks=transforms[i].effect.getKeyframes(),zs=layers[i].effect.getKeyframes(),cz=Number(getComputedStyle(nodes[0]).zIndex);
  const switches=zs.filter((k,j)=>j>0&&(Number(k.zIndex)>cz)!==(Number(zs[j-1].zIndex)>cz));
  const ratios=switches.map(k=>{
   const key=ks[Math.round(k.computedOffset*(ks.length-1))];
   const scale=Number(/scale\(([-.\d]+)\)/.exec(key.transform)?.[1]);
   return node.offsetWidth*scale/baseline;
  });
  return {target,ratios,valid:baseline>0&&target>=1.05-.0001&&target<=1.5001&&ratios.length>0&&ratios.every(r=>Math.abs(r-target)<.035)};
 });
 if(growth.some(x=>!x.valid))return {missing:true,growth};
 const all=[ring,...transforms,...layers],times=all.map(a=>a.currentTime),states=all.map(a=>a.playState);
 all.forEach(a=>a.pause());let minEdge=Infinity,maxTextOverflow=0,minRearVisible=1,maxCoreCovered=0;
 const area=(R,S,d)=>{if(d>=R+S)return 0;if(d<=Math.abs(R-S))return Math.PI*Math.min(R,S)**2;const acos=x=>Math.acos(Math.max(-1,Math.min(1,x)));return R*R*acos((d*d+R*R-S*S)/(2*d*R))+S*S*acos((d*d+S*S-R*R)/(2*d*S))-.5*Math.sqrt(Math.max(0,(-d+R+S)*(d+R-S)*(d-R+S)*(d+R+S)))};
 const depth=sat.map(()=>({front:0,back:0,frontOverlap:0,backOverlap:0,nearMin:Infinity,farMax:0}));
 for(let i=0;i<96;i++){all.forEach(a=>a.currentTime=i*64000/96);const g=grid.getBoundingClientRect(),rects=nodes.map(n=>n.getBoundingClientRect()),core=rects[0],cz=Number(getComputedStyle(nodes[0]).zIndex);let covered=0;
  for(let j=0;j<rects.length;j++){const a=rects[j];minEdge=Math.min(minEdge,a.left-g.left,g.right-a.right,a.top-g.top,g.bottom-a.bottom);
   if(j){const d=depth[j-1],front=Number(getComputedStyle(nodes[j]).zIndex)>cz,dist=Math.hypot(a.x+a.width/2-core.x-core.width/2,a.y+a.height/2-core.y-core.height/2),overlap=dist<(a.width+core.width)/2-2,A=area(core.width/2,a.width/2,dist);if(front){d.front++;d.nearMin=Math.min(d.nearMin,a.width);if(overlap)d.frontOverlap++;covered+=A;}else{d.back++;d.farMax=Math.max(d.farMax,a.width);if(overlap)d.backOverlap++;minRearVisible=Math.min(minRearVisible,1-A/(Math.PI*(a.width/2)**2));}}
   for(const el of nodes[j].querySelectorAll('.stat-lbl,.stat-big,.small')){const b=el.getBoundingClientRect();maxTextOverflow=Math.max(maxTextOverflow,a.left-b.left,b.right-a.right,a.top-b.top,b.bottom-a.bottom);}
  }
  maxCoreCovered=Math.max(maxCoreCovered,covered/(Math.PI*(core.width/2)**2));
 }
 // Every depth change must occur with the complete satellite clear of the core.
 let switchGap=Infinity,switches=0;
 for(let i=0;i<layers.length;i++){
  const ks=layers[i].effect.getKeyframes(),cz=Number(getComputedStyle(nodes[0]).zIndex);
  for(let j=1;j<ks.length;j++){
   if((Number(ks[j].zIndex)>cz)===(Number(ks[j-1].zIndex)>cz))continue;
   switches++;
   for(const delta of [-64,-.5,0,.5,64]){
    const when=Math.max(0,Math.min(64000,ks[j].computedOffset*64000+delta));
    all.forEach(a=>a.currentTime=when);
    const c=nodes[0].getBoundingClientRect(),s=sat[i].getBoundingClientRect();
    switchGap=Math.min(switchGap,Math.hypot(s.x+s.width/2-c.x-c.width/2,s.y+s.height/2-c.y-c.height/2)-(s.width+c.width)/2);
   }
  }
 }
 all.forEach((a,i)=>{a.currentTime=times[i];if(states[i]!=='paused')a.play()});
 return {minEdge,maxTextOverflow,depth,minRearVisible,maxCoreCovered,switchGap,switches}
 });if(geometry.missing||geometry.minEdge<0||geometry.maxTextOverflow>1||geometry.minRearVisible<.15||geometry.maxCoreCovered>.60||geometry.switches<6||geometry.switchGap<1||geometry.depth.some(d=>!d.front||!d.back||d.nearMin<d.farMax-2))throw Error('Dashboard depth or clipping '+JSON.stringify(geometry));};
        await checkOrbit();

          const satellite=page.locator('.hero .grid4>.stat').nth(1);
          const before=await satellite.boundingBox();await page.waitForTimeout(700);const after=await satellite.boundingBox();
          if(!before||!after||Math.hypot(before.x-after.x,before.y-after.y)<2)throw Error('Dashboard satellites do not orbit');
        }
        // Tablet library lists scroll independently to preserve the common
        // hub centreline. Exercise both scrollports and verify the real card.
        await page.evaluate(()=>{
          const v=document.querySelector('.app>.view'),panel=v.querySelector('.orb-lesson-topics');
          if(panel)panel.scrollTop=panel.scrollHeight;
          v.scrollTop=v.scrollHeight;
        });
        const scrollEnds=await page.evaluate(()=>{const v=document.querySelector('.app>.view'),p=v.querySelector('.orb-lesson-topics');return {outer:Math.max(0,v.scrollHeight-v.clientHeight-v.scrollTop),panel:p?Math.max(0,p.scrollHeight-p.clientHeight-p.scrollTop):0};});
        if(scrollEnds.outer>2||scrollEnds.panel>2)throw Error('Cannot reach scroll end '+width+' '+tab+' '+JSON.stringify(scrollEnds));
        // A landscape viewport can clip the card's top at absolute scroll end.
        // Verify full visibility at the actual reachable scroll position.
        await page.evaluate(()=>document.querySelector('.orb-lesson-topics .orb-lesson-topic:last-child')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'}));
        const bottom=await page.evaluate(()=>{
          const v=document.querySelector('.app>.view'),n=document.querySelector('.top .tabs');
          const panel=v.querySelector('.orb-lesson-topics'),last=panel?.querySelector('.orb-lesson-topic:last-child');
          const lr=last?.getBoundingClientRect(),pr=panel?.getBoundingClientRect(),vr=v.getBoundingClientRect();
          const hit=lr?document.elementFromPoint(lr.left+lr.width/2,lr.top+lr.height/2):null;
          return {
            remaining:Math.max(0,v.scrollHeight-v.clientHeight-v.scrollTop),
            clearance:lr?n.getBoundingClientRect().top-lr.bottom:20,
            panelRemaining:panel?Math.max(0,panel.scrollHeight-panel.clientHeight-panel.scrollTop):0,
            panelClipping:lr&&pr?Math.max(0,lr.bottom-pr.bottom,pr.top-lr.top):0,
            viewportClipping:lr?Math.max(0,lr.bottom-vr.bottom,vr.top-lr.top):0,
            reachable:!last||!!hit&&last.contains(hit)
          };
        });
        if(bottom.clearance<5||bottom.panelClipping>2||bottom.viewportClipping>2||!bottom.reachable)throw Error('Last card obscured '+width+' '+tab+' '+JSON.stringify(bottom));
        await page.evaluate(()=>{
          const v=document.querySelector('.app>.view'),panel=v.querySelector('.orb-lesson-topics');
          if(panel)panel.scrollTop=0;
          v.scrollTop=0;
        });
        await page.screenshot({path:'smoke-'+width+'-mobile-'+tab.replaceAll(' ','-')+'.png'});
        const topic=page.locator('.orb-lesson-topic').first();
        if(await topic.count()){
          const orbit=await page.evaluate(()=>{const svg=document.querySelector('.orb-lesson-connectors'),rows=[...document.querySelectorAll('.orb-lesson-topic')];return {visible:!!svg&&getComputedStyle(svg).display!=='none',paths:svg?.querySelectorAll('path').length,rows:rows.length};});
          if(tab==='Firms'&&orbit.rows!==5)throw Error('Firms must retain its five categories '+JSON.stringify(orbit));
          if(!orbit.visible||orbit.paths!==orbit.rows)throw Error('Missing mobile orbital connectors '+JSON.stringify(orbit));
          await topic.click();
          await page.waitForFunction(()=>!document.querySelector('.orb-lesson-topic'));
          if(tab==='Firms')await page.locator('.firm-category-library .rd-card').first().waitFor();
          await page.screenshot({path:'smoke-'+width+'-mobile-'+tab.replaceAll(' ','-')+'-topic.png'});
           // Subpages intentionally retract the dock; return using the actual back control.
           await page.waitForFunction(()=>{const n=document.querySelector('.top .tabs');return n&&(n.inert||getComputedStyle(n).visibility==='hidden'||getComputedStyle(n).pointerEvents==='none');});
           await page.locator('.app>.view .orb-lesson-back').first().click();
           await page.locator('.app>.view.orb-lessons-home .orb-lesson-topics').waitFor();
           await page.waitForFunction(()=>{const n=document.querySelector('.top .tabs');return n&&!n.inert&&getComputedStyle(n).visibility==='visible'&&getComputedStyle(n).pointerEvents!=='none';});
        }
      }
      await context.close();
    }
    // Isolated authentication previews: no real account or network authentication.
    for(const [width,height] of [[1366,850],[1194,748],[390,844]]){
      const context=await browser.newContext({viewport:{width,height},colorScheme:'dark',serviceWorkers:'block'});
      await context.route('**/cloud.js',r=>r.fulfill({contentType:'application/javascript',body:"window.tipCloud={user:null,on:false,ready:()=>Promise.resolve(),needsVerify:()=>false,onChange:()=>{},signIn:()=>Promise.resolve(),google:()=>Promise.resolve(),resetPassword:()=>Promise.resolve(),signUp:()=>Promise.resolve()};"}));
      const page=await context.newPage();await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
      await page.locator('.au .au-card').waitFor();
      const check=await page.evaluate(()=>{const a=document.querySelector('.au'),m=document.querySelector('.au-main'),c=document.querySelector('.au-card'),art=document.querySelector('.au-terminal-art'),root=document.querySelector('#root'),r=c.getBoundingClientRect();return {grid:getComputedStyle(a).display,art:!!art,hidden:getComputedStyle(root).display==='none',overflow:document.documentElement.scrollWidth>innerWidth+1,formFits:r.left>=0&&r.right<=innerWidth+1,controls:!!m.querySelector('input[type=email]')&&!!m.querySelector('input[type=password]')}});
      if(check.grid!=='grid'||!check.art||!check.hidden||check.overflow||!check.formFits||!check.controls)throw Error('Quant terminal authentication layout failed '+JSON.stringify(check));
      for(const theme of ['dark','light']){
        await page.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
        const appearance=await page.evaluate(()=>({palette:getComputedStyle(document.querySelector('.au')).getPropertyValue('--bg').trim(),width:document.querySelector('.au-card').getBoundingClientRect().width,dots:document.querySelectorAll('.au-terminal-mesh circle').length,chart:!!document.querySelector('.au-market-chart'),depth:!!document.querySelector('.au-order-depth'),artLabels:document.querySelectorAll('.au-terminal-art text').length,theme:document.documentElement.getAttribute('data-theme')}));
        if(appearance.palette!==(theme==='dark'?'#171820':'#f5f6fa')||appearance.width>371||appearance.dots<2100||!appearance.chart||appearance.depth||appearance.artLabels!==0||appearance.theme!==theme)throw Error('Quant reference styling mismatch '+JSON.stringify(appearance));
        await page.screenshot({path:'smoke-'+width+'-signin-'+theme+'.png'});
      }
      // Check filled fields retain the same rounded, dark paint and autocomplete semantics.
      await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));
      await page.locator('.au input[type=email]').fill('preview@example.invalid');
      await page.locator('.au input[type=password]').fill('Preview123');
      const fieldPaint=await page.locator('.au .au-inp input').evaluateAll(nodes=>nodes.map(n=>{const s=getComputedStyle(n),p=getComputedStyle(n.parentElement);return {radius:s.borderRadius,overflow:p.overflow,bg:p.backgroundColor,autocomplete:n.autocomplete};}));
      if(fieldPaint.length!==2||fieldPaint.some(x=>x.radius!=='999px'||x.overflow!=='hidden'||x.bg!=='rgb(32, 33, 44)')||fieldPaint[0].autocomplete!=='email'||fieldPaint[1].autocomplete!=='current-password')throw Error('Auth field paint or autocomplete mismatch '+JSON.stringify(fieldPaint));
      const cdp=await context.newCDPSession(page);
      await cdp.send('DOM.enable');await cdp.send('CSS.enable');
      const {root:authRoot}=await cdp.send('DOM.getDocument');
      const {nodeIds:authInputs}=await cdp.send('DOM.querySelectorAll',{nodeId:authRoot.nodeId,selector:'.au .au-inp input'});
      for(const nodeId of authInputs){
        await cdp.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['autofill']});
      }
      await page.screenshot({path:'smoke-'+width+'-signin-filled.png'});
      for(const nodeId of authInputs)await cdp.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});
      await cdp.detach();
      await page.locator('.au input[type=email]').fill('');
      await page.locator('.au input[type=password]').fill('');
      await page.getByRole('button',{name:'Create account',exact:true}).click();await page.getByRole('heading',{name:'Create your account'}).waitFor();
      await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('button',{name:'Forgot password?'}).click();await page.getByRole('heading',{name:'Reset your password'}).waitFor();
      await page.getByRole('button',{name:'Back to sign in'}).click();await page.getByRole('heading',{name:'Sign in',exact:true}).waitFor();
      await context.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
