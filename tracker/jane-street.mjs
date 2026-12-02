import { SourceError } from "./http.mjs";
import { httpsUrl, plain, writtenDate } from "./listings.mjs";

const origin = "https://www.janestreet.com";
const locations = new Map([
  ["ldn","London"],["nyc","New York"],["hkg","Hong Kong"],["sgp","Singapore"],
  ["ams","Amsterdam"],["syd","Sydney"],
]);
const weekday = /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+/i;
const month = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const writtenDay = "(?:\\d{1,2}(?:st|nd|rd|th)?\\s+"+month+"|"+month+"\\s+\\d{1,2}(?:st|nd|rd|th)?)";
const date = "(20\\d{2}-\\d{2}-\\d{2}|"+writtenDay+"(?:,?\\s+20\\d{2})?)";
const datesPattern=new RegExp("\\b(?:program(?:me)? dates?|event dates?|session dates?)\\s*[:–-]?\\s*"+
  "(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\\s+)?"+date+
  "(?:\\s*(?:[–—]| - |to)\\s*"+date+")?","i");

function attendance(text) {
  const value=datesPattern.exec(text);
  if (!value) return null;
  const [,first,last]=value;
  const end=last ? writtenDate(last.replace(weekday,"")) : null;
  const start=writtenDate(first,end?.slice(0,4));
  if(!start || (last && (!end || end<start || Date.parse(end)-Date.parse(start)>45*86400000))) return null;
  return {start,end};
}

function applyLink(html, slug) {
  const found=new Map();
  for(const link of html.matchAll(/<a\b([^>]{0,1700})>([\s\S]{0,1000}?)<\/a\s*>/gi)) {
    if(!/^(?:apply|submit an application)\b/i.test(plain(link[2],100))) continue;
    const href=link[1].match(/(?:^|\s)href\s*=\s*(["'])([^"']+)\1/i)?.[2];
    const target=httpsUrl(href,origin,[origin]);
    if(!target)continue;
    const url=new URL(target);
    const match=/^\/apply-([a-z-]{2,40})-([a-z]{3})\/?$/.exec(url.pathname);
    if(!match || match[1]!==slug || !locations.has(match[2]) || url.search) continue;
    found.set(target,locations.get(match[2]));
  }
  return found;
}

export function janeStreetProgram(html, source) {
  const {slug,label}=source.programme;
  const title=plain(html.match(/<title\b[^>]*>([^<]{1,160})<\/title\s*>/i)?.[1],140);
  if(title.toLowerCase()!==(label+" :: Jane Street").toLowerCase())throw new SourceError("campus_format",0,{phase:"board"});
  const clean=html.replace(/<!--[^]*?-->|<(script|style)\b[^>]*>[^]*?<\/\1\s*>/gi," ");
  const publicText=plain(clean,20_000);
  if(!/\b(?:students?|undergraduates?)\b/i.test(publicText))throw new SourceError("campus_format",0,{phase:"board"});
  const applications=applyLink(clean,slug);
  const jobs=new Map();
  if(applications.size>12)throw new SourceError("candidate_limit",0,{phase:"board"});
  const sections=[...clean.matchAll(/<(section|article|li)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)].map(match=>match[2]);
  if(applications.size===1)sections.push(clean);
  for(const section of sections) {
    const links=applyLink(section,slug);
    if(links.size!==1)continue;
    const text=plain(section,18_000), date=attendance(text);
    if(!date)continue;
    const [[url,location]]=links;
    // A wider wrapper can contain several dates while sharing one button.
    if ([...text.matchAll(new RegExp(datesPattern.source,"ig"))].length!==1)continue;
    const year=date.start.slice(0,4);
    const id=slug+"-"+location.toLowerCase().replace(/ /g,"-")+"-"+date.start;
    const description=text.slice(0,9000);
    jobs.set(id,{id,title:label+" Insight Programme, "+location+" "+year, description,locations:[location],url,
      programmeDate:date.start,programmeEnd:date.end,programmeScoped:true});
  }
  if(new Set([...jobs.values()].map(job=>job.url)).size!==applications.size)throw new SourceError("campus_window_unverified",0,{phase:"board"});
  if (!jobs.size && !/\b(?:sign up to be notified|applications (?:are (?:currently )?closed|will re-open)|no upcoming sessions)\b/i.test(publicText))
    throw new SourceError("campus_format",0,{phase:"board"});
  return [...jobs.values()];
}
