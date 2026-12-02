(()=>{var ss=()=>{};var cs=function(n){let e=[],t=0;for(let r=0;r<n.length;r++){let i=n.charCodeAt(r);i<128?e[t++]=i:i<2048?(e[t++]=i>>6|192,e[t++]=i&63|128):(i&64512)===55296&&r+1<n.length&&(n.charCodeAt(r+1)&64512)===56320?(i=65536+((i&1023)<<10)+(n.charCodeAt(++r)&1023),e[t++]=i>>18|240,e[t++]=i>>12&63|128,e[t++]=i>>6&63|128,e[t++]=i&63|128):(e[t++]=i>>12|224,e[t++]=i>>6&63|128,e[t++]=i&63|128)}return e},Na=function(n){let e=[],t=0,r=0;for(;t<n.length;){let i=n[t++];if(i<128)e[r++]=String.fromCharCode(i);else if(i>191&&i<224){let s=n[t++];e[r++]=String.fromCharCode((i&31)<<6|s&63)}else if(i>239&&i<365){let s=n[t++],o=n[t++],c=n[t++],u=((i&7)<<18|(s&63)<<12|(o&63)<<6|c&63)-65536;e[r++]=String.fromCharCode(55296+(u>>10)),e[r++]=String.fromCharCode(56320+(u&1023))}else{let s=n[t++],o=n[t++];e[r++]=String.fromCharCode((i&15)<<12|(s&63)<<6|o&63)}}return e.join("")},us={byteToCharMap_:null,charToByteMap_:null,byteToCharMapWebSafe_:null,charToByteMapWebSafe_:null,ENCODED_VALS_BASE:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",get ENCODED_VALS(){return this.ENCODED_VALS_BASE+"+/="},get ENCODED_VALS_WEBSAFE(){return this.ENCODED_VALS_BASE+"-_."},HAS_NATIVE_SUPPORT:typeof atob=="function",encodeByteArray(n,e){if(!Array.isArray(n))throw Error("encodeByteArray takes an array as a parameter");this.init_();let t=e?this.byteToCharMapWebSafe_:this.byteToCharMap_,r=[];for(let i=0;i<n.length;i+=3){let s=n[i],o=i+1<n.length,c=o?n[i+1]:0,u=i+2<n.length,g=u?n[i+2]:0,y=s>>2,v=(s&3)<<4|c>>4,_=(c&15)<<2|g>>6,P=g&63;u||(P=64,o||(_=64)),r.push(t[y],t[v],t[_],t[P])}return r.join("")},encodeString(n,e){return this.HAS_NATIVE_SUPPORT&&!e?btoa(n):this.encodeByteArray(cs(n),e)},decodeString(n,e){return this.HAS_NATIVE_SUPPORT&&!e?atob(n):Na(this.decodeStringToByteArray(n,e))},decodeStringToByteArray(n,e){this.init_();let t=e?this.charToByteMapWebSafe_:this.charToByteMap_,r=[];for(let i=0;i<n.length;){let s=t[n.charAt(i++)],c=i<n.length?t[n.charAt(i)]:0;++i;let g=i<n.length?t[n.charAt(i)]:64;++i;let v=i<n.length?t[n.charAt(i)]:64;if(++i,s==null||c==null||g==null||v==null)throw new Hn;let _=s<<2|c>>4;if(r.push(_),g!==64){let P=c<<4&240|g>>2;if(r.push(P),v!==64){let S=g<<6&192|v;r.push(S)}}}return r},init_(){if(!this.byteToCharMap_){this.byteToCharMap_={},this.charToByteMap_={},this.byteToCharMapWebSafe_={},this.charToByteMapWebSafe_={};for(let n=0;n<this.ENCODED_VALS.length;n++)this.byteToCharMap_[n]=this.ENCODED_VALS.charAt(n),this.charToByteMap_[this.byteToCharMap_[n]]=n,this.byteToCharMapWebSafe_[n]=this.ENCODED_VALS_WEBSAFE.charAt(n),this.charToByteMapWebSafe_[this.byteToCharMapWebSafe_[n]]=n,n>=this.ENCODED_VALS_BASE.length&&(this.charToByteMap_[this.ENCODED_VALS_WEBSAFE.charAt(n)]=n,this.charToByteMapWebSafe_[this.ENCODED_VALS.charAt(n)]=n)}}},Hn=class extends Error{constructor(){super(...arguments),this.name="DecodeBase64StringError"}},Da=function(n){let e=cs(n);return us.encodeByteArray(e,!0)},st=function(n){return Da(n).replace(/\./g,"")},Nt=function(n){try{return us.decodeString(n,!0)}catch(e){console.error("base64Decode failed: ",e)}return null};function La(){if(typeof self<"u")return self;if(typeof window<"u")return window;if(typeof global<"u")return global;throw new Error("Unable to locate global object.")}var Va=()=>La().__FIREBASE_DEFAULTS__,Ma=()=>{if(typeof process>"u"||typeof process.env>"u")return;let n=process.env.__FIREBASE_DEFAULTS__;if(n)return JSON.parse(n)},xa=()=>{if(typeof document>"u")return;let n;try{n=document.cookie.match(/__FIREBASE_DEFAULTS__=([^;]+)/)}catch{return}let e=n&&Nt(n[1]);return e&&JSON.parse(e)},Gn=()=>{try{return ss()||Va()||Ma()||xa()}catch(n){console.info(`Unable to get __FIREBASE_DEFAULTS__ due to: ${n}`);return}},ls=n=>{var e,t;return(t=(e=Gn())===null||e===void 0?void 0:e.emulatorHosts)===null||t===void 0?void 0:t[n]},ds=n=>{let e=ls(n);if(!e)return;let t=e.lastIndexOf(":");if(t<=0||t+1===e.length)throw new Error(`Invalid host ${e} with no separate hostname and port!`);let r=parseInt(e.substring(t+1),10);return e[0]==="["?[e.substring(1,t-1),r]:[e.substring(0,t),r]},Kn=()=>{var n;return(n=Gn())===null||n===void 0?void 0:n.config},hs=n=>{var e;return(e=Gn())===null||e===void 0?void 0:e[`_${n}`]};var Ct=class{constructor(){this.reject=()=>{},this.resolve=()=>{},this.promise=new Promise((e,t)=>{this.resolve=e,this.reject=t})}wrapCallback(e){return(t,r)=>{t?this.reject(t):this.resolve(r),typeof e=="function"&&(this.promise.catch(()=>{}),e.length===1?e(t):e(t,r))}}};function ke(n){try{return(n.startsWith("http://")||n.startsWith("https://")?new URL(n).hostname:n).endsWith(".cloudworkstations.dev")}catch{return!1}}async function Jn(n){return(await fetch(n,{credentials:"include"})).ok}function fs(n,e){if(n.uid)throw new Error('The "uid" field is no longer supported by mockUserToken. Please use "sub" instead for Firebase Auth User ID.');let t={alg:"none",type:"JWT"},r=e||"demo-project",i=n.iat||0,s=n.sub||n.user_id;if(!s)throw new Error("mockUserToken must contain 'sub' or 'user_id' field!");let o=Object.assign({iss:`https://securetoken.google.com/${r}`,aud:r,iat:i,exp:i+3600,auth_time:i,sub:s,user_id:s,firebase:{sign_in_provider:"custom",identities:{}}},n);return[st(JSON.stringify(t)),st(JSON.stringify(o)),""].join(".")}var it={};function Ua(){let n={prod:[],emulator:[]};for(let e of Object.keys(it))it[e]?n.emulator.push(e):n.prod.push(e);return n}function Fa(n){let e=document.getElementById(n),t=!1;return e||(e=document.createElement("div"),e.setAttribute("id",n),t=!0),{created:t,element:e}}var os=!1;function Yn(n,e){if(typeof window>"u"||typeof document>"u"||!ke(window.location.host)||it[n]===e||it[n]||os)return;it[n]=e;function t(_){return`__firebase__banner__${_}`}let r="__firebase__banner",s=Ua().prod.length>0;function o(){let _=document.getElementById(r);_&&_.remove()}function c(_){_.style.display="flex",_.style.background="#7faaf0",_.style.position="fixed",_.style.bottom="5px",_.style.left="5px",_.style.padding=".5em",_.style.borderRadius="5px",_.style.alignItems="center"}function u(_,P){_.setAttribute("width","24"),_.setAttribute("id",P),_.setAttribute("height","24"),_.setAttribute("viewBox","0 0 24 24"),_.setAttribute("fill","none"),_.style.marginLeft="-6px"}function g(){let _=document.createElement("span");return _.style.cursor="pointer",_.style.marginLeft="16px",_.style.fontSize="24px",_.innerHTML=" &times;",_.onclick=()=>{os=!0,o()},_}function y(_,P){_.setAttribute("id",P),_.innerText="Learn more",_.href="https://firebase.google.com/docs/studio/preview-apps#preview-backend",_.setAttribute("target","__blank"),_.style.paddingLeft="5px",_.style.textDecoration="underline"}function v(){let _=Fa(r),P=t("text"),S=document.getElementById(P)||document.createElement("span"),k=t("learnmore"),b=document.getElementById(k)||document.createElement("a"),D=t("preprendIcon"),B=document.getElementById(D)||document.createElementNS("http://www.w3.org/2000/svg","svg");if(_.created){let M=_.element;c(M),y(b,k);let X=g();u(B,D),M.append(B,S,b,X),document.body.appendChild(M)}s?(S.innerText="Preview backend disconnected.",B.innerHTML=`<g clip-path="url(#clip0_6013_33858)">
<path d="M4.8 17.6L12 5.6L19.2 17.6H4.8ZM6.91667 16.4H17.0833L12 7.93333L6.91667 16.4ZM12 15.6C12.1667 15.6 12.3056 15.5444 12.4167 15.4333C12.5389 15.3111 12.6 15.1667 12.6 15C12.6 14.8333 12.5389 14.6944 12.4167 14.5833C12.3056 14.4611 12.1667 14.4 12 14.4C11.8333 14.4 11.6889 14.4611 11.5667 14.5833C11.4556 14.6944 11.4 14.8333 11.4 15C11.4 15.1667 11.4556 15.3111 11.5667 15.4333C11.6889 15.5444 11.8333 15.6 12 15.6ZM11.4 13.6H12.6V10.4H11.4V13.6Z" fill="#212121"/>
</g>
<defs>
<clipPath id="clip0_6013_33858">
<rect width="24" height="24" fill="white"/>
</clipPath>
</defs>`):(B.innerHTML=`<g clip-path="url(#clip0_6083_34804)">
<path d="M11.4 15.2H12.6V11.2H11.4V15.2ZM12 10C12.1667 10 12.3056 9.94444 12.4167 9.83333C12.5389 9.71111 12.6 9.56667 12.6 9.4C12.6 9.23333 12.5389 9.09444 12.4167 8.98333C12.3056 8.86111 12.1667 8.8 12 8.8C11.8333 8.8 11.6889 8.86111 11.5667 8.98333C11.4556 9.09444 11.4 9.23333 11.4 9.4C11.4 9.56667 11.4556 9.71111 11.5667 9.83333C11.6889 9.94444 11.8333 10 12 10ZM12 18.4C11.1222 18.4 10.2944 18.2333 9.51667 17.9C8.73889 17.5667 8.05556 17.1111 7.46667 16.5333C6.88889 15.9444 6.43333 15.2611 6.1 14.4833C5.76667 13.7056 5.6 12.8778 5.6 12C5.6 11.1111 5.76667 10.2833 6.1 9.51667C6.43333 8.73889 6.88889 8.06111 7.46667 7.48333C8.05556 6.89444 8.73889 6.43333 9.51667 6.1C10.2944 5.76667 11.1222 5.6 12 5.6C12.8889 5.6 13.7167 5.76667 14.4833 6.1C15.2611 6.43333 15.9389 6.89444 16.5167 7.48333C17.1056 8.06111 17.5667 8.73889 17.9 9.51667C18.2333 10.2833 18.4 11.1111 18.4 12C18.4 12.8778 18.2333 13.7056 17.9 14.4833C17.5667 15.2611 17.1056 15.9444 16.5167 16.5333C15.9389 17.1111 15.2611 17.5667 14.4833 17.9C13.7167 18.2333 12.8889 18.4 12 18.4ZM12 17.2C13.4444 17.2 14.6722 16.6944 15.6833 15.6833C16.6944 14.6722 17.2 13.4444 17.2 12C17.2 10.5556 16.6944 9.32778 15.6833 8.31667C14.6722 7.30555 13.4444 6.8 12 6.8C10.5556 6.8 9.32778 7.30555 8.31667 8.31667C7.30556 9.32778 6.8 10.5556 6.8 12C6.8 13.4444 7.30556 14.6722 8.31667 15.6833C9.32778 16.6944 10.5556 17.2 12 17.2Z" fill="#212121"/>
</g>
<defs>
<clipPath id="clip0_6083_34804">
<rect width="24" height="24" fill="white"/>
</clipPath>
</defs>`,S.innerText="Preview backend running in this workspace."),S.setAttribute("id",P)}document.readyState==="loading"?window.addEventListener("DOMContentLoaded",v):v()}function x(){return typeof navigator<"u"&&typeof navigator.userAgent=="string"?navigator.userAgent:""}function ps(){return typeof window<"u"&&!!(window.cordova||window.phonegap||window.PhoneGap)&&/ios|iphone|ipod|ipad|android|blackberry|iemobile/i.test(x())}function ms(){return typeof navigator<"u"&&navigator.userAgent==="Cloudflare-Workers"}function gs(){let n=typeof chrome=="object"?chrome.runtime:typeof browser=="object"?browser.runtime:void 0;return typeof n=="object"&&n.id!==void 0}function _s(){return typeof navigator=="object"&&navigator.product==="ReactNative"}function ys(){let n=x();return n.indexOf("MSIE ")>=0||n.indexOf("Trident/")>=0}function vs(){try{return typeof indexedDB=="object"}catch{return!1}}function ws(){return new Promise((n,e)=>{try{let t=!0,r="validate-browser-context-for-indexeddb-analytics-module",i=self.indexedDB.open(r);i.onsuccess=()=>{i.result.close(),t||self.indexedDB.deleteDatabase(r),n(!0)},i.onupgradeneeded=()=>{t=!1},i.onerror=()=>{var s;e(((s=i.error)===null||s===void 0?void 0:s.message)||"")}}catch(t){e(t)}})}var ja="FirebaseError",H=class n extends Error{constructor(e,t,r){super(t),this.code=e,this.customData=r,this.name=ja,Object.setPrototypeOf(this,n.prototype),Error.captureStackTrace&&Error.captureStackTrace(this,le.prototype.create)}},le=class{constructor(e,t,r){this.service=e,this.serviceName=t,this.errors=r}create(e,...t){let r=t[0]||{},i=`${this.service}/${e}`,s=this.errors[e],o=s?qa(s,r):"Error",c=`${this.serviceName}: ${o} (${i}).`;return new H(i,c,r)}};function qa(n,e){return n.replace(Ba,(t,r)=>{let i=e[r];return i!=null?String(i):`<${r}?>`})}var Ba=/\{\$([^}]+)}/g;function Is(n){for(let e in n)if(Object.prototype.hasOwnProperty.call(n,e))return!1;return!0}function ge(n,e){if(n===e)return!0;let t=Object.keys(n),r=Object.keys(e);for(let i of t){if(!r.includes(i))return!1;let s=n[i],o=e[i];if(as(s)&&as(o)){if(!ge(s,o))return!1}else if(s!==o)return!1}for(let i of r)if(!t.includes(i))return!1;return!0}function as(n){return n!==null&&typeof n=="object"}function qe(n){let e=[];for(let[t,r]of Object.entries(n))Array.isArray(r)?r.forEach(i=>{e.push(encodeURIComponent(t)+"="+encodeURIComponent(i))}):e.push(encodeURIComponent(t)+"="+encodeURIComponent(r));return e.length?"&"+e.join("&"):""}function Be(n){let e={};return n.replace(/^\?/,"").split("&").forEach(r=>{if(r){let[i,s]=r.split("=");e[decodeURIComponent(i)]=decodeURIComponent(s)}}),e}function $e(n){let e=n.indexOf("?");if(!e)return"";let t=n.indexOf("#",e);return n.substring(e,t>0?t:void 0)}function Es(n,e){let t=new zn(n,e);return t.subscribe.bind(t)}var zn=class{constructor(e,t){this.observers=[],this.unsubscribes=[],this.observerCount=0,this.task=Promise.resolve(),this.finalized=!1,this.onNoObservers=t,this.task.then(()=>{e(this)}).catch(r=>{this.error(r)})}next(e){this.forEachObserver(t=>{t.next(e)})}error(e){this.forEachObserver(t=>{t.error(e)}),this.close(e)}complete(){this.forEachObserver(e=>{e.complete()}),this.close()}subscribe(e,t,r){let i;if(e===void 0&&t===void 0&&r===void 0)throw new Error("Missing Observer.");$a(e,["next","error","complete"])?i=e:i={next:e,error:t,complete:r},i.next===void 0&&(i.next=Wn),i.error===void 0&&(i.error=Wn),i.complete===void 0&&(i.complete=Wn);let s=this.unsubscribeOne.bind(this,this.observers.length);return this.finalized&&this.task.then(()=>{try{this.finalError?i.error(this.finalError):i.complete()}catch{}}),this.observers.push(i),s}unsubscribeOne(e){this.observers===void 0||this.observers[e]===void 0||(delete this.observers[e],this.observerCount-=1,this.observerCount===0&&this.onNoObservers!==void 0&&this.onNoObservers(this))}forEachObserver(e){if(!this.finalized)for(let t=0;t<this.observers.length;t++)this.sendOne(t,e)}sendOne(e,t){this.task.then(()=>{if(this.observers!==void 0&&this.observers[e]!==void 0)try{t(this.observers[e])}catch(r){typeof console<"u"&&console.error&&console.error(r)}})}close(e){this.finalized||(this.finalized=!0,e!==void 0&&(this.finalError=e),this.task.then(()=>{this.observers=void 0,this.onNoObservers=void 0}))}};function $a(n,e){if(typeof n!="object"||n===null)return!1;for(let t of e)if(t in n&&typeof n[t]=="function")return!0;return!1}function Wn(){}var md=14400*1e3;function C(n){return n&&n._delegate?n._delegate:n}var K=class{constructor(e,t,r){this.name=e,this.instanceFactory=t,this.type=r,this.multipleInstances=!1,this.serviceProps={},this.instantiationMode="LAZY",this.onInstanceCreated=null}setInstantiationMode(e){return this.instantiationMode=e,this}setMultipleInstances(e){return this.multipleInstances=e,this}setServiceProps(e){return this.serviceProps=e,this}setInstanceCreatedCallback(e){return this.onInstanceCreated=e,this}};var Oe="[DEFAULT]";var Qn=class{constructor(e,t){this.name=e,this.container=t,this.component=null,this.instances=new Map,this.instancesDeferred=new Map,this.instancesOptions=new Map,this.onInitCallbacks=new Map}get(e){let t=this.normalizeInstanceIdentifier(e);if(!this.instancesDeferred.has(t)){let r=new Ct;if(this.instancesDeferred.set(t,r),this.isInitialized(t)||this.shouldAutoInitialize())try{let i=this.getOrInitializeService({instanceIdentifier:t});i&&r.resolve(i)}catch{}}return this.instancesDeferred.get(t).promise}getImmediate(e){var t;let r=this.normalizeInstanceIdentifier(e?.identifier),i=(t=e?.optional)!==null&&t!==void 0?t:!1;if(this.isInitialized(r)||this.shouldAutoInitialize())try{return this.getOrInitializeService({instanceIdentifier:r})}catch(s){if(i)return null;throw s}else{if(i)return null;throw Error(`Service ${this.name} is not available`)}}getComponent(){return this.component}setComponent(e){if(e.name!==this.name)throw Error(`Mismatching Component ${e.name} for Provider ${this.name}.`);if(this.component)throw Error(`Component for ${this.name} has already been provided`);if(this.component=e,!!this.shouldAutoInitialize()){if(Ha(e))try{this.getOrInitializeService({instanceIdentifier:Oe})}catch{}for(let[t,r]of this.instancesDeferred.entries()){let i=this.normalizeInstanceIdentifier(t);try{let s=this.getOrInitializeService({instanceIdentifier:i});r.resolve(s)}catch{}}}}clearInstance(e=Oe){this.instancesDeferred.delete(e),this.instancesOptions.delete(e),this.instances.delete(e)}async delete(){let e=Array.from(this.instances.values());await Promise.all([...e.filter(t=>"INTERNAL"in t).map(t=>t.INTERNAL.delete()),...e.filter(t=>"_delete"in t).map(t=>t._delete())])}isComponentSet(){return this.component!=null}isInitialized(e=Oe){return this.instances.has(e)}getOptions(e=Oe){return this.instancesOptions.get(e)||{}}initialize(e={}){let{options:t={}}=e,r=this.normalizeInstanceIdentifier(e.instanceIdentifier);if(this.isInitialized(r))throw Error(`${this.name}(${r}) has already been initialized`);if(!this.isComponentSet())throw Error(`Component ${this.name} has not been registered yet`);let i=this.getOrInitializeService({instanceIdentifier:r,options:t});for(let[s,o]of this.instancesDeferred.entries()){let c=this.normalizeInstanceIdentifier(s);r===c&&o.resolve(i)}return i}onInit(e,t){var r;let i=this.normalizeInstanceIdentifier(t),s=(r=this.onInitCallbacks.get(i))!==null&&r!==void 0?r:new Set;s.add(e),this.onInitCallbacks.set(i,s);let o=this.instances.get(i);return o&&e(o,i),()=>{s.delete(e)}}invokeOnInitCallbacks(e,t){let r=this.onInitCallbacks.get(t);if(r)for(let i of r)try{i(e,t)}catch{}}getOrInitializeService({instanceIdentifier:e,options:t={}}){let r=this.instances.get(e);if(!r&&this.component&&(r=this.component.instanceFactory(this.container,{instanceIdentifier:Wa(e),options:t}),this.instances.set(e,r),this.instancesOptions.set(e,t),this.invokeOnInitCallbacks(r,e),this.component.onInstanceCreated))try{this.component.onInstanceCreated(this.container,e,r)}catch{}return r||null}normalizeInstanceIdentifier(e=Oe){return this.component?this.component.multipleInstances?e:Oe:e}shouldAutoInitialize(){return!!this.component&&this.component.instantiationMode!=="EXPLICIT"}};function Wa(n){return n===Oe?void 0:n}function Ha(n){return n.instantiationMode==="EAGER"}var Dt=class{constructor(e){this.name=e,this.providers=new Map}addComponent(e){let t=this.getProvider(e.name);if(t.isComponentSet())throw new Error(`Component ${e.name} has already been registered with ${this.name}`);t.setComponent(e)}addOrOverwriteComponent(e){this.getProvider(e.name).isComponentSet()&&this.providers.delete(e.name),this.addComponent(e)}getProvider(e){if(this.providers.has(e))return this.providers.get(e);let t=new Qn(e,this);return this.providers.set(e,t),t}getProviders(){return Array.from(this.providers.values())}};var za=[],A;(function(n){n[n.DEBUG=0]="DEBUG",n[n.VERBOSE=1]="VERBOSE",n[n.INFO=2]="INFO",n[n.WARN=3]="WARN",n[n.ERROR=4]="ERROR",n[n.SILENT=5]="SILENT"})(A||(A={}));var Ga={debug:A.DEBUG,verbose:A.VERBOSE,info:A.INFO,warn:A.WARN,error:A.ERROR,silent:A.SILENT},Ka=A.INFO,Ja={[A.DEBUG]:"log",[A.VERBOSE]:"log",[A.INFO]:"info",[A.WARN]:"warn",[A.ERROR]:"error"},Ya=(n,e,...t)=>{if(e<n.logLevel)return;let r=new Date().toISOString(),i=Ja[e];if(i)console[i](`[${r}]  ${n.name}:`,...t);else throw new Error(`Attempted to log a message with an invalid logType (value: ${e})`)},_e=class{constructor(e){this.name=e,this._logLevel=Ka,this._logHandler=Ya,this._userLogHandler=null,za.push(this)}get logLevel(){return this._logLevel}set logLevel(e){if(!(e in A))throw new TypeError(`Invalid value "${e}" assigned to \`logLevel\``);this._logLevel=e}setLogLevel(e){this._logLevel=typeof e=="string"?Ga[e]:e}get logHandler(){return this._logHandler}set logHandler(e){if(typeof e!="function")throw new TypeError("Value assigned to `logHandler` must be a function");this._logHandler=e}get userLogHandler(){return this._userLogHandler}set userLogHandler(e){this._userLogHandler=e}debug(...e){this._userLogHandler&&this._userLogHandler(this,A.DEBUG,...e),this._logHandler(this,A.DEBUG,...e)}log(...e){this._userLogHandler&&this._userLogHandler(this,A.VERBOSE,...e),this._logHandler(this,A.VERBOSE,...e)}info(...e){this._userLogHandler&&this._userLogHandler(this,A.INFO,...e),this._logHandler(this,A.INFO,...e)}warn(...e){this._userLogHandler&&this._userLogHandler(this,A.WARN,...e),this._logHandler(this,A.WARN,...e)}error(...e){this._userLogHandler&&this._userLogHandler(this,A.ERROR,...e),this._logHandler(this,A.ERROR,...e)}};var Qa=(n,e)=>e.some(t=>n instanceof t),Ts,bs;function Xa(){return Ts||(Ts=[IDBDatabase,IDBObjectStore,IDBIndex,IDBCursor,IDBTransaction])}function Za(){return bs||(bs=[IDBCursor.prototype.advance,IDBCursor.prototype.continue,IDBCursor.prototype.continuePrimaryKey])}var As=new WeakMap,Zn=new WeakMap,Ss=new WeakMap,Xn=new WeakMap,tr=new WeakMap;function ec(n){let e=new Promise((t,r)=>{let i=()=>{n.removeEventListener("success",s),n.removeEventListener("error",o)},s=()=>{t(ie(n.result)),i()},o=()=>{r(n.error),i()};n.addEventListener("success",s),n.addEventListener("error",o)});return e.then(t=>{t instanceof IDBCursor&&As.set(t,n)}).catch(()=>{}),tr.set(e,n),e}function tc(n){if(Zn.has(n))return;let e=new Promise((t,r)=>{let i=()=>{n.removeEventListener("complete",s),n.removeEventListener("error",o),n.removeEventListener("abort",o)},s=()=>{t(),i()},o=()=>{r(n.error||new DOMException("AbortError","AbortError")),i()};n.addEventListener("complete",s),n.addEventListener("error",o),n.addEventListener("abort",o)});Zn.set(n,e)}var er={get(n,e,t){if(n instanceof IDBTransaction){if(e==="done")return Zn.get(n);if(e==="objectStoreNames")return n.objectStoreNames||Ss.get(n);if(e==="store")return t.objectStoreNames[1]?void 0:t.objectStore(t.objectStoreNames[0])}return ie(n[e])},set(n,e,t){return n[e]=t,!0},has(n,e){return n instanceof IDBTransaction&&(e==="done"||e==="store")?!0:e in n}};function Ps(n){er=n(er)}function nc(n){return n===IDBDatabase.prototype.transaction&&!("objectStoreNames"in IDBTransaction.prototype)?function(e,...t){let r=n.call(Lt(this),e,...t);return Ss.set(r,e.sort?e.sort():[e]),ie(r)}:Za().includes(n)?function(...e){return n.apply(Lt(this),e),ie(As.get(this))}:function(...e){return ie(n.apply(Lt(this),e))}}function rc(n){return typeof n=="function"?nc(n):(n instanceof IDBTransaction&&tc(n),Qa(n,Xa())?new Proxy(n,er):n)}function ie(n){if(n instanceof IDBRequest)return ec(n);if(Xn.has(n))return Xn.get(n);let e=rc(n);return e!==n&&(Xn.set(n,e),tr.set(e,n)),e}var Lt=n=>tr.get(n);function ks(n,e,{blocked:t,upgrade:r,blocking:i,terminated:s}={}){let o=indexedDB.open(n,e),c=ie(o);return r&&o.addEventListener("upgradeneeded",u=>{r(ie(o.result),u.oldVersion,u.newVersion,ie(o.transaction),u)}),t&&o.addEventListener("blocked",u=>t(u.oldVersion,u.newVersion,u)),c.then(u=>{s&&u.addEventListener("close",()=>s()),i&&u.addEventListener("versionchange",g=>i(g.oldVersion,g.newVersion,g))}).catch(()=>{}),c}var ic=["get","getKey","getAll","getAllKeys","count"],sc=["put","add","delete","clear"],nr=new Map;function Rs(n,e){if(!(n instanceof IDBDatabase&&!(e in n)&&typeof e=="string"))return;if(nr.get(e))return nr.get(e);let t=e.replace(/FromIndex$/,""),r=e!==t,i=sc.includes(t);if(!(t in(r?IDBIndex:IDBObjectStore).prototype)||!(i||ic.includes(t)))return;let s=async function(o,...c){let u=this.transaction(o,i?"readwrite":"readonly"),g=u.store;return r&&(g=g.index(c.shift())),(await Promise.all([g[t](...c),i&&u.done]))[0]};return nr.set(e,s),s}Ps(n=>({...n,get:(e,t,r)=>Rs(e,t)||n.get(e,t,r),has:(e,t)=>!!Rs(e,t)||n.has(e,t)}));var ir=class{constructor(e){this.container=e}getPlatformInfoString(){return this.container.getProviders().map(t=>{if(oc(t)){let r=t.getImmediate();return`${r.library}/${r.version}`}else return null}).filter(t=>t).join(" ")}};function oc(n){let e=n.getComponent();return e?.type==="VERSION"}var sr="@firebase/app",Os="0.13.2";var de=new _e("@firebase/app"),ac="@firebase/app-compat",cc="@firebase/analytics-compat",uc="@firebase/analytics",lc="@firebase/app-check-compat",dc="@firebase/app-check",hc="@firebase/auth",fc="@firebase/auth-compat",pc="@firebase/database",mc="@firebase/data-connect",gc="@firebase/database-compat",_c="@firebase/functions",yc="@firebase/functions-compat",vc="@firebase/installations",wc="@firebase/installations-compat",Ic="@firebase/messaging",Ec="@firebase/messaging-compat",Tc="@firebase/performance",bc="@firebase/performance-compat",Ac="@firebase/remote-config",Sc="@firebase/remote-config-compat",Pc="@firebase/storage",Rc="@firebase/storage-compat",kc="@firebase/firestore",Oc="@firebase/ai",Cc="@firebase/firestore-compat",Nc="firebase",Dc="11.10.0";var or="[DEFAULT]",Lc={[sr]:"fire-core",[ac]:"fire-core-compat",[uc]:"fire-analytics",[cc]:"fire-analytics-compat",[dc]:"fire-app-check",[lc]:"fire-app-check-compat",[hc]:"fire-auth",[fc]:"fire-auth-compat",[pc]:"fire-rtdb",[mc]:"fire-data-connect",[gc]:"fire-rtdb-compat",[_c]:"fire-fn",[yc]:"fire-fn-compat",[vc]:"fire-iid",[wc]:"fire-iid-compat",[Ic]:"fire-fcm",[Ec]:"fire-fcm-compat",[Tc]:"fire-perf",[bc]:"fire-perf-compat",[Ac]:"fire-rc",[Sc]:"fire-rc-compat",[Pc]:"fire-gcs",[Rc]:"fire-gcs-compat",[kc]:"fire-fst",[Cc]:"fire-fst-compat",[Oc]:"fire-vertex","fire-js":"fire-js",[Nc]:"fire-js-all"};var Vt=new Map,Vc=new Map,ar=new Map;function Cs(n,e){try{n.container.addComponent(e)}catch(t){de.debug(`Component ${e.name} failed to register with FirebaseApp ${n.name}`,t)}}function ve(n){let e=n.name;if(ar.has(e))return de.debug(`There were multiple attempts to register component ${e}.`),!1;ar.set(e,n);for(let t of Vt.values())Cs(t,n);for(let t of Vc.values())Cs(t,n);return!0}function Mt(n,e){let t=n.container.getProvider("heartbeat").getImmediate({optional:!0});return t&&t.triggerHeartbeat(),n.container.getProvider(e)}function U(n){return n==null?!1:n.settings!==void 0}var Mc={"no-app":"No Firebase App '{$appName}' has been created - call initializeApp() first","bad-app-name":"Illegal App name: '{$appName}'","duplicate-app":"Firebase App named '{$appName}' already exists with different options or config","app-deleted":"Firebase App named '{$appName}' already deleted","server-app-deleted":"Firebase Server App has been deleted","no-options":"Need to provide options, when not being deployed to hosting via source.","invalid-app-argument":"firebase.{$appName}() takes either no argument or a Firebase App instance.","invalid-log-argument":"First argument to `onLog` must be null or a function.","idb-open":"Error thrown when opening IndexedDB. Original error: {$originalErrorMessage}.","idb-get":"Error thrown when reading from IndexedDB. Original error: {$originalErrorMessage}.","idb-set":"Error thrown when writing to IndexedDB. Original error: {$originalErrorMessage}.","idb-delete":"Error thrown when deleting from IndexedDB. Original error: {$originalErrorMessage}.","finalization-registry-not-supported":"FirebaseServerApp deleteOnDeref field defined but the JS runtime does not support FinalizationRegistry.","invalid-server-app-environment":"FirebaseServerApp is not for use in browser environments."},ye=new le("app","Firebase",Mc);var cr=class{constructor(e,t,r){this._isDeleted=!1,this._options=Object.assign({},e),this._config=Object.assign({},t),this._name=t.name,this._automaticDataCollectionEnabled=t.automaticDataCollectionEnabled,this._container=r,this.container.addComponent(new K("app",()=>this,"PUBLIC"))}get automaticDataCollectionEnabled(){return this.checkDestroyed(),this._automaticDataCollectionEnabled}set automaticDataCollectionEnabled(e){this.checkDestroyed(),this._automaticDataCollectionEnabled=e}get name(){return this.checkDestroyed(),this._name}get options(){return this.checkDestroyed(),this._options}get config(){return this.checkDestroyed(),this._config}get container(){return this._container}get isDeleted(){return this._isDeleted}set isDeleted(e){this._isDeleted=e}checkDestroyed(){if(this.isDeleted)throw ye.create("app-deleted",{appName:this._name})}};var we=Dc;function dr(n,e={}){let t=n;typeof e!="object"&&(e={name:e});let r=Object.assign({name:or,automaticDataCollectionEnabled:!0},e),i=r.name;if(typeof i!="string"||!i)throw ye.create("bad-app-name",{appName:String(i)});if(t||(t=Kn()),!t)throw ye.create("no-options");let s=Vt.get(i);if(s){if(ge(t,s.options)&&ge(r,s.config))return s;throw ye.create("duplicate-app",{appName:i})}let o=new Dt(i);for(let u of ar.values())o.addComponent(u);let c=new cr(t,r,o);return Vt.set(i,c),c}function hr(n=or){let e=Vt.get(n);if(!e&&n===or&&Kn())return dr();if(!e)throw ye.create("no-app",{appName:n});return e}function Z(n,e,t){var r;let i=(r=Lc[n])!==null&&r!==void 0?r:n;t&&(i+=`-${t}`);let s=i.match(/\s|\//),o=e.match(/\s|\//);if(s||o){let c=[`Unable to register library "${i}" with version "${e}":`];s&&c.push(`library name "${i}" contains illegal characters (whitespace or "/")`),s&&o&&c.push("and"),o&&c.push(`version name "${e}" contains illegal characters (whitespace or "/")`),de.warn(c.join(" "));return}ve(new K(`${i}-version`,()=>({library:i,version:e}),"VERSION"))}var xc="firebase-heartbeat-database",Uc=1,ot="firebase-heartbeat-store",rr=null;function Vs(){return rr||(rr=ks(xc,Uc,{upgrade:(n,e)=>{switch(e){case 0:try{n.createObjectStore(ot)}catch(t){console.warn(t)}}}}).catch(n=>{throw ye.create("idb-open",{originalErrorMessage:n.message})})),rr}async function Fc(n){try{let t=(await Vs()).transaction(ot),r=await t.objectStore(ot).get(Ms(n));return await t.done,r}catch(e){if(e instanceof H)de.warn(e.message);else{let t=ye.create("idb-get",{originalErrorMessage:e?.message});de.warn(t.message)}}}async function Ns(n,e){try{let r=(await Vs()).transaction(ot,"readwrite");await r.objectStore(ot).put(e,Ms(n)),await r.done}catch(t){if(t instanceof H)de.warn(t.message);else{let r=ye.create("idb-set",{originalErrorMessage:t?.message});de.warn(r.message)}}}function Ms(n){return`${n.name}!${n.options.appId}`}var jc=1024,qc=30,ur=class{constructor(e){this.container=e,this._heartbeatsCache=null;let t=this.container.getProvider("app").getImmediate();this._storage=new lr(t),this._heartbeatsCachePromise=this._storage.read().then(r=>(this._heartbeatsCache=r,r))}async triggerHeartbeat(){var e,t;try{let i=this.container.getProvider("platform-logger").getImmediate().getPlatformInfoString(),s=Ds();if(((e=this._heartbeatsCache)===null||e===void 0?void 0:e.heartbeats)==null&&(this._heartbeatsCache=await this._heartbeatsCachePromise,((t=this._heartbeatsCache)===null||t===void 0?void 0:t.heartbeats)==null)||this._heartbeatsCache.lastSentHeartbeatDate===s||this._heartbeatsCache.heartbeats.some(o=>o.date===s))return;if(this._heartbeatsCache.heartbeats.push({date:s,agent:i}),this._heartbeatsCache.heartbeats.length>qc){let o=$c(this._heartbeatsCache.heartbeats);this._heartbeatsCache.heartbeats.splice(o,1)}return this._storage.overwrite(this._heartbeatsCache)}catch(r){de.warn(r)}}async getHeartbeatsHeader(){var e;try{if(this._heartbeatsCache===null&&await this._heartbeatsCachePromise,((e=this._heartbeatsCache)===null||e===void 0?void 0:e.heartbeats)==null||this._heartbeatsCache.heartbeats.length===0)return"";let t=Ds(),{heartbeatsToSend:r,unsentEntries:i}=Bc(this._heartbeatsCache.heartbeats),s=st(JSON.stringify({version:2,heartbeats:r}));return this._heartbeatsCache.lastSentHeartbeatDate=t,i.length>0?(this._heartbeatsCache.heartbeats=i,await this._storage.overwrite(this._heartbeatsCache)):(this._heartbeatsCache.heartbeats=[],this._storage.overwrite(this._heartbeatsCache)),s}catch(t){return de.warn(t),""}}};function Ds(){return new Date().toISOString().substring(0,10)}function Bc(n,e=jc){let t=[],r=n.slice();for(let i of n){let s=t.find(o=>o.agent===i.agent);if(s){if(s.dates.push(i.date),Ls(t)>e){s.dates.pop();break}}else if(t.push({agent:i.agent,dates:[i.date]}),Ls(t)>e){t.pop();break}r=r.slice(1)}return{heartbeatsToSend:t,unsentEntries:r}}var lr=class{constructor(e){this.app=e,this._canUseIndexedDBPromise=this.runIndexedDBEnvironmentCheck()}async runIndexedDBEnvironmentCheck(){return vs()?ws().then(()=>!0).catch(()=>!1):!1}async read(){if(await this._canUseIndexedDBPromise){let t=await Fc(this.app);return t?.heartbeats?t:{heartbeats:[]}}else return{heartbeats:[]}}async overwrite(e){var t;if(await this._canUseIndexedDBPromise){let i=await this.read();return Ns(this.app,{lastSentHeartbeatDate:(t=e.lastSentHeartbeatDate)!==null&&t!==void 0?t:i.lastSentHeartbeatDate,heartbeats:e.heartbeats})}else return}async add(e){var t;if(await this._canUseIndexedDBPromise){let i=await this.read();return Ns(this.app,{lastSentHeartbeatDate:(t=e.lastSentHeartbeatDate)!==null&&t!==void 0?t:i.lastSentHeartbeatDate,heartbeats:[...i.heartbeats,...e.heartbeats]})}else return}};function Ls(n){return st(JSON.stringify({version:2,heartbeats:n})).length}function $c(n){if(n.length===0)return-1;let e=0,t=n[0].date;for(let r=1;r<n.length;r++)n[r].date<t&&(t=n[r].date,e=r);return e}function Wc(n){ve(new K("platform-logger",e=>new ir(e),"PRIVATE")),ve(new K("heartbeat",e=>new ur(e),"PRIVATE")),Z(sr,Os,n),Z(sr,Os,"esm2017"),Z("fire-js","")}Wc("");var Hc="firebase",zc="11.10.0";Z(Hc,zc,"app");function xt(n,e){var t={};for(var r in n)Object.prototype.hasOwnProperty.call(n,r)&&e.indexOf(r)<0&&(t[r]=n[r]);if(n!=null&&typeof Object.getOwnPropertySymbols=="function")for(var i=0,r=Object.getOwnPropertySymbols(n);i<r.length;i++)e.indexOf(r[i])<0&&Object.prototype.propertyIsEnumerable.call(n,r[i])&&(t[r[i]]=n[r[i]]);return t}function Zs(){return{"dependent-sdk-initialized-before-auth":"Another Firebase SDK was initialized and is trying to use Auth before Auth is initialized. Please be sure to call `initializeAuth` or `getAuth` before starting any other Firebase SDK."}}var eo=Zs,to=new le("auth","Firebase",Zs());var Wt=new _e("@firebase/auth");function Gc(n,...e){Wt.logLevel<=A.WARN&&Wt.warn(`Auth (${we}): ${n}`,...e)}function Ft(n,...e){Wt.logLevel<=A.ERROR&&Wt.error(`Auth (${we}): ${n}`,...e)}function J(n,...e){throw xr(n,...e)}function ee(n,...e){return xr(n,...e)}function Mr(n,e,t){let r=Object.assign(Object.assign({},eo()),{[e]:t});return new le("auth","Firebase",r).create(e,{appName:n.name})}function oe(n){return Mr(n,"operation-not-supported-in-this-environment","Operations that alter the current user are not supported in conjunction with FirebaseServerApp")}function no(n,e,t){let r=t;if(!(e instanceof r))throw r.name!==e.constructor.name&&J(n,"argument-error"),Mr(n,"argument-error",`Type of ${e.constructor.name} does not match expected instance.Did you pass a reference from a different Auth SDK?`)}function xr(n,...e){if(typeof n!="string"){let t=e[0],r=[...e.slice(1)];return r[0]&&(r[0].appName=n.name),n._errorFactory.create(t,...r)}return to.create(n,...e)}function w(n,e,...t){if(!n)throw xr(e,...t)}function se(n){let e="INTERNAL ASSERTION FAILED: "+n;throw Ft(e),new Error(e)}function fe(n,e){n||se(e)}function yr(){var n;return typeof self<"u"&&((n=self.location)===null||n===void 0?void 0:n.href)||""}function Kc(){return xs()==="http:"||xs()==="https:"}function xs(){var n;return typeof self<"u"&&((n=self.location)===null||n===void 0?void 0:n.protocol)||null}function Jc(){return typeof navigator<"u"&&navigator&&"onLine"in navigator&&typeof navigator.onLine=="boolean"&&(Kc()||gs()||"connection"in navigator)?navigator.onLine:!0}function Yc(){if(typeof navigator>"u")return null;let n=navigator;return n.languages&&n.languages[0]||n.language||null}var Ne=class{constructor(e,t){this.shortDelay=e,this.longDelay=t,fe(t>e,"Short delay should be less than long delay!"),this.isMobile=ps()||_s()}get(){return Jc()?this.isMobile?this.longDelay:this.shortDelay:Math.min(5e3,this.shortDelay)}};function Ur(n,e){fe(n.emulator,"Emulator should always be set here");let{url:t}=n.emulator;return e?`${t}${e.startsWith("/")?e.slice(1):e}`:t}var Ht=class{static initialize(e,t,r){this.fetchImpl=e,t&&(this.headersImpl=t),r&&(this.responseImpl=r)}static fetch(){if(this.fetchImpl)return this.fetchImpl;if(typeof self<"u"&&"fetch"in self)return self.fetch;if(typeof globalThis<"u"&&globalThis.fetch)return globalThis.fetch;if(typeof fetch<"u")return fetch;se("Could not find fetch implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}static headers(){if(this.headersImpl)return this.headersImpl;if(typeof self<"u"&&"Headers"in self)return self.Headers;if(typeof globalThis<"u"&&globalThis.Headers)return globalThis.Headers;if(typeof Headers<"u")return Headers;se("Could not find Headers implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}static response(){if(this.responseImpl)return this.responseImpl;if(typeof self<"u"&&"Response"in self)return self.Response;if(typeof globalThis<"u"&&globalThis.Response)return globalThis.Response;if(typeof Response<"u")return Response;se("Could not find Response implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}};var Qc={CREDENTIAL_MISMATCH:"custom-token-mismatch",MISSING_CUSTOM_TOKEN:"internal-error",INVALID_IDENTIFIER:"invalid-email",MISSING_CONTINUE_URI:"internal-error",INVALID_PASSWORD:"wrong-password",MISSING_PASSWORD:"missing-password",INVALID_LOGIN_CREDENTIALS:"invalid-credential",EMAIL_EXISTS:"email-already-in-use",PASSWORD_LOGIN_DISABLED:"operation-not-allowed",INVALID_IDP_RESPONSE:"invalid-credential",INVALID_PENDING_TOKEN:"invalid-credential",FEDERATED_USER_ID_ALREADY_LINKED:"credential-already-in-use",MISSING_REQ_TYPE:"internal-error",EMAIL_NOT_FOUND:"user-not-found",RESET_PASSWORD_EXCEED_LIMIT:"too-many-requests",EXPIRED_OOB_CODE:"expired-action-code",INVALID_OOB_CODE:"invalid-action-code",MISSING_OOB_CODE:"internal-error",CREDENTIAL_TOO_OLD_LOGIN_AGAIN:"requires-recent-login",INVALID_ID_TOKEN:"invalid-user-token",TOKEN_EXPIRED:"user-token-expired",USER_NOT_FOUND:"user-token-expired",TOO_MANY_ATTEMPTS_TRY_LATER:"too-many-requests",PASSWORD_DOES_NOT_MEET_REQUIREMENTS:"password-does-not-meet-requirements",INVALID_CODE:"invalid-verification-code",INVALID_SESSION_INFO:"invalid-verification-id",INVALID_TEMPORARY_PROOF:"invalid-credential",MISSING_SESSION_INFO:"missing-verification-id",SESSION_EXPIRED:"code-expired",MISSING_ANDROID_PACKAGE_NAME:"missing-android-pkg-name",UNAUTHORIZED_DOMAIN:"unauthorized-continue-uri",INVALID_OAUTH_CLIENT_ID:"invalid-oauth-client-id",ADMIN_ONLY_OPERATION:"admin-restricted-operation",INVALID_MFA_PENDING_CREDENTIAL:"invalid-multi-factor-session",MFA_ENROLLMENT_NOT_FOUND:"multi-factor-info-not-found",MISSING_MFA_ENROLLMENT_ID:"missing-multi-factor-info",MISSING_MFA_PENDING_CREDENTIAL:"missing-multi-factor-session",SECOND_FACTOR_EXISTS:"second-factor-already-in-use",SECOND_FACTOR_LIMIT_EXCEEDED:"maximum-second-factor-count-exceeded",BLOCKING_FUNCTION_ERROR_RESPONSE:"internal-error",RECAPTCHA_NOT_ENABLED:"recaptcha-not-enabled",MISSING_RECAPTCHA_TOKEN:"missing-recaptcha-token",INVALID_RECAPTCHA_TOKEN:"invalid-recaptcha-token",INVALID_RECAPTCHA_ACTION:"invalid-recaptcha-action",MISSING_CLIENT_TYPE:"missing-client-type",MISSING_RECAPTCHA_VERSION:"missing-recaptcha-version",INVALID_RECAPTCHA_VERSION:"invalid-recaptcha-version",INVALID_REQ_TYPE:"invalid-req-type"};var Xc=["/v1/accounts:signInWithCustomToken","/v1/accounts:signInWithEmailLink","/v1/accounts:signInWithIdp","/v1/accounts:signInWithPassword","/v1/accounts:signInWithPhoneNumber","/v1/token"],Zc=new Ne(3e4,6e4);function N(n,e){return n.tenantId&&!e.tenantId?Object.assign(Object.assign({},e),{tenantId:n.tenantId}):e}async function L(n,e,t,r,i={}){return ro(n,i,async()=>{let s={},o={};r&&(e==="GET"?o=r:s={body:JSON.stringify(r)});let c=qe(Object.assign({key:n.config.apiKey},o)).slice(1),u=await n._getAdditionalHeaders();u["Content-Type"]="application/json",n.languageCode&&(u["X-Firebase-Locale"]=n.languageCode);let g=Object.assign({method:e,headers:u},s);return ms()||(g.referrerPolicy="no-referrer"),n.emulatorConfig&&ke(n.emulatorConfig.host)&&(g.credentials="include"),Ht.fetch()(await io(n,n.config.apiHost,t,c),g)})}async function ro(n,e,t){n._canInitEmulator=!1;let r=Object.assign(Object.assign({},Qc),e);try{let i=new vr(n),s=await Promise.race([t(),i.promise]);i.clearNetworkTimeout();let o=await s.json();if("needConfirmation"in o)throw ct(n,"account-exists-with-different-credential",o);if(s.ok&&!("errorMessage"in o))return o;{let c=s.ok?o.errorMessage:o.error.message,[u,g]=c.split(" : ");if(u==="FEDERATED_USER_ID_ALREADY_LINKED")throw ct(n,"credential-already-in-use",o);if(u==="EMAIL_EXISTS")throw ct(n,"email-already-in-use",o);if(u==="USER_DISABLED")throw ct(n,"user-disabled",o);let y=r[u]||u.toLowerCase().replace(/[_\s]+/g,"-");if(g)throw Mr(n,y,g);J(n,y)}}catch(i){if(i instanceof H)throw i;J(n,"network-request-failed",{message:String(i)})}}async function be(n,e,t,r,i={}){let s=await L(n,e,t,r,i);return"mfaPendingCredential"in s&&J(n,"multi-factor-auth-required",{_serverResponse:s}),s}async function io(n,e,t,r){let i=`${e}${t}?${r}`,s=n,o=s.config.emulator?Ur(n.config,i):`${n.config.apiScheme}://${i}`;return Xc.includes(t)&&(await s._persistenceManagerAvailable,s._getPersistenceType()==="COOKIE")?s._getPersistence()._getFinalTarget(o).toString():o}function eu(n){switch(n){case"ENFORCE":return"ENFORCE";case"AUDIT":return"AUDIT";case"OFF":return"OFF";default:return"ENFORCEMENT_STATE_UNSPECIFIED"}}var vr=class{clearNetworkTimeout(){clearTimeout(this.timer)}constructor(e){this.auth=e,this.timer=null,this.promise=new Promise((t,r)=>{this.timer=setTimeout(()=>r(ee(this.auth,"network-request-failed")),Zc.get())})}};function ct(n,e,t){let r={appName:n.name};t.email&&(r.email=t.email),t.phoneNumber&&(r.phoneNumber=t.phoneNumber);let i=ee(n,e,r);return i.customData._tokenResponse=t,i}function Us(n){return n!==void 0&&n.enterprise!==void 0}var zt=class{constructor(e){if(this.siteKey="",this.recaptchaEnforcementState=[],e.recaptchaKey===void 0)throw new Error("recaptchaKey undefined");this.siteKey=e.recaptchaKey.split("/")[3],this.recaptchaEnforcementState=e.recaptchaEnforcementState}getProviderEnforcementState(e){if(!this.recaptchaEnforcementState||this.recaptchaEnforcementState.length===0)return null;for(let t of this.recaptchaEnforcementState)if(t.provider&&t.provider===e)return eu(t.enforcementState);return null}isProviderEnabled(e){return this.getProviderEnforcementState(e)==="ENFORCE"||this.getProviderEnforcementState(e)==="AUDIT"}isAnyProviderEnabled(){return this.isProviderEnabled("EMAIL_PASSWORD_PROVIDER")||this.isProviderEnabled("PHONE_PROVIDER")}};async function so(n,e){return L(n,"GET","/v2/recaptchaConfig",N(n,e))}async function tu(n,e){return L(n,"POST","/v1/accounts:delete",e)}async function Gt(n,e){return L(n,"POST","/v1/accounts:lookup",e)}function ut(n){if(n)try{let e=new Date(Number(n));if(!isNaN(e.getTime()))return e.toUTCString()}catch{}}async function oo(n,e=!1){let t=C(n),r=await t.getIdToken(e),i=Fr(r);w(i&&i.exp&&i.auth_time&&i.iat,t.auth,"internal-error");let s=typeof i.firebase=="object"?i.firebase:void 0,o=s?.sign_in_provider;return{claims:i,token:r,authTime:ut(fr(i.auth_time)),issuedAtTime:ut(fr(i.iat)),expirationTime:ut(fr(i.exp)),signInProvider:o||null,signInSecondFactor:s?.sign_in_second_factor||null}}function fr(n){return Number(n)*1e3}function Fr(n){let[e,t,r]=n.split(".");if(e===void 0||t===void 0||r===void 0)return Ft("JWT malformed, contained fewer than 3 sections"),null;try{let i=Nt(t);return i?JSON.parse(i):(Ft("Failed to decode base64 JWT payload"),null)}catch(i){return Ft("Caught error parsing JWT payload as JSON",i?.toString()),null}}function Fs(n){let e=Fr(n);return w(e,"internal-error"),w(typeof e.exp<"u","internal-error"),w(typeof e.iat<"u","internal-error"),Number(e.exp)-Number(e.iat)}async function He(n,e,t=!1){if(t)return e;try{return await e}catch(r){throw r instanceof H&&nu(r)&&n.auth.currentUser===n&&await n.auth.signOut(),r}}function nu({code:n}){return n==="auth/user-disabled"||n==="auth/user-token-expired"}var wr=class{constructor(e){this.user=e,this.isRunning=!1,this.timerId=null,this.errorBackoff=3e4}_start(){this.isRunning||(this.isRunning=!0,this.schedule())}_stop(){this.isRunning&&(this.isRunning=!1,this.timerId!==null&&clearTimeout(this.timerId))}getInterval(e){var t;if(e){let r=this.errorBackoff;return this.errorBackoff=Math.min(this.errorBackoff*2,96e4),r}else{this.errorBackoff=3e4;let i=((t=this.user.stsTokenManager.expirationTime)!==null&&t!==void 0?t:0)-Date.now()-3e5;return Math.max(0,i)}}schedule(e=!1){if(!this.isRunning)return;let t=this.getInterval(e);this.timerId=setTimeout(async()=>{await this.iteration()},t)}async iteration(){try{await this.user.getIdToken(!0)}catch(e){e?.code==="auth/network-request-failed"&&this.schedule(!0);return}this.schedule()}};var ht=class{constructor(e,t){this.createdAt=e,this.lastLoginAt=t,this._initializeTime()}_initializeTime(){this.lastSignInTime=ut(this.lastLoginAt),this.creationTime=ut(this.createdAt)}_copy(e){this.createdAt=e.createdAt,this.lastLoginAt=e.lastLoginAt,this._initializeTime()}toJSON(){return{createdAt:this.createdAt,lastLoginAt:this.lastLoginAt}}};async function Kt(n){var e;let t=n.auth,r=await n.getIdToken(),i=await He(n,Gt(t,{idToken:r}));w(i?.users.length,t,"internal-error");let s=i.users[0];n._notifyReloadListener(s);let o=!((e=s.providerUserInfo)===null||e===void 0)&&e.length?ao(s.providerUserInfo):[],c=ru(n.providerData,o),u=n.isAnonymous,g=!(n.email&&s.passwordHash)&&!c?.length,y=u?g:!1,v={uid:s.localId,displayName:s.displayName||null,photoURL:s.photoUrl||null,email:s.email||null,emailVerified:s.emailVerified||!1,phoneNumber:s.phoneNumber||null,tenantId:s.tenantId||null,providerData:c,metadata:new ht(s.createdAt,s.lastLoginAt),isAnonymous:y};Object.assign(n,v)}async function gn(n){let e=C(n);await Kt(e),await e.auth._persistUserIfCurrent(e),e.auth._notifyListenersIfCurrent(e)}function ru(n,e){return[...n.filter(r=>!e.some(i=>i.providerId===r.providerId)),...e]}function ao(n){return n.map(e=>{var{providerId:t}=e,r=xt(e,["providerId"]);return{providerId:t,uid:r.rawId||"",displayName:r.displayName||null,email:r.email||null,phoneNumber:r.phoneNumber||null,photoURL:r.photoUrl||null}})}async function iu(n,e){let t=await ro(n,{},async()=>{let r=qe({grant_type:"refresh_token",refresh_token:e}).slice(1),{tokenApiHost:i,apiKey:s}=n.config,o=await io(n,i,"/v1/token",`key=${s}`),c=await n._getAdditionalHeaders();c["Content-Type"]="application/x-www-form-urlencoded";let u={method:"POST",headers:c,body:r};return n.emulatorConfig&&ke(n.emulatorConfig.host)&&(u.credentials="include"),Ht.fetch()(o,u)});return{accessToken:t.access_token,expiresIn:t.expires_in,refreshToken:t.refresh_token}}async function su(n,e){return L(n,"POST","/v2/accounts:revokeToken",N(n,e))}var lt=class n{constructor(){this.refreshToken=null,this.accessToken=null,this.expirationTime=null}get isExpired(){return!this.expirationTime||Date.now()>this.expirationTime-3e4}updateFromServerResponse(e){w(e.idToken,"internal-error"),w(typeof e.idToken<"u","internal-error"),w(typeof e.refreshToken<"u","internal-error");let t="expiresIn"in e&&typeof e.expiresIn<"u"?Number(e.expiresIn):Fs(e.idToken);this.updateTokensAndExpiration(e.idToken,e.refreshToken,t)}updateFromIdToken(e){w(e.length!==0,"internal-error");let t=Fs(e);this.updateTokensAndExpiration(e,null,t)}async getToken(e,t=!1){return!t&&this.accessToken&&!this.isExpired?this.accessToken:(w(this.refreshToken,e,"user-token-expired"),this.refreshToken?(await this.refresh(e,this.refreshToken),this.accessToken):null)}clearRefreshToken(){this.refreshToken=null}async refresh(e,t){let{accessToken:r,refreshToken:i,expiresIn:s}=await iu(e,t);this.updateTokensAndExpiration(r,i,Number(s))}updateTokensAndExpiration(e,t,r){this.refreshToken=t||null,this.accessToken=e||null,this.expirationTime=Date.now()+r*1e3}static fromJSON(e,t){let{refreshToken:r,accessToken:i,expirationTime:s}=t,o=new n;return r&&(w(typeof r=="string","internal-error",{appName:e}),o.refreshToken=r),i&&(w(typeof i=="string","internal-error",{appName:e}),o.accessToken=i),s&&(w(typeof s=="number","internal-error",{appName:e}),o.expirationTime=s),o}toJSON(){return{refreshToken:this.refreshToken,accessToken:this.accessToken,expirationTime:this.expirationTime}}_assign(e){this.accessToken=e.accessToken,this.refreshToken=e.refreshToken,this.expirationTime=e.expirationTime}_clone(){return Object.assign(new n,this.toJSON())}_performRefresh(){return se("not implemented")}};function Ie(n,e){w(typeof n=="string"||typeof n>"u","internal-error",{appName:e})}var Ee=class n{constructor(e){var{uid:t,auth:r,stsTokenManager:i}=e,s=xt(e,["uid","auth","stsTokenManager"]);this.providerId="firebase",this.proactiveRefresh=new wr(this),this.reloadUserInfo=null,this.reloadListener=null,this.uid=t,this.auth=r,this.stsTokenManager=i,this.accessToken=i.accessToken,this.displayName=s.displayName||null,this.email=s.email||null,this.emailVerified=s.emailVerified||!1,this.phoneNumber=s.phoneNumber||null,this.photoURL=s.photoURL||null,this.isAnonymous=s.isAnonymous||!1,this.tenantId=s.tenantId||null,this.providerData=s.providerData?[...s.providerData]:[],this.metadata=new ht(s.createdAt||void 0,s.lastLoginAt||void 0)}async getIdToken(e){let t=await He(this,this.stsTokenManager.getToken(this.auth,e));return w(t,this.auth,"internal-error"),this.accessToken!==t&&(this.accessToken=t,await this.auth._persistUserIfCurrent(this),this.auth._notifyListenersIfCurrent(this)),t}getIdTokenResult(e){return oo(this,e)}reload(){return gn(this)}_assign(e){this!==e&&(w(this.uid===e.uid,this.auth,"internal-error"),this.displayName=e.displayName,this.photoURL=e.photoURL,this.email=e.email,this.emailVerified=e.emailVerified,this.phoneNumber=e.phoneNumber,this.isAnonymous=e.isAnonymous,this.tenantId=e.tenantId,this.providerData=e.providerData.map(t=>Object.assign({},t)),this.metadata._copy(e.metadata),this.stsTokenManager._assign(e.stsTokenManager))}_clone(e){let t=new n(Object.assign(Object.assign({},this),{auth:e,stsTokenManager:this.stsTokenManager._clone()}));return t.metadata._copy(this.metadata),t}_onReload(e){w(!this.reloadListener,this.auth,"internal-error"),this.reloadListener=e,this.reloadUserInfo&&(this._notifyReloadListener(this.reloadUserInfo),this.reloadUserInfo=null)}_notifyReloadListener(e){this.reloadListener?this.reloadListener(e):this.reloadUserInfo=e}_startProactiveRefresh(){this.proactiveRefresh._start()}_stopProactiveRefresh(){this.proactiveRefresh._stop()}async _updateTokensIfNecessary(e,t=!1){let r=!1;e.idToken&&e.idToken!==this.stsTokenManager.accessToken&&(this.stsTokenManager.updateFromServerResponse(e),r=!0),t&&await Kt(this),await this.auth._persistUserIfCurrent(this),r&&this.auth._notifyListenersIfCurrent(this)}async delete(){if(U(this.auth.app))return Promise.reject(oe(this.auth));let e=await this.getIdToken();return await He(this,tu(this.auth,{idToken:e})),this.stsTokenManager.clearRefreshToken(),this.auth.signOut()}toJSON(){return Object.assign(Object.assign({uid:this.uid,email:this.email||void 0,emailVerified:this.emailVerified,displayName:this.displayName||void 0,isAnonymous:this.isAnonymous,photoURL:this.photoURL||void 0,phoneNumber:this.phoneNumber||void 0,tenantId:this.tenantId||void 0,providerData:this.providerData.map(e=>Object.assign({},e)),stsTokenManager:this.stsTokenManager.toJSON(),_redirectEventId:this._redirectEventId},this.metadata.toJSON()),{apiKey:this.auth.config.apiKey,appName:this.auth.name})}get refreshToken(){return this.stsTokenManager.refreshToken||""}static _fromJSON(e,t){var r,i,s,o,c,u,g,y;let v=(r=t.displayName)!==null&&r!==void 0?r:void 0,_=(i=t.email)!==null&&i!==void 0?i:void 0,P=(s=t.phoneNumber)!==null&&s!==void 0?s:void 0,S=(o=t.photoURL)!==null&&o!==void 0?o:void 0,k=(c=t.tenantId)!==null&&c!==void 0?c:void 0,b=(u=t._redirectEventId)!==null&&u!==void 0?u:void 0,D=(g=t.createdAt)!==null&&g!==void 0?g:void 0,B=(y=t.lastLoginAt)!==null&&y!==void 0?y:void 0,{uid:M,emailVerified:X,isAnonymous:re,providerData:G,stsTokenManager:m}=t;w(M&&m,e,"internal-error");let h=lt.fromJSON(this.name,m);w(typeof M=="string",e,"internal-error"),Ie(v,e.name),Ie(_,e.name),w(typeof X=="boolean",e,"internal-error"),w(typeof re=="boolean",e,"internal-error"),Ie(P,e.name),Ie(S,e.name),Ie(k,e.name),Ie(b,e.name),Ie(D,e.name),Ie(B,e.name);let a=new n({uid:M,auth:e,email:_,emailVerified:X,displayName:v,isAnonymous:re,photoURL:S,phoneNumber:P,tenantId:k,stsTokenManager:h,createdAt:D,lastLoginAt:B});return G&&Array.isArray(G)&&(a.providerData=G.map(l=>Object.assign({},l))),b&&(a._redirectEventId=b),a}static async _fromIdTokenResponse(e,t,r=!1){let i=new lt;i.updateFromServerResponse(t);let s=new n({uid:t.localId,auth:e,stsTokenManager:i,isAnonymous:r});return await Kt(s),s}static async _fromGetAccountInfoResponse(e,t,r){let i=t.users[0];w(i.localId!==void 0,"internal-error");let s=i.providerUserInfo!==void 0?ao(i.providerUserInfo):[],o=!(i.email&&i.passwordHash)&&!s?.length,c=new lt;c.updateFromIdToken(r);let u=new n({uid:i.localId,auth:e,stsTokenManager:c,isAnonymous:o}),g={uid:i.localId,displayName:i.displayName||null,photoURL:i.photoUrl||null,email:i.email||null,emailVerified:i.emailVerified||!1,phoneNumber:i.phoneNumber||null,tenantId:i.tenantId||null,providerData:s,metadata:new ht(i.createdAt,i.lastLoginAt),isAnonymous:!(i.email&&i.passwordHash)&&!s?.length};return Object.assign(u,g),u}};var js=new Map;function he(n){fe(n instanceof Function,"Expected a class definition");let e=js.get(n);return e?(fe(e instanceof n,"Instance stored in cache mismatched with class"),e):(e=new n,js.set(n,e),e)}var Jt=class{constructor(){this.type="NONE",this.storage={}}async _isAvailable(){return!0}async _set(e,t){this.storage[e]=t}async _get(e){let t=this.storage[e];return t===void 0?null:t}async _remove(e){delete this.storage[e]}_addListener(e,t){}_removeListener(e,t){}};Jt.type="NONE";var Ir=Jt;function jt(n,e,t){return`firebase:${n}:${e}:${t}`}var Yt=class n{constructor(e,t,r){this.persistence=e,this.auth=t,this.userKey=r;let{config:i,name:s}=this.auth;this.fullUserKey=jt(this.userKey,i.apiKey,s),this.fullPersistenceKey=jt("persistence",i.apiKey,s),this.boundEventHandler=t._onStorageEvent.bind(t),this.persistence._addListener(this.fullUserKey,this.boundEventHandler)}setCurrentUser(e){return this.persistence._set(this.fullUserKey,e.toJSON())}async getCurrentUser(){let e=await this.persistence._get(this.fullUserKey);if(!e)return null;if(typeof e=="string"){let t=await Gt(this.auth,{idToken:e}).catch(()=>{});return t?Ee._fromGetAccountInfoResponse(this.auth,t,e):null}return Ee._fromJSON(this.auth,e)}removeCurrentUser(){return this.persistence._remove(this.fullUserKey)}savePersistenceForRedirect(){return this.persistence._set(this.fullPersistenceKey,this.persistence.type)}async setPersistence(e){if(this.persistence===e)return;let t=await this.getCurrentUser();if(await this.removeCurrentUser(),this.persistence=e,t)return this.setCurrentUser(t)}delete(){this.persistence._removeListener(this.fullUserKey,this.boundEventHandler)}static async create(e,t,r="authUser"){if(!t.length)return new n(he(Ir),e,r);let i=(await Promise.all(t.map(async g=>{if(await g._isAvailable())return g}))).filter(g=>g),s=i[0]||he(Ir),o=jt(r,e.config.apiKey,e.name),c=null;for(let g of t)try{let y=await g._get(o);if(y){let v;if(typeof y=="string"){let _=await Gt(e,{idToken:y}).catch(()=>{});if(!_)break;v=await Ee._fromGetAccountInfoResponse(e,_,y)}else v=Ee._fromJSON(e,y);g!==s&&(c=v),s=g;break}}catch{}let u=i.filter(g=>g._shouldAllowMigration);return!s._shouldAllowMigration||!u.length?new n(s,e,r):(s=u[0],c&&await s._set(o,c.toJSON()),await Promise.all(t.map(async g=>{if(g!==s)try{await g._remove(o)}catch{}})),new n(s,e,r))}};function qs(n){let e=n.toLowerCase();if(e.includes("opera/")||e.includes("opr/")||e.includes("opios/"))return"Opera";if(ho(e))return"IEMobile";if(e.includes("msie")||e.includes("trident/"))return"IE";if(e.includes("edge/"))return"Edge";if(co(e))return"Firefox";if(e.includes("silk/"))return"Silk";if(po(e))return"Blackberry";if(mo(e))return"Webos";if(uo(e))return"Safari";if((e.includes("chrome/")||lo(e))&&!e.includes("edge/"))return"Chrome";if(fo(e))return"Android";{let t=/([a-zA-Z\d\.]+)\/[a-zA-Z\d\.]*$/,r=n.match(t);if(r?.length===2)return r[1]}return"Other"}function co(n=x()){return/firefox\//i.test(n)}function uo(n=x()){let e=n.toLowerCase();return e.includes("safari/")&&!e.includes("chrome/")&&!e.includes("crios/")&&!e.includes("android")}function lo(n=x()){return/crios\//i.test(n)}function ho(n=x()){return/iemobile/i.test(n)}function fo(n=x()){return/android/i.test(n)}function po(n=x()){return/blackberry/i.test(n)}function mo(n=x()){return/webos/i.test(n)}function jr(n=x()){return/iphone|ipad|ipod/i.test(n)||/macintosh/i.test(n)&&/mobile/i.test(n)}function ou(n=x()){var e;return jr(n)&&!!(!((e=window.navigator)===null||e===void 0)&&e.standalone)}function au(){return ys()&&document.documentMode===10}function go(n=x()){return jr(n)||fo(n)||mo(n)||po(n)||/windows phone/i.test(n)||ho(n)}function _o(n,e=[]){let t;switch(n){case"Browser":t=qs(x());break;case"Worker":t=`${qs(x())}-${n}`;break;default:t=n}let r=e.length?e.join(","):"FirebaseCore-web";return`${t}/JsCore/${we}/${r}`}var Er=class{constructor(e){this.auth=e,this.queue=[]}pushCallback(e,t){let r=s=>new Promise((o,c)=>{try{let u=e(s);o(u)}catch(u){c(u)}});r.onAbort=t,this.queue.push(r);let i=this.queue.length-1;return()=>{this.queue[i]=()=>Promise.resolve()}}async runMiddleware(e){if(this.auth.currentUser===e)return;let t=[];try{for(let r of this.queue)await r(e),r.onAbort&&t.push(r.onAbort)}catch(r){t.reverse();for(let i of t)try{i()}catch{}throw this.auth._errorFactory.create("login-blocked",{originalMessage:r?.message})}}};async function cu(n,e={}){return L(n,"GET","/v2/passwordPolicy",N(n,e))}var uu=6,Tr=class{constructor(e){var t,r,i,s;let o=e.customStrengthOptions;this.customStrengthOptions={},this.customStrengthOptions.minPasswordLength=(t=o.minPasswordLength)!==null&&t!==void 0?t:uu,o.maxPasswordLength&&(this.customStrengthOptions.maxPasswordLength=o.maxPasswordLength),o.containsLowercaseCharacter!==void 0&&(this.customStrengthOptions.containsLowercaseLetter=o.containsLowercaseCharacter),o.containsUppercaseCharacter!==void 0&&(this.customStrengthOptions.containsUppercaseLetter=o.containsUppercaseCharacter),o.containsNumericCharacter!==void 0&&(this.customStrengthOptions.containsNumericCharacter=o.containsNumericCharacter),o.containsNonAlphanumericCharacter!==void 0&&(this.customStrengthOptions.containsNonAlphanumericCharacter=o.containsNonAlphanumericCharacter),this.enforcementState=e.enforcementState,this.enforcementState==="ENFORCEMENT_STATE_UNSPECIFIED"&&(this.enforcementState="OFF"),this.allowedNonAlphanumericCharacters=(i=(r=e.allowedNonAlphanumericCharacters)===null||r===void 0?void 0:r.join(""))!==null&&i!==void 0?i:"",this.forceUpgradeOnSignin=(s=e.forceUpgradeOnSignin)!==null&&s!==void 0?s:!1,this.schemaVersion=e.schemaVersion}validatePassword(e){var t,r,i,s,o,c;let u={isValid:!0,passwordPolicy:this};return this.validatePasswordLengthOptions(e,u),this.validatePasswordCharacterOptions(e,u),u.isValid&&(u.isValid=(t=u.meetsMinPasswordLength)!==null&&t!==void 0?t:!0),u.isValid&&(u.isValid=(r=u.meetsMaxPasswordLength)!==null&&r!==void 0?r:!0),u.isValid&&(u.isValid=(i=u.containsLowercaseLetter)!==null&&i!==void 0?i:!0),u.isValid&&(u.isValid=(s=u.containsUppercaseLetter)!==null&&s!==void 0?s:!0),u.isValid&&(u.isValid=(o=u.containsNumericCharacter)!==null&&o!==void 0?o:!0),u.isValid&&(u.isValid=(c=u.containsNonAlphanumericCharacter)!==null&&c!==void 0?c:!0),u}validatePasswordLengthOptions(e,t){let r=this.customStrengthOptions.minPasswordLength,i=this.customStrengthOptions.maxPasswordLength;r&&(t.meetsMinPasswordLength=e.length>=r),i&&(t.meetsMaxPasswordLength=e.length<=i)}validatePasswordCharacterOptions(e,t){this.updatePasswordCharacterOptionsStatuses(t,!1,!1,!1,!1);let r;for(let i=0;i<e.length;i++)r=e.charAt(i),this.updatePasswordCharacterOptionsStatuses(t,r>="a"&&r<="z",r>="A"&&r<="Z",r>="0"&&r<="9",this.allowedNonAlphanumericCharacters.includes(r))}updatePasswordCharacterOptionsStatuses(e,t,r,i,s){this.customStrengthOptions.containsLowercaseLetter&&(e.containsLowercaseLetter||(e.containsLowercaseLetter=t)),this.customStrengthOptions.containsUppercaseLetter&&(e.containsUppercaseLetter||(e.containsUppercaseLetter=r)),this.customStrengthOptions.containsNumericCharacter&&(e.containsNumericCharacter||(e.containsNumericCharacter=i)),this.customStrengthOptions.containsNonAlphanumericCharacter&&(e.containsNonAlphanumericCharacter||(e.containsNonAlphanumericCharacter=s))}};var br=class{constructor(e,t,r,i){this.app=e,this.heartbeatServiceProvider=t,this.appCheckServiceProvider=r,this.config=i,this.currentUser=null,this.emulatorConfig=null,this.operations=Promise.resolve(),this.authStateSubscription=new Qt(this),this.idTokenSubscription=new Qt(this),this.beforeStateQueue=new Er(this),this.redirectUser=null,this.isProactiveRefreshEnabled=!1,this.EXPECTED_PASSWORD_POLICY_SCHEMA_VERSION=1,this._canInitEmulator=!0,this._isInitialized=!1,this._deleted=!1,this._initializationPromise=null,this._popupRedirectResolver=null,this._errorFactory=to,this._agentRecaptchaConfig=null,this._tenantRecaptchaConfigs={},this._projectPasswordPolicy=null,this._tenantPasswordPolicies={},this._resolvePersistenceManagerAvailable=void 0,this.lastNotifiedUid=void 0,this.languageCode=null,this.tenantId=null,this.settings={appVerificationDisabledForTesting:!1},this.frameworks=[],this.name=e.name,this.clientVersion=i.sdkClientVersion,this._persistenceManagerAvailable=new Promise(s=>this._resolvePersistenceManagerAvailable=s)}_initializeWithPersistence(e,t){return t&&(this._popupRedirectResolver=he(t)),this._initializationPromise=this.queue(async()=>{var r,i,s;if(!this._deleted&&(this.persistenceManager=await Yt.create(this,e),(r=this._resolvePersistenceManagerAvailable)===null||r===void 0||r.call(this),!this._deleted)){if(!((i=this._popupRedirectResolver)===null||i===void 0)&&i._shouldInitProactively)try{await this._popupRedirectResolver._initialize(this)}catch{}await this.initializeCurrentUser(t),this.lastNotifiedUid=((s=this.currentUser)===null||s===void 0?void 0:s.uid)||null,!this._deleted&&(this._isInitialized=!0)}}),this._initializationPromise}async _onStorageEvent(){if(this._deleted)return;let e=await this.assertedPersistence.getCurrentUser();if(!(!this.currentUser&&!e)){if(this.currentUser&&e&&this.currentUser.uid===e.uid){this._currentUser._assign(e),await this.currentUser.getIdToken();return}await this._updateCurrentUser(e,!0)}}async initializeCurrentUserFromIdToken(e){try{let t=await Gt(this,{idToken:e}),r=await Ee._fromGetAccountInfoResponse(this,t,e);await this.directlySetCurrentUser(r)}catch(t){console.warn("FirebaseServerApp could not login user with provided authIdToken: ",t),await this.directlySetCurrentUser(null)}}async initializeCurrentUser(e){var t;if(U(this.app)){let o=this.app.settings.authIdToken;return o?new Promise(c=>{setTimeout(()=>this.initializeCurrentUserFromIdToken(o).then(c,c))}):this.directlySetCurrentUser(null)}let r=await this.assertedPersistence.getCurrentUser(),i=r,s=!1;if(e&&this.config.authDomain){await this.getOrInitRedirectPersistenceManager();let o=(t=this.redirectUser)===null||t===void 0?void 0:t._redirectEventId,c=i?._redirectEventId,u=await this.tryRedirectSignIn(e);(!o||o===c)&&u?.user&&(i=u.user,s=!0)}if(!i)return this.directlySetCurrentUser(null);if(!i._redirectEventId){if(s)try{await this.beforeStateQueue.runMiddleware(i)}catch(o){i=r,this._popupRedirectResolver._overrideRedirectResult(this,()=>Promise.reject(o))}return i?this.reloadAndSetCurrentUserOrClear(i):this.directlySetCurrentUser(null)}return w(this._popupRedirectResolver,this,"argument-error"),await this.getOrInitRedirectPersistenceManager(),this.redirectUser&&this.redirectUser._redirectEventId===i._redirectEventId?this.directlySetCurrentUser(i):this.reloadAndSetCurrentUserOrClear(i)}async tryRedirectSignIn(e){let t=null;try{t=await this._popupRedirectResolver._completeRedirectFn(this,e,!0)}catch{await this._setRedirectUser(null)}return t}async reloadAndSetCurrentUserOrClear(e){try{await Kt(e)}catch(t){if(t?.code!=="auth/network-request-failed")return this.directlySetCurrentUser(null)}return this.directlySetCurrentUser(e)}useDeviceLanguage(){this.languageCode=Yc()}async _delete(){this._deleted=!0}async updateCurrentUser(e){if(U(this.app))return Promise.reject(oe(this));let t=e?C(e):null;return t&&w(t.auth.config.apiKey===this.config.apiKey,this,"invalid-user-token"),this._updateCurrentUser(t&&t._clone(this))}async _updateCurrentUser(e,t=!1){if(!this._deleted)return e&&w(this.tenantId===e.tenantId,this,"tenant-id-mismatch"),t||await this.beforeStateQueue.runMiddleware(e),this.queue(async()=>{await this.directlySetCurrentUser(e),this.notifyAuthListeners()})}async signOut(){return U(this.app)?Promise.reject(oe(this)):(await this.beforeStateQueue.runMiddleware(null),(this.redirectPersistenceManager||this._popupRedirectResolver)&&await this._setRedirectUser(null),this._updateCurrentUser(null,!0))}setPersistence(e){return U(this.app)?Promise.reject(oe(this)):this.queue(async()=>{await this.assertedPersistence.setPersistence(he(e))})}_getRecaptchaConfig(){return this.tenantId==null?this._agentRecaptchaConfig:this._tenantRecaptchaConfigs[this.tenantId]}async validatePassword(e){this._getPasswordPolicyInternal()||await this._updatePasswordPolicy();let t=this._getPasswordPolicyInternal();return t.schemaVersion!==this.EXPECTED_PASSWORD_POLICY_SCHEMA_VERSION?Promise.reject(this._errorFactory.create("unsupported-password-policy-schema-version",{})):t.validatePassword(e)}_getPasswordPolicyInternal(){return this.tenantId===null?this._projectPasswordPolicy:this._tenantPasswordPolicies[this.tenantId]}async _updatePasswordPolicy(){let e=await cu(this),t=new Tr(e);this.tenantId===null?this._projectPasswordPolicy=t:this._tenantPasswordPolicies[this.tenantId]=t}_getPersistenceType(){return this.assertedPersistence.persistence.type}_getPersistence(){return this.assertedPersistence.persistence}_updateErrorMap(e){this._errorFactory=new le("auth","Firebase",e())}onAuthStateChanged(e,t,r){return this.registerStateListener(this.authStateSubscription,e,t,r)}beforeAuthStateChanged(e,t){return this.beforeStateQueue.pushCallback(e,t)}onIdTokenChanged(e,t,r){return this.registerStateListener(this.idTokenSubscription,e,t,r)}authStateReady(){return new Promise((e,t)=>{if(this.currentUser)e();else{let r=this.onAuthStateChanged(()=>{r(),e()},t)}})}async revokeAccessToken(e){if(this.currentUser){let t=await this.currentUser.getIdToken(),r={providerId:"apple.com",tokenType:"ACCESS_TOKEN",token:e,idToken:t};this.tenantId!=null&&(r.tenantId=this.tenantId),await su(this,r)}}toJSON(){var e;return{apiKey:this.config.apiKey,authDomain:this.config.authDomain,appName:this.name,currentUser:(e=this._currentUser)===null||e===void 0?void 0:e.toJSON()}}async _setRedirectUser(e,t){let r=await this.getOrInitRedirectPersistenceManager(t);return e===null?r.removeCurrentUser():r.setCurrentUser(e)}async getOrInitRedirectPersistenceManager(e){if(!this.redirectPersistenceManager){let t=e&&he(e)||this._popupRedirectResolver;w(t,this,"argument-error"),this.redirectPersistenceManager=await Yt.create(this,[he(t._redirectPersistence)],"redirectUser"),this.redirectUser=await this.redirectPersistenceManager.getCurrentUser()}return this.redirectPersistenceManager}async _redirectUserForId(e){var t,r;return this._isInitialized&&await this.queue(async()=>{}),((t=this._currentUser)===null||t===void 0?void 0:t._redirectEventId)===e?this._currentUser:((r=this.redirectUser)===null||r===void 0?void 0:r._redirectEventId)===e?this.redirectUser:null}async _persistUserIfCurrent(e){if(e===this.currentUser)return this.queue(async()=>this.directlySetCurrentUser(e))}_notifyListenersIfCurrent(e){e===this.currentUser&&this.notifyAuthListeners()}_key(){return`${this.config.authDomain}:${this.config.apiKey}:${this.name}`}_startProactiveRefresh(){this.isProactiveRefreshEnabled=!0,this.currentUser&&this._currentUser._startProactiveRefresh()}_stopProactiveRefresh(){this.isProactiveRefreshEnabled=!1,this.currentUser&&this._currentUser._stopProactiveRefresh()}get _currentUser(){return this.currentUser}notifyAuthListeners(){var e,t;if(!this._isInitialized)return;this.idTokenSubscription.next(this.currentUser);let r=(t=(e=this.currentUser)===null||e===void 0?void 0:e.uid)!==null&&t!==void 0?t:null;this.lastNotifiedUid!==r&&(this.lastNotifiedUid=r,this.authStateSubscription.next(this.currentUser))}registerStateListener(e,t,r,i){if(this._deleted)return()=>{};let s=typeof t=="function"?t:t.next.bind(t),o=!1,c=this._isInitialized?Promise.resolve():this._initializationPromise;if(w(c,this,"internal-error"),c.then(()=>{o||s(this.currentUser)}),typeof t=="function"){let u=e.addObserver(t,r,i);return()=>{o=!0,u()}}else{let u=e.addObserver(t);return()=>{o=!0,u()}}}async directlySetCurrentUser(e){this.currentUser&&this.currentUser!==e&&this._currentUser._stopProactiveRefresh(),e&&this.isProactiveRefreshEnabled&&e._startProactiveRefresh(),this.currentUser=e,e?await this.assertedPersistence.setCurrentUser(e):await this.assertedPersistence.removeCurrentUser()}queue(e){return this.operations=this.operations.then(e,e),this.operations}get assertedPersistence(){return w(this.persistenceManager,this,"internal-error"),this.persistenceManager}_logFramework(e){!e||this.frameworks.includes(e)||(this.frameworks.push(e),this.frameworks.sort(),this.clientVersion=_o(this.config.clientPlatform,this._getFrameworks()))}_getFrameworks(){return this.frameworks}async _getAdditionalHeaders(){var e;let t={"X-Client-Version":this.clientVersion};this.app.options.appId&&(t["X-Firebase-gmpid"]=this.app.options.appId);let r=await((e=this.heartbeatServiceProvider.getImmediate({optional:!0}))===null||e===void 0?void 0:e.getHeartbeatsHeader());r&&(t["X-Firebase-Client"]=r);let i=await this._getAppCheckToken();return i&&(t["X-Firebase-AppCheck"]=i),t}async _getAppCheckToken(){var e;if(U(this.app)&&this.app.settings.appCheckToken)return this.app.settings.appCheckToken;let t=await((e=this.appCheckServiceProvider.getImmediate({optional:!0}))===null||e===void 0?void 0:e.getToken());return t?.error&&Gc(`Error while retrieving App Check token: ${t.error}`),t?.token}};function Y(n){return C(n)}var Qt=class{constructor(e){this.auth=e,this.observer=null,this.addObserver=Es(t=>this.observer=t)}get next(){return w(this.observer,this.auth,"internal-error"),this.observer.next.bind(this.observer)}};var _n={async loadJS(){throw new Error("Unable to load external scripts")},recaptchaV2Script:"",recaptchaEnterpriseScript:"",gapiScript:""};function lu(n){_n=n}function yo(n){return _n.loadJS(n)}function du(){return _n.recaptchaEnterpriseScript}function hu(){return _n.gapiScript}function vo(n){return`__${n}${Math.floor(Math.random()*1e6)}`}var Ar=class{constructor(){this.enterprise=new Sr}ready(e){e()}execute(e,t){return Promise.resolve("token")}render(e,t){return""}},Sr=class{ready(e){e()}execute(e,t){return Promise.resolve("token")}render(e,t){return""}};var fu="recaptcha-enterprise",dt="NO_RECAPTCHA",Xt=class{constructor(e){this.type=fu,this.auth=Y(e)}async verify(e="verify",t=!1){async function r(s){if(!t){if(s.tenantId==null&&s._agentRecaptchaConfig!=null)return s._agentRecaptchaConfig.siteKey;if(s.tenantId!=null&&s._tenantRecaptchaConfigs[s.tenantId]!==void 0)return s._tenantRecaptchaConfigs[s.tenantId].siteKey}return new Promise(async(o,c)=>{so(s,{clientType:"CLIENT_TYPE_WEB",version:"RECAPTCHA_ENTERPRISE"}).then(u=>{if(u.recaptchaKey===void 0)c(new Error("recaptcha Enterprise site key undefined"));else{let g=new zt(u);return s.tenantId==null?s._agentRecaptchaConfig=g:s._tenantRecaptchaConfigs[s.tenantId]=g,o(g.siteKey)}}).catch(u=>{c(u)})})}function i(s,o,c){let u=window.grecaptcha;Us(u)?u.enterprise.ready(()=>{u.enterprise.execute(s,{action:e}).then(g=>{o(g)}).catch(()=>{o(dt)})}):c(Error("No reCAPTCHA enterprise script loaded."))}return this.auth.settings.appVerificationDisabledForTesting?new Ar().execute("siteKey",{action:"verify"}):new Promise((s,o)=>{r(this.auth).then(c=>{if(!t&&Us(window.grecaptcha))i(c,s,o);else{if(typeof window>"u"){o(new Error("RecaptchaVerifier is only supported in browser"));return}let u=du();u.length!==0&&(u+=c),yo(u).then(()=>{i(c,s,o)}).catch(g=>{o(g)})}}).catch(c=>{o(c)})})}};async function at(n,e,t,r=!1,i=!1){let s=new Xt(n),o;if(i)o=dt;else try{o=await s.verify(t)}catch{o=await s.verify(t,!0)}let c=Object.assign({},e);if(t==="mfaSmsEnrollment"||t==="mfaSmsSignIn"){if("phoneEnrollmentInfo"in c){let u=c.phoneEnrollmentInfo.phoneNumber,g=c.phoneEnrollmentInfo.recaptchaToken;Object.assign(c,{phoneEnrollmentInfo:{phoneNumber:u,recaptchaToken:g,captchaResponse:o,clientType:"CLIENT_TYPE_WEB",recaptchaVersion:"RECAPTCHA_ENTERPRISE"}})}else if("phoneSignInInfo"in c){let u=c.phoneSignInInfo.recaptchaToken;Object.assign(c,{phoneSignInInfo:{recaptchaToken:u,captchaResponse:o,clientType:"CLIENT_TYPE_WEB",recaptchaVersion:"RECAPTCHA_ENTERPRISE"}})}return c}return r?Object.assign(c,{captchaResp:o}):Object.assign(c,{captchaResponse:o}),Object.assign(c,{clientType:"CLIENT_TYPE_WEB"}),Object.assign(c,{recaptchaVersion:"RECAPTCHA_ENTERPRISE"}),c}async function Ce(n,e,t,r,i){var s,o;if(i==="EMAIL_PASSWORD_PROVIDER")if(!((s=n._getRecaptchaConfig())===null||s===void 0)&&s.isProviderEnabled("EMAIL_PASSWORD_PROVIDER")){let c=await at(n,e,t,t==="getOobCode");return r(n,c)}else return r(n,e).catch(async c=>{if(c.code==="auth/missing-recaptcha-token"){console.log(`${t} is protected by reCAPTCHA Enterprise for this project. Automatically triggering the reCAPTCHA flow and restarting the flow.`);let u=await at(n,e,t,t==="getOobCode");return r(n,u)}else return Promise.reject(c)});else if(i==="PHONE_PROVIDER")if(!((o=n._getRecaptchaConfig())===null||o===void 0)&&o.isProviderEnabled("PHONE_PROVIDER")){let c=await at(n,e,t);return r(n,c).catch(async u=>{var g;if(((g=n._getRecaptchaConfig())===null||g===void 0?void 0:g.getProviderEnforcementState("PHONE_PROVIDER"))==="AUDIT"&&(u.code==="auth/missing-recaptcha-token"||u.code==="auth/invalid-app-credential")){console.log(`Failed to verify with reCAPTCHA Enterprise. Automatically triggering the reCAPTCHA v2 flow to complete the ${t} flow.`);let y=await at(n,e,t,!1,!0);return r(n,y)}return Promise.reject(u)})}else{let c=await at(n,e,t,!1,!0);return r(n,c)}else return Promise.reject(i+" provider is not supported.")}async function pu(n){let e=Y(n),t=await so(e,{clientType:"CLIENT_TYPE_WEB",version:"RECAPTCHA_ENTERPRISE"}),r=new zt(t);e.tenantId==null?e._agentRecaptchaConfig=r:e._tenantRecaptchaConfigs[e.tenantId]=r,r.isAnyProviderEnabled()&&new Xt(e).verify()}function qr(n,e){let t=Mt(n,"auth");if(t.isInitialized()){let i=t.getImmediate(),s=t.getOptions();if(ge(s,e??{}))return i;J(i,"already-initialized")}return t.initialize({options:e})}function mu(n,e){let t=e?.persistence||[],r=(Array.isArray(t)?t:[t]).map(he);e?.errorMap&&n._updateErrorMap(e.errorMap),n._initializeWithPersistence(r,e?.popupRedirectResolver)}var De=class{constructor(e,t){this.providerId=e,this.signInMethod=t}toJSON(){return se("not implemented")}_getIdTokenResponse(e){return se("not implemented")}_linkToIdToken(e,t){return se("not implemented")}_getReauthenticationResolver(e){return se("not implemented")}};async function gu(n,e){return L(n,"POST","/v1/accounts:signUp",e)}async function _u(n,e){return be(n,"POST","/v1/accounts:signInWithPassword",N(n,e))}async function wo(n,e){return L(n,"POST","/v1/accounts:sendOobCode",N(n,e))}async function yu(n,e){return wo(n,e)}async function vu(n,e){return wo(n,e)}async function wu(n,e){return be(n,"POST","/v1/accounts:signInWithEmailLink",N(n,e))}async function Iu(n,e){return be(n,"POST","/v1/accounts:signInWithEmailLink",N(n,e))}var ft=class n extends De{constructor(e,t,r,i=null){super("password",r),this._email=e,this._password=t,this._tenantId=i}static _fromEmailAndPassword(e,t){return new n(e,t,"password")}static _fromEmailAndCode(e,t,r=null){return new n(e,t,"emailLink",r)}toJSON(){return{email:this._email,password:this._password,signInMethod:this.signInMethod,tenantId:this._tenantId}}static fromJSON(e){let t=typeof e=="string"?JSON.parse(e):e;if(t?.email&&t?.password){if(t.signInMethod==="password")return this._fromEmailAndPassword(t.email,t.password);if(t.signInMethod==="emailLink")return this._fromEmailAndCode(t.email,t.password,t.tenantId)}return null}async _getIdTokenResponse(e){switch(this.signInMethod){case"password":let t={returnSecureToken:!0,email:this._email,password:this._password,clientType:"CLIENT_TYPE_WEB"};return Ce(e,t,"signInWithPassword",_u,"EMAIL_PASSWORD_PROVIDER");case"emailLink":return wu(e,{email:this._email,oobCode:this._password});default:J(e,"internal-error")}}async _linkToIdToken(e,t){switch(this.signInMethod){case"password":let r={idToken:t,returnSecureToken:!0,email:this._email,password:this._password,clientType:"CLIENT_TYPE_WEB"};return Ce(e,r,"signUpPassword",gu,"EMAIL_PASSWORD_PROVIDER");case"emailLink":return Iu(e,{idToken:t,email:this._email,oobCode:this._password});default:J(e,"internal-error")}}_getReauthenticationResolver(e){return this._getIdTokenResponse(e)}};async function We(n,e){return be(n,"POST","/v1/accounts:signInWithIdp",N(n,e))}var Eu="http://localhost",Le=class n extends De{constructor(){super(...arguments),this.pendingToken=null}static _fromParams(e){let t=new n(e.providerId,e.signInMethod);return e.idToken||e.accessToken?(e.idToken&&(t.idToken=e.idToken),e.accessToken&&(t.accessToken=e.accessToken),e.nonce&&!e.pendingToken&&(t.nonce=e.nonce),e.pendingToken&&(t.pendingToken=e.pendingToken)):e.oauthToken&&e.oauthTokenSecret?(t.accessToken=e.oauthToken,t.secret=e.oauthTokenSecret):J("argument-error"),t}toJSON(){return{idToken:this.idToken,accessToken:this.accessToken,secret:this.secret,nonce:this.nonce,pendingToken:this.pendingToken,providerId:this.providerId,signInMethod:this.signInMethod}}static fromJSON(e){let t=typeof e=="string"?JSON.parse(e):e,{providerId:r,signInMethod:i}=t,s=xt(t,["providerId","signInMethod"]);if(!r||!i)return null;let o=new n(r,i);return o.idToken=s.idToken||void 0,o.accessToken=s.accessToken||void 0,o.secret=s.secret,o.nonce=s.nonce,o.pendingToken=s.pendingToken||null,o}_getIdTokenResponse(e){let t=this.buildRequest();return We(e,t)}_linkToIdToken(e,t){let r=this.buildRequest();return r.idToken=t,We(e,r)}_getReauthenticationResolver(e){let t=this.buildRequest();return t.autoCreate=!1,We(e,t)}buildRequest(){let e={requestUri:Eu,returnSecureToken:!0};if(this.pendingToken)e.pendingToken=this.pendingToken;else{let t={};this.idToken&&(t.id_token=this.idToken),this.accessToken&&(t.access_token=this.accessToken),this.secret&&(t.oauth_token_secret=this.secret),t.providerId=this.providerId,this.nonce&&!this.pendingToken&&(t.nonce=this.nonce),e.postBody=qe(t)}return e}};async function Bs(n,e){return L(n,"POST","/v1/accounts:sendVerificationCode",N(n,e))}async function Tu(n,e){return be(n,"POST","/v1/accounts:signInWithPhoneNumber",N(n,e))}async function bu(n,e){let t=await be(n,"POST","/v1/accounts:signInWithPhoneNumber",N(n,e));if(t.temporaryProof)throw ct(n,"account-exists-with-different-credential",t);return t}var Au={USER_NOT_FOUND:"user-not-found"};async function Su(n,e){let t=Object.assign(Object.assign({},e),{operation:"REAUTH"});return be(n,"POST","/v1/accounts:signInWithPhoneNumber",N(n,t),Au)}var pt=class n extends De{constructor(e){super("phone","phone"),this.params=e}static _fromVerification(e,t){return new n({verificationId:e,verificationCode:t})}static _fromTokenResponse(e,t){return new n({phoneNumber:e,temporaryProof:t})}_getIdTokenResponse(e){return Tu(e,this._makeVerificationRequest())}_linkToIdToken(e,t){return bu(e,Object.assign({idToken:t},this._makeVerificationRequest()))}_getReauthenticationResolver(e){return Su(e,this._makeVerificationRequest())}_makeVerificationRequest(){let{temporaryProof:e,phoneNumber:t,verificationId:r,verificationCode:i}=this.params;return e&&t?{temporaryProof:e,phoneNumber:t}:{sessionInfo:r,code:i}}toJSON(){let e={providerId:this.providerId};return this.params.phoneNumber&&(e.phoneNumber=this.params.phoneNumber),this.params.temporaryProof&&(e.temporaryProof=this.params.temporaryProof),this.params.verificationCode&&(e.verificationCode=this.params.verificationCode),this.params.verificationId&&(e.verificationId=this.params.verificationId),e}static fromJSON(e){typeof e=="string"&&(e=JSON.parse(e));let{verificationId:t,verificationCode:r,phoneNumber:i,temporaryProof:s}=e;return!r&&!t&&!i&&!s?null:new n({verificationId:t,verificationCode:r,phoneNumber:i,temporaryProof:s})}};function Pu(n){switch(n){case"recoverEmail":return"RECOVER_EMAIL";case"resetPassword":return"PASSWORD_RESET";case"signIn":return"EMAIL_SIGNIN";case"verifyEmail":return"VERIFY_EMAIL";case"verifyAndChangeEmail":return"VERIFY_AND_CHANGE_EMAIL";case"revertSecondFactorAddition":return"REVERT_SECOND_FACTOR_ADDITION";default:return null}}function Ru(n){let e=Be($e(n)).link,t=e?Be($e(e)).deep_link_id:null,r=Be($e(n)).deep_link_id;return(r?Be($e(r)).link:null)||r||t||e||n}var Zt=class n{constructor(e){var t,r,i,s,o,c;let u=Be($e(e)),g=(t=u.apiKey)!==null&&t!==void 0?t:null,y=(r=u.oobCode)!==null&&r!==void 0?r:null,v=Pu((i=u.mode)!==null&&i!==void 0?i:null);w(g&&y&&v,"argument-error"),this.apiKey=g,this.operation=v,this.code=y,this.continueUrl=(s=u.continueUrl)!==null&&s!==void 0?s:null,this.languageCode=(o=u.lang)!==null&&o!==void 0?o:null,this.tenantId=(c=u.tenantId)!==null&&c!==void 0?c:null}static parseLink(e){let t=Ru(e);try{return new n(t)}catch{return null}}};var Ve=class n{constructor(){this.providerId=n.PROVIDER_ID}static credential(e,t){return ft._fromEmailAndPassword(e,t)}static credentialWithLink(e,t){let r=Zt.parseLink(t);return w(r,"argument-error"),ft._fromEmailAndCode(e,r.code,r.tenantId)}};Ve.PROVIDER_ID="password";Ve.EMAIL_PASSWORD_SIGN_IN_METHOD="password";Ve.EMAIL_LINK_SIGN_IN_METHOD="emailLink";var ze=class{constructor(e){this.providerId=e,this.defaultLanguageCode=null,this.customParameters={}}setDefaultLanguage(e){this.defaultLanguageCode=e}setCustomParameters(e){return this.customParameters=e,this}getCustomParameters(){return this.customParameters}};var Me=class extends ze{constructor(){super(...arguments),this.scopes=[]}addScope(e){return this.scopes.includes(e)||this.scopes.push(e),this}getScopes(){return[...this.scopes]}};var mt=class n extends Me{constructor(){super("facebook.com")}static credential(e){return Le._fromParams({providerId:n.PROVIDER_ID,signInMethod:n.FACEBOOK_SIGN_IN_METHOD,accessToken:e})}static credentialFromResult(e){return n.credentialFromTaggedObject(e)}static credentialFromError(e){return n.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e||!("oauthAccessToken"in e)||!e.oauthAccessToken)return null;try{return n.credential(e.oauthAccessToken)}catch{return null}}};mt.FACEBOOK_SIGN_IN_METHOD="facebook.com";mt.PROVIDER_ID="facebook.com";var Te=class n extends Me{constructor(){super("google.com"),this.addScope("profile")}static credential(e,t){return Le._fromParams({providerId:n.PROVIDER_ID,signInMethod:n.GOOGLE_SIGN_IN_METHOD,idToken:e,accessToken:t})}static credentialFromResult(e){return n.credentialFromTaggedObject(e)}static credentialFromError(e){return n.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e)return null;let{oauthIdToken:t,oauthAccessToken:r}=e;if(!t&&!r)return null;try{return n.credential(t,r)}catch{return null}}};Te.GOOGLE_SIGN_IN_METHOD="google.com";Te.PROVIDER_ID="google.com";var gt=class n extends Me{constructor(){super("github.com")}static credential(e){return Le._fromParams({providerId:n.PROVIDER_ID,signInMethod:n.GITHUB_SIGN_IN_METHOD,accessToken:e})}static credentialFromResult(e){return n.credentialFromTaggedObject(e)}static credentialFromError(e){return n.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e||!("oauthAccessToken"in e)||!e.oauthAccessToken)return null;try{return n.credential(e.oauthAccessToken)}catch{return null}}};gt.GITHUB_SIGN_IN_METHOD="github.com";gt.PROVIDER_ID="github.com";var _t=class n extends Me{constructor(){super("twitter.com")}static credential(e,t){return Le._fromParams({providerId:n.PROVIDER_ID,signInMethod:n.TWITTER_SIGN_IN_METHOD,oauthToken:e,oauthTokenSecret:t})}static credentialFromResult(e){return n.credentialFromTaggedObject(e)}static credentialFromError(e){return n.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e)return null;let{oauthAccessToken:t,oauthTokenSecret:r}=e;if(!t||!r)return null;try{return n.credential(t,r)}catch{return null}}};_t.TWITTER_SIGN_IN_METHOD="twitter.com";_t.PROVIDER_ID="twitter.com";async function ku(n,e){return be(n,"POST","/v1/accounts:signUp",N(n,e))}var Ge=class n{constructor(e){this.user=e.user,this.providerId=e.providerId,this._tokenResponse=e._tokenResponse,this.operationType=e.operationType}static async _fromIdTokenResponse(e,t,r,i=!1){let s=await Ee._fromIdTokenResponse(e,r,i),o=$s(r);return new n({user:s,providerId:o,_tokenResponse:r,operationType:t})}static async _forOperation(e,t,r){await e._updateTokensIfNecessary(r,!0);let i=$s(r);return new n({user:e,providerId:i,_tokenResponse:r,operationType:t})}};function $s(n){return n.providerId?n.providerId:"phoneNumber"in n?"phone":null}var Pr=class n extends H{constructor(e,t,r,i){var s;super(t.code,t.message),this.operationType=r,this.user=i,Object.setPrototypeOf(this,n.prototype),this.customData={appName:e.name,tenantId:(s=e.tenantId)!==null&&s!==void 0?s:void 0,_serverResponse:t.customData._serverResponse,operationType:r}}static _fromErrorAndOperation(e,t,r,i){return new n(e,t,r,i)}};function Io(n,e,t,r){return(e==="reauthenticate"?t._getReauthenticationResolver(n):t._getIdTokenResponse(n)).catch(s=>{throw s.code==="auth/multi-factor-auth-required"?Pr._fromErrorAndOperation(n,s,e,r):s})}async function Ou(n,e,t=!1){let r=await He(n,e._linkToIdToken(n.auth,await n.getIdToken()),t);return Ge._forOperation(n,"link",r)}async function Cu(n,e,t=!1){let{auth:r}=n;if(U(r.app))return Promise.reject(oe(r));let i="reauthenticate";try{let s=await He(n,Io(r,i,e,n),t);w(s.idToken,r,"internal-error");let o=Fr(s.idToken);w(o,r,"internal-error");let{sub:c}=o;return w(n.uid===c,r,"user-mismatch"),Ge._forOperation(n,i,s)}catch(s){throw s?.code==="auth/user-not-found"&&J(r,"user-mismatch"),s}}async function Eo(n,e,t=!1){if(U(n.app))return Promise.reject(oe(n));let r="signIn",i=await Io(n,r,e),s=await Ge._fromIdTokenResponse(n,r,i);return t||await n._updateCurrentUser(s.user),s}async function yn(n,e){return Eo(Y(n),e)}function To(n,e,t){var r;w(((r=t.url)===null||r===void 0?void 0:r.length)>0,n,"invalid-continue-uri"),w(typeof t.dynamicLinkDomain>"u"||t.dynamicLinkDomain.length>0,n,"invalid-dynamic-link-domain"),w(typeof t.linkDomain>"u"||t.linkDomain.length>0,n,"invalid-hosting-link-domain"),e.continueUrl=t.url,e.dynamicLinkDomain=t.dynamicLinkDomain,e.linkDomain=t.linkDomain,e.canHandleCodeInApp=t.handleCodeInApp,t.iOS&&(w(t.iOS.bundleId.length>0,n,"missing-ios-bundle-id"),e.iOSBundleId=t.iOS.bundleId),t.android&&(w(t.android.packageName.length>0,n,"missing-android-pkg-name"),e.androidInstallApp=t.android.installApp,e.androidMinimumVersionCode=t.android.minimumVersion,e.androidPackageName=t.android.packageName)}async function bo(n){let e=Y(n);e._getPasswordPolicyInternal()&&await e._updatePasswordPolicy()}async function Br(n,e,t){let r=Y(n),i={requestType:"PASSWORD_RESET",email:e,clientType:"CLIENT_TYPE_WEB"};t&&To(r,i,t),await Ce(r,i,"getOobCode",vu,"EMAIL_PASSWORD_PROVIDER")}async function $r(n,e,t){if(U(n.app))return Promise.reject(oe(n));let r=Y(n),o=await Ce(r,{returnSecureToken:!0,email:e,password:t,clientType:"CLIENT_TYPE_WEB"},"signUpPassword",ku,"EMAIL_PASSWORD_PROVIDER").catch(u=>{throw u.code==="auth/password-does-not-meet-requirements"&&bo(n),u}),c=await Ge._fromIdTokenResponse(r,"signIn",o);return await r._updateCurrentUser(c.user),c}function Wr(n,e,t){return U(n.app)?Promise.reject(oe(n)):yn(C(n),Ve.credential(e,t)).catch(async r=>{throw r.code==="auth/password-does-not-meet-requirements"&&bo(n),r})}async function vn(n,e){let t=C(n),i={requestType:"VERIFY_EMAIL",idToken:await n.getIdToken()};e&&To(t.auth,i,e);let{email:s}=await yu(t.auth,i);s!==n.email&&await n.reload()}async function Nu(n,e){return L(n,"POST","/v1/accounts:update",e)}async function Hr(n,{displayName:e,photoURL:t}){if(e===void 0&&t===void 0)return;let r=C(n),s={idToken:await r.getIdToken(),displayName:e,photoUrl:t,returnSecureToken:!0},o=await He(r,Nu(r.auth,s));r.displayName=o.displayName||null,r.photoURL=o.photoUrl||null;let c=r.providerData.find(({providerId:u})=>u==="password");c&&(c.displayName=r.displayName,c.photoURL=r.photoURL),await r._updateTokensIfNecessary(o)}function zr(n,e,t,r){return C(n).onAuthStateChanged(e,t,r)}function Gr(n){return C(n).signOut()}function Ws(n,e){return L(n,"POST","/v2/accounts/mfaEnrollment:start",N(n,e))}function Du(n,e){return L(n,"POST","/v2/accounts/mfaEnrollment:finalize",N(n,e))}function Lu(n,e){return L(n,"POST","/v2/accounts/mfaEnrollment:start",N(n,e))}function Vu(n,e){return L(n,"POST","/v2/accounts/mfaEnrollment:finalize",N(n,e))}var en="__sak";var tn=class{constructor(e,t){this.storageRetriever=e,this.type=t}_isAvailable(){try{return this.storage?(this.storage.setItem(en,"1"),this.storage.removeItem(en),Promise.resolve(!0)):Promise.resolve(!1)}catch{return Promise.resolve(!1)}}_set(e,t){return this.storage.setItem(e,JSON.stringify(t)),Promise.resolve()}_get(e){let t=this.storage.getItem(e);return Promise.resolve(t?JSON.parse(t):null)}_remove(e){return this.storage.removeItem(e),Promise.resolve()}get storage(){return this.storageRetriever()}};var Mu=1e3,xu=10,nn=class extends tn{constructor(){super(()=>window.localStorage,"LOCAL"),this.boundEventHandler=(e,t)=>this.onStorageEvent(e,t),this.listeners={},this.localCache={},this.pollTimer=null,this.fallbackToPolling=go(),this._shouldAllowMigration=!0}forAllChangedKeys(e){for(let t of Object.keys(this.listeners)){let r=this.storage.getItem(t),i=this.localCache[t];r!==i&&e(t,i,r)}}onStorageEvent(e,t=!1){if(!e.key){this.forAllChangedKeys((o,c,u)=>{this.notifyListeners(o,u)});return}let r=e.key;t?this.detachListener():this.stopPolling();let i=()=>{let o=this.storage.getItem(r);!t&&this.localCache[r]===o||this.notifyListeners(r,o)},s=this.storage.getItem(r);au()&&s!==e.newValue&&e.newValue!==e.oldValue?setTimeout(i,xu):i()}notifyListeners(e,t){this.localCache[e]=t;let r=this.listeners[e];if(r)for(let i of Array.from(r))i(t&&JSON.parse(t))}startPolling(){this.stopPolling(),this.pollTimer=setInterval(()=>{this.forAllChangedKeys((e,t,r)=>{this.onStorageEvent(new StorageEvent("storage",{key:e,oldValue:t,newValue:r}),!0)})},Mu)}stopPolling(){this.pollTimer&&(clearInterval(this.pollTimer),this.pollTimer=null)}attachListener(){window.addEventListener("storage",this.boundEventHandler)}detachListener(){window.removeEventListener("storage",this.boundEventHandler)}_addListener(e,t){Object.keys(this.listeners).length===0&&(this.fallbackToPolling?this.startPolling():this.attachListener()),this.listeners[e]||(this.listeners[e]=new Set,this.localCache[e]=this.storage.getItem(e)),this.listeners[e].add(t)}_removeListener(e,t){this.listeners[e]&&(this.listeners[e].delete(t),this.listeners[e].size===0&&delete this.listeners[e]),Object.keys(this.listeners).length===0&&(this.detachListener(),this.stopPolling())}async _set(e,t){await super._set(e,t),this.localCache[e]=JSON.stringify(t)}async _get(e){let t=await super._get(e);return this.localCache[e]=JSON.stringify(t),t}async _remove(e){await super._remove(e),delete this.localCache[e]}};nn.type="LOCAL";var Kr=nn;var Uu=1e3;function pr(n){var e,t;let r=n.replace(/[\\^$.*+?()[\]{}|]/g,"\\$&"),i=RegExp(`${r}=([^;]+)`);return(t=(e=document.cookie.match(i))===null||e===void 0?void 0:e[1])!==null&&t!==void 0?t:null}function mr(n){return`${window.location.protocol==="http:"?"__dev_":"__HOST-"}FIREBASE_${n.split(":")[3]}`}var Rr=class{constructor(){this.type="COOKIE",this.listenerUnsubscribes=new Map}_getFinalTarget(e){if(typeof window===void 0)return e;let t=new URL(`${window.location.origin}/__cookies__`);return t.searchParams.set("finalTarget",e),t}async _isAvailable(){var e;return typeof isSecureContext=="boolean"&&!isSecureContext||typeof navigator>"u"||typeof document>"u"?!1:(e=navigator.cookieEnabled)!==null&&e!==void 0?e:!0}async _set(e,t){}async _get(e){if(!this._isAvailable())return null;let t=mr(e);if(window.cookieStore){let r=await window.cookieStore.get(t);return r?.value}return pr(t)}async _remove(e){if(!this._isAvailable()||!await this._get(e))return;let r=mr(e);document.cookie=`${r}=;Max-Age=34560000;Partitioned;Secure;SameSite=Strict;Path=/;Priority=High`,await fetch("/__cookies__",{method:"DELETE"}).catch(()=>{})}_addListener(e,t){if(!this._isAvailable())return;let r=mr(e);if(window.cookieStore){let c=(g=>{let y=g.changed.find(_=>_.name===r);y&&t(y.value),g.deleted.find(_=>_.name===r)&&t(null)}),u=()=>window.cookieStore.removeEventListener("change",c);return this.listenerUnsubscribes.set(t,u),window.cookieStore.addEventListener("change",c)}let i=pr(r),s=setInterval(()=>{let c=pr(r);c!==i&&(t(c),i=c)},Uu),o=()=>clearInterval(s);this.listenerUnsubscribes.set(t,o)}_removeListener(e,t){let r=this.listenerUnsubscribes.get(t);r&&(r(),this.listenerUnsubscribes.delete(t))}};Rr.type="COOKIE";var rn=class extends tn{constructor(){super(()=>window.sessionStorage,"SESSION")}_addListener(e,t){}_removeListener(e,t){}};rn.type="SESSION";var Ao=rn;function Fu(n){return Promise.all(n.map(async e=>{try{return{fulfilled:!0,value:await e}}catch(t){return{fulfilled:!1,reason:t}}}))}var sn=class n{constructor(e){this.eventTarget=e,this.handlersMap={},this.boundEventHandler=this.handleEvent.bind(this)}static _getInstance(e){let t=this.receivers.find(i=>i.isListeningto(e));if(t)return t;let r=new n(e);return this.receivers.push(r),r}isListeningto(e){return this.eventTarget===e}async handleEvent(e){let t=e,{eventId:r,eventType:i,data:s}=t.data,o=this.handlersMap[i];if(!o?.size)return;t.ports[0].postMessage({status:"ack",eventId:r,eventType:i});let c=Array.from(o).map(async g=>g(t.origin,s)),u=await Fu(c);t.ports[0].postMessage({status:"done",eventId:r,eventType:i,response:u})}_subscribe(e,t){Object.keys(this.handlersMap).length===0&&this.eventTarget.addEventListener("message",this.boundEventHandler),this.handlersMap[e]||(this.handlersMap[e]=new Set),this.handlersMap[e].add(t)}_unsubscribe(e,t){this.handlersMap[e]&&t&&this.handlersMap[e].delete(t),(!t||this.handlersMap[e].size===0)&&delete this.handlersMap[e],Object.keys(this.handlersMap).length===0&&this.eventTarget.removeEventListener("message",this.boundEventHandler)}};sn.receivers=[];function Jr(n="",e=10){let t="";for(let r=0;r<e;r++)t+=Math.floor(Math.random()*10);return n+t}var kr=class{constructor(e){this.target=e,this.handlers=new Set}removeMessageHandler(e){e.messageChannel&&(e.messageChannel.port1.removeEventListener("message",e.onMessage),e.messageChannel.port1.close()),this.handlers.delete(e)}async _send(e,t,r=50){let i=typeof MessageChannel<"u"?new MessageChannel:null;if(!i)throw new Error("connection_unavailable");let s,o;return new Promise((c,u)=>{let g=Jr("",20);i.port1.start();let y=setTimeout(()=>{u(new Error("unsupported_event"))},r);o={messageChannel:i,onMessage(v){let _=v;if(_.data.eventId===g)switch(_.data.status){case"ack":clearTimeout(y),s=setTimeout(()=>{u(new Error("timeout"))},3e3);break;case"done":clearTimeout(s),c(_.data.response);break;default:clearTimeout(y),clearTimeout(s),u(new Error("invalid_response"));break}}},this.handlers.add(o),i.port1.addEventListener("message",o.onMessage),this.target.postMessage({eventType:e,eventId:g,data:t},[i.port2])}).finally(()=>{o&&this.removeMessageHandler(o)})}};function ae(){return window}function ju(n){ae().location.href=n}function So(){return typeof ae().WorkerGlobalScope<"u"&&typeof ae().importScripts=="function"}async function qu(){if(!navigator?.serviceWorker)return null;try{return(await navigator.serviceWorker.ready).active}catch{return null}}function Bu(){var n;return((n=navigator?.serviceWorker)===null||n===void 0?void 0:n.controller)||null}function $u(){return So()?self:null}var Po="firebaseLocalStorageDb",Wu=1,on="firebaseLocalStorage",Ro="fbase_key",xe=class{constructor(e){this.request=e}toPromise(){return new Promise((e,t)=>{this.request.addEventListener("success",()=>{e(this.request.result)}),this.request.addEventListener("error",()=>{t(this.request.error)})})}};function wn(n,e){return n.transaction([on],e?"readwrite":"readonly").objectStore(on)}function Hu(){let n=indexedDB.deleteDatabase(Po);return new xe(n).toPromise()}function Or(){let n=indexedDB.open(Po,Wu);return new Promise((e,t)=>{n.addEventListener("error",()=>{t(n.error)}),n.addEventListener("upgradeneeded",()=>{let r=n.result;try{r.createObjectStore(on,{keyPath:Ro})}catch(i){t(i)}}),n.addEventListener("success",async()=>{let r=n.result;r.objectStoreNames.contains(on)?e(r):(r.close(),await Hu(),e(await Or()))})})}async function Hs(n,e,t){let r=wn(n,!0).put({[Ro]:e,value:t});return new xe(r).toPromise()}async function zu(n,e){let t=wn(n,!1).get(e),r=await new xe(t).toPromise();return r===void 0?null:r.value}function zs(n,e){let t=wn(n,!0).delete(e);return new xe(t).toPromise()}var Gu=800,Ku=3,an=class{constructor(){this.type="LOCAL",this._shouldAllowMigration=!0,this.listeners={},this.localCache={},this.pollTimer=null,this.pendingWrites=0,this.receiver=null,this.sender=null,this.serviceWorkerReceiverAvailable=!1,this.activeServiceWorker=null,this._workerInitializationPromise=this.initializeServiceWorkerMessaging().then(()=>{},()=>{})}async _openDb(){return this.db?this.db:(this.db=await Or(),this.db)}async _withRetries(e){let t=0;for(;;)try{let r=await this._openDb();return await e(r)}catch(r){if(t++>Ku)throw r;this.db&&(this.db.close(),this.db=void 0)}}async initializeServiceWorkerMessaging(){return So()?this.initializeReceiver():this.initializeSender()}async initializeReceiver(){this.receiver=sn._getInstance($u()),this.receiver._subscribe("keyChanged",async(e,t)=>({keyProcessed:(await this._poll()).includes(t.key)})),this.receiver._subscribe("ping",async(e,t)=>["keyChanged"])}async initializeSender(){var e,t;if(this.activeServiceWorker=await qu(),!this.activeServiceWorker)return;this.sender=new kr(this.activeServiceWorker);let r=await this.sender._send("ping",{},800);r&&!((e=r[0])===null||e===void 0)&&e.fulfilled&&!((t=r[0])===null||t===void 0)&&t.value.includes("keyChanged")&&(this.serviceWorkerReceiverAvailable=!0)}async notifyServiceWorker(e){if(!(!this.sender||!this.activeServiceWorker||Bu()!==this.activeServiceWorker))try{await this.sender._send("keyChanged",{key:e},this.serviceWorkerReceiverAvailable?800:50)}catch{}}async _isAvailable(){try{if(!indexedDB)return!1;let e=await Or();return await Hs(e,en,"1"),await zs(e,en),!0}catch{}return!1}async _withPendingWrite(e){this.pendingWrites++;try{await e()}finally{this.pendingWrites--}}async _set(e,t){return this._withPendingWrite(async()=>(await this._withRetries(r=>Hs(r,e,t)),this.localCache[e]=t,this.notifyServiceWorker(e)))}async _get(e){let t=await this._withRetries(r=>zu(r,e));return this.localCache[e]=t,t}async _remove(e){return this._withPendingWrite(async()=>(await this._withRetries(t=>zs(t,e)),delete this.localCache[e],this.notifyServiceWorker(e)))}async _poll(){let e=await this._withRetries(i=>{let s=wn(i,!1).getAll();return new xe(s).toPromise()});if(!e)return[];if(this.pendingWrites!==0)return[];let t=[],r=new Set;if(e.length!==0)for(let{fbase_key:i,value:s}of e)r.add(i),JSON.stringify(this.localCache[i])!==JSON.stringify(s)&&(this.notifyListeners(i,s),t.push(i));for(let i of Object.keys(this.localCache))this.localCache[i]&&!r.has(i)&&(this.notifyListeners(i,null),t.push(i));return t}notifyListeners(e,t){this.localCache[e]=t;let r=this.listeners[e];if(r)for(let i of Array.from(r))i(t)}startPolling(){this.stopPolling(),this.pollTimer=setInterval(async()=>this._poll(),Gu)}stopPolling(){this.pollTimer&&(clearInterval(this.pollTimer),this.pollTimer=null)}_addListener(e,t){Object.keys(this.listeners).length===0&&this.startPolling(),this.listeners[e]||(this.listeners[e]=new Set,this._get(e)),this.listeners[e].add(t)}_removeListener(e,t){this.listeners[e]&&(this.listeners[e].delete(t),this.listeners[e].size===0&&delete this.listeners[e]),Object.keys(this.listeners).length===0&&this.stopPolling()}};an.type="LOCAL";var Yr=an;function Gs(n,e){return L(n,"POST","/v2/accounts/mfaSignIn:start",N(n,e))}function Ju(n,e){return L(n,"POST","/v2/accounts/mfaSignIn:finalize",N(n,e))}function Yu(n,e){return L(n,"POST","/v2/accounts/mfaSignIn:finalize",N(n,e))}var $d=vo("rcb"),Wd=new Ne(3e4,6e4);var qt="recaptcha";async function Qu(n,e,t){var r;if(!n._getRecaptchaConfig())try{await pu(n)}catch{console.log("Failed to initialize reCAPTCHA Enterprise config. Triggering the reCAPTCHA v2 verification.")}try{let i;if(typeof e=="string"?i={phoneNumber:e}:i=e,"session"in i){let s=i.session;if("phoneNumber"in i){w(s.type==="enroll",n,"internal-error");let o={idToken:s.credential,phoneEnrollmentInfo:{phoneNumber:i.phoneNumber,clientType:"CLIENT_TYPE_WEB"}};return(await Ce(n,o,"mfaSmsEnrollment",async(y,v)=>{if(v.phoneEnrollmentInfo.captchaResponse===dt){w(t?.type===qt,y,"argument-error");let _=await gr(y,v,t);return Ws(y,_)}return Ws(y,v)},"PHONE_PROVIDER").catch(y=>Promise.reject(y))).phoneSessionInfo.sessionInfo}else{w(s.type==="signin",n,"internal-error");let o=((r=i.multiFactorHint)===null||r===void 0?void 0:r.uid)||i.multiFactorUid;w(o,n,"missing-multi-factor-info");let c={mfaPendingCredential:s.credential,mfaEnrollmentId:o,phoneSignInInfo:{clientType:"CLIENT_TYPE_WEB"}};return(await Ce(n,c,"mfaSmsSignIn",async(v,_)=>{if(_.phoneSignInInfo.captchaResponse===dt){w(t?.type===qt,v,"argument-error");let P=await gr(v,_,t);return Gs(v,P)}return Gs(v,_)},"PHONE_PROVIDER").catch(v=>Promise.reject(v))).phoneResponseInfo.sessionInfo}}else{let s={phoneNumber:i.phoneNumber,clientType:"CLIENT_TYPE_WEB"};return(await Ce(n,s,"sendVerificationCode",async(g,y)=>{if(y.captchaResponse===dt){w(t?.type===qt,g,"argument-error");let v=await gr(g,y,t);return Bs(g,v)}return Bs(g,y)},"PHONE_PROVIDER").catch(g=>Promise.reject(g))).sessionInfo}}finally{t?._reset()}}async function gr(n,e,t){w(t.type===qt,n,"argument-error");let r=await t.verify();w(typeof r=="string",n,"argument-error");let i=Object.assign({},e);if("phoneEnrollmentInfo"in i){let s=i.phoneEnrollmentInfo.phoneNumber,o=i.phoneEnrollmentInfo.captchaResponse,c=i.phoneEnrollmentInfo.clientType,u=i.phoneEnrollmentInfo.recaptchaVersion;return Object.assign(i,{phoneEnrollmentInfo:{phoneNumber:s,recaptchaToken:r,captchaResponse:o,clientType:c,recaptchaVersion:u}}),i}else if("phoneSignInInfo"in i){let s=i.phoneSignInInfo.captchaResponse,o=i.phoneSignInInfo.clientType,c=i.phoneSignInInfo.recaptchaVersion;return Object.assign(i,{phoneSignInInfo:{recaptchaToken:r,captchaResponse:s,clientType:o,recaptchaVersion:c}}),i}else return Object.assign(i,{recaptchaToken:r}),i}var yt=class n{constructor(e){this.providerId=n.PROVIDER_ID,this.auth=Y(e)}verifyPhoneNumber(e,t){return Qu(this.auth,e,C(t))}static credential(e,t){return pt._fromVerification(e,t)}static credentialFromResult(e){let t=e;return n.credentialFromTaggedObject(t)}static credentialFromError(e){return n.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e)return null;let{phoneNumber:t,temporaryProof:r}=e;return t&&r?pt._fromTokenResponse(t,r):null}};yt.PROVIDER_ID="phone";yt.PHONE_SIGN_IN_METHOD="phone";function Qr(n,e){return e?he(e):(w(n._popupRedirectResolver,n,"argument-error"),n._popupRedirectResolver)}var vt=class extends De{constructor(e){super("custom","custom"),this.params=e}_getIdTokenResponse(e){return We(e,this._buildIdpRequest())}_linkToIdToken(e,t){return We(e,this._buildIdpRequest(t))}_getReauthenticationResolver(e){return We(e,this._buildIdpRequest())}_buildIdpRequest(e){let t={requestUri:this.params.requestUri,sessionId:this.params.sessionId,postBody:this.params.postBody,tenantId:this.params.tenantId,pendingToken:this.params.pendingToken,returnSecureToken:!0,returnIdpCredential:!0};return e&&(t.idToken=e),t}};function Xu(n){return Eo(n.auth,new vt(n),n.bypassAuthState)}function Zu(n){let{auth:e,user:t}=n;return w(t,e,"internal-error"),Cu(t,new vt(n),n.bypassAuthState)}async function el(n){let{auth:e,user:t}=n;return w(t,e,"internal-error"),Ou(t,new vt(n),n.bypassAuthState)}var cn=class{constructor(e,t,r,i,s=!1){this.auth=e,this.resolver=r,this.user=i,this.bypassAuthState=s,this.pendingPromise=null,this.eventManager=null,this.filter=Array.isArray(t)?t:[t]}execute(){return new Promise(async(e,t)=>{this.pendingPromise={resolve:e,reject:t};try{this.eventManager=await this.resolver._initialize(this.auth),await this.onExecution(),this.eventManager.registerConsumer(this)}catch(r){this.reject(r)}})}async onAuthEvent(e){let{urlResponse:t,sessionId:r,postBody:i,tenantId:s,error:o,type:c}=e;if(o){this.reject(o);return}let u={auth:this.auth,requestUri:t,sessionId:r,tenantId:s||void 0,postBody:i||void 0,user:this.user,bypassAuthState:this.bypassAuthState};try{this.resolve(await this.getIdpTask(c)(u))}catch(g){this.reject(g)}}onError(e){this.reject(e)}getIdpTask(e){switch(e){case"signInViaPopup":case"signInViaRedirect":return Xu;case"linkViaPopup":case"linkViaRedirect":return el;case"reauthViaPopup":case"reauthViaRedirect":return Zu;default:J(this.auth,"internal-error")}}resolve(e){fe(this.pendingPromise,"Pending promise was never set"),this.pendingPromise.resolve(e),this.unregisterAndCleanUp()}reject(e){fe(this.pendingPromise,"Pending promise was never set"),this.pendingPromise.reject(e),this.unregisterAndCleanUp()}unregisterAndCleanUp(){this.eventManager&&this.eventManager.unregisterConsumer(this),this.pendingPromise=null,this.cleanUp()}};var tl=new Ne(2e3,1e4);async function Xr(n,e,t){if(U(n.app))return Promise.reject(ee(n,"operation-not-supported-in-this-environment"));let r=Y(n);no(n,e,ze);let i=Qr(r,t);return new un(r,"signInViaPopup",e,i).executeNotNull()}var un=class n extends cn{constructor(e,t,r,i,s){super(e,t,i,s),this.provider=r,this.authWindow=null,this.pollId=null,n.currentPopupAction&&n.currentPopupAction.cancel(),n.currentPopupAction=this}async executeNotNull(){let e=await this.execute();return w(e,this.auth,"internal-error"),e}async onExecution(){fe(this.filter.length===1,"Popup operations only handle one event");let e=Jr();this.authWindow=await this.resolver._openPopup(this.auth,this.provider,this.filter[0],e),this.authWindow.associatedEvent=e,this.resolver._originValidation(this.auth).catch(t=>{this.reject(t)}),this.resolver._isIframeWebStorageSupported(this.auth,t=>{t||this.reject(ee(this.auth,"web-storage-unsupported"))}),this.pollUserCancellation()}get eventId(){var e;return((e=this.authWindow)===null||e===void 0?void 0:e.associatedEvent)||null}cancel(){this.reject(ee(this.auth,"cancelled-popup-request"))}cleanUp(){this.authWindow&&this.authWindow.close(),this.pollId&&window.clearTimeout(this.pollId),this.authWindow=null,this.pollId=null,n.currentPopupAction=null}pollUserCancellation(){let e=()=>{var t,r;if(!((r=(t=this.authWindow)===null||t===void 0?void 0:t.window)===null||r===void 0)&&r.closed){this.pollId=window.setTimeout(()=>{this.pollId=null,this.reject(ee(this.auth,"popup-closed-by-user"))},8e3);return}this.pollId=window.setTimeout(e,tl.get())};e()}};un.currentPopupAction=null;var nl="pendingRedirect",Bt=new Map,Cr=class extends cn{constructor(e,t,r=!1){super(e,["signInViaRedirect","linkViaRedirect","reauthViaRedirect","unknown"],t,void 0,r),this.eventId=null}async execute(){let e=Bt.get(this.auth._key());if(!e){try{let r=await rl(this.resolver,this.auth)?await super.execute():null;e=()=>Promise.resolve(r)}catch(t){e=()=>Promise.reject(t)}Bt.set(this.auth._key(),e)}return this.bypassAuthState||Bt.set(this.auth._key(),()=>Promise.resolve(null)),e()}async onAuthEvent(e){if(e.type==="signInViaRedirect")return super.onAuthEvent(e);if(e.type==="unknown"){this.resolve(null);return}if(e.eventId){let t=await this.auth._redirectUserForId(e.eventId);if(t)return this.user=t,super.onAuthEvent(e);this.resolve(null)}}async onExecution(){}cleanUp(){}};async function rl(n,e){let t=Oo(e),r=ko(n);if(!await r._isAvailable())return!1;let i=await r._get(t)==="true";return await r._remove(t),i}async function il(n,e){return ko(n)._set(Oo(e),"true")}function sl(n,e){Bt.set(n._key(),e)}function ko(n){return he(n._redirectPersistence)}function Oo(n){return jt(nl,n.config.apiKey,n.name)}function Zr(n,e,t){return ol(n,e,t)}async function ol(n,e,t){if(U(n.app))return Promise.reject(oe(n));let r=Y(n);no(n,e,ze),await r._initializationPromise;let i=Qr(r,t);return await il(i,r),i._openRedirect(r,e,"signInViaRedirect")}async function ei(n,e){return await Y(n)._initializationPromise,Co(n,e,!1)}async function Co(n,e,t=!1){if(U(n.app))return Promise.reject(oe(n));let r=Y(n),i=Qr(r,e),o=await new Cr(r,i,t).execute();return o&&!t&&(delete o.user._redirectEventId,await r._persistUserIfCurrent(o.user),await r._setRedirectUser(null,e)),o}var al=600*1e3,Nr=class{constructor(e){this.auth=e,this.cachedEventUids=new Set,this.consumers=new Set,this.queuedRedirectEvent=null,this.hasHandledPotentialRedirect=!1,this.lastProcessedEventTime=Date.now()}registerConsumer(e){this.consumers.add(e),this.queuedRedirectEvent&&this.isEventForConsumer(this.queuedRedirectEvent,e)&&(this.sendToConsumer(this.queuedRedirectEvent,e),this.saveEventToCache(this.queuedRedirectEvent),this.queuedRedirectEvent=null)}unregisterConsumer(e){this.consumers.delete(e)}onEvent(e){if(this.hasEventBeenHandled(e))return!1;let t=!1;return this.consumers.forEach(r=>{this.isEventForConsumer(e,r)&&(t=!0,this.sendToConsumer(e,r),this.saveEventToCache(e))}),this.hasHandledPotentialRedirect||!cl(e)||(this.hasHandledPotentialRedirect=!0,t||(this.queuedRedirectEvent=e,t=!0)),t}sendToConsumer(e,t){var r;if(e.error&&!No(e)){let i=((r=e.error.code)===null||r===void 0?void 0:r.split("auth/")[1])||"internal-error";t.onError(ee(this.auth,i))}else t.onAuthEvent(e)}isEventForConsumer(e,t){let r=t.eventId===null||!!e.eventId&&e.eventId===t.eventId;return t.filter.includes(e.type)&&r}hasEventBeenHandled(e){return Date.now()-this.lastProcessedEventTime>=al&&this.cachedEventUids.clear(),this.cachedEventUids.has(Ks(e))}saveEventToCache(e){this.cachedEventUids.add(Ks(e)),this.lastProcessedEventTime=Date.now()}};function Ks(n){return[n.type,n.eventId,n.sessionId,n.tenantId].filter(e=>e).join("-")}function No({type:n,error:e}){return n==="unknown"&&e?.code==="auth/no-auth-event"}function cl(n){switch(n.type){case"signInViaRedirect":case"linkViaRedirect":case"reauthViaRedirect":return!0;case"unknown":return No(n);default:return!1}}async function ul(n,e={}){return L(n,"GET","/v1/projects",e)}var ll=/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,dl=/^https?/;async function hl(n){if(n.config.emulator)return;let{authorizedDomains:e}=await ul(n);for(let t of e)try{if(fl(t))return}catch{}J(n,"unauthorized-domain")}function fl(n){let e=yr(),{protocol:t,hostname:r}=new URL(e);if(n.startsWith("chrome-extension://")){let o=new URL(n);return o.hostname===""&&r===""?t==="chrome-extension:"&&n.replace("chrome-extension://","")===e.replace("chrome-extension://",""):t==="chrome-extension:"&&o.hostname===r}if(!dl.test(t))return!1;if(ll.test(n))return r===n;let i=n.replace(/\./g,"\\.");return new RegExp("^(.+\\."+i+"|"+i+")$","i").test(r)}var pl=new Ne(3e4,6e4);function Js(){let n=ae().___jsl;if(n?.H){for(let e of Object.keys(n.H))if(n.H[e].r=n.H[e].r||[],n.H[e].L=n.H[e].L||[],n.H[e].r=[...n.H[e].L],n.CP)for(let t=0;t<n.CP.length;t++)n.CP[t]=null}}function ml(n){return new Promise((e,t)=>{var r,i,s;function o(){Js(),gapi.load("gapi.iframes",{callback:()=>{e(gapi.iframes.getContext())},ontimeout:()=>{Js(),t(ee(n,"network-request-failed"))},timeout:pl.get()})}if(!((i=(r=ae().gapi)===null||r===void 0?void 0:r.iframes)===null||i===void 0)&&i.Iframe)e(gapi.iframes.getContext());else if(!((s=ae().gapi)===null||s===void 0)&&s.load)o();else{let c=vo("iframefcb");return ae()[c]=()=>{gapi.load?o():t(ee(n,"network-request-failed"))},yo(`${hu()}?onload=${c}`).catch(u=>t(u))}}).catch(e=>{throw $t=null,e})}var $t=null;function gl(n){return $t=$t||ml(n),$t}var _l=new Ne(5e3,15e3),yl="__/auth/iframe",vl="emulator/auth/iframe",wl={style:{position:"absolute",top:"-100px",width:"1px",height:"1px"},"aria-hidden":"true",tabindex:"-1"},Il=new Map([["identitytoolkit.googleapis.com","p"],["staging-identitytoolkit.sandbox.googleapis.com","s"],["test-identitytoolkit.sandbox.googleapis.com","t"]]);function El(n){let e=n.config;w(e.authDomain,n,"auth-domain-config-required");let t=e.emulator?Ur(e,vl):`https://${n.config.authDomain}/${yl}`,r={apiKey:e.apiKey,appName:n.name,v:we},i=Il.get(n.config.apiHost);i&&(r.eid=i);let s=n._getFrameworks();return s.length&&(r.fw=s.join(",")),`${t}?${qe(r).slice(1)}`}async function Tl(n){let e=await gl(n),t=ae().gapi;return w(t,n,"internal-error"),e.open({where:document.body,url:El(n),messageHandlersFilter:t.iframes.CROSS_ORIGIN_IFRAMES_FILTER,attributes:wl,dontclear:!0},r=>new Promise(async(i,s)=>{await r.restyle({setHideOnLeave:!1});let o=ee(n,"network-request-failed"),c=ae().setTimeout(()=>{s(o)},_l.get());function u(){ae().clearTimeout(c),i(r)}r.ping(u).then(u,()=>{s(o)})}))}var bl={location:"yes",resizable:"yes",statusbar:"yes",toolbar:"no"},Al=500,Sl=600,Pl="_blank",Rl="http://localhost",ln=class{constructor(e){this.window=e,this.associatedEvent=null}close(){if(this.window)try{this.window.close()}catch{}}};function kl(n,e,t,r=Al,i=Sl){let s=Math.max((window.screen.availHeight-i)/2,0).toString(),o=Math.max((window.screen.availWidth-r)/2,0).toString(),c="",u=Object.assign(Object.assign({},bl),{width:r.toString(),height:i.toString(),top:s,left:o}),g=x().toLowerCase();t&&(c=lo(g)?Pl:t),co(g)&&(e=e||Rl,u.scrollbars="yes");let y=Object.entries(u).reduce((_,[P,S])=>`${_}${P}=${S},`,"");if(ou(g)&&c!=="_self")return Ol(e||"",c),new ln(null);let v=window.open(e||"",c,y);w(v,n,"popup-blocked");try{v.focus()}catch{}return new ln(v)}function Ol(n,e){let t=document.createElement("a");t.href=n,t.target=e;let r=document.createEvent("MouseEvent");r.initMouseEvent("click",!0,!0,window,1,0,0,0,0,!1,!1,!1,!1,1,null),t.dispatchEvent(r)}var Cl="__/auth/handler",Nl="emulator/auth/handler",Dl=encodeURIComponent("fac");async function Ys(n,e,t,r,i,s){w(n.config.authDomain,n,"auth-domain-config-required"),w(n.config.apiKey,n,"invalid-api-key");let o={apiKey:n.config.apiKey,appName:n.name,authType:t,redirectUrl:r,v:we,eventId:i};if(e instanceof ze){e.setDefaultLanguage(n.languageCode),o.providerId=e.providerId||"",Is(e.getCustomParameters())||(o.customParameters=JSON.stringify(e.getCustomParameters()));for(let[y,v]of Object.entries(s||{}))o[y]=v}if(e instanceof Me){let y=e.getScopes().filter(v=>v!=="");y.length>0&&(o.scopes=y.join(","))}n.tenantId&&(o.tid=n.tenantId);let c=o;for(let y of Object.keys(c))c[y]===void 0&&delete c[y];let u=await n._getAppCheckToken(),g=u?`#${Dl}=${encodeURIComponent(u)}`:"";return`${Ll(n)}?${qe(c).slice(1)}${g}`}function Ll({config:n}){return n.emulator?Ur(n,Nl):`https://${n.authDomain}/${Cl}`}var _r="webStorageSupport",Dr=class{constructor(){this.eventManagers={},this.iframes={},this.originValidationPromises={},this._redirectPersistence=Ao,this._completeRedirectFn=Co,this._overrideRedirectResult=sl}async _openPopup(e,t,r,i){var s;fe((s=this.eventManagers[e._key()])===null||s===void 0?void 0:s.manager,"_initialize() not called before _openPopup()");let o=await Ys(e,t,r,yr(),i);return kl(e,o,Jr())}async _openRedirect(e,t,r,i){await this._originValidation(e);let s=await Ys(e,t,r,yr(),i);return ju(s),new Promise(()=>{})}_initialize(e){let t=e._key();if(this.eventManagers[t]){let{manager:i,promise:s}=this.eventManagers[t];return i?Promise.resolve(i):(fe(s,"If manager is not set, promise should be"),s)}let r=this.initAndGetManager(e);return this.eventManagers[t]={promise:r},r.catch(()=>{delete this.eventManagers[t]}),r}async initAndGetManager(e){let t=await Tl(e),r=new Nr(e);return t.register("authEvent",i=>(w(i?.authEvent,e,"invalid-auth-event"),{status:r.onEvent(i.authEvent)?"ACK":"ERROR"}),gapi.iframes.CROSS_ORIGIN_IFRAMES_FILTER),this.eventManagers[e._key()]={manager:r},this.iframes[e._key()]=t,r}_isIframeWebStorageSupported(e,t){this.iframes[e._key()].send(_r,{type:_r},i=>{var s;let o=(s=i?.[0])===null||s===void 0?void 0:s[_r];o!==void 0&&t(!!o),J(e,"internal-error")},gapi.iframes.CROSS_ORIGIN_IFRAMES_FILTER)}_originValidation(e){let t=e._key();return this.originValidationPromises[t]||(this.originValidationPromises[t]=hl(e)),this.originValidationPromises[t]}get _shouldInitProactively(){return go()||uo()||jr()}},ti=Dr,dn=class{constructor(e){this.factorId=e}_process(e,t,r){switch(t.type){case"enroll":return this._finalizeEnroll(e,t.credential,r);case"signin":return this._finalizeSignIn(e,t.credential);default:return se("unexpected MultiFactorSessionType")}}},Lr=class n extends dn{constructor(e){super("phone"),this.credential=e}static _fromCredential(e){return new n(e)}_finalizeEnroll(e,t,r){return Du(e,{idToken:t,displayName:r,phoneVerificationInfo:this.credential._makeVerificationRequest()})}_finalizeSignIn(e,t){return Ju(e,{mfaPendingCredential:t,phoneVerificationInfo:this.credential._makeVerificationRequest()})}},hn=class{constructor(){}static assertion(e){return Lr._fromCredential(e)}};hn.FACTOR_ID="phone";var fn=class{static assertionForEnrollment(e,t){return pn._fromSecret(e,t)}static assertionForSignIn(e,t){return pn._fromEnrollmentId(e,t)}static async generateSecret(e){var t;let r=e;w(typeof((t=r.user)===null||t===void 0?void 0:t.auth)<"u","internal-error");let i=await Lu(r.user.auth,{idToken:r.credential,totpEnrollmentInfo:{}});return mn._fromStartTotpMfaEnrollmentResponse(i,r.user.auth)}};fn.FACTOR_ID="totp";var pn=class n extends dn{constructor(e,t,r){super("totp"),this.otp=e,this.enrollmentId=t,this.secret=r}static _fromSecret(e,t){return new n(t,void 0,e)}static _fromEnrollmentId(e,t){return new n(t,e)}async _finalizeEnroll(e,t,r){return w(typeof this.secret<"u",e,"argument-error"),Vu(e,{idToken:t,displayName:r,totpVerificationInfo:this.secret._makeTotpVerificationInfo(this.otp)})}async _finalizeSignIn(e,t){w(this.enrollmentId!==void 0&&this.otp!==void 0,e,"argument-error");let r={verificationCode:this.otp};return Yu(e,{mfaPendingCredential:t,mfaEnrollmentId:this.enrollmentId,totpVerificationInfo:r})}},mn=class n{constructor(e,t,r,i,s,o,c){this.sessionInfo=o,this.auth=c,this.secretKey=e,this.hashingAlgorithm=t,this.codeLength=r,this.codeIntervalSeconds=i,this.enrollmentCompletionDeadline=s}static _fromStartTotpMfaEnrollmentResponse(e,t){return new n(e.totpSessionInfo.sharedSecretKey,e.totpSessionInfo.hashingAlgorithm,e.totpSessionInfo.verificationCodeLength,e.totpSessionInfo.periodSec,new Date(e.totpSessionInfo.finalizeEnrollmentTime).toUTCString(),e.totpSessionInfo.sessionInfo,t)}_makeTotpVerificationInfo(e){return{sessionInfo:this.sessionInfo,verificationCode:e}}generateQrCodeUrl(e,t){var r;let i=!1;return(Ut(e)||Ut(t))&&(i=!0),i&&(Ut(e)&&(e=((r=this.auth.currentUser)===null||r===void 0?void 0:r.email)||"unknownuser"),Ut(t)&&(t=this.auth.name)),`otpauth://totp/${t}:${e}?secret=${this.secretKey}&issuer=${t}&algorithm=${this.hashingAlgorithm}&digits=${this.codeLength}`}};function Ut(n){return typeof n>"u"||n?.length===0}var Qs="@firebase/auth",Xs="1.10.8";var Vr=class{constructor(e){this.auth=e,this.internalListeners=new Map}getUid(){var e;return this.assertAuthConfigured(),((e=this.auth.currentUser)===null||e===void 0?void 0:e.uid)||null}async getToken(e){return this.assertAuthConfigured(),await this.auth._initializationPromise,this.auth.currentUser?{accessToken:await this.auth.currentUser.getIdToken(e)}:null}addAuthTokenListener(e){if(this.assertAuthConfigured(),this.internalListeners.has(e))return;let t=this.auth.onIdTokenChanged(r=>{e(r?.stsTokenManager.accessToken||null)});this.internalListeners.set(e,t),this.updateProactiveRefresh()}removeAuthTokenListener(e){this.assertAuthConfigured();let t=this.internalListeners.get(e);t&&(this.internalListeners.delete(e),t(),this.updateProactiveRefresh())}assertAuthConfigured(){w(this.auth._initializationPromise,"dependent-sdk-initialized-before-auth")}updateProactiveRefresh(){this.internalListeners.size>0?this.auth._startProactiveRefresh():this.auth._stopProactiveRefresh()}};function Vl(n){switch(n){case"Node":return"node";case"ReactNative":return"rn";case"Worker":return"webworker";case"Cordova":return"cordova";case"WebExtension":return"web-extension";default:return}}function Ml(n){ve(new K("auth",(e,{options:t})=>{let r=e.getProvider("app").getImmediate(),i=e.getProvider("heartbeat"),s=e.getProvider("app-check-internal"),{apiKey:o,authDomain:c}=r.options;w(o&&!o.includes(":"),"invalid-api-key",{appName:r.name});let u={apiKey:o,authDomain:c,clientPlatform:n,apiHost:"identitytoolkit.googleapis.com",tokenApiHost:"securetoken.googleapis.com",apiScheme:"https",sdkClientVersion:_o(n)},g=new br(r,i,s,u);return mu(g,t),g},"PUBLIC").setInstantiationMode("EXPLICIT").setInstanceCreatedCallback((e,t,r)=>{e.getProvider("auth-internal").initialize()})),ve(new K("auth-internal",e=>{let t=Y(e.getProvider("auth").getImmediate());return(r=>new Vr(r))(t)},"PRIVATE").setInstantiationMode("EXPLICIT")),Z(Qs,Xs,Vl(n)),Z(Qs,Xs,"esm2017")}var xl=300,Hd=hs("authIdTokenMaxAge")||xl;function Ul(){var n,e;return(e=(n=document.getElementsByTagName("head"))===null||n===void 0?void 0:n[0])!==null&&e!==void 0?e:document}lu({loadJS(n){return new Promise((e,t)=>{let r=document.createElement("script");r.setAttribute("src",n),r.onload=e,r.onerror=i=>{let s=ee("internal-error");s.customData=i,t(s)},r.type="text/javascript",r.charset="UTF-8",Ul().appendChild(r)})},gapiScript:"https://apis.google.com/js/api.js",recaptchaV2Script:"https://www.google.com/recaptcha/api.js",recaptchaEnterpriseScript:"https://www.google.com/recaptcha/enterprise.js?render="});Ml("Browser");var Do=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{},Lo={};var ni,Fl;(function(){var n;function e(m,h){function a(){}a.prototype=h.prototype,m.D=h.prototype,m.prototype=new a,m.prototype.constructor=m,m.C=function(l,f,p){for(var d=Array(arguments.length-2),R=2;R<arguments.length;R++)d[R-2]=arguments[R];return h.prototype[f].apply(l,d)}}function t(){this.blockSize=-1}function r(){this.blockSize=-1,this.blockSize=64,this.g=Array(4),this.B=Array(this.blockSize),this.o=this.h=0,this.s()}e(r,t),r.prototype.s=function(){this.g[0]=1732584193,this.g[1]=4023233417,this.g[2]=2562383102,this.g[3]=271733878,this.o=this.h=0};function i(m,h,a){a||(a=0);var l=Array(16);if(typeof h=="string")for(var f=0;16>f;++f)l[f]=h.charCodeAt(a++)|h.charCodeAt(a++)<<8|h.charCodeAt(a++)<<16|h.charCodeAt(a++)<<24;else for(f=0;16>f;++f)l[f]=h[a++]|h[a++]<<8|h[a++]<<16|h[a++]<<24;h=m.g[0],a=m.g[1],f=m.g[2];var p=m.g[3],d=h+(p^a&(f^p))+l[0]+3614090360&4294967295;h=a+(d<<7&4294967295|d>>>25),d=p+(f^h&(a^f))+l[1]+3905402710&4294967295,p=h+(d<<12&4294967295|d>>>20),d=f+(a^p&(h^a))+l[2]+606105819&4294967295,f=p+(d<<17&4294967295|d>>>15),d=a+(h^f&(p^h))+l[3]+3250441966&4294967295,a=f+(d<<22&4294967295|d>>>10),d=h+(p^a&(f^p))+l[4]+4118548399&4294967295,h=a+(d<<7&4294967295|d>>>25),d=p+(f^h&(a^f))+l[5]+1200080426&4294967295,p=h+(d<<12&4294967295|d>>>20),d=f+(a^p&(h^a))+l[6]+2821735955&4294967295,f=p+(d<<17&4294967295|d>>>15),d=a+(h^f&(p^h))+l[7]+4249261313&4294967295,a=f+(d<<22&4294967295|d>>>10),d=h+(p^a&(f^p))+l[8]+1770035416&4294967295,h=a+(d<<7&4294967295|d>>>25),d=p+(f^h&(a^f))+l[9]+2336552879&4294967295,p=h+(d<<12&4294967295|d>>>20),d=f+(a^p&(h^a))+l[10]+4294925233&4294967295,f=p+(d<<17&4294967295|d>>>15),d=a+(h^f&(p^h))+l[11]+2304563134&4294967295,a=f+(d<<22&4294967295|d>>>10),d=h+(p^a&(f^p))+l[12]+1804603682&4294967295,h=a+(d<<7&4294967295|d>>>25),d=p+(f^h&(a^f))+l[13]+4254626195&4294967295,p=h+(d<<12&4294967295|d>>>20),d=f+(a^p&(h^a))+l[14]+2792965006&4294967295,f=p+(d<<17&4294967295|d>>>15),d=a+(h^f&(p^h))+l[15]+1236535329&4294967295,a=f+(d<<22&4294967295|d>>>10),d=h+(f^p&(a^f))+l[1]+4129170786&4294967295,h=a+(d<<5&4294967295|d>>>27),d=p+(a^f&(h^a))+l[6]+3225465664&4294967295,p=h+(d<<9&4294967295|d>>>23),d=f+(h^a&(p^h))+l[11]+643717713&4294967295,f=p+(d<<14&4294967295|d>>>18),d=a+(p^h&(f^p))+l[0]+3921069994&4294967295,a=f+(d<<20&4294967295|d>>>12),d=h+(f^p&(a^f))+l[5]+3593408605&4294967295,h=a+(d<<5&4294967295|d>>>27),d=p+(a^f&(h^a))+l[10]+38016083&4294967295,p=h+(d<<9&4294967295|d>>>23),d=f+(h^a&(p^h))+l[15]+3634488961&4294967295,f=p+(d<<14&4294967295|d>>>18),d=a+(p^h&(f^p))+l[4]+3889429448&4294967295,a=f+(d<<20&4294967295|d>>>12),d=h+(f^p&(a^f))+l[9]+568446438&4294967295,h=a+(d<<5&4294967295|d>>>27),d=p+(a^f&(h^a))+l[14]+3275163606&4294967295,p=h+(d<<9&4294967295|d>>>23),d=f+(h^a&(p^h))+l[3]+4107603335&4294967295,f=p+(d<<14&4294967295|d>>>18),d=a+(p^h&(f^p))+l[8]+1163531501&4294967295,a=f+(d<<20&4294967295|d>>>12),d=h+(f^p&(a^f))+l[13]+2850285829&4294967295,h=a+(d<<5&4294967295|d>>>27),d=p+(a^f&(h^a))+l[2]+4243563512&4294967295,p=h+(d<<9&4294967295|d>>>23),d=f+(h^a&(p^h))+l[7]+1735328473&4294967295,f=p+(d<<14&4294967295|d>>>18),d=a+(p^h&(f^p))+l[12]+2368359562&4294967295,a=f+(d<<20&4294967295|d>>>12),d=h+(a^f^p)+l[5]+4294588738&4294967295,h=a+(d<<4&4294967295|d>>>28),d=p+(h^a^f)+l[8]+2272392833&4294967295,p=h+(d<<11&4294967295|d>>>21),d=f+(p^h^a)+l[11]+1839030562&4294967295,f=p+(d<<16&4294967295|d>>>16),d=a+(f^p^h)+l[14]+4259657740&4294967295,a=f+(d<<23&4294967295|d>>>9),d=h+(a^f^p)+l[1]+2763975236&4294967295,h=a+(d<<4&4294967295|d>>>28),d=p+(h^a^f)+l[4]+1272893353&4294967295,p=h+(d<<11&4294967295|d>>>21),d=f+(p^h^a)+l[7]+4139469664&4294967295,f=p+(d<<16&4294967295|d>>>16),d=a+(f^p^h)+l[10]+3200236656&4294967295,a=f+(d<<23&4294967295|d>>>9),d=h+(a^f^p)+l[13]+681279174&4294967295,h=a+(d<<4&4294967295|d>>>28),d=p+(h^a^f)+l[0]+3936430074&4294967295,p=h+(d<<11&4294967295|d>>>21),d=f+(p^h^a)+l[3]+3572445317&4294967295,f=p+(d<<16&4294967295|d>>>16),d=a+(f^p^h)+l[6]+76029189&4294967295,a=f+(d<<23&4294967295|d>>>9),d=h+(a^f^p)+l[9]+3654602809&4294967295,h=a+(d<<4&4294967295|d>>>28),d=p+(h^a^f)+l[12]+3873151461&4294967295,p=h+(d<<11&4294967295|d>>>21),d=f+(p^h^a)+l[15]+530742520&4294967295,f=p+(d<<16&4294967295|d>>>16),d=a+(f^p^h)+l[2]+3299628645&4294967295,a=f+(d<<23&4294967295|d>>>9),d=h+(f^(a|~p))+l[0]+4096336452&4294967295,h=a+(d<<6&4294967295|d>>>26),d=p+(a^(h|~f))+l[7]+1126891415&4294967295,p=h+(d<<10&4294967295|d>>>22),d=f+(h^(p|~a))+l[14]+2878612391&4294967295,f=p+(d<<15&4294967295|d>>>17),d=a+(p^(f|~h))+l[5]+4237533241&4294967295,a=f+(d<<21&4294967295|d>>>11),d=h+(f^(a|~p))+l[12]+1700485571&4294967295,h=a+(d<<6&4294967295|d>>>26),d=p+(a^(h|~f))+l[3]+2399980690&4294967295,p=h+(d<<10&4294967295|d>>>22),d=f+(h^(p|~a))+l[10]+4293915773&4294967295,f=p+(d<<15&4294967295|d>>>17),d=a+(p^(f|~h))+l[1]+2240044497&4294967295,a=f+(d<<21&4294967295|d>>>11),d=h+(f^(a|~p))+l[8]+1873313359&4294967295,h=a+(d<<6&4294967295|d>>>26),d=p+(a^(h|~f))+l[15]+4264355552&4294967295,p=h+(d<<10&4294967295|d>>>22),d=f+(h^(p|~a))+l[6]+2734768916&4294967295,f=p+(d<<15&4294967295|d>>>17),d=a+(p^(f|~h))+l[13]+1309151649&4294967295,a=f+(d<<21&4294967295|d>>>11),d=h+(f^(a|~p))+l[4]+4149444226&4294967295,h=a+(d<<6&4294967295|d>>>26),d=p+(a^(h|~f))+l[11]+3174756917&4294967295,p=h+(d<<10&4294967295|d>>>22),d=f+(h^(p|~a))+l[2]+718787259&4294967295,f=p+(d<<15&4294967295|d>>>17),d=a+(p^(f|~h))+l[9]+3951481745&4294967295,m.g[0]=m.g[0]+h&4294967295,m.g[1]=m.g[1]+(f+(d<<21&4294967295|d>>>11))&4294967295,m.g[2]=m.g[2]+f&4294967295,m.g[3]=m.g[3]+p&4294967295}r.prototype.u=function(m,h){h===void 0&&(h=m.length);for(var a=h-this.blockSize,l=this.B,f=this.h,p=0;p<h;){if(f==0)for(;p<=a;)i(this,m,p),p+=this.blockSize;if(typeof m=="string"){for(;p<h;)if(l[f++]=m.charCodeAt(p++),f==this.blockSize){i(this,l),f=0;break}}else for(;p<h;)if(l[f++]=m[p++],f==this.blockSize){i(this,l),f=0;break}}this.h=f,this.o+=h},r.prototype.v=function(){var m=Array((56>this.h?this.blockSize:2*this.blockSize)-this.h);m[0]=128;for(var h=1;h<m.length-8;++h)m[h]=0;var a=8*this.o;for(h=m.length-8;h<m.length;++h)m[h]=a&255,a/=256;for(this.u(m),m=Array(16),h=a=0;4>h;++h)for(var l=0;32>l;l+=8)m[a++]=this.g[h]>>>l&255;return m};function s(m,h){var a=c;return Object.prototype.hasOwnProperty.call(a,m)?a[m]:a[m]=h(m)}function o(m,h){this.h=h;for(var a=[],l=!0,f=m.length-1;0<=f;f--){var p=m[f]|0;l&&p==h||(a[f]=p,l=!1)}this.g=a}var c={};function u(m){return-128<=m&&128>m?s(m,function(h){return new o([h|0],0>h?-1:0)}):new o([m|0],0>m?-1:0)}function g(m){if(isNaN(m)||!isFinite(m))return v;if(0>m)return b(g(-m));for(var h=[],a=1,l=0;m>=a;l++)h[l]=m/a|0,a*=4294967296;return new o(h,0)}function y(m,h){if(m.length==0)throw Error("number format error: empty string");if(h=h||10,2>h||36<h)throw Error("radix out of range: "+h);if(m.charAt(0)=="-")return b(y(m.substring(1),h));if(0<=m.indexOf("-"))throw Error('number format error: interior "-" character');for(var a=g(Math.pow(h,8)),l=v,f=0;f<m.length;f+=8){var p=Math.min(8,m.length-f),d=parseInt(m.substring(f,f+p),h);8>p?(p=g(Math.pow(h,p)),l=l.j(p).add(g(d))):(l=l.j(a),l=l.add(g(d)))}return l}var v=u(0),_=u(1),P=u(16777216);n=o.prototype,n.m=function(){if(k(this))return-b(this).m();for(var m=0,h=1,a=0;a<this.g.length;a++){var l=this.i(a);m+=(0<=l?l:4294967296+l)*h,h*=4294967296}return m},n.toString=function(m){if(m=m||10,2>m||36<m)throw Error("radix out of range: "+m);if(S(this))return"0";if(k(this))return"-"+b(this).toString(m);for(var h=g(Math.pow(m,6)),a=this,l="";;){var f=X(a,h).g;a=D(a,f.j(h));var p=((0<a.g.length?a.g[0]:a.h)>>>0).toString(m);if(a=f,S(a))return p+l;for(;6>p.length;)p="0"+p;l=p+l}},n.i=function(m){return 0>m?0:m<this.g.length?this.g[m]:this.h};function S(m){if(m.h!=0)return!1;for(var h=0;h<m.g.length;h++)if(m.g[h]!=0)return!1;return!0}function k(m){return m.h==-1}n.l=function(m){return m=D(this,m),k(m)?-1:S(m)?0:1};function b(m){for(var h=m.g.length,a=[],l=0;l<h;l++)a[l]=~m.g[l];return new o(a,~m.h).add(_)}n.abs=function(){return k(this)?b(this):this},n.add=function(m){for(var h=Math.max(this.g.length,m.g.length),a=[],l=0,f=0;f<=h;f++){var p=l+(this.i(f)&65535)+(m.i(f)&65535),d=(p>>>16)+(this.i(f)>>>16)+(m.i(f)>>>16);l=d>>>16,p&=65535,d&=65535,a[f]=d<<16|p}return new o(a,a[a.length-1]&-2147483648?-1:0)};function D(m,h){return m.add(b(h))}n.j=function(m){if(S(this)||S(m))return v;if(k(this))return k(m)?b(this).j(b(m)):b(b(this).j(m));if(k(m))return b(this.j(b(m)));if(0>this.l(P)&&0>m.l(P))return g(this.m()*m.m());for(var h=this.g.length+m.g.length,a=[],l=0;l<2*h;l++)a[l]=0;for(l=0;l<this.g.length;l++)for(var f=0;f<m.g.length;f++){var p=this.i(l)>>>16,d=this.i(l)&65535,R=m.i(f)>>>16,me=m.i(f)&65535;a[2*l+2*f]+=d*me,B(a,2*l+2*f),a[2*l+2*f+1]+=p*me,B(a,2*l+2*f+1),a[2*l+2*f+1]+=d*R,B(a,2*l+2*f+1),a[2*l+2*f+2]+=p*R,B(a,2*l+2*f+2)}for(l=0;l<h;l++)a[l]=a[2*l+1]<<16|a[2*l];for(l=h;l<2*h;l++)a[l]=0;return new o(a,0)};function B(m,h){for(;(m[h]&65535)!=m[h];)m[h+1]+=m[h]>>>16,m[h]&=65535,h++}function M(m,h){this.g=m,this.h=h}function X(m,h){if(S(h))throw Error("division by zero");if(S(m))return new M(v,v);if(k(m))return h=X(b(m),h),new M(b(h.g),b(h.h));if(k(h))return h=X(m,b(h)),new M(b(h.g),h.h);if(30<m.g.length){if(k(m)||k(h))throw Error("slowDivide_ only works with positive integers.");for(var a=_,l=h;0>=l.l(m);)a=re(a),l=re(l);var f=G(a,1),p=G(l,1);for(l=G(l,2),a=G(a,2);!S(l);){var d=p.add(l);0>=d.l(m)&&(f=f.add(a),p=d),l=G(l,1),a=G(a,1)}return h=D(m,f.j(h)),new M(f,h)}for(f=v;0<=m.l(h);){for(a=Math.max(1,Math.floor(m.m()/h.m())),l=Math.ceil(Math.log(a)/Math.LN2),l=48>=l?1:Math.pow(2,l-48),p=g(a),d=p.j(h);k(d)||0<d.l(m);)a-=l,p=g(a),d=p.j(h);S(p)&&(p=_),f=f.add(p),m=D(m,d)}return new M(f,m)}n.A=function(m){return X(this,m).h},n.and=function(m){for(var h=Math.max(this.g.length,m.g.length),a=[],l=0;l<h;l++)a[l]=this.i(l)&m.i(l);return new o(a,this.h&m.h)},n.or=function(m){for(var h=Math.max(this.g.length,m.g.length),a=[],l=0;l<h;l++)a[l]=this.i(l)|m.i(l);return new o(a,this.h|m.h)},n.xor=function(m){for(var h=Math.max(this.g.length,m.g.length),a=[],l=0;l<h;l++)a[l]=this.i(l)^m.i(l);return new o(a,this.h^m.h)};function re(m){for(var h=m.g.length+1,a=[],l=0;l<h;l++)a[l]=m.i(l)<<1|m.i(l-1)>>>31;return new o(a,m.h)}function G(m,h){var a=h>>5;h%=32;for(var l=m.g.length-a,f=[],p=0;p<l;p++)f[p]=0<h?m.i(p+a)>>>h|m.i(p+a+1)<<32-h:m.i(p+a);return new o(f,m.h)}r.prototype.digest=r.prototype.v,r.prototype.reset=r.prototype.s,r.prototype.update=r.prototype.u,Fl=Lo.Md5=r,o.prototype.add=o.prototype.add,o.prototype.multiply=o.prototype.j,o.prototype.modulo=o.prototype.A,o.prototype.compare=o.prototype.l,o.prototype.toNumber=o.prototype.m,o.prototype.toString=o.prototype.toString,o.prototype.getBits=o.prototype.i,o.fromNumber=g,o.fromString=y,ni=Lo.Integer=o}).apply(typeof Do<"u"?Do:typeof self<"u"?self:typeof window<"u"?window:{});var Vo="4.8.0";var F=class{constructor(e){this.uid=e}isAuthenticated(){return this.uid!=null}toKey(){return this.isAuthenticated()?"uid:"+this.uid:"anonymous-user"}isEqual(e){return e.uid===this.uid}};F.UNAUTHENTICATED=new F(null),F.GOOGLE_CREDENTIALS=new F("google-credentials-uid"),F.FIRST_PARTY=new F("first-party-uid"),F.MOCK_USER=new F("mock-user");var rt="11.10.0";var Ye=new _e("@firebase/firestore");function Ue(n,...e){if(Ye.logLevel<=A.DEBUG){let t=e.map(Ki);Ye.debug(`Firestore (${rt}): ${n}`,...t)}}function jn(n,...e){if(Ye.logLevel<=A.ERROR){let t=e.map(Ki);Ye.error(`Firestore (${rt}): ${n}`,...t)}}function Jo(n,...e){if(Ye.logLevel<=A.WARN){let t=e.map(Ki);Ye.warn(`Firestore (${rt}): ${n}`,...t)}}function Ki(n){if(typeof n=="string")return n;try{return(function(t){return JSON.stringify(t)})(n)}catch{return n}}function O(n,e,t){let r="Unexpected state";typeof e=="string"?r=e:t=e,Yo(n,r,t)}function Yo(n,e,t){let r=`FIRESTORE (${rt}) INTERNAL ASSERTION FAILED: ${e} (ID: ${n.toString(16)})`;if(t!==void 0)try{r+=" CONTEXT: "+JSON.stringify(t)}catch{r+=" CONTEXT: "+t}throw jn(r),new Error(r)}function z(n,e,t,r){let i="Unexpected state";typeof t=="string"?i=t:r=t,n||Yo(e,i,r)}function Qo(n,e){return n}var ai="ok",Ji="cancelled",Je="unknown",E="invalid-argument",Xo="deadline-exceeded",Zo="not-found",jl="already-exists",ea="permission-denied",Tn="unauthenticated",ta="resource-exhausted",Fe="failed-precondition",Yi="aborted",na="out-of-range",ra="unimplemented",ia="internal",sa="unavailable",ql="data-loss",I=class extends H{constructor(e,t){super(e,t),this.code=e,this.message=t,this.toString=()=>`${this.name}: [code=${this.code}]: ${this.message}`}};var Et=class{constructor(){this.promise=new Promise(((e,t)=>{this.resolve=e,this.reject=t}))}};var bn=class{constructor(e,t){this.user=t,this.type="OAuth",this.headers=new Map,this.headers.set("Authorization",`Bearer ${e}`)}},ci=class{getToken(){return Promise.resolve(null)}invalidateToken(){}start(e,t){e.enqueueRetryable((()=>t(F.UNAUTHENTICATED)))}shutdown(){}},ui=class{constructor(e){this.token=e,this.changeListener=null}getToken(){return Promise.resolve(this.token)}invalidateToken(){}start(e,t){this.changeListener=t,e.enqueueRetryable((()=>t(this.token.user)))}shutdown(){this.changeListener=null}},li=class{constructor(e){this.auth=null,e.onInit((t=>{this.auth=t}))}getToken(){return this.auth?this.auth.getToken().then((e=>e?(z(typeof e.accessToken=="string",42297,{t:e}),new bn(e.accessToken,new F(this.auth.getUid()))):null)):Promise.resolve(null)}invalidateToken(){}start(e,t){}shutdown(){}},di=class{constructor(e,t,r){this.i=e,this.o=t,this.u=r,this.type="FirstParty",this.user=F.FIRST_PARTY,this.l=new Map}h(){return this.u?this.u():null}get headers(){this.l.set("X-Goog-AuthUser",this.i);let e=this.h();return e&&this.l.set("Authorization",e),this.o&&this.l.set("X-Goog-Iam-Authorization-Token",this.o),this.l}},hi=class{constructor(e,t,r){this.i=e,this.o=t,this.u=r}getToken(){return Promise.resolve(new di(this.i,this.o,this.u))}start(e,t){e.enqueueRetryable((()=>t(F.FIRST_PARTY)))}shutdown(){}invalidateToken(){}},An=class{constructor(e){this.value=e,this.type="AppCheck",this.headers=new Map,e&&e.length>0&&this.headers.set("x-firebase-appcheck",this.value)}},fi=class{constructor(e,t){this.m=t,this.appCheck=null,this.T=null,U(e)&&e.settings.appCheckToken&&(this.T=e.settings.appCheckToken),t.onInit((r=>{this.appCheck=r}))}getToken(){return this.T?Promise.resolve(new An(this.T)):this.appCheck?this.appCheck.getToken().then((e=>e?(z(typeof e.token=="string",3470,{tokenResult:e}),new An(e.token)):null)):Promise.resolve(null)}invalidateToken(){}start(e,t){}shutdown(){}};var pi=class{constructor(e,t,r,i,s,o,c,u,g,y){this.databaseId=e,this.appId=t,this.persistenceKey=r,this.host=i,this.ssl=s,this.forceLongPolling=o,this.autoDetectLongPolling=c,this.longPollingOptions=u,this.useFetchStreams=g,this.isUsingEmulator=y}},mi="(default)",Sn=class n{constructor(e,t){this.projectId=e,this.database=t||mi}static empty(){return new n("","")}get isDefaultDatabase(){return this.database===mi}isEqual(e){return e instanceof n&&e.projectId===this.projectId&&e.database===this.database}};function Bl(n){let e=typeof self<"u"&&(self.crypto||self.msCrypto),t=new Uint8Array(n);if(e&&typeof e.getRandomValues=="function")e.getRandomValues(t);else for(let r=0;r<n;r++)t[r]=Math.floor(256*Math.random());return t}var gi=class{static newId(){let e="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",t=62*Math.floor(4.129032258064516),r="";for(;r.length<20;){let i=Bl(40);for(let s=0;s<i.length;++s)r.length<20&&i[s]<t&&(r+=e.charAt(i[s]%62))}return r}};function ne(n,e){return n<e?-1:n>e?1:0}function $l(n,e){let t=0;for(;t<n.length&&t<e.length;){let r=n.codePointAt(t),i=e.codePointAt(t);if(r!==i){if(r<128&&i<128)return ne(r,i);{let s=new TextEncoder,o=Wl(s.encode(Mo(n,t)),s.encode(Mo(e,t)));return o!==0?o:ne(r,i)}}t+=r>65535?2:1}return ne(n.length,e.length)}function Mo(n,e){return n.codePointAt(e)>65535?n.substring(e,e+2):n.substring(e,e+1)}function Wl(n,e){for(let t=0;t<n.length&&t<e.length;++t)if(n[t]!==e[t])return ne(n[t],e[t]);return ne(n.length,e.length)}function oa(n,e,t){return n.length===e.length&&n.every(((r,i)=>t(r,e[i])))}var xo="__name__",Pn=class n{constructor(e,t,r){t===void 0?t=0:t>e.length&&O(637,{offset:t,range:e.length}),r===void 0?r=e.length-t:r>e.length-t&&O(1746,{length:r,range:e.length-t}),this.segments=e,this.offset=t,this.len=r}get length(){return this.len}isEqual(e){return n.comparator(this,e)===0}child(e){let t=this.segments.slice(this.offset,this.limit());return e instanceof n?e.forEach((r=>{t.push(r)})):t.push(e),this.construct(t)}limit(){return this.offset+this.length}popFirst(e){return e=e===void 0?1:e,this.construct(this.segments,this.offset+e,this.length-e)}popLast(){return this.construct(this.segments,this.offset,this.length-1)}firstSegment(){return this.segments[this.offset]}lastSegment(){return this.get(this.length-1)}get(e){return this.segments[this.offset+e]}isEmpty(){return this.length===0}isPrefixOf(e){if(e.length<this.length)return!1;for(let t=0;t<this.length;t++)if(this.get(t)!==e.get(t))return!1;return!0}isImmediateParentOf(e){if(this.length+1!==e.length)return!1;for(let t=0;t<this.length;t++)if(this.get(t)!==e.get(t))return!1;return!0}forEach(e){for(let t=this.offset,r=this.limit();t<r;t++)e(this.segments[t])}toArray(){return this.segments.slice(this.offset,this.limit())}static comparator(e,t){let r=Math.min(e.length,t.length);for(let i=0;i<r;i++){let s=n.compareSegments(e.get(i),t.get(i));if(s!==0)return s}return ne(e.length,t.length)}static compareSegments(e,t){let r=n.isNumericId(e),i=n.isNumericId(t);return r&&!i?-1:!r&&i?1:r&&i?n.extractNumericId(e).compare(n.extractNumericId(t)):$l(e,t)}static isNumericId(e){return e.startsWith("__id")&&e.endsWith("__")}static extractNumericId(e){return ni.fromString(e.substring(4,e.length-2))}},j=class n extends Pn{construct(e,t,r){return new n(e,t,r)}canonicalString(){return this.toArray().join("/")}toString(){return this.canonicalString()}toUriEncodedString(){return this.toArray().map(encodeURIComponent).join("/")}static fromString(...e){let t=[];for(let r of e){if(r.indexOf("//")>=0)throw new I(E,`Invalid segment (${r}). Paths must not contain // in them.`);t.push(...r.split("/").filter((i=>i.length>0)))}return new n(t)}static emptyPath(){return new n([])}},Hl=/^[_a-zA-Z][_a-zA-Z0-9]*$/,je=class n extends Pn{construct(e,t,r){return new n(e,t,r)}static isValidIdentifier(e){return Hl.test(e)}canonicalString(){return this.toArray().map((e=>(e=e.replace(/\\/g,"\\\\").replace(/`/g,"\\`"),n.isValidIdentifier(e)||(e="`"+e+"`"),e))).join(".")}toString(){return this.canonicalString()}isKeyField(){return this.length===1&&this.get(0)===xo}static keyField(){return new n([xo])}static fromServerFormat(e){let t=[],r="",i=0,s=()=>{if(r.length===0)throw new I(E,`Invalid field path (${e}). Paths must not be empty, begin with '.', end with '.', or contain '..'`);t.push(r),r=""},o=!1;for(;i<e.length;){let c=e[i];if(c==="\\"){if(i+1===e.length)throw new I(E,"Path has trailing escape character: "+e);let u=e[i+1];if(u!=="\\"&&u!=="."&&u!=="`")throw new I(E,"Path has invalid escape sequence: "+e);r+=u,i+=2}else c==="`"?(o=!o,i++):c!=="."||o?(r+=c,i++):(s(),i++)}if(s(),o)throw new I(E,"Unterminated ` in path: "+e);return new n(t)}static emptyPath(){return new n([])}};var ue=class n{constructor(e){this.path=e}static fromPath(e){return new n(j.fromString(e))}static fromName(e){return new n(j.fromString(e).popFirst(5))}static empty(){return new n(j.emptyPath())}get collectionGroup(){return this.path.popLast().lastSegment()}hasCollectionId(e){return this.path.length>=2&&this.path.get(this.path.length-2)===e}getCollectionGroup(){return this.path.get(this.path.length-2)}getCollectionPath(){return this.path.popLast()}isEqual(e){return e!==null&&j.comparator(this.path,e.path)===0}toString(){return this.path.toString()}static comparator(e,t){return j.comparator(e.path,t.path)}static isDocumentKey(e){return e.length%2==0}static fromSegments(e){return new n(new j(e.slice()))}};function zl(n,e,t){if(!t)throw new I(E,`Function ${n}() cannot be called with an empty ${e}.`)}function Uo(n){if(!ue.isDocumentKey(n))throw new I(E,`Invalid document reference. Document references must have an even number of segments, but ${n} has ${n.length}.`)}function aa(n){return typeof n=="object"&&n!==null&&(Object.getPrototypeOf(n)===Object.prototype||Object.getPrototypeOf(n)===null)}function Qi(n){if(n===void 0)return"undefined";if(n===null)return"null";if(typeof n=="string")return n.length>20&&(n=`${n.substring(0,20)}...`),JSON.stringify(n);if(typeof n=="number"||typeof n=="boolean")return""+n;if(typeof n=="object"){if(n instanceof Array)return"an array";{let e=(function(r){return r.constructor?r.constructor.name:null})(n);return e?`a custom ${e} object`:"an object"}}return typeof n=="function"?"a function":O(12329,{type:typeof n})}function Rt(n,e){if("_delegate"in n&&(n=n._delegate),!(n instanceof e)){if(e.name===n.constructor.name)throw new I(E,"Type does not match the expected instance. Did you pass a reference from a different Firestore SDK?");{let t=Qi(n);throw new I(E,`Expected type '${e.name}', but it was: ${t}`)}}return n}function ca(n){let e={};return n.timeoutSeconds!==void 0&&(e.timeoutSeconds=n.timeoutSeconds),e}var In=null;function Gl(){return In===null?In=(function(){return 268435456+Math.round(2147483648*Math.random())})():In++,"0x"+In.toString(16)}function Kl(n){return n==null}function Rn(n){return n===0&&1/n==-1/0}var ri="RestConnection",Jl={BatchGetDocuments:"batchGet",Commit:"commit",RunQuery:"runQuery",RunAggregationQuery:"runAggregationQuery"},_i=class{get P(){return!1}constructor(e){this.databaseInfo=e,this.databaseId=e.databaseId;let t=e.ssl?"https":"http",r=encodeURIComponent(this.databaseId.projectId),i=encodeURIComponent(this.databaseId.database);this.A=t+"://"+e.host,this.R=`projects/${r}/databases/${i}`,this.V=this.databaseId.database===mi?`project_id=${r}`:`project_id=${r}&database_id=${i}`}I(e,t,r,i,s){let o=Gl(),c=this.p(e,t.toUriEncodedString());Ue(ri,`Sending RPC '${e}' ${o}:`,c,r);let u={"google-cloud-resource-prefix":this.R,"x-goog-request-params":this.V};this.v(u,i,s);let{host:g}=new URL(c),y=ke(g);return this.F(e,c,u,r,y).then((v=>(Ue(ri,`Received RPC '${e}' ${o}: `,v),v)),(v=>{throw Jo(ri,`RPC '${e}' ${o} failed with error: `,v,"url: ",c,"request:",r),v}))}D(e,t,r,i,s,o){return this.I(e,t,r,i,s)}v(e,t,r){e["X-Goog-Api-Client"]=(function(){return"gl-js/ fire/"+rt})(),e["Content-Type"]="text/plain",this.databaseInfo.appId&&(e["X-Firebase-GMPID"]=this.databaseInfo.appId),t&&t.headers.forEach(((i,s)=>e[s]=i)),r&&r.headers.forEach(((i,s)=>e[s]=i))}p(e,t){let r=Jl[e];return`${this.A}/v1/${t}:${r}`}terminate(){}};var Fo,T;function jo(n){if(n===void 0)return jn("RPC_ERROR","HTTP error has no status"),Je;switch(n){case 200:return ai;case 400:return Fe;case 401:return Tn;case 403:return ea;case 404:return Zo;case 409:return Yi;case 416:return na;case 429:return ta;case 499:return Ji;case 500:return Je;case 501:return ra;case 503:return sa;case 504:return Xo;default:return n>=200&&n<300?ai:n>=400&&n<500?Fe:n>=500&&n<600?ia:Je}}(T=Fo||(Fo={}))[T.OK=0]="OK",T[T.CANCELLED=1]="CANCELLED",T[T.UNKNOWN=2]="UNKNOWN",T[T.INVALID_ARGUMENT=3]="INVALID_ARGUMENT",T[T.DEADLINE_EXCEEDED=4]="DEADLINE_EXCEEDED",T[T.NOT_FOUND=5]="NOT_FOUND",T[T.ALREADY_EXISTS=6]="ALREADY_EXISTS",T[T.PERMISSION_DENIED=7]="PERMISSION_DENIED",T[T.UNAUTHENTICATED=16]="UNAUTHENTICATED",T[T.RESOURCE_EXHAUSTED=8]="RESOURCE_EXHAUSTED",T[T.FAILED_PRECONDITION=9]="FAILED_PRECONDITION",T[T.ABORTED=10]="ABORTED",T[T.OUT_OF_RANGE=11]="OUT_OF_RANGE",T[T.UNIMPLEMENTED=12]="UNIMPLEMENTED",T[T.INTERNAL=13]="INTERNAL",T[T.UNAVAILABLE=14]="UNAVAILABLE",T[T.DATA_LOSS=15]="DATA_LOSS";var yi=class extends _i{S(e,t){throw new Error("Not supported by FetchConnection")}async F(e,t,r,i,s){var o;let c=JSON.stringify(i),u;try{let g={method:"POST",headers:r,body:c};s&&(g.credentials="include"),u=await fetch(t,g)}catch(g){let y=g;throw new I(jo(y.status),"Request failed with error: "+y.statusText)}if(!u.ok){let g=await u.json();Array.isArray(g)&&(g=g[0]);let y=(o=g?.error)===null||o===void 0?void 0:o.message;throw new I(jo(u.status),`Request failed with error: ${y??u.statusText}`)}return u.json()}};function qo(n){let e=0;for(let t in n)Object.prototype.hasOwnProperty.call(n,t)&&e++;return e}function kt(n,e){for(let t in n)Object.prototype.hasOwnProperty.call(n,t)&&e(t,n[t])}var vi=class extends Error{constructor(){super(...arguments),this.name="Base64DecodeError"}};var Re=class n{constructor(e){this.binaryString=e}static fromBase64String(e){let t=(function(i){try{return atob(i)}catch(s){throw typeof DOMException<"u"&&s instanceof DOMException?new vi("Invalid base64 string: "+s):s}})(e);return new n(t)}static fromUint8Array(e){let t=(function(i){let s="";for(let o=0;o<i.length;++o)s+=String.fromCharCode(i[o]);return s})(e);return new n(t)}[Symbol.iterator](){let e=0;return{next:()=>e<this.binaryString.length?{value:this.binaryString.charCodeAt(e++),done:!1}:{value:void 0,done:!0}}}toBase64(){return(function(t){return btoa(t)})(this.binaryString)}toUint8Array(){return(function(t){let r=new Uint8Array(t.length);for(let i=0;i<t.length;i++)r[i]=t.charCodeAt(i);return r})(this.binaryString)}approximateByteSize(){return 2*this.binaryString.length}compareTo(e){return ne(this.binaryString,e.binaryString)}isEqual(e){return this.binaryString===e.binaryString}};Re.EMPTY_BYTE_STRING=new Re("");var Yl=new RegExp(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.(\d+))?Z$/);function Tt(n){if(z(!!n,39018),typeof n=="string"){let e=0,t=Yl.exec(n);if(z(!!t,46558,{timestamp:n}),t[1]){let i=t[1];i=(i+"000000000").substr(0,9),e=Number(i)}let r=new Date(n);return{seconds:Math.floor(r.getTime()/1e3),nanos:e}}return{seconds:$(n.seconds),nanos:$(n.nanos)}}function $(n){return typeof n=="number"?n:typeof n=="string"?Number(n):0}function wi(n){return typeof n=="string"?Re.fromBase64String(n):Re.fromUint8Array(n)}function Q(n,e){let t={typeString:n};return e&&(t.value=e),t}function Ot(n,e){if(!aa(n))throw new I(E,"JSON must be an object");let t;for(let r in e)if(e[r]){let i=e[r].typeString,s="value"in e[r]?{value:e[r].value}:void 0;if(!(r in n)){t=`JSON missing required field: '${r}'`;break}let o=n[r];if(i&&typeof o!==i){t=`JSON field '${r}' must be a ${i}.`;break}if(s!==void 0&&o!==s.value){t=`Expected '${r}' field to equal '${s.value}'`;break}}if(t)throw new I(E,t);return!0}var Bo=-62135596800,$o=1e6,W=class n{static now(){return n.fromMillis(Date.now())}static fromDate(e){return n.fromMillis(e.getTime())}static fromMillis(e){let t=Math.floor(e/1e3),r=Math.floor((e-1e3*t)*$o);return new n(t,r)}constructor(e,t){if(this.seconds=e,this.nanoseconds=t,t<0)throw new I(E,"Timestamp nanoseconds out of range: "+t);if(t>=1e9)throw new I(E,"Timestamp nanoseconds out of range: "+t);if(e<Bo)throw new I(E,"Timestamp seconds out of range: "+e);if(e>=253402300800)throw new I(E,"Timestamp seconds out of range: "+e)}toDate(){return new Date(this.toMillis())}toMillis(){return 1e3*this.seconds+this.nanoseconds/$o}_compareTo(e){return this.seconds===e.seconds?ne(this.nanoseconds,e.nanoseconds):ne(this.seconds,e.seconds)}isEqual(e){return e.seconds===this.seconds&&e.nanoseconds===this.nanoseconds}toString(){return"Timestamp(seconds="+this.seconds+", nanoseconds="+this.nanoseconds+")"}toJSON(){return{type:n._jsonSchemaVersion,seconds:this.seconds,nanoseconds:this.nanoseconds}}static fromJSON(e){if(Ot(e,n._jsonSchema))return new n(e.seconds,e.nanoseconds)}valueOf(){let e=this.seconds-Bo;return String(e).padStart(12,"0")+"."+String(this.nanoseconds).padStart(9,"0")}};W._jsonSchemaVersion="firestore/timestamp/1.0",W._jsonSchema={type:Q("string",W._jsonSchemaVersion),seconds:Q("number"),nanoseconds:Q("number")};function ua(n){var e,t;return((t=(((e=n?.mapValue)===null||e===void 0?void 0:e.fields)||{}).__type__)===null||t===void 0?void 0:t.stringValue)==="server_timestamp"}function la(n){let e=n.mapValue.fields.__previous_value__;return ua(e)?la(e):e}function Ii(n){let e=Tt(n.mapValue.fields.__local_write_time__.timestampValue);return new W(e.seconds,e.nanos)}var da="__type__",Ql="__max__";var ha="__vector__",fa="value";function Ei(n){return"nullValue"in n?0:"booleanValue"in n?1:"integerValue"in n||"doubleValue"in n?2:"timestampValue"in n?3:"stringValue"in n?5:"bytesValue"in n?6:"referenceValue"in n?7:"geoPointValue"in n?8:"arrayValue"in n?9:"mapValue"in n?ua(n)?4:(function(t){return(((t.mapValue||{}).fields||{}).__type__||{}).stringValue===Ql})(n)?9007199254740991:(function(t){var r,i;return((i=(((r=t?.mapValue)===null||r===void 0?void 0:r.fields)||{})[da])===null||i===void 0?void 0:i.stringValue)===ha})(n)?10:11:O(28295,{value:n})}function Ti(n,e){if(n===e)return!0;let t=Ei(n);if(t!==Ei(e))return!1;switch(t){case 0:case 9007199254740991:return!0;case 1:return n.booleanValue===e.booleanValue;case 4:return Ii(n).isEqual(Ii(e));case 3:return(function(i,s){if(typeof i.timestampValue=="string"&&typeof s.timestampValue=="string"&&i.timestampValue.length===s.timestampValue.length)return i.timestampValue===s.timestampValue;let o=Tt(i.timestampValue),c=Tt(s.timestampValue);return o.seconds===c.seconds&&o.nanos===c.nanos})(n,e);case 5:return n.stringValue===e.stringValue;case 6:return(function(i,s){return wi(i.bytesValue).isEqual(wi(s.bytesValue))})(n,e);case 7:return n.referenceValue===e.referenceValue;case 8:return(function(i,s){return $(i.geoPointValue.latitude)===$(s.geoPointValue.latitude)&&$(i.geoPointValue.longitude)===$(s.geoPointValue.longitude)})(n,e);case 2:return(function(i,s){if("integerValue"in i&&"integerValue"in s)return $(i.integerValue)===$(s.integerValue);if("doubleValue"in i&&"doubleValue"in s){let o=$(i.doubleValue),c=$(s.doubleValue);return o===c?Rn(o)===Rn(c):isNaN(o)&&isNaN(c)}return!1})(n,e);case 9:return oa(n.arrayValue.values||[],e.arrayValue.values||[],Ti);case 10:case 11:return(function(i,s){let o=i.mapValue.fields||{},c=s.mapValue.fields||{};if(qo(o)!==qo(c))return!1;for(let u in o)if(o.hasOwnProperty(u)&&(c[u]===void 0||!Ti(o[u],c[u])))return!1;return!0})(n,e);default:return O(52216,{left:n})}}function ii(n){return!!n&&"mapValue"in n}function wt(n){if(n.geoPointValue)return{geoPointValue:Object.assign({},n.geoPointValue)};if(n.timestampValue&&typeof n.timestampValue=="object")return{timestampValue:Object.assign({},n.timestampValue)};if(n.mapValue){let e={mapValue:{fields:{}}};return kt(n.mapValue.fields,((t,r)=>e.mapValue.fields[t]=wt(r))),e}if(n.arrayValue){let e={arrayValue:{values:[]}};for(let t=0;t<(n.arrayValue.values||[]).length;++t)e.arrayValue.values[t]=wt(n.arrayValue.values[t]);return e}return Object.assign({},n)}var V=class n{static fromTimestamp(e){return new n(e)}static min(){return new n(new W(0,0))}static max(){return new n(new W(253402300799,999999999))}constructor(e){this.timestamp=e}compareTo(e){return this.timestamp._compareTo(e.timestamp)}isEqual(e){return this.timestamp.isEqual(e.timestamp)}toMicroseconds(){return 1e6*this.timestamp.seconds+this.timestamp.nanoseconds/1e3}toString(){return"SnapshotVersion("+this.timestamp.toString()+")"}toTimestamp(){return this.timestamp}};var bi=class n{constructor(e,t){this.comparator=e,this.root=t||ce.EMPTY}insert(e,t){return new n(this.comparator,this.root.insert(e,t,this.comparator).copy(null,null,ce.BLACK,null,null))}remove(e){return new n(this.comparator,this.root.remove(e,this.comparator).copy(null,null,ce.BLACK,null,null))}get(e){let t=this.root;for(;!t.isEmpty();){let r=this.comparator(e,t.key);if(r===0)return t.value;r<0?t=t.left:r>0&&(t=t.right)}return null}indexOf(e){let t=0,r=this.root;for(;!r.isEmpty();){let i=this.comparator(e,r.key);if(i===0)return t+r.left.size;i<0?r=r.left:(t+=r.left.size+1,r=r.right)}return-1}isEmpty(){return this.root.isEmpty()}get size(){return this.root.size}minKey(){return this.root.minKey()}maxKey(){return this.root.maxKey()}inorderTraversal(e){return this.root.inorderTraversal(e)}forEach(e){this.inorderTraversal(((t,r)=>(e(t,r),!1)))}toString(){let e=[];return this.inorderTraversal(((t,r)=>(e.push(`${t}:${r}`),!1))),`{${e.join(", ")}}`}reverseTraversal(e){return this.root.reverseTraversal(e)}getIterator(){return new Ke(this.root,null,this.comparator,!1)}getIteratorFrom(e){return new Ke(this.root,e,this.comparator,!1)}getReverseIterator(){return new Ke(this.root,null,this.comparator,!0)}getReverseIteratorFrom(e){return new Ke(this.root,e,this.comparator,!0)}},Ke=class{constructor(e,t,r,i){this.isReverse=i,this.nodeStack=[];let s=1;for(;!e.isEmpty();)if(s=t?r(e.key,t):1,t&&i&&(s*=-1),s<0)e=this.isReverse?e.left:e.right;else{if(s===0){this.nodeStack.push(e);break}this.nodeStack.push(e),e=this.isReverse?e.right:e.left}}getNext(){let e=this.nodeStack.pop(),t={key:e.key,value:e.value};if(this.isReverse)for(e=e.left;!e.isEmpty();)this.nodeStack.push(e),e=e.right;else for(e=e.right;!e.isEmpty();)this.nodeStack.push(e),e=e.left;return t}hasNext(){return this.nodeStack.length>0}peek(){if(this.nodeStack.length===0)return null;let e=this.nodeStack[this.nodeStack.length-1];return{key:e.key,value:e.value}}},ce=class n{constructor(e,t,r,i,s){this.key=e,this.value=t,this.color=r??n.RED,this.left=i??n.EMPTY,this.right=s??n.EMPTY,this.size=this.left.size+1+this.right.size}copy(e,t,r,i,s){return new n(e??this.key,t??this.value,r??this.color,i??this.left,s??this.right)}isEmpty(){return!1}inorderTraversal(e){return this.left.inorderTraversal(e)||e(this.key,this.value)||this.right.inorderTraversal(e)}reverseTraversal(e){return this.right.reverseTraversal(e)||e(this.key,this.value)||this.left.reverseTraversal(e)}min(){return this.left.isEmpty()?this:this.left.min()}minKey(){return this.min().key}maxKey(){return this.right.isEmpty()?this.key:this.right.maxKey()}insert(e,t,r){let i=this,s=r(e,i.key);return i=s<0?i.copy(null,null,null,i.left.insert(e,t,r),null):s===0?i.copy(null,t,null,null,null):i.copy(null,null,null,null,i.right.insert(e,t,r)),i.fixUp()}removeMin(){if(this.left.isEmpty())return n.EMPTY;let e=this;return e.left.isRed()||e.left.left.isRed()||(e=e.moveRedLeft()),e=e.copy(null,null,null,e.left.removeMin(),null),e.fixUp()}remove(e,t){let r,i=this;if(t(e,i.key)<0)i.left.isEmpty()||i.left.isRed()||i.left.left.isRed()||(i=i.moveRedLeft()),i=i.copy(null,null,null,i.left.remove(e,t),null);else{if(i.left.isRed()&&(i=i.rotateRight()),i.right.isEmpty()||i.right.isRed()||i.right.left.isRed()||(i=i.moveRedRight()),t(e,i.key)===0){if(i.right.isEmpty())return n.EMPTY;r=i.right.min(),i=i.copy(r.key,r.value,null,null,i.right.removeMin())}i=i.copy(null,null,null,null,i.right.remove(e,t))}return i.fixUp()}isRed(){return this.color}fixUp(){let e=this;return e.right.isRed()&&!e.left.isRed()&&(e=e.rotateLeft()),e.left.isRed()&&e.left.left.isRed()&&(e=e.rotateRight()),e.left.isRed()&&e.right.isRed()&&(e=e.colorFlip()),e}moveRedLeft(){let e=this.colorFlip();return e.right.left.isRed()&&(e=e.copy(null,null,null,null,e.right.rotateRight()),e=e.rotateLeft(),e=e.colorFlip()),e}moveRedRight(){let e=this.colorFlip();return e.left.left.isRed()&&(e=e.rotateRight(),e=e.colorFlip()),e}rotateLeft(){let e=this.copy(null,null,n.RED,null,this.right.left);return this.right.copy(null,null,this.color,e,null)}rotateRight(){let e=this.copy(null,null,n.RED,this.left.right,null);return this.left.copy(null,null,this.color,null,e)}colorFlip(){let e=this.left.copy(null,null,!this.left.color,null,null),t=this.right.copy(null,null,!this.right.color,null,null);return this.copy(null,null,!this.color,e,t)}checkMaxDepth(){let e=this.check();return Math.pow(2,e)<=this.size+1}check(){if(this.isRed()&&this.left.isRed())throw O(43730,{key:this.key,value:this.value});if(this.right.isRed())throw O(14113,{key:this.key,value:this.value});let e=this.left.check();if(e!==this.right.check())throw O(27949);return e+(this.isRed()?0:1)}};ce.EMPTY=null,ce.RED=!0,ce.BLACK=!1;ce.EMPTY=new class{constructor(){this.size=0}get key(){throw O(57766)}get value(){throw O(16141)}get color(){throw O(16727)}get left(){throw O(29726)}get right(){throw O(36894)}copy(e,t,r,i,s){return this}insert(e,t,r){return new ce(e,t)}remove(e,t){return this}isEmpty(){return!0}inorderTraversal(e){return!1}reverseTraversal(e){return!1}minKey(){return null}maxKey(){return null}isRed(){return!1}checkMaxDepth(){return!0}check(){return 0}};var Ai=class n{constructor(e){this.comparator=e,this.data=new bi(this.comparator)}has(e){return this.data.get(e)!==null}first(){return this.data.minKey()}last(){return this.data.maxKey()}get size(){return this.data.size}indexOf(e){return this.data.indexOf(e)}forEach(e){this.data.inorderTraversal(((t,r)=>(e(t),!1)))}forEachInRange(e,t){let r=this.data.getIteratorFrom(e[0]);for(;r.hasNext();){let i=r.getNext();if(this.comparator(i.key,e[1])>=0)return;t(i.key)}}forEachWhile(e,t){let r;for(r=t!==void 0?this.data.getIteratorFrom(t):this.data.getIterator();r.hasNext();)if(!e(r.getNext().key))return}firstAfterOrEqual(e){let t=this.data.getIteratorFrom(e);return t.hasNext()?t.getNext().key:null}getIterator(){return new kn(this.data.getIterator())}getIteratorFrom(e){return new kn(this.data.getIteratorFrom(e))}add(e){return this.copy(this.data.remove(e).insert(e,!0))}delete(e){return this.has(e)?this.copy(this.data.remove(e)):this}isEmpty(){return this.data.isEmpty()}unionWith(e){let t=this;return t.size<e.size&&(t=e,e=this),e.forEach((r=>{t=t.add(r)})),t}isEqual(e){if(!(e instanceof n)||this.size!==e.size)return!1;let t=this.data.getIterator(),r=e.data.getIterator();for(;t.hasNext();){let i=t.getNext().key,s=r.getNext().key;if(this.comparator(i,s)!==0)return!1}return!0}toArray(){let e=[];return this.forEach((t=>{e.push(t)})),e}toString(){let e=[];return this.forEach((t=>e.push(t))),"SortedSet("+e.toString()+")"}copy(e){let t=new n(this.comparator);return t.data=e,t}},kn=class{constructor(e){this.iter=e}getNext(){return this.iter.getNext().key}hasNext(){return this.iter.hasNext()}};var Qe=class n{constructor(e){this.fields=e,e.sort(je.comparator)}static empty(){return new n([])}unionWith(e){let t=new Ai(je.comparator);for(let r of this.fields)t=t.add(r);for(let r of e)t=t.add(r);return new n(t.toArray())}covers(e){for(let t of this.fields)if(t.isPrefixOf(e))return!0;return!1}isEqual(e){return oa(this.fields,e.fields,((t,r)=>t.isEqual(r)))}};var te=class n{constructor(e){this.value=e}static empty(){return new n({mapValue:{}})}field(e){if(e.isEmpty())return this.value;{let t=this.value;for(let r=0;r<e.length-1;++r)if(t=(t.mapValue.fields||{})[e.get(r)],!ii(t))return null;return t=(t.mapValue.fields||{})[e.lastSegment()],t||null}}set(e,t){this.getFieldsMap(e.popLast())[e.lastSegment()]=wt(t)}setAll(e){let t=je.emptyPath(),r={},i=[];e.forEach(((o,c)=>{if(!t.isImmediateParentOf(c)){let u=this.getFieldsMap(t);this.applyChanges(u,r,i),r={},i=[],t=c.popLast()}o?r[c.lastSegment()]=wt(o):i.push(c.lastSegment())}));let s=this.getFieldsMap(t);this.applyChanges(s,r,i)}delete(e){let t=this.field(e.popLast());ii(t)&&t.mapValue.fields&&delete t.mapValue.fields[e.lastSegment()]}isEqual(e){return Ti(this.value,e.value)}getFieldsMap(e){let t=this.value;t.mapValue.fields||(t.mapValue={fields:{}});for(let r=0;r<e.length;++r){let i=t.mapValue.fields[e.get(r)];ii(i)&&i.mapValue.fields||(i={mapValue:{fields:{}}},t.mapValue.fields[e.get(r)]=i),t=i}return t.mapValue.fields}applyChanges(e,t,r){kt(t,((i,s)=>e[i]=s));for(let i of r)delete e[i]}clone(){return new n(wt(this.value))}};var On=class n{constructor(e,t,r,i,s,o,c){this.key=e,this.documentType=t,this.version=r,this.readTime=i,this.createTime=s,this.data=o,this.documentState=c}static newInvalidDocument(e){return new n(e,0,V.min(),V.min(),V.min(),te.empty(),0)}static newFoundDocument(e,t,r,i){return new n(e,1,t,V.min(),r,i,0)}static newNoDocument(e,t){return new n(e,2,t,V.min(),V.min(),te.empty(),0)}static newUnknownDocument(e,t){return new n(e,3,t,V.min(),V.min(),te.empty(),2)}convertToFoundDocument(e,t){return!this.createTime.isEqual(V.min())||this.documentType!==2&&this.documentType!==0||(this.createTime=e),this.version=e,this.documentType=1,this.data=t,this.documentState=0,this}convertToNoDocument(e){return this.version=e,this.documentType=2,this.data=te.empty(),this.documentState=0,this}convertToUnknownDocument(e){return this.version=e,this.documentType=3,this.data=te.empty(),this.documentState=2,this}setHasCommittedMutations(){return this.documentState=2,this}setHasLocalMutations(){return this.documentState=1,this.version=V.min(),this}setReadTime(e){return this.readTime=e,this}get hasLocalMutations(){return this.documentState===1}get hasCommittedMutations(){return this.documentState===2}get hasPendingWrites(){return this.hasLocalMutations||this.hasCommittedMutations}isValidDocument(){return this.documentType!==0}isFoundDocument(){return this.documentType===1}isNoDocument(){return this.documentType===2}isUnknownDocument(){return this.documentType===3}isEqual(e){return e instanceof n&&this.key.isEqual(e.key)&&this.version.isEqual(e.version)&&this.documentType===e.documentType&&this.documentState===e.documentState&&this.data.isEqual(e.data)}mutableCopy(){return new n(this.key,this.documentType,this.version,this.readTime,this.createTime,this.data.clone(),this.documentState)}toString(){return`Document(${this.key}, ${this.version}, ${JSON.stringify(this.data.value)}, {createTime: ${this.createTime}}), {documentType: ${this.documentType}}), {documentState: ${this.documentState}})`}};var Si=class{constructor(e,t=null,r=[],i=[],s=null,o="F",c=null,u=null){this.path=e,this.collectionGroup=t,this.explicitOrderBy=r,this.filters=i,this.limit=s,this.limitType=o,this.startAt=c,this.endAt=u,this.q=null,this.B=null,this.$=null,this.startAt,this.endAt}};function pa(n,e){if(n.useProto3Json){if(isNaN(e))return{doubleValue:"NaN"};if(e===1/0)return{doubleValue:"Infinity"};if(e===-1/0)return{doubleValue:"-Infinity"}}return{doubleValue:Rn(e)?"-0":e}}function Xl(n,e){return(function(r){return typeof r=="number"&&Number.isInteger(r)&&!Rn(r)&&r<=Number.MAX_SAFE_INTEGER&&r>=Number.MIN_SAFE_INTEGER})(e)?(function(r){return{integerValue:""+r}})(e):pa(n,e)}var Xe=class{constructor(){this._=void 0}},Pi=class extends Xe{},Ri=class extends Xe{constructor(e){super(),this.elements=e}},ki=class extends Xe{constructor(e){super(),this.elements=e}},Oi=class extends Xe{constructor(e,t){super(),this.serializer=e,this.k=t}};var pe=class n{constructor(e,t){this.updateTime=e,this.exists=t}static none(){return new n}static exists(e){return new n(void 0,e)}static updateTime(e){return new n(e)}get isNone(){return this.updateTime===void 0&&this.exists===void 0}isEqual(e){return this.exists===e.exists&&(this.updateTime?!!e.updateTime&&this.updateTime.isEqual(e.updateTime):!e.updateTime)}},Ze=class{},Cn=class extends Ze{constructor(e,t,r,i=[]){super(),this.key=e,this.value=t,this.precondition=r,this.fieldTransforms=i,this.type=0}getFieldMask(){return null}},bt=class extends Ze{constructor(e,t,r,i,s=[]){super(),this.key=e,this.data=t,this.fieldMask=r,this.precondition=i,this.fieldTransforms=s,this.type=1}getFieldMask(){return this.fieldMask}},At=class extends Ze{constructor(e,t){super(),this.key=e,this.precondition=t,this.type=2,this.fieldTransforms=[]}getFieldMask(){return null}},Nn=class extends Ze{constructor(e,t){super(),this.key=e,this.precondition=t,this.type=3,this.fieldTransforms=[]}getFieldMask(){return null}};var Ci=class{constructor(e,t){this.databaseId=e,this.useProto3Json=t}};function Ni(n,e){return n.useProto3Json?`${new Date(1e3*e.seconds).toISOString().replace(/\.\d*/,"").replace("Z","")}.${("000000000"+e.nanoseconds).slice(-9)}Z`:{seconds:""+e.seconds,nanos:e.nanoseconds}}function Zl(n,e){return n.useProto3Json?e.toBase64():e.toUint8Array()}function ed(n,e){return Ni(n,e.toTimestamp())}function si(n){return z(!!n,49232),V.fromTimestamp((function(t){let r=Tt(t);return new W(r.seconds,r.nanos)})(n))}function ma(n,e){return Di(n,e).canonicalString()}function Di(n,e){let t=(function(i){return new j(["projects",i.projectId,"databases",i.database])})(n).child("documents");return e===void 0?t:t.child(e)}function Dn(n,e){return ma(n.databaseId,e.path)}function Wo(n,e){let t=(function(i){let s=j.fromString(i);return z(ga(s),10190,{key:s.toString()}),s})(e);if(t.get(1)!==n.databaseId.projectId)throw new I(E,"Tried to deserialize key from different project: "+t.get(1)+" vs "+n.databaseId.projectId);if(t.get(3)!==n.databaseId.database)throw new I(E,"Tried to deserialize key from different database: "+t.get(3)+" vs "+n.databaseId.database);return new ue((function(i){return z(i.length>4&&i.get(4)==="documents",29091,{key:i.toString()}),i.popFirst(5)})(t))}function Ho(n,e,t){return{name:Dn(n,e),fields:t.value.mapValue.fields}}function td(n,e){return"found"in e?(function(r,i){z(!!i.found,43571),i.found.name,i.found.updateTime;let s=Wo(r,i.found.name),o=si(i.found.updateTime),c=i.found.createTime?si(i.found.createTime):V.min(),u=new te({mapValue:{fields:i.found.fields}});return On.newFoundDocument(s,o,c,u)})(n,e):"missing"in e?(function(r,i){z(!!i.missing,3894),z(!!i.readTime,22933);let s=Wo(r,i.missing),o=si(i.readTime);return On.newNoDocument(s,o)})(n,e):O(7234,{result:e})}function nd(n,e){let t;if(e instanceof Cn)t={update:Ho(n,e.key,e.value)};else if(e instanceof At)t={delete:Dn(n,e.key)};else if(e instanceof bt)t={update:Ho(n,e.key,e.data),updateMask:rd(e.fieldMask)};else{if(!(e instanceof Nn))return O(16599,{L:e.type});t={verify:Dn(n,e.key)}}return e.fieldTransforms.length>0&&(t.updateTransforms=e.fieldTransforms.map((r=>(function(s,o){let c=o.transform;if(c instanceof Pi)return{fieldPath:o.field.canonicalString(),setToServerValue:"REQUEST_TIME"};if(c instanceof Ri)return{fieldPath:o.field.canonicalString(),appendMissingElements:{values:c.elements}};if(c instanceof ki)return{fieldPath:o.field.canonicalString(),removeAllFromArray:{values:c.elements}};if(c instanceof Oi)return{fieldPath:o.field.canonicalString(),increment:c.k};throw O(20930,{transform:o.transform})})(0,r)))),e.precondition.isNone||(t.currentDocument=(function(i,s){return s.updateTime!==void 0?{updateTime:ed(i,s.updateTime)}:s.exists!==void 0?{exists:s.exists}:O(27497)})(n,e.precondition)),t}function rd(n){let e=[];return n.fields.forEach((t=>e.push(t.canonicalString()))),{fieldPaths:e}}function ga(n){return n.length>=4&&n.get(0)==="projects"&&n.get(2)==="databases"}function Xi(n){return new Ci(n,!0)}var Ln=class{constructor(e,t,r=1e3,i=1.5,s=6e4){this.U=e,this.timerId=t,this.j=r,this.W=i,this.K=s,this.G=0,this.J=null,this.H=Date.now(),this.reset()}reset(){this.G=0}Y(){this.G=this.K}Z(e){this.cancel();let t=Math.floor(this.G+this.X()),r=Math.max(0,Date.now()-this.H),i=Math.max(0,t-r);i>0&&Ue("ExponentialBackoff",`Backing off for ${i} ms (base delay: ${this.G} ms, delay with jitter: ${t} ms, last attempt: ${r} ms ago)`),this.J=this.U.enqueueAfterDelay(this.timerId,i,(()=>(this.H=Date.now(),e()))),this.G*=this.W,this.G<this.j&&(this.G=this.j),this.G>this.K&&(this.G=this.K)}tt(){this.J!==null&&(this.J.skipDelay(),this.J=null)}cancel(){this.J!==null&&(this.J.cancel(),this.J=null)}X(){return(Math.random()-.5)*this.G}};var Li=class{},Vi=class extends Li{constructor(e,t,r,i){super(),this.authCredentials=e,this.appCheckCredentials=t,this.connection=r,this.serializer=i,this.et=!1}rt(){if(this.et)throw new I(Fe,"The client has already been terminated.")}I(e,t,r,i){return this.rt(),Promise.all([this.authCredentials.getToken(),this.appCheckCredentials.getToken()]).then((([s,o])=>this.connection.I(e,Di(t,r),i,s,o))).catch((s=>{throw s.name==="FirebaseError"?(s.code===Tn&&(this.authCredentials.invalidateToken(),this.appCheckCredentials.invalidateToken()),s):new I(Je,s.toString())}))}D(e,t,r,i,s){return this.rt(),Promise.all([this.authCredentials.getToken(),this.appCheckCredentials.getToken()]).then((([o,c])=>this.connection.D(e,Di(t,r),i,o,c,s))).catch((o=>{throw o.name==="FirebaseError"?(o.code===Tn&&(this.authCredentials.invalidateToken(),this.appCheckCredentials.invalidateToken()),o):new I(Je,o.toString())}))}terminate(){this.et=!0,this.connection.terminate()}};async function Zi(n,e){let t=Qo(n),r={writes:e.map((i=>nd(t.serializer,i)))};await t.I("Commit",t.serializer.databaseId,j.emptyPath(),r)}async function _a(n,e){let t=Qo(n),r={documents:e.map((c=>Dn(t.serializer,c)))},i=await t.D("BatchGetDocuments",t.serializer.databaseId,j.emptyPath(),r,e.length),s=new Map;i.forEach((c=>{let u=td(t.serializer,c);s.set(u.key.toString(),u)}));let o=[];return e.forEach((c=>{let u=s.get(c.toString());z(!!u,55234,{key:c}),o.push(u)})),o}var ya="ComponentProvider",It=new Map;function qn(n){if(n._terminated)throw new I(Fe,"The client has already been terminated.");if(!It.has(n)){Ue(ya,"Initializing Datastore");let e=(function(s){return new yi(s)})((function(s,o,c,u){return new pi(s,o,c,u.host,u.ssl,u.experimentalForceLongPolling,u.experimentalAutoDetectLongPolling,ca(u.experimentalLongPollingOptions),u.useFetchStreams,u.isUsingEmulator)})(n._databaseId,n.app.options.appId||"",n._persistenceKey,n._freezeSettings())),t=Xi(n._databaseId),r=(function(s,o,c,u){return new Vi(s,o,c,u)})(n._authCredentials,n._appCheckCredentials,e,t);It.set(n,r)}return It.get(n)}var id=1048576,va="firestore.googleapis.com",zo=!0;var Vn=class{constructor(e){var t,r;if(e.host===void 0){if(e.ssl!==void 0)throw new I(E,"Can't provide ssl option if host option is not set");this.host=va,this.ssl=zo}else this.host=e.host,this.ssl=(t=e.ssl)!==null&&t!==void 0?t:zo;if(this.isUsingEmulator=e.emulatorOptions!==void 0,this.credentials=e.credentials,this.ignoreUndefinedProperties=!!e.ignoreUndefinedProperties,this.localCache=e.localCache,e.cacheSizeBytes===void 0)this.cacheSizeBytes=41943040;else{if(e.cacheSizeBytes!==-1&&e.cacheSizeBytes<id)throw new I(E,"cacheSizeBytes must be at least 1048576");this.cacheSizeBytes=e.cacheSizeBytes}(function(s,o,c,u){if(o===!0&&u===!0)throw new I(E,`${s} and ${c} cannot be used together.`)})("experimentalForceLongPolling",e.experimentalForceLongPolling,"experimentalAutoDetectLongPolling",e.experimentalAutoDetectLongPolling),this.experimentalForceLongPolling=!!e.experimentalForceLongPolling,this.experimentalForceLongPolling?this.experimentalAutoDetectLongPolling=!1:e.experimentalAutoDetectLongPolling===void 0?this.experimentalAutoDetectLongPolling=!0:this.experimentalAutoDetectLongPolling=!!e.experimentalAutoDetectLongPolling,this.experimentalLongPollingOptions=ca((r=e.experimentalLongPollingOptions)!==null&&r!==void 0?r:{}),(function(s){if(s.timeoutSeconds!==void 0){if(isNaN(s.timeoutSeconds))throw new I(E,`invalid long polling timeout: ${s.timeoutSeconds} (must not be NaN)`);if(s.timeoutSeconds<5)throw new I(E,`invalid long polling timeout: ${s.timeoutSeconds} (minimum allowed value is 5)`);if(s.timeoutSeconds>30)throw new I(E,`invalid long polling timeout: ${s.timeoutSeconds} (maximum allowed value is 30)`)}})(this.experimentalLongPollingOptions),this.useFetchStreams=!!e.useFetchStreams}isEqual(e){return this.host===e.host&&this.ssl===e.ssl&&this.credentials===e.credentials&&this.cacheSizeBytes===e.cacheSizeBytes&&this.experimentalForceLongPolling===e.experimentalForceLongPolling&&this.experimentalAutoDetectLongPolling===e.experimentalAutoDetectLongPolling&&(function(r,i){return r.timeoutSeconds===i.timeoutSeconds})(this.experimentalLongPollingOptions,e.experimentalLongPollingOptions)&&this.ignoreUndefinedProperties===e.ignoreUndefinedProperties&&this.useFetchStreams===e.useFetchStreams}},et=class{constructor(e,t,r,i){this._authCredentials=e,this._appCheckCredentials=t,this._databaseId=r,this._app=i,this.type="firestore-lite",this._persistenceKey="(lite)",this._settings=new Vn({}),this._settingsFrozen=!1,this._emulatorOptions={},this._terminateTask="notTerminated"}get app(){if(!this._app)throw new I(Fe,"Firestore was not initialized using the Firebase SDK. 'app' is not available");return this._app}get _initialized(){return this._settingsFrozen}get _terminated(){return this._terminateTask!=="notTerminated"}_setSettings(e){if(this._settingsFrozen)throw new I(Fe,"Firestore has already been started and its settings can no longer be changed. You can only modify settings before calling any other methods on a Firestore object.");this._settings=new Vn(e),this._emulatorOptions=e.emulatorOptions||{},e.credentials!==void 0&&(this._authCredentials=(function(r){if(!r)return new ci;switch(r.type){case"firstParty":return new hi(r.sessionIndex||"0",r.iamToken||null,r.authTokenFactory||null);case"provider":return r.client;default:throw new I(E,"makeAuthCredentialsProvider failed due to invalid credential type")}})(e.credentials))}_getSettings(){return this._settings}_getEmulatorOptions(){return this._emulatorOptions}_freezeSettings(){return this._settingsFrozen=!0,this._settings}_delete(){return this._terminateTask==="notTerminated"&&(this._terminateTask=this._terminate()),this._terminateTask}async _restart(){this._terminateTask==="notTerminated"?await this._terminate():this._terminateTask="notTerminated"}toJSON(){return{app:this._app,databaseId:this._databaseId,settings:this._settings}}_terminate(){return(function(t){let r=It.get(t);r&&(Ue(ya,"Removing Datastore"),It.delete(t),r.terminate())})(this),Promise.resolve()}};function wa(n,e){let t=typeof n=="object"?n:hr(),r=typeof n=="string"?n:e||"(default)",i=Mt(t,"firestore/lite").getImmediate({identifier:r});if(!i._initialized){let s=ds("firestore");s&&sd(i,...s)}return i}function sd(n,e,t,r={}){var i;n=Rt(n,et);let s=ke(e),o=n._getSettings(),c=Object.assign(Object.assign({},o),{emulatorOptions:n._getEmulatorOptions()}),u=`${e}:${t}`;s&&(Jn(`https://${u}`),Yn("Firestore",!0)),o.host!==va&&o.host!==u&&Jo("Host has been set in both settings() and connectFirestoreEmulator(), emulator host will be used.");let g=Object.assign(Object.assign({},o),{host:u,ssl:s,emulatorOptions:r});if(!ge(g,c)&&(n._setSettings(g),r.mockUserToken)){let y,v;if(typeof r.mockUserToken=="string")y=r.mockUserToken,v=F.MOCK_USER;else{y=fs(r.mockUserToken,(i=n._app)===null||i===void 0?void 0:i.options.projectId);let _=r.mockUserToken.sub||r.mockUserToken.user_id;if(!_)throw new I(E,"mockUserToken must contain 'sub' or 'user_id' field!");v=new F(_)}n._authCredentials=new ui(new bn(y,v))}}var Mi=class n{constructor(e,t,r){this.converter=t,this._query=r,this.type="query",this.firestore=e}withConverter(e){return new n(this.firestore,e,this._query)}},q=class n{constructor(e,t,r){this.converter=t,this._key=r,this.type="document",this.firestore=e}get _path(){return this._key.path}get id(){return this._key.path.lastSegment()}get path(){return this._key.path.canonicalString()}get parent(){return new St(this.firestore,this.converter,this._key.path.popLast())}withConverter(e){return new n(this.firestore,e,this._key)}toJSON(){return{type:n._jsonSchemaVersion,referencePath:this._key.toString()}}static fromJSON(e,t,r){if(Ot(t,n._jsonSchema))return new n(e,r||null,new ue(j.fromString(t.referencePath)))}};q._jsonSchemaVersion="firestore/documentReference/1.0",q._jsonSchema={type:Q("string",q._jsonSchemaVersion),referencePath:Q("string")};var St=class n extends Mi{constructor(e,t,r){super(e,t,(function(s){return new Si(s)})(r)),this._path=r,this.type="collection"}get id(){return this._query.path.lastSegment()}get path(){return this._query.path.canonicalString()}get parent(){let e=this._path.popLast();return e.isEmpty()?null:new q(this.firestore,null,new ue(e))}withConverter(e){return new n(this.firestore,e,this._path)}};function Ia(n,e,...t){if(n=C(n),arguments.length===1&&(e=gi.newId()),zl("doc","path",e),n instanceof et){let r=j.fromString(e,...t);return Uo(r),new q(n,null,new ue(r))}{if(!(n instanceof q||n instanceof St))throw new I(E,"Expected first argument to collection() to be a CollectionReference, a DocumentReference or FirebaseFirestore");let r=n._path.child(j.fromString(e,...t));return Uo(r),new q(n.firestore,n instanceof St?n.converter:null,new ue(r))}}var Ae=class n{constructor(e){this._byteString=e}static fromBase64String(e){try{return new n(Re.fromBase64String(e))}catch(t){throw new I(E,"Failed to construct data from Base64 string: "+t)}}static fromUint8Array(e){return new n(Re.fromUint8Array(e))}toBase64(){return this._byteString.toBase64()}toUint8Array(){return this._byteString.toUint8Array()}toString(){return"Bytes(base64: "+this.toBase64()+")"}isEqual(e){return this._byteString.isEqual(e._byteString)}toJSON(){return{type:n._jsonSchemaVersion,bytes:this.toBase64()}}static fromJSON(e){if(Ot(e,n._jsonSchema))return n.fromBase64String(e.bytes)}};Ae._jsonSchemaVersion="firestore/bytes/1.0",Ae._jsonSchema={type:Q("string",Ae._jsonSchemaVersion),bytes:Q("string")};var tt=class{constructor(...e){for(let t=0;t<e.length;++t)if(e[t].length===0)throw new I(E,"Invalid field name at argument $(i + 1). Field names must not be empty.");this._internalPath=new je(e)}isEqual(e){return this._internalPath.isEqual(e._internalPath)}};var Pt=class{constructor(e){this._methodName=e}};var Se=class n{constructor(e,t){if(!isFinite(e)||e<-90||e>90)throw new I(E,"Latitude must be a number between -90 and 90, but was: "+e);if(!isFinite(t)||t<-180||t>180)throw new I(E,"Longitude must be a number between -180 and 180, but was: "+t);this._lat=e,this._long=t}get latitude(){return this._lat}get longitude(){return this._long}isEqual(e){return this._lat===e._lat&&this._long===e._long}_compareTo(e){return ne(this._lat,e._lat)||ne(this._long,e._long)}toJSON(){return{latitude:this._lat,longitude:this._long,type:n._jsonSchemaVersion}}static fromJSON(e){if(Ot(e,n._jsonSchema))return new n(e.latitude,e.longitude)}};Se._jsonSchemaVersion="firestore/geoPoint/1.0",Se._jsonSchema={type:Q("string",Se._jsonSchemaVersion),latitude:Q("number"),longitude:Q("number")};var Pe=class n{constructor(e){this._values=(e||[]).map((t=>t))}toArray(){return this._values.map((e=>e))}isEqual(e){return(function(r,i){if(r.length!==i.length)return!1;for(let s=0;s<r.length;++s)if(r[s]!==i[s])return!1;return!0})(this._values,e._values)}toJSON(){return{type:n._jsonSchemaVersion,vectorValues:this._values}}static fromJSON(e){if(Ot(e,n._jsonSchema)){if(Array.isArray(e.vectorValues)&&e.vectorValues.every((t=>typeof t=="number")))return new n(e.vectorValues);throw new I(E,"Expected 'vectorValues' field to be a number array")}}};Pe._jsonSchemaVersion="firestore/vectorValue/1.0",Pe._jsonSchema={type:Q("string",Pe._jsonSchemaVersion),vectorValues:Q("object")};var od=/^__.*__$/,xi=class{constructor(e,t,r){this.data=e,this.fieldMask=t,this.fieldTransforms=r}toMutation(e,t){return this.fieldMask!==null?new bt(e,this.data,this.fieldMask,t,this.fieldTransforms):new Cn(e,this.data,t,this.fieldTransforms)}},Mn=class{constructor(e,t,r){this.data=e,this.fieldMask=t,this.fieldTransforms=r}toMutation(e,t){return new bt(e,this.data,this.fieldMask,t,this.fieldTransforms)}};function Ea(n){switch(n){case 0:case 2:case 1:return!0;case 3:case 4:return!1;default:throw O(40011,{it:n})}}var Ui=class n{constructor(e,t,r,i,s,o){this.settings=e,this.databaseId=t,this.serializer=r,this.ignoreUndefinedProperties=i,s===void 0&&this.st(),this.fieldTransforms=s||[],this.fieldMask=o||[]}get path(){return this.settings.path}get it(){return this.settings.it}ot(e){return new n(Object.assign(Object.assign({},this.settings),e),this.databaseId,this.serializer,this.ignoreUndefinedProperties,this.fieldTransforms,this.fieldMask)}ut(e){var t;let r=(t=this.path)===null||t===void 0?void 0:t.child(e),i=this.ot({path:r,_t:!1});return i.ct(e),i}lt(e){var t;let r=(t=this.path)===null||t===void 0?void 0:t.child(e),i=this.ot({path:r,_t:!1});return i.st(),i}ht(e){return this.ot({path:void 0,_t:!0})}ft(e){return Un(e,this.settings.methodName,this.settings.dt||!1,this.path,this.settings.Et)}contains(e){return this.fieldMask.find((t=>e.isPrefixOf(t)))!==void 0||this.fieldTransforms.find((t=>e.isPrefixOf(t.field)))!==void 0}st(){if(this.path)for(let e=0;e<this.path.length;e++)this.ct(this.path.get(e))}ct(e){if(e.length===0)throw this.ft("Document fields must not be empty");if(Ea(this.it)&&od.test(e))throw this.ft('Document fields cannot begin and end with "__"')}},Fi=class{constructor(e,t,r){this.databaseId=e,this.ignoreUndefinedProperties=t,this.serializer=r||Xi(e)}Tt(e,t,r,i=!1){return new Ui({it:e,methodName:t,Et:r,path:je.emptyPath(),_t:!1,dt:i},this.databaseId,this.serializer,this.ignoreUndefinedProperties)}};function Ta(n){let e=n._freezeSettings(),t=Xi(n._databaseId);return new Fi(n._databaseId,!!e.ignoreUndefinedProperties,t)}function ba(n,e,t,r,i,s={}){let o=n.Tt(s.merge||s.mergeFields?2:0,e,t,i);es("Data must be an object, but it was:",o,r);let c=Aa(r,o),u,g;if(s.merge)u=new Qe(o.fieldMask),g=o.fieldTransforms;else if(s.mergeFields){let y=[];for(let v of s.mergeFields){let _=ji(e,v,t);if(!o.contains(_))throw new I(E,`Field '${_}' is specified in your field mask but missing from your input data.`);Pa(y,_)||y.push(_)}u=new Qe(y),g=o.fieldTransforms.filter((v=>u.covers(v.field)))}else u=null,g=o.fieldTransforms;return new xi(new te(c),u,g)}var xn=class n extends Pt{_toFieldTransform(e){if(e.it!==2)throw e.it===1?e.ft(`${this._methodName}() can only appear at the top level of your update data`):e.ft(`${this._methodName}() cannot be used with set() unless you pass {merge:true}`);return e.fieldMask.push(e.path),null}isEqual(e){return e instanceof n}};function ad(n,e,t,r){let i=n.Tt(1,e,t);es("Data must be an object, but it was:",i,r);let s=[],o=te.empty();kt(r,((u,g)=>{let y=ts(e,u,t);g=C(g);let v=i.lt(y);if(g instanceof xn)s.push(y);else{let _=Bn(g,v);_!=null&&(s.push(y),o.set(y,_))}}));let c=new Qe(s);return new Mn(o,c,i.fieldTransforms)}function cd(n,e,t,r,i,s){let o=n.Tt(1,e,t),c=[ji(e,r,t)],u=[i];if(s.length%2!=0)throw new I(E,`Function ${e}() needs to be called with an even number of arguments that alternate between field names and values.`);for(let _=0;_<s.length;_+=2)c.push(ji(e,s[_])),u.push(s[_+1]);let g=[],y=te.empty();for(let _=c.length-1;_>=0;--_)if(!Pa(g,c[_])){let P=c[_],S=u[_];S=C(S);let k=o.lt(P);if(S instanceof xn)g.push(P);else{let b=Bn(S,k);b!=null&&(g.push(P),y.set(P,b))}}let v=new Qe(g);return new Mn(y,v,o.fieldTransforms)}function Bn(n,e){if(Sa(n=C(n)))return es("Unsupported field value:",e,n),Aa(n,e);if(n instanceof Pt)return(function(r,i){if(!Ea(i.it))throw i.ft(`${r._methodName}() can only be used with update() and set()`);if(!i.path)throw i.ft(`${r._methodName}() is not currently supported inside arrays`);let s=r._toFieldTransform(i);s&&i.fieldTransforms.push(s)})(n,e),null;if(n===void 0&&e.ignoreUndefinedProperties)return null;if(e.path&&e.fieldMask.push(e.path),n instanceof Array){if(e.settings._t&&e.it!==4)throw e.ft("Nested arrays are not supported");return(function(r,i){let s=[],o=0;for(let c of r){let u=Bn(c,i.ht(o));u==null&&(u={nullValue:"NULL_VALUE"}),s.push(u),o++}return{arrayValue:{values:s}}})(n,e)}return(function(r,i){if((r=C(r))===null)return{nullValue:"NULL_VALUE"};if(typeof r=="number")return Xl(i.serializer,r);if(typeof r=="boolean")return{booleanValue:r};if(typeof r=="string")return{stringValue:r};if(r instanceof Date){let s=W.fromDate(r);return{timestampValue:Ni(i.serializer,s)}}if(r instanceof W){let s=new W(r.seconds,1e3*Math.floor(r.nanoseconds/1e3));return{timestampValue:Ni(i.serializer,s)}}if(r instanceof Se)return{geoPointValue:{latitude:r.latitude,longitude:r.longitude}};if(r instanceof Ae)return{bytesValue:Zl(i.serializer,r._byteString)};if(r instanceof q){let s=i.databaseId,o=r.firestore._databaseId;if(!o.isEqual(s))throw i.ft(`Document reference is for database ${o.projectId}/${o.database} but should be for database ${s.projectId}/${s.database}`);return{referenceValue:ma(r.firestore._databaseId||i.databaseId,r._key.path)}}if(r instanceof Pe)return(function(o,c){return{mapValue:{fields:{[da]:{stringValue:ha},[fa]:{arrayValue:{values:o.toArray().map((g=>{if(typeof g!="number")throw c.ft("VectorValues must only contain numeric values.");return pa(c.serializer,g)}))}}}}}})(r,i);throw i.ft(`Unsupported field value: ${Qi(r)}`)})(n,e)}function Aa(n,e){let t={};return(function(i){for(let s in i)if(Object.prototype.hasOwnProperty.call(i,s))return!1;return!0})(n)?e.path&&e.path.length>0&&e.fieldMask.push(e.path):kt(n,((r,i)=>{let s=Bn(i,e.ut(r));s!=null&&(t[r]=s)})),{mapValue:{fields:t}}}function Sa(n){return!(typeof n!="object"||n===null||n instanceof Array||n instanceof Date||n instanceof W||n instanceof Se||n instanceof Ae||n instanceof q||n instanceof Pt||n instanceof Pe)}function es(n,e,t){if(!Sa(t)||!aa(t)){let r=Qi(t);throw r==="an object"?e.ft(n+" a custom object"):e.ft(n+" "+r)}}function ji(n,e,t){if((e=C(e))instanceof tt)return e._internalPath;if(typeof e=="string")return ts(n,e);throw Un("Field path arguments must be of type string or ",n,!1,void 0,t)}var ud=new RegExp("[~\\*/\\[\\]]");function ts(n,e,t){if(e.search(ud)>=0)throw Un(`Invalid field path (${e}). Paths must not contain '~', '*', '/', '[', or ']'`,n,!1,void 0,t);try{return new tt(...e.split("."))._internalPath}catch{throw Un(`Invalid field path (${e}). Paths must not be empty, begin with '.', end with '.', or contain '..'`,n,!1,void 0,t)}}function Un(n,e,t,r,i){let s=r&&!r.isEmpty(),o=i!==void 0,c=`Function ${e}() called with invalid data`;t&&(c+=" (via `toFirestore()`)"),c+=". ";let u="";return(s||o)&&(u+=" (found",s&&(u+=` in field ${r}`),o&&(u+=` in document ${i}`),u+=")"),new I(E,c+n+u)}function Pa(n,e){return n.some((t=>t.isEqual(e)))}var nt=class{constructor(e,t,r,i,s){this._firestore=e,this._userDataWriter=t,this._key=r,this._document=i,this._converter=s}get id(){return this._key.path.lastSegment()}get ref(){return new q(this._firestore,this._converter,this._key)}exists(){return this._document!==null}data(){if(this._document){if(this._converter){let e=new qi(this._firestore,this._userDataWriter,this._key,this._document,null);return this._converter.fromFirestore(e)}return this._userDataWriter.convertValue(this._document.data.value)}}get(e){if(this._document){let t=this._document.data.field(ld("DocumentSnapshot.get",e));if(t!==null)return this._userDataWriter.convertValue(t)}}},qi=class extends nt{data(){return super.data()}};function ld(n,e){return typeof e=="string"?ts(n,e):e instanceof tt?e._internalPath:e._delegate._internalPath}var Bi=class{convertValue(e,t="none"){switch(Ei(e)){case 0:return null;case 1:return e.booleanValue;case 2:return $(e.integerValue||e.doubleValue);case 3:return this.convertTimestamp(e.timestampValue);case 4:return this.convertServerTimestamp(e,t);case 5:return e.stringValue;case 6:return this.convertBytes(wi(e.bytesValue));case 7:return this.convertReference(e.referenceValue);case 8:return this.convertGeoPoint(e.geoPointValue);case 9:return this.convertArray(e.arrayValue,t);case 11:return this.convertObject(e.mapValue,t);case 10:return this.convertVectorValue(e.mapValue);default:throw O(62114,{value:e})}}convertObject(e,t){return this.convertObjectMap(e.fields,t)}convertObjectMap(e,t="none"){let r={};return kt(e,((i,s)=>{r[i]=this.convertValue(s,t)})),r}convertVectorValue(e){var t,r,i;let s=(i=(r=(t=e.fields)===null||t===void 0?void 0:t[fa].arrayValue)===null||r===void 0?void 0:r.values)===null||i===void 0?void 0:i.map((o=>$(o.doubleValue)));return new Pe(s)}convertGeoPoint(e){return new Se($(e.latitude),$(e.longitude))}convertArray(e,t){return(e.values||[]).map((r=>this.convertValue(r,t)))}convertServerTimestamp(e,t){switch(t){case"previous":let r=la(e);return r==null?null:this.convertValue(r,t);case"estimate":return this.convertTimestamp(Ii(e));default:return null}}convertTimestamp(e){let t=Tt(e);return new W(t.seconds,t.nanos)}convertDocumentKey(e,t){let r=j.fromString(e);z(ga(r),9688,{name:e});let i=new Sn(r.get(1),r.get(3)),s=new ue(r.popFirst(5));return i.isEqual(t)||jn(`Document ${s} contains a document reference within a different database (${i.projectId}/${i.database}) which is not supported. It will be treated as a reference in the current database (${t.projectId}/${t.database}) instead.`),s}};function Ra(n,e,t){let r;return r=n?t&&(t.merge||t.mergeFields)?n.toFirestore(e,t):n.toFirestore(e):e,r}var Fn=class extends Bi{constructor(e){super(),this.firestore=e}convertBytes(e){return new Ae(e)}convertReference(e){let t=this.convertDocumentKey(e,this.firestore._databaseId);return new q(this.firestore,null,t)}};function ns(n){let e=qn((n=Rt(n,q)).firestore),t=new Fn(n.firestore);return _a(e,[n._key]).then((r=>{z(r.length===1,15618);let i=r[0];return new nt(n.firestore,t,n._key,i.isFoundDocument()?i:null,n.converter)}))}function ka(n,e,t){let r=Ra((n=Rt(n,q)).converter,e,t),i=ba(Ta(n.firestore),"setDoc",n._key,r,n.converter!==null,t);return Zi(qn(n.firestore),[i.toMutation(n._key,pe.none())])}function Oa(n){return Zi(qn((n=Rt(n,q)).firestore),[new At(n._key,pe.none())])}function En(n,e){if((n=C(n)).firestore!==e)throw new I(E,"Provided document reference is from a different Firestore instance.");return n}var $i=class{constructor(e){this.datastore=e,this.readVersions=new Map,this.mutations=[],this.committed=!1,this.lastTransactionError=null,this.writtenDocs=new Set}async lookup(e){if(this.ensureCommitNotCalled(),this.mutations.length>0)throw this.lastTransactionError=new I(E,"Firestore transactions require all reads to be executed before all writes."),this.lastTransactionError;let t=await _a(this.datastore,e);return t.forEach((r=>this.recordVersion(r))),t}set(e,t){this.write(t.toMutation(e,this.precondition(e))),this.writtenDocs.add(e.toString())}update(e,t){try{this.write(t.toMutation(e,this.preconditionForUpdate(e)))}catch(r){this.lastTransactionError=r}this.writtenDocs.add(e.toString())}delete(e){this.write(new At(e,this.precondition(e))),this.writtenDocs.add(e.toString())}async commit(){if(this.ensureCommitNotCalled(),this.lastTransactionError)throw this.lastTransactionError;let e=this.readVersions;this.mutations.forEach((t=>{e.delete(t.key.toString())})),e.forEach(((t,r)=>{let i=ue.fromPath(r);this.mutations.push(new Nn(i,this.precondition(i)))})),await Zi(this.datastore,this.mutations),this.committed=!0}recordVersion(e){let t;if(e.isFoundDocument())t=e.version;else{if(!e.isNoDocument())throw O(50498,{Rt:e.constructor.name});t=V.min()}let r=this.readVersions.get(e.key.toString());if(r){if(!t.isEqual(r))throw new I(Yi,"Document version changed between two reads.")}else this.readVersions.set(e.key.toString(),t)}precondition(e){let t=this.readVersions.get(e.toString());return!this.writtenDocs.has(e.toString())&&t?t.isEqual(V.min())?pe.exists(!1):pe.updateTime(t):pe.none()}preconditionForUpdate(e){let t=this.readVersions.get(e.toString());if(!this.writtenDocs.has(e.toString())&&t){if(t.isEqual(V.min()))throw new I(E,"Can't update a document that doesn't exist.");return pe.updateTime(t)}return pe.exists(!0)}write(e){this.ensureCommitNotCalled(),this.mutations.push(e)}ensureCommitNotCalled(){}};var dd={maxAttempts:5};var Wi=class{constructor(e,t,r,i,s){this.asyncQueue=e,this.datastore=t,this.options=r,this.updateFunction=i,this.deferred=s,this.Vt=r.maxAttempts,this.It=new Ln(this.asyncQueue,"transaction_retry")}yt(){this.Vt-=1,this.gt()}gt(){this.It.Z((async()=>{let e=new $i(this.datastore),t=this.wt(e);t&&t.then((r=>{this.asyncQueue.enqueueAndForget((()=>e.commit().then((()=>{this.deferred.resolve(r)})).catch((i=>{this.vt(i)}))))})).catch((r=>{this.vt(r)}))}))}wt(e){try{let t=this.updateFunction(e);return!Kl(t)&&t.catch&&t.then?t:(this.deferred.reject(Error("Transaction callback must return a Promise")),null)}catch(t){return this.deferred.reject(t),null}}vt(e){this.Vt>0&&this.Ft(e)?(this.Vt-=1,this.asyncQueue.enqueueAndForget((()=>(this.gt(),Promise.resolve())))):this.deferred.reject(e)}Ft(e){if(e.name==="FirebaseError"){let t=e.code;return t==="aborted"||t==="failed-precondition"||t==="already-exists"||!(function(i){switch(i){case ai:return O(64938);case Ji:case Je:case Xo:case ta:case ia:case sa:case Tn:return!1;case E:case Zo:case jl:case ea:case Fe:case Yi:case na:case ra:case ql:return!0;default:return O(15467,{code:i})}})(t)}return!1}};function oi(){return typeof document<"u"?document:null}var Hi=class n{constructor(e,t,r,i,s){this.asyncQueue=e,this.timerId=t,this.targetTimeMs=r,this.op=i,this.removalCallback=s,this.deferred=new Et,this.then=this.deferred.promise.then.bind(this.deferred.promise),this.deferred.promise.catch((o=>{}))}get promise(){return this.deferred.promise}static createAndSchedule(e,t,r,i,s){let o=Date.now()+r,c=new n(e,t,o,i,s);return c.start(r),c}start(e){this.timerHandle=setTimeout((()=>this.handleDelayElapsed()),e)}skipDelay(){return this.handleDelayElapsed()}cancel(e){this.timerHandle!==null&&(this.clearTimeout(),this.deferred.reject(new I(Ji,"Operation cancelled"+(e?": "+e:""))))}handleDelayElapsed(){this.asyncQueue.enqueueAndForget((()=>this.timerHandle!==null?(this.clearTimeout(),this.op().then((e=>this.deferred.resolve(e)))):Promise.resolve()))}clearTimeout(){this.timerHandle!==null&&(this.removalCallback(this),clearTimeout(this.timerHandle),this.timerHandle=null)}};var Go="AsyncQueue",zi=class{constructor(e=Promise.resolve()){this.bt=[],this.Dt=!1,this.St=[],this.Ct=null,this.Nt=!1,this.Ot=!1,this.qt=[],this.It=new Ln(this,"async_queue_retry"),this.Bt=()=>{let r=oi();r&&Ue(Go,"Visibility state changed to "+r.visibilityState),this.It.tt()},this.$t=e;let t=oi();t&&typeof t.addEventListener=="function"&&t.addEventListener("visibilitychange",this.Bt)}get isShuttingDown(){return this.Dt}enqueueAndForget(e){this.enqueue(e)}enqueueAndForgetEvenWhileRestricted(e){this.Qt(),this.kt(e)}enterRestrictedMode(e){if(!this.Dt){this.Dt=!0,this.Ot=e||!1;let t=oi();t&&typeof t.removeEventListener=="function"&&t.removeEventListener("visibilitychange",this.Bt)}}enqueue(e){if(this.Qt(),this.Dt)return new Promise((()=>{}));let t=new Et;return this.kt((()=>this.Dt&&this.Ot?Promise.resolve():(e().then(t.resolve,t.reject),t.promise))).then((()=>t.promise))}enqueueRetryable(e){this.enqueueAndForget((()=>(this.bt.push(e),this.Lt())))}async Lt(){if(this.bt.length!==0){try{await this.bt[0](),this.bt.shift(),this.It.reset()}catch(e){if(!(function(r){return r.name==="IndexedDbTransactionError"})(e))throw e;Ue(Go,"Operation failed with retryable error: "+e)}this.bt.length>0&&this.It.Z((()=>this.Lt()))}}kt(e){let t=this.$t.then((()=>(this.Nt=!0,e().catch((r=>{throw this.Ct=r,this.Nt=!1,jn("INTERNAL UNHANDLED ERROR: ",Ko(r)),r})).then((r=>(this.Nt=!1,r))))));return this.$t=t,t}enqueueAfterDelay(e,t,r){this.Qt(),this.qt.indexOf(e)>-1&&(t=0);let i=Hi.createAndSchedule(this,e,t,r,(s=>this.xt(s)));return this.St.push(i),i}Qt(){this.Ct&&O(47125,{Mt:Ko(this.Ct)})}verifyOperationInProgress(){}async Ut(){let e;do e=this.$t,await e;while(e!==this.$t)}jt(e){for(let t of this.St)if(t.timerId===e)return!0;return!1}zt(e){return this.Ut().then((()=>{this.St.sort(((t,r)=>t.targetTimeMs-r.targetTimeMs));for(let t of this.St)if(t.skipDelay(),e!=="all"&&t.timerId===e)break;return this.Ut()}))}Wt(e){this.qt.push(e)}xt(e){let t=this.St.indexOf(e);this.St.splice(t,1)}};function Ko(n){let e=n.message||"";return n.stack&&(e=n.stack.includes(n.message)?n.stack:n.message+`
`+n.stack),e}var Gi=class{constructor(e,t){this._firestore=e,this._transaction=t,this._dataReader=Ta(e)}get(e){let t=En(e,this._firestore),r=new Fn(this._firestore);return this._transaction.lookup([t._key]).then((i=>{if(!i||i.length!==1)return O(24041);let s=i[0];if(s.isFoundDocument())return new nt(this._firestore,r,s.key,s,t.converter);if(s.isNoDocument())return new nt(this._firestore,r,t._key,null,t.converter);throw O(18433,{doc:s})}))}set(e,t,r){let i=En(e,this._firestore),s=Ra(i.converter,t,r),o=ba(this._dataReader,"Transaction.set",i._key,s,i.converter!==null,r);return this._transaction.set(i._key,o),this}update(e,t,r,...i){let s=En(e,this._firestore),o;return o=typeof(t=C(t))=="string"||t instanceof tt?cd(this._dataReader,"Transaction.update",s._key,t,r,i):ad(this._dataReader,"Transaction.update",s._key,t),this._transaction.update(s._key,o),this}delete(e){let t=En(e,this._firestore);return this._transaction.delete(t._key),this}};function rs(n,e,t){let r=qn(n=Rt(n,et)),i=Object.assign(Object.assign({},dd),t);(function(c){if(c.maxAttempts<1)throw new I(E,"Max attempts must be at least 1")})(i);let s=new Et;return new Wi((function(){return new zi})(),r,i,(o=>e(new Gi(n,o))),s).yt(),s.promise}(function(){(function(t){rt=t})(`${we}_lite`),ve(new K("firestore/lite",((e,{instanceIdentifier:t,options:r})=>{let i=e.getProvider("app").getImmediate(),s=new et(new li(e.getProvider("auth-internal")),new fi(i,e.getProvider("app-check-internal")),(function(c,u){if(!Object.prototype.hasOwnProperty.apply(c.options,["projectId"]))throw new I(E,'"projectId" not provided in firebase.initializeApp.');return new Sn(c.options.projectId,u)})(i,t),i);return r&&s._setSettings(r),s}),"PUBLIC").setMultipleInstances(!0)),Z("firestore-lite",Vo,""),Z("firestore-lite",Vo,"esm2017")})();var hd={apiKey:"AIzaSyCKMStv9jPN_1xMAMXvIhsleYg-nBcfKBU",authDomain:["orbitrading.org","orbitrading.amsmzk07.workers.dev","orbitrading-paywall-test.amsmzk07.workers.dev"].includes(location.hostname)?location.hostname:"trading-practice-aps.firebaseapp.com",projectId:"trading-practice-aps",storageBucket:"trading-practice-aps.firebasestorage.app",messagingSenderId:"671680895091",appId:"1:671680895091:web:2fdf9d00a947191c0bf206"},Ca="tradermath:",$n=/^(tip-lessons-|tip-seen-|tip-ready-stars$)/;(function(){const CONFIG=hd,LOCAL=Ca,SMALL=$n,initializeApp=dr,initializeAuth=qr,indexedDBLocalPersistence=Yr,browserLocalPersistence=Kr,browserPopupRedirectResolver=ti,onAuthStateChanged=zr,signInWithEmailAndPassword=Wr,createUserWithEmailAndPassword=$r,updateProfile=Hr,sendEmailVerification=vn,sendPasswordResetEmail=Br,GoogleAuthProvider=Te,signInWithPopup=Xr,signInWithRedirect=Zr,getRedirectResult=ei,signInWithCredential=yn,signOut=Gr,reload=gn,getFirestore=wa,doc=Ia,getDoc=ns,setDoc=ka,deleteDoc=Oa,runTransaction=rs;
(function () {
  if (window.claude) return;
  const app = initializeApp(CONFIG);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  const fs = getFirestore(app);
  let user = null, known = false, signingOut = false, generation = 0;
  const waiters = [], listeners = new Set();
  const OWNER_KEY = "tip-cloud-owner";
  function clearLocalAccount() {
    try {
      Object.keys(localStorage).filter(k => k.startsWith(LOCAL) || SMALL.test(k) || k === "tip-cloud-stamps" || k === "tip-cloud-star-ops" || k === OWNER_KEY).forEach(k => localStorage.removeItem(k));
    } catch (e) {}
    stamps = {};
  }
  const usable = u => !!u && (u.emailVerified || !u.providerData.some(p => p.providerId === "password"));
  getRedirectResult(auth).catch(e => { window.__orbiRedirectError = e?.code || "auth/redirect-failed"; });
  onAuthStateChanged(auth, u => {
    const previous = user?.uid || null, next = u?.uid || null;
    if (previous !== next) {
      generation++;
      for (const key of Object.keys(seen)) delete seen[key];
      clearTimeout(timer); timer = null;
    }
    try {
      const owner = localStorage.getItem(OWNER_KEY);
      if ((owner && owner !== next) || (previous && previous !== next)) clearLocalAccount();
      if (next) rawSet.call(localStorage, OWNER_KEY, next);
    } catch (e) {}
    user = u || null; known = true;
    // Another tab can change Firebase persistence without this tab calling signOut.
    // Reload to discard the previous account's in-memory workspace as well.
    if (previous && previous !== next && !signingOut) {
      location.reload();
      return;
    }
    waiters.splice(0).forEach(f => f());
    listeners.forEach(f => { try { f(user); } catch (e) {} });
    if (usable(user)) { pullSmall(); resync(); }
  });
  const ready = () => known ? Promise.resolve() : new Promise(r => { waiters.push(r); setTimeout(r, 8000); });

  /* ---------- the database adapter app.js uses ---------- */
  const seen = {};                                             /* last ts this device read or wrote, per document */
  const scope = () => ({ uid: user?.uid, generation });
  const current = owner => !signingOut && usable(user) && !!owner.uid && owner.uid === user.uid && owner.generation === generation;
  const assertCurrent = owner => { if (!current(owner)) throw Error("Account changed during sync"); };
  const ref = (owner, name) => { assertCurrent(owner); return doc(fs, "users", owner.uid, "docs", name); };
  async function write(owner, name, data) {
    const target = ref(owner, name);
    if (name !== "progress") {
      const ts = Date.now(); await setDoc(target, {json: JSON.stringify(data), ts});
      if (current(owner)) seen[name] = ts;
      return;
    }
    const committed = await runTransaction(fs, async tx => {
      assertCurrent(owner);
      const s = await tx.get(target);
      assertCurrent(owner);
      let out = data;
      if (s.exists() && (s.data().ts || 0) > (seen[name] || 0)) {
        if (typeof window.__tipMerge !== "function") throw Error("Progress merge is not ready");
        out = window.__tipMerge(data, JSON.parse(s.data().json));
      } else if (s.exists() && typeof window.__tipMergeApplications === "function") {
        const remoteApps = JSON.parse(s.data().json).apps;
        if (remoteApps) out = { ...data, apps: window.__tipMergeApplications(data.apps, remoteApps) };
      }
      const ts = Math.max(Date.now(), (s.exists() ? Number(s.data().ts) || 0 : 0) + 1);
      tx.set(target, {json: JSON.stringify(out), ts});
      return {ts, merged: out !== data, apps: out.apps};
    });
    // A background write cannot change the application's in-memory progress.
    // Let later writes merge again until the application reads the durable copy.
    if (current(owner)) {
      if (!committed.merged) seen[name] = Math.max(seen[name] || 0, committed.ts);
      if (committed.apps) window.dispatchEvent(new CustomEvent("orbi-application-progress", { detail: committed.apps }));
    }
  }
  const database = owner => ({
    doc(path) {
      const name = String(path).split("/").pop();
      return {
        async get() {
          const s = await getDoc(ref(owner, name));
          assertCurrent(owner);
          if (s.exists()) seen[name] = Math.max(seen[name] || 0, s.data().ts || 0);
          return {exists:s.exists(), data:() => (s.exists() ? JSON.parse(s.data().json) : null)};
        },
        set: d => write(owner, name, d),
        delete: () => deleteDoc(ref(owner, name))
      };
    }
  });

  /* back online or back in the app: send this device's latest progress (merged with the account's copy) */
  let busy = false;
  async function resync() {
    const owner = scope();
    if (busy || !current(owner) || navigator.onLine === false) return;
    busy = true;
    try {
      try { const v = localStorage.getItem(LOCAL + "progress"); if (v && typeof window.__tipMerge === "function") await write(owner, "progress", JSON.parse(v)); } catch (e) {}
      try { await pushSmall(owner); } catch (e) {}
    } finally {
      busy = false;
      if (!current(owner) && current(scope())) void resync();
    }
  }
  window.addEventListener("online", resync);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") resync(); });

  /* ---------- small per-device keys (lesson ticks, stars, recently seen) ---------- */
  const rawSet = Storage.prototype.setItem;
  let stamps = {}, timer = null;
  try { stamps = JSON.parse(localStorage.getItem("tip-cloud-stamps") || "{}"); } catch (e) {}
  const STARS_KEY = "tip-ready-stars", STAR_OPS_KEY = "tip-cloud-star-ops";
  function starList(value) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return [...new Set(parsed.filter(key => typeof key === "string" && /^[\w-]{1,100}$/.test(key)))];
    } catch {}
    return [];
  }
  function mergeStars(a, b) {
    const ops = new Map();
    for (const item of [a, b]) {
      for (const key of starList(item?.v)) if (!ops.has(key)) ops.set(key, { on: true, t: 0 });
      for (const [key, incoming] of Object.entries(item?.ops || {})) {
        if (!/^[\w-]{1,100}$/.test(key) || typeof incoming?.on !== "boolean" || !Number.isSafeInteger(incoming.t)) continue;
        const current = ops.get(key);
        if (!current || incoming.t > current.t || incoming.t === current.t && !incoming.on) ops.set(key, incoming);
      }
    }
    const entries = [...ops].sort(([left], [right]) => left.localeCompare(right));
    return { v: JSON.stringify(entries.filter(([, state]) => state.on).map(([key]) => key)),
      t: Math.max(a?.t || 0, b?.t || 0), ops: Object.fromEntries(entries) };
  }
  function localStars() {
    let ops;
    try { ops = JSON.parse(localStorage.getItem(STAR_OPS_KEY)); } catch {}
    return { v: localStorage.getItem(STARS_KEY), t: stamps[STARS_KEY] || 0, ops };
  }
  function applyStars(item) {
    const before = localStorage.getItem(STARS_KEY);
    rawSet.call(localStorage, STAR_OPS_KEY, JSON.stringify(item.ops));
    rawSet.call(localStorage, STARS_KEY, item.v);
    if (before !== item.v) window.dispatchEvent(new Event("orbi-firm-favourites"));
  }
  Storage.prototype.setItem = function (k, v) {
    if (this === window.localStorage && k === STARS_KEY && usable(user)) {
      const before = localStars(), after = new Set(starList(v)), previous = new Set(starList(before.v));
      const ops = new Map(Object.entries(before.ops || {}));
      for (const key of new Set([...previous, ...after])) {
        if (previous.has(key) !== after.has(key)) ops.set(key, {
          on: after.has(key), t: Math.max(Date.now(), (ops.get(key)?.t || 0) + 1),
        });
      }
      rawSet.call(localStorage, STAR_OPS_KEY, JSON.stringify(Object.fromEntries(ops)));
    }
    rawSet.call(this, k, v);
    if (this === window.localStorage && SMALL.test(k) && usable(user)) {
      stamps[k] = Date.now(); rawSet.call(localStorage, "tip-cloud-stamps", JSON.stringify(stamps));
      const owner = scope();
      clearTimeout(timer); timer = setTimeout(() => pushSmall(owner).catch(() => {}), 1500);
    }
  };
  const joinVal = (a, b) => {
    try {
      const x = JSON.parse(a), y = JSON.parse(b);
      if (Array.isArray(x) && Array.isArray(y)) return JSON.stringify([...new Set([...x, ...y])]);
      if (x && y && typeof x === "object" && typeof y === "object") {
        const o = { ...x };
        for (const k in y) o[k] = typeof o[k] === "number" && typeof y[k] === "number" ? Math.max(o[k], y[k]) : (o[k] == null ? y[k] : o[k]);
        return JSON.stringify(o);
      }
    } catch (e) {}
    return null;
  };
  function localSmall() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (SMALL.test(k)) out[k] = { v: localStorage.getItem(k), t: stamps[k] || 0 }; }
    if (localStorage.getItem(STARS_KEY) !== null) out[STARS_KEY] = localStars();
    return out;
  }
  async function pushSmall(owner = scope()) {
    if (!current(owner)) return;
    const target = ref(owner, "small");
    const committed = await runTransaction(fs, async tx => {
      assertCurrent(owner);
      const s = await tx.get(target);
      assertCurrent(owner);
      const remote = s.exists() ? JSON.parse(s.data().json) : {};
      const mine = localSmall(), out = { ...remote };
      for (const k in mine) {
        const r = remote[k];
        if (k === STARS_KEY) out[k] = mergeStars(mine[k], r);
        else if (!r) out[k] = mine[k];
        else { const j = joinVal(mine[k].v, r.v); out[k] = j != null ? { v: j, t: Math.max(mine[k].t, r.t) } : (mine[k].t >= r.t ? mine[k] : r); }
      }
      tx.set(target, { json: JSON.stringify(out), ts: Date.now() });
      return out[STARS_KEY];
    });
    if (committed && current(owner)) applyStars(mergeStars(localStars(), committed));
  }
  async function pullSmall() {
    const owner = scope();
    try {
      const s = await getDoc(ref(owner, "small"));
      assertCurrent(owner);
      if (!s.exists()) return await pushSmall(owner);
      const remote = JSON.parse(s.data().json);
      for (const k in remote) {
        if (!SMALL.test(k)) continue;
        if (k === STARS_KEY) {
          applyStars(mergeStars(localStars(), remote[k]));
          continue;
        }
        const here = localStorage.getItem(k);
        const v = here == null ? remote[k].v : (joinVal(here, remote[k].v) ?? ((stamps[k] || 0) >= remote[k].t ? here : remote[k].v));
        if (v !== here) rawSet.call(localStorage, k, v);
        stamps[k] = Math.max(stamps[k] || 0, remote[k].t || 0);
      }
      rawSet.call(localStorage, "tip-cloud-stamps", JSON.stringify(stamps));
      await pushSmall(owner);
    } catch (e) {}
  }

  /* ---------- sign-in actions, for the sign-in screens to call (none exist yet) ---------- */
  function google() {
    if (window.WBAndroid && window.WBAndroid.googleSignIn) {
      return new Promise((res, rej) => {
        window.wbGoogleIdToken = tok => signInWithCredential(auth, GoogleAuthProvider.credential(tok)).then(res, rej);
        window.wbGoogleError = m => rej(new Error(m || "cancelled"));
        window.WBAndroid.googleSignIn();
      });
    }
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    return signInWithPopup(auth, p);
  }
  async function out() {
    if (signingOut) return;
    const uid = user?.uid;
    signingOut = true; generation++; clearTimeout(timer); timer = null;
    try {
      await signOut(auth);
      if (user && user.uid !== uid) return;
      /* Clear only after successful sign-out; never erase a failed sign-out's progress. */
      clearLocalAccount();
      try { window.google?.accounts?.id?.disableAutoSelect(); sessionStorage.setItem("orbi-google-signed-out","1"); } catch (e) {}
      if (uid) location.reload();
    } finally { signingOut = false; }
  }

  window.tipCloud = {
    get on() { return usable(user); },
    get user() { return user; },
    needsVerify: () => !!user && !usable(user),
    ready,
    onChange: f => { listeners.add(f); return () => listeners.delete(f); },
    async conn() { await ready(); const owner = scope(); return current(owner) ? {uid:owner.uid, db:database(owner)} : null; },
    signIn: (email, pw) => signInWithEmailAndPassword(auth, email.trim(), pw),
    async signUp(name, email, pw) {
      const c = await createUserWithEmailAndPassword(auth, email.trim(), pw);
      if (name) await updateProfile(c.user, { displayName: name.trim() });
      await sendEmailVerification(c.user);
      return c;
    },
    resetPassword: email => sendPasswordResetEmail(auth, email.trim()),
    resendVerification: () => sendEmailVerification(auth.currentUser),
    async checkVerified() { await reload(auth.currentUser); user = auth.currentUser; return usable(user); },
    google,
    googleCredential: token => signInWithCredential(auth, GoogleAuthProvider.credential(token)),
    googleRedirect: () => { const p = new GoogleAuthProvider(); p.setCustomParameters({prompt:"select_account"}); return signInWithRedirect(auth,p); },
    // The vendored Firebase SDK already contains the federated OAuth provider base (Me).
    microsoftRedirect: () => { const p = new Me("microsoft.com"); p.setCustomParameters({prompt:"select_account"}); return signInWithRedirect(auth,p); },
    signOut: out,
    resync
  };
})();
})();})();
/*! Bundled license information:

@firebase/util/dist/index.esm2017.js:
@firebase/util/dist/index.esm2017.js:
@firebase/util/dist/index.esm2017.js:
@firebase/util/dist/index.esm2017.js:
@firebase/util/dist/index.esm2017.js:
@firebase/util/dist/index.esm2017.js:
@firebase/util/dist/index.esm2017.js:
@firebase/util/dist/index.esm2017.js:
@firebase/util/dist/index.esm2017.js:
@firebase/logger/dist/esm/index.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm2017.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm2017.js:
@firebase/component/dist/esm/index.esm2017.js:
@firebase/app/dist/esm/index.esm2017.js:
@firebase/app/dist/esm/index.esm2017.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm2017.js:
firebase/app/dist/esm/index.esm.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/util/dist/index.esm2017.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/app/dist/esm/index.esm2017.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/app/dist/esm/index.esm2017.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/auth/dist/esm2017/index-35c79a8a.js:
@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC.
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/auth/dist/esm2017/index-35c79a8a.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC.
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2021 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/webchannel-wrapper/dist/bloom-blob/esm/bloom_blob_es2018.js:
  (** @license
  Copyright The Closure Library Authors.
  SPDX-License-Identifier: Apache-2.0
  *)
  (** @license
  
   Copyright The Closure Library Authors.
   SPDX-License-Identifier: Apache-2.0
  *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
  * @license
  * Copyright 2020 Google LLC
  *
  * Licensed under the Apache License, Version 2.0 (the "License");
  * you may not use this file except in compliance with the License.
  * You may obtain a copy of the License at
  *
  *   http://www.apache.org/licenses/LICENSE-2.0
  *
  * Unless required by applicable law or agreed to in writing, software
  * distributed under the License is distributed on an "AS IS" BASIS,
  * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
  * See the License for the specific language governing permissions and
  * limitations under the License.
  *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2023 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2025 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2018 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2024 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
  * @license
  * Copyright 2017 Google LLC
  *
  * Licensed under the Apache License, Version 2.0 (the "License");
  * you may not use this file except in compliance with the License.
  * You may obtain a copy of the License at
  *
  *   http://www.apache.org/licenses/LICENSE-2.0
  *
  * Unless required by applicable law or agreed to in writing, software
  * distributed under the License is distributed on an "AS IS" BASIS,
  * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
  * See the License for the specific language governing permissions and
  * limitations under the License.
  *)

@firebase/firestore/dist/lite/index.browser.esm2017.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2022 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2019 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
  (**
   * @license
   * Copyright 2020 Google LLC
   *
   * Licensed under the Apache License, Version 2.0 (the "License");
   * you may not use this file except in compliance with the License.
   * You may obtain a copy of the License at
   *
   *   http://www.apache.org/licenses/LICENSE-2.0
   *
   * Unless required by applicable law or agreed to in writing, software
   * distributed under the License is distributed on an "AS IS" BASIS,
   * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   * See the License for the specific language governing permissions and
   * limitations under the License.
   *)
*/
