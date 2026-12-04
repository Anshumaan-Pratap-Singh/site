"use strict";
const {execFileSync}=require("node:child_process");

function signedRelease(release){
 if(!release||release.isDraft||release.isPrerelease)return null;
 const {tagName,body,assets}=release;
 const version=tagName?.match(/^v(\d+\.\d+\.\d+)-build\.(\d+)$/);
 const commit=body?.match(/^Automatic OrbiTrading Android build for commit ([0-9a-f]{40})\./)?.[1];
 if(!version||!commit||!body.includes("Remote production paywall mode; no premium content is packaged.")||
    !body.includes("Signed with the configured release key"))return null;
 const apk="orbitrading-"+version[1]+"."+version[2]+".apk";
 if(![apk,apk+".sha256"].every(name=>assets?.some(a=>a.name===name&&a.size>0)))return null;
 return {tagName,commit};
}

function canReuseRelease(release,head,run){
 const validated=signedRelease(release);
 if(!validated)return false;
 const {tagName,commit}=validated;
 const remote=run("git",["ls-remote","--tags","origin","refs/tags/"+tagName,"refs/tags/"+tagName+"^{}"]);
 const refs=new Map(remote.trim().split("\n").map(line=>line.split("\t").reverse()));
 if((refs.get("refs/tags/"+tagName+"^{}")??refs.get("refs/tags/"+tagName))!==commit)return false;
 // The checkout is shallow, so retrieve exactly the tagged tree for comparison.
 run("git",["fetch","--no-tags","--depth=1","origin","refs/tags/"+tagName]);
 if(run("git",["rev-parse","FETCH_HEAD^{commit}"]).trim()!==commit)return false;
 const paths=["android",".github/workflows/android.yml","scripts/android-release-needed.cjs"];
 return !run("git",["diff","--name-only",commit,head,"--",...paths]).trim();
}

module.exports={canReuseRelease};
if(require.main===module){
 const run=(tool,args)=>execFileSync(tool,args,{encoding:"utf8"});
 try{
  const release=JSON.parse(run("gh",["release","view","--json","tagName,body,isDraft,isPrerelease,assets"]));
  if(canReuseRelease(release,process.env.ORBI_RELEASE_SHA,run)){
   console.log("The published signed production APK already matches these native build inputs.");
  }else process.exitCode=1;
 }catch(error){
  console.warn("Could not verify an equivalent production APK; keeping the existing release build.",error.message);
  process.exitCode=1;
 }
}
