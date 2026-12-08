import {trackerContent} from "./admin-panel/tracker-content.mjs";
import {adminShell,titleCard} from "./admin-panel/shell.mjs";
import {trackerCss,trackerScript} from "./admin-panel/assets.mjs";
import {adminHeaders} from "./admin-dashboard.mjs";
const base = "/tracker-admin/";
const html = adminShell({title:"Recruitment tracker",active:"tracker",bodyClass:"tracker-admin",styles:[base+"style.css"],
  scripts:["/cloud.js","/orbital-v21.js",base+"view.js"],
  content:titleCard("Recruitment tracker","status").replace('id="admin-heading"','id="tracker-heading"')+trackerContent});

// Serve literal browser code: no Worker bundler helpers may leak into it.
const dashboardScript=trackerScript;

export function adminPage(path, method) {
  const asset = path === base+"style.css" ? [trackerCss,"text/css"] : path === base+"view.js" ?
    [dashboardScript,"text/javascript"] : [html,"text/html"];
  return new Response(method === "HEAD" ? null : asset[0],{headers:adminHeaders(asset[1])});
}
