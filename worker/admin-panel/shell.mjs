// Shared Admin Panel shell. It uses the exact markup of the authenticated app
// shell (#root .app > header.top > nav.tabs) so the orbital rail, header,
// brand and theme control come from the same shared stylesheet and motion code
// as the Dashboard, rather than a page-specific copy.
import {ADMIN_PANEL_NAME,navItems} from "./nav.mjs";

const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

export function adminNav(active="overview",hidden=false){
  return '<nav id="admin-navigation" class="tabs admin-orbit" aria-label="Admin Panel navigation"'+(hidden?' hidden':'')+'>'+navItems.map(i=>{
    const href=i.id==="tracker"?"/tracker-admin/":"/admin/#"+i.id,on=active===i.id;
    return '<a href="'+href+'" class="tab'+(on?' on':'')+'" aria-label="'+i.label+'" title="'+i.label+'" data-mobile-label="'+i.label+'" data-admin-view="'+i.id+'"'+(on?' aria-current="page"':'')+'>'+i.svg+i.label+'</a>';
  }).join("")+'</nav>';
}

export function adminShell({title,active,bodyClass="",styles=[],scripts=[],content}){
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'+
    '<meta name="robots" content="noindex, nofollow"><title>'+escape(title)+' · '+ADMIN_PANEL_NAME+' · OrbiTrading</title><link rel="icon" href="/icons/icon-192.png">'+
    '<script src="/theme-control.js"></script><script defer src="/admin/theme.js"></script>'+
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'+
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap">'+
    '<link rel="stylesheet" href="/workspace.css"><link rel="stylesheet" href="/admin/style.css">'+styles.map(s=>'<link rel="stylesheet" href="'+s+'">').join("")+
    scripts.map(s=>'<script defer src="'+s+'"></script>').join("")+
    '</head><body class="orbi-admin'+(bodyClass?" "+bodyClass:"")+'" data-admin-view="'+active+'"><div id="root"><div class="app orbi-admin-app">'+
    '<header class="top"><div class="brand"><div class="logo">OrbiTrading</div></div>'+adminNav(active,true)+'<div class="theme-dd orb-settings-control admin-theme-slot" id="admin-theme"></div></header>'+
    '<div class="stats-top admin-stats-top"><span class="sync admin-badge"><i></i>'+ADMIN_PANEL_NAME+'</span><a class="admin-pill admin-back" href="/dashboard/">Back to app</a></div>'+
    '<main class="view admin-main" id="admin-main">'+content+'</main></div></div></body></html>';
}

export const titleCard=(heading,statusId,extra="")=>
  '<div class="admin-title-card"><span class="admin-title-art" aria-hidden="true"></span><div class="admin-title-copy"><p class="admin-eyebrow">'+ADMIN_PANEL_NAME+'</p><h1 id="admin-heading">'+escape(heading)+'</h1><p id="'+statusId+'" role="status">Checking administrator access…</p></div><div class="admin-toolbar">'+extra+'</div></div>';
