"use strict";
const api="https://lkaryohltttnkhsielte.supabase.co";
const publicKey="sb_publishable_H0iMbWwnsZE2jhoVpZ3T7g_9E_JUBy9";
const el=id=>document.getElementById(id);
const formatDate=date=>new Date(date).toLocaleString(undefined,{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
async function request(path, options={}) {
  const res=await fetch(api+path,{cache:"no-store", ...options,
    headers:{apikey:publicKey,...options.headers}, signal:AbortSignal.timeout(45000)});
  if(!res.ok) {
    const body=await res.json().catch(()=>({}));
    const error=new Error(body.error || body.message || "Request failed");
    error.status=res.status;
    throw error;
  }
  return res;
}
function download(blob,name){
  const link=document.createElement("a");
  link.download=name;
  const url=URL.createObjectURL(blob);
  link.href=url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
