/* Keep full original geometry, shadows, textures, physics, pixel ratio and timing. */
module.exports=function optimiseDice(s){
 const change=(old,replacement)=>{const at=s.indexOf(old);if(at<0||s.indexOf(old,at+old.length)>=0)throw Error("Dice optimisation marker: "+old.slice(0,90));s=s.slice(0,at)+replacement+s.slice(at+old.length)};
 change('seg:l,rots:E,tip:', 'seg:l,marks:[0,...l.map(N=>N.t1),h+d],rots:E,tip:');
 change('let o=[0,...i.seg.map(h=>h.t1),i.tip.t1],a=[1,.45,.17,.05,0],c=0','let o=i.marks,a=[1,.45,.17,.05,0],c=0');
 change('for(let h of i.seg.map(d=>d.t1)){let d=t-h;','for(let seg of i.seg){let h=seg.t1,d=t-h;');
 change('else for(let h of i.seg.slice(1))if(t>=h.t0&&t<h.t1){let d=t-h.t0;e=h.v0*d-.5*i.g*d*d}','else for(let j=1;j<i.seg.length;j++){let h=i.seg[j];if(t>=h.t0&&t<h.t1){let d=t-h.t0;e=h.v0*d-.5*i.g*d*d}}');
 change('T=H[H.length-1].isIntersecting,T&&U()','T=H[H.length-1].isIntersecting,V()');
 change('function Y(H){l=0,c=c.filter(O=>{if(O.done)return!1;let X=Math.min(O.p.T,(H-O.t0)/1e3),B=tl(O.p,X);return f(O.s.obj,O.s,B.rot,B.h,B.dx,B.dz,B.sq),X<O.p.T}),U(),c.length&&(l=requestAnimationFrame(Y))}function V(){l||(l=requestAnimationFrame(Y))}', 'function Y(H){l=0;if(h||!T||document.hidden)return;let w=0;for(let j=0;j<c.length;j++){let O=c[j];if(O.done)continue;let X=Math.min(O.p.T,(H-O.t0)/1e3),B=tl(O.p,X);f(O.s.obj,O.s,B.rot,B.h,B.dx,B.dz,B.sq);if(X<O.p.T)c[w++]=O}c.length=w;U();if(c.length)l=requestAnimationFrame(Y)}function V(){if(h||!T||document.hidden){if(l)cancelAnimationFrame(l);l=0;return}if(c.length){if(!l)Y(performance.now())}else U()}document.addEventListener("visibilitychange",V);');
 change('q&&q.disconnect(),A&&A.disconnect(),e.dispose();','q&&q.disconnect(),A&&A.disconnect(),document.removeEventListener("visibilitychange",V),e.dispose();');
 return s;
};
