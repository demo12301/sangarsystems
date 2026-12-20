"use strict";
const jobs=[
  ["Accounts Executive","Maintain accounts, reconcile transactions and prepare financial reports.","M4 3h16v18H4zM8 7h8M8 12h1m3 0h1m3 0h1M8 16h1m3 0h1m3 0h1"],
  ["Junior Developer","Build small features, test changes and troubleshoot software with the team.","M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18"],
  ["Web/App Developer","Develop websites and mobile apps, integrate APIs and improve performance.","M12 18H2V4h18v4M2 8h10M14 10h8v11h-8zM18 18h.1"],
  ["Data Entry Operator","Enter records, check source documents and flag missing or duplicate data.","M3 4h18v16H3zM3 9h18M3 14h18M10 9v11"]
];
const endpoint="/functions/v1/careers";
const dialog=el("apply"), form=el("application");
let openNow=false, canSubmit=false, sending=false;
const buttons=jobs.map(([role,description,icon])=>{
  const item=document.createElement("article");
  // Static copy only. All applicant-supplied strings use textContent.
  item.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icon+'"/></svg><div><h3>'+role+'</h3><p>'+description+'</p></div><button></button>';
  el("roles").append(item);
  const button=item.querySelector("button");
  button.textContent="Preview form →";
  button.addEventListener("click",()=>{
    form.reset();
    form.elements.role.value=role;
    el("jobTitle").textContent=role;
    el("detail").textContent=description;
    el("detail").hidden=false;
    el("receipt").hidden=true;
    canSubmit=openNow;
    el("preview").hidden=canSubmit;
    el("submit").hidden=!canSubmit;
    edit();
    dialog.showModal();
    dialog.scrollTop=0;
  });
  return button;
});
async function refresh(){
  try {
    const response=await request(endpoint);
    const info=await response.json();
    openNow=info.open===true;
    el("deadline").textContent=openNow?"Apply before "+formatDate(info.closes):"Applications closed";
  } catch {
    openNow=false;
    el("deadline").textContent="Preview only · Intake unavailable";
  }
  el("deadline").classList.toggle("open",openNow);
  buttons.forEach(btn=>{
    btn.textContent=openNow?"Apply →":"Preview form →";
    btn.className=openNow?"":"secondary";
  });
  if(!openNow && dialog.open && !sending && canSubmit){
    canSubmit=false;
    el("preview").hidden=el("submit").hidden=true;
    el("problem").textContent="Intake is unavailable. Your application has not been sent.";
  }
}
function edit(){
  form.hidden=false;
  el("review").hidden=true;
  el("problem").textContent="";
  dialog.scrollTop=0;
}
el("edit").onclick=edit;
const labels={role:"Position",full_name:"Name",email:"Email",location:"Location",work_preference:"Work preference",experience:"Experience",ai_answer:"AI skills",resume:"Résumé"};
form.onsubmit=event=>{
  event.preventDefault();
  const data=new FormData(form), pdf=data.get("resume");
  const error=el("problem");
  if(!data.get("ai_answer").trim()){error.textContent="Please add an example of how you use AI.";return;}
  if(pdf.type!=="application/pdf" || !/\.pdf$/i.test(pdf.name) || pdf.size>2097152 || !pdf.size){
    error.textContent="Choose a PDF up to 2 MB.";return;
  }
  error.textContent="";
  el("summary").replaceChildren();
  for(const [field,label] of Object.entries(labels)){
    const dt=document.createElement("dt"),dd=document.createElement("dd");
    dt.textContent=label;
    dd.textContent=field==="resume"?pdf.name:data.get(field);
    el("summary").append(dt,dd);
  }
  form.hidden=true;
  el("review").hidden=false;
  dialog.scrollTop=0;
};
el("submit").onclick=async()=>{
  if(!canSubmit||sending||!openNow||!form.reportValidity())return;
  sending=true;
  el("problem").textContent="";
  el("submit").disabled=el("edit").disabled=dialog.querySelector(".close").disabled=true;
  el("submit").textContent="Sending…";
  try{
    const response=await request(endpoint+"/apply",{method:"POST",body:new FormData(form)});
    const {id}=await response.json();
    if(!id)throw Error();
    el("reference").textContent=id;
    form.reset();
    el("review").hidden=el("detail").hidden=true;
    el("receipt").hidden=false;
    canSubmit=false;
    dialog.scrollTop=0;
  }catch(e){
    el("problem").textContent=e.status && e.status<500?e.message:"We couldn’t confirm receipt. Contact us before sending again.";
  }finally{
    sending=false;
    el("submit").disabled=el("edit").disabled=dialog.querySelector(".close").disabled=false;
    el("submit").textContent="Submit application";
  }
};
el("save").onclick=()=>download(new Blob(["Sangar Systems · "+el("jobTitle").textContent+"\nPrivate application reference: "+el("reference").textContent+"\nTrack at https://sangarsystems.com/careers/"],{type:"text/plain"}),"sangar-application.txt");
dialog.oncancel=event=>{if(sending)event.preventDefault()};
dialog.onclose=()=>{form.reset();el("summary").replaceChildren();el("reference").textContent="";canSubmit=false;};
document.querySelectorAll(".close").forEach(btn=>btn.onclick=()=>btn.closest("dialog").close());
el("track").onclick=()=>{
  el("lookup").reset();
  el("result").textContent="";
  el("tracker").showModal();
};
el("lookup").onsubmit=async event=>{
  event.preventDefault();
  const id=el("lookup").elements.id.value.trim();
  el("result").textContent="Checking…";
  try{
    const response=await request(endpoint+"/status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
    el("result").textContent="Status · "+(await response.json()).stage;
  }catch(e){el("result").textContent=[400,404].includes(e.status)?"Check the reference and try again.":"Status unavailable. Please try again later."}
};
refresh();
setInterval(refresh,60000);
