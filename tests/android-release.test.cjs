const test=require("node:test"),assert=require("node:assert/strict");
const {canReuseRelease}=require("../scripts/android-release-needed.cjs");
const commit="a".repeat(40),head="b".repeat(40);
const tagName="v1.4.0-build.42";
const release={
 tagName,
 body:"Automatic OrbiTrading Android build for commit "+commit+". Remote production paywall mode; no premium content is packaged. Signed with the configured release key",
 assets:[{name:"orbitrading-1.4.0.42.apk",size:123},{name:"orbitrading-1.4.0.42.apk.sha256",size:64}]
};
function fixture(diff="",tagCommit=commit){
 return (tool,args)=>{
  assert.equal(tool,"git");
  if(args[0]==="ls-remote")return tagCommit+"\trefs/tags/"+tagName+"\n";
  if(args[0]==="fetch")return "";
  if(args[0]==="rev-parse")return commit+"\n";
  assert.deepEqual(args,["diff","--name-only",commit,head,"--","android",".github/workflows/android.yml","scripts/android-release-needed.cjs"]);
  return diff;
 };
}
test("web-only promotions can reuse an equivalent signed production APK",()=>{
 assert.ok(canReuseRelease(release,head,fixture()));
});
test("changed native inputs, uncertain release metadata and tag mismatches require an APK build",()=>{
 assert.equal(canReuseRelease(release,head,fixture("android/VERSION\n")),false);
 assert.equal(canReuseRelease(release,head,fixture("",head)),false);
 for(const invalid of [null,{...release,isDraft:true},{...release,isPrerelease:true},{...release,assets:[]},{...release,body:release.body.replace("production","sandbox")}]){
  assert.equal(canReuseRelease(invalid,head,()=>assert.fail("No commands expected for an unverified release")),false);
 }
});

test("Android enables secure-window capture protection before rendering any content",()=>{
 const source=require("node:fs").readFileSync(require("node:path").join(__dirname,"../android/app/src/main/java/com/anshumaan/tradingpractice/MainActivity.java"),"utf8");
 const start=source.indexOf("super.onCreate(state);"),flag=source.indexOf("getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);"),render=source.indexOf("setContentView(web);");
 assert.ok(start>=0&&flag>start&&render>flag);
 assert.doesNotMatch(source,/clearFlags\([^)]*FLAG_SECURE/);
});
