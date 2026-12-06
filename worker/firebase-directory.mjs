// Read-only Firebase Authentication directory access for owner access-policy actions.
// The service-account JSON is a Worker secret, never part of public configuration.
const PROJECT="trading-practice-aps", TOKEN_URL="https://oauth2.googleapis.com/token";
const encoder=new TextEncoder();
const fail=message=>{throw Object.assign(Error(message),{status:503});};
const encodeBytes=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const encodeJson=value=>encodeBytes(encoder.encode(JSON.stringify(value)));
let cached=null,pending=null;
async function request(fetcher,url,options){
 try{return await fetcher(url,{...options,signal:AbortSignal.timeout(10000)});}
 catch{fail("Firebase account directory is temporarily unavailable");}
}
async function getToken(raw,fetcher){
 let key;
 try{key=JSON.parse(raw);if(key.type!=="service_account"||key.project_id!==PROJECT||typeof key.client_email!=="string"||typeof key.private_key!=="string")throw Error();}
 catch{fail("Invalid FIREBASE_AUTH_SERVICE_ACCOUNT secret");}
 const at=Math.floor(Date.now()/1000);
 if(cached?.raw===raw&&cached.fetcher===fetcher&&cached.expires>at+60)return cached.token;
 if(pending?.raw===raw&&pending.fetcher===fetcher)return pending.promise;
 const promise=(async()=>{
  const assertion=encodeJson({alg:"RS256",typ:"JWT"})+"."+encodeJson({iss:key.client_email,scope:"https://www.googleapis.com/auth/identitytoolkit",aud:TOKEN_URL,iat:at,exp:at+3600});
  let signature;
  try{
   const pem=key.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
   const imported=await crypto.subtle.importKey("pkcs8",Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
   signature=encodeBytes(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",imported,encoder.encode(assertion))));
  }catch{fail("Invalid FIREBASE_AUTH_SERVICE_ACCOUNT signing key");}
  const response=await request(fetcher,TOKEN_URL,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:assertion+"."+signature})});
  if(!response.ok)fail("Firebase directory credentials rejected; check the service account key");
  let data;try{data=await response.json();}catch{fail("Firebase directory token response invalid");}
  if(typeof data?.access_token!=="string"||!data.access_token||!Number.isFinite(data.expires_in)||data.expires_in<=60)fail("Firebase directory token response invalid");
  cached={raw,fetcher,token:data.access_token,expires:at+Math.min(data.expires_in,3600)};
  return data.access_token;
 })();
 pending={raw,fetcher,promise};
 try{return await promise;}finally{if(pending?.promise===promise)pending=null;}
}
export async function firebaseDirectoryLookup(env,criteria,fetcher=fetch){
 const raw=env.FIREBASE_AUTH_SERVICE_ACCOUNT;
 if(typeof raw!=="string"||!raw.trim())fail("Firebase account lookup requires the FIREBASE_AUTH_SERVICE_ACCOUNT Worker secret");
 const token=await getToken(raw,fetcher);
 const response=await request(fetcher,"https://identitytoolkit.googleapis.com/v1/projects/"+PROJECT+"/accounts:lookup",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(criteria)});
 if(!response.ok){
  if(response.status===401&&cached?.token===token)cached=null;
  if(response.status===401||response.status===403)fail("Firebase directory access denied; check Firebase Authentication Viewer permissions");
  fail("Firebase account directory is temporarily unavailable");
 }
 let data;try{data=await response.json();}catch{fail("Firebase directory response invalid");}
 if(!data||typeof data!=="object"||Array.isArray(data)||(data.users!==undefined&&!Array.isArray(data.users)))fail("Firebase directory response invalid");
 return data.users||[];
}
