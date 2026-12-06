import {adminShell,titleCard} from "./admin-panel/shell.mjs";
import {trackerCss,trackerScript} from "./admin-panel/assets.mjs";
import {adminHeaders} from "./admin-dashboard.mjs";
const base = "/tracker-admin/";
const html = adminShell({title:"Recruitment tracker",active:"tracker",bodyClass:"tracker-admin",styles:[base+"style.css"],
  scripts:["/cloud.js","/orbital-v21.js",base+"view.js"],
  content:titleCard("Recruitment tracker","status").replace('id="admin-heading"','id="tracker-heading"')+`
<form class="panel" id="signin" hidden><h2>Administrator sign-in</h2>
<label>Email <input type="email" name="email" autocomplete="username" required></label>
<label>Password <input type="password" name="password" autocomplete="current-password" required></label>
<div class="controls"><button type="submit">Sign in</button><button type="button" id="google">Continue with Google</button></div></form>
<div id="dashboard" hidden><nav aria-label="Tracker sections">
<button type="button" data-section="overview" aria-pressed="true">Overview</button><button type="button" data-section="infrastructure" aria-pressed="false">Infrastructure</button><button type="button" data-section="sources" aria-pressed="false">Sources</button>
<button type="button" data-section="opportunities" aria-pressed="false">Opportunities</button><button type="button" data-section="audit" aria-pressed="false">Coverage audit</button>
<button type="button" data-section="discovery" aria-pressed="false">Source discovery</button>
<button type="button" data-section="firms" aria-pressed="false">Firms</button><button type="button" data-section="routes" aria-pressed="false">Discovered routes</button>
<button type="button" data-section="events" aria-pressed="false">Events</button><button type="button" data-section="candidates" aria-pressed="false">New firm review</button><button type="button" data-section="reports" aria-pressed="false">User reports</button></nav>
<div class="controls"><button type="button" id="refresh">Refresh</button><button type="button" id="leave">Sign out</button></div>
<form id="filters" class="controls" hidden><label>Search <input type="search" name="q" maxlength="100"></label>
<label>Status <select name="filter"></select></label>
<label id="platform">Platform <input name="platform" maxlength="30" placeholder="All platforms"></label>
<label id="error">Error <input name="error" maxlength="100" placeholder="All errors"></label>
<label id="firm">Employer ID <input name="firm" maxlength="100" placeholder="All employers"></label>
<label id="sort">Sort <select name="sort"><option value="newest">Newest</option><option value="updated">Recently updated</option></select></label>
<button>Apply filters</button></form>
<section id="result" aria-label="Current view"></section>
<div class="controls"><button type="button" id="prev" hidden>Previous page</button><button type="button" id="next" hidden>Next page</button></div>
</div>`});

// Serve literal browser code: no Worker bundler helpers may leak into it.
const dashboardScript=trackerScript;

export function adminPage(path, method) {
  const asset = path === base+"style.css" ? [trackerCss,"text/css"] : path === base+"view.js" ?
    [dashboardScript,"text/javascript"] : [html,"text/html"];
  return new Response(method === "HEAD" ? null : asset[0],{headers:adminHeaders(asset[1])});
}
