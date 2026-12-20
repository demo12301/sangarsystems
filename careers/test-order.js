"use strict";
// Only the admin tab can make authenticated requests. The checkout tab receives
// public test order fields and never gets an access token or application data.
(() => {
  const start=el("payTest"),stop=el("cancelTest"),retry=el("recheck"),info=el("paymentStatus");
  if(!start)return;
  let active;
  async function apiCall(data){
    const res=await authRequest("/functions/v1/razorpay-test", {
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)
    });
    return res.json();
  }
  function finish(message){
    if(active){
      clearTimeout(active.timeout);
      active.channel.close();
      active=null;
    }
    start.disabled=false;
    retry.hidden=stop.hidden=true;
    info.textContent=message;
  }
  function cancel(){
    active?.channel.postMessage({type:"stop"});
    finish("Test stopped. Check the Razorpay test dashboard before trying again.");
  }
  document.addEventListener("reviewer-signout",()=>{
    if(active)cancel();
    info.textContent="";
  });
  async function verify(run){
    run.phase="checking";
    retry.hidden=true;
    info.textContent="Checking the test payment with Razorpay…";
    try{
      const result=await apiCall(run.proof);
      if(active!==run)return;
      if(result.mode!=="test"||result.amount!==10000||result.currency!=="INR"||result.verified!==true)throw Error();
      run.channel.postMessage({type:"verified"});
      finish("₹100 test payment verified. No money was collected.");
    }catch{
      if(active!==run)return;
      run.phase="pending";
      retry.hidden=false;
      info.textContent="Payment not verified. Check the test dashboard or retry verification without starting another order.";
      run.channel.postMessage({type:"unconfirmed"});
    }
  }
  retry.onclick=()=>{if(active?.phase==="pending")verify(active)};
  stop.onclick=cancel;
  start.onclick=()=>{
    if(active||!token||el("dashboard").hidden)return;
    if(!window.BroadcastChannel||!crypto.randomUUID){
      info.textContent="Use a current browser on HTTPS to run this test.";return;
    }
    const nonce=crypto.randomUUID();
    const run={phase:"waiting",channel:new BroadcastChannel("sangar-test-"+nonce)};
    active=run;
    start.disabled=true;
    stop.hidden=false;
    info.textContent="Opening a separate test tab. Allow pop-ups for this site.";
    run.timeout=setTimeout(()=>{if(active===run)finish("Unable to reach checkout. Allow pop-ups and try again.");},25000);
    run.channel.onmessage=async({data})=>{
      if(run!==active||!data)return;
      if(data.type==="cancel"&&run.phase!=="checking")return finish("Test closed. No payment was verified.");
      if(data.type==="ready"&&run.phase==="waiting"){
        clearTimeout(run.timeout);
        run.timeout=setTimeout(cancel,600000);
        run.phase="creating";
        try{
          const order=await apiCall({action:"create"});
          if(run!==active)return;
          if(order.mode!=="test"||!/^rzp_test_[a-zA-Z0-9]+$/.test(order.key)||order.amount!==10000||
            order.currency!=="INR"||!/^order_[a-zA-Z0-9]+$/.test(order.order_id))throw Error();
          run.phase="checkout";
          run.order=order.order_id;
          run.channel.postMessage({type:"order",key:order.key,order_id:run.order});
          info.textContent="Complete the test in the checkout tab.";
        }catch{
          if(run!==active)return;
          run.channel.postMessage({type:"failed"});
          finish("Could not start the test. Check your session and the Razorpay test dashboard.");
        }
      }else if(data.type==="result"&&run.phase==="checkout"){
        if(data.razorpay_order_id!==run.order)return finish("Unexpected test order. No payment was verified.");
        run.proof={action:"verify",razorpay_order_id:run.order,razorpay_payment_id:data.razorpay_payment_id,
          razorpay_signature:data.razorpay_signature};
        await verify(run);
      }
    };
    window.open("test-checkout.html#"+nonce,"_blank","noopener,noreferrer");
  };
})();
