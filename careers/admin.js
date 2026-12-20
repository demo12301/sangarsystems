"use strict";
// Keep tokens in memory. Refreshing the page requires another sign-in.
let token="", timer, rows=[], current;
const stages=["Received","In review","Shortlisted","Interview","Selected","Not selected","Withdrawn"];
for(const value of stages) for(const select of ["stage","next"])el(select).add(new Option(value,value));
const fields={full_name:"Name",email:"Email",role:"Role",stage:"Stage",submitted_at:"Submitted",location:"Location",work_preference:"Preference",experience:"Experience",ai_answer:"AI example",id:"Reference"};
async function authRequest(path, options={}) {
  const session=token;
  if(!session) throw Error();
  const res=await request(path,{...options,headers:{...options.headers,Authorization:"Bearer "+session}});
  if(session!==token)throw Error();
  return res;
}
function reset(){
  document.dispatchEvent(new Event("reviewer-signout"));
  clearTimeout(timer);
  token="";
  rows=[];
  current=null;
  el("candidate").close();
  el("details").replaceChildren();
  el("name").textContent="";
  el("notes").value=el("filter").value=el("stage").value="";
  el("list").replaceChildren();
  el("login").hidden=false;
  el("dashboard").hidden=true;
  el("login").reset();
}
function logout(){
  const previous=token;
  reset();
  if(previous)request("/auth/v1/logout?scope=local",{method:"POST",headers:{Authorization:"Bearer "+previous}}).catch(()=>{});
}
el("logout").onclick=logout;
window.addEventListener("pagehide",reset);
function filtered(){
  const term=el("filter").value.trim().toLowerCase();
  return rows.filter(row=>(!el("stage").value || row.stage===el("stage").value) &&
    [row.full_name,row.email,row.role].some(value=>value.toLowerCase().includes(term)));
}
function render(){
  const list=el("list");
  list.replaceChildren();
  const selected=filtered();
  el("count").textContent=selected.length+" of "+rows.length+" applications";
  el("csv").disabled=!selected.length;
  for(const row of selected){
    const tr=list.insertRow();
    const button=document.createElement("button");
    button.className="secondary";
    button.textContent=row.full_name;
    button.onclick=()=>review(row);
    tr.insertCell().append(button);
    for(const value of [row.role,row.stage,formatDate(row.submitted_at)])tr.insertCell().textContent=value;
  }
}
async function load(){
  const [campaign]=await (await authRequest("/rest/v1/hiring_campaign?select=paused,published_at")).json();
  if(!campaign)throw Error();
  const fresh=[];
  for(;;){
    const batch=await (await authRequest("/rest/v1/applications?select=*&order=submitted_at.desc,id&limit=250&offset="+fresh.length)).json();
    fresh.push(...batch);
    if(batch.length<250)break;
  }
  if(!token)throw Error();
  rows=fresh;
  render();
  el("campaign").textContent=campaign.paused || !campaign.published_at?"Applications paused":"Published "+formatDate(campaign.published_at);
  el("dashboard").hidden=false;
  el("login").hidden=true;
}
el("login").onsubmit=async event=>{
  event.preventDefault();
  const button=el("login").querySelector("button");
  button.disabled=true;
  el("error").textContent="Checking access…";
  try{
    const session=await (await request("/auth/v1/token?grant_type=password",{method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(el("login"))))})).json();
    token=session.access_token;
    el("login").reset();
    timer=setTimeout(logout,Math.min(1800,session.expires_in)*1000);
    await load();
    el("error").textContent="";
  }catch{
    logout();
    el("error").textContent="Sign-in failed. Check your connection and verified reviewer account.";
  }finally{button.disabled=false;}
};
el("reload").onclick=()=>load().catch(logout);
el("filter").oninput=el("stage").onchange=render;
el("candidate").querySelector(".close").onclick=()=>el("candidate").close();
function review(row){
  current=row;
  el("details").replaceChildren();
  el("name").textContent=row.full_name;
  for(const [key,label] of Object.entries(fields)){
    const dt=document.createElement("dt"),dd=document.createElement("dd");
    dt.textContent=label;
    dd.textContent=key==="submitted_at"?formatDate(row[key]):row[key];
    el("details").append(dt,dd);
  }
  el("alert").textContent="";
  el("notes").value=row.reviewer_notes;
  el("next").value=row.stage;
  el("candidate").showModal();
  el("candidate").scrollTop=0;
}
el("pdf").onclick=async ()=>{
  const row=current;
  try{
    const response=await authRequest("/storage/v1/object/authenticated/career-resumes/"+encodeURIComponent(row.resume_path));
    download(await response.blob(),row.resume_path);
  }catch{el("alert").textContent="Unable to download. Sign in again or check storage.";}
};
el("update").onsubmit=async event=>{
  event.preventDefault();
  const row=current;
  const button=el("update").querySelector("button");
  button.disabled=true;
  try{
    const result=await authRequest("/rest/v1/applications?id=eq."+row.id+"&select=id,stage,reviewer_notes",{
      method:"PATCH",headers:{"Content-Type":"application/json",Prefer:"return=representation"},
      body:JSON.stringify({stage:el("next").value,reviewer_notes:el("notes").value})
    });
    const [saved]=await result.json();
    if(!saved)throw Error();
    Object.assign(row,saved);
    render();
    if(current===row)el("candidate").close();
  }catch{el("alert").textContent="Unable to save. Check the connection or sign in again.";}
  finally{button.disabled=false;}
};
function csvCell(value){
  let s=String(value).replace(/[\r\n\t]+/g," ");
  if(/^\s*[=+@-]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
el("csv").onclick=()=>{
  const data=[Object.values(fields),...filtered().map(row=>Object.keys(fields).map(key=>row[key]))];
  download(new Blob(["\uFEFF"+data.map(line=>line.map(csvCell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}),"sangar-applications.csv");
};
