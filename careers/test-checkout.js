"use strict";
(() => {
  const nonce=location.hash.slice(1);
  if(!/^[a-f0-9-]{36}$/.test(nonce)||window.opener||window.parent!==window)return;
  history.replaceState(null,"",location.pathname);
  const channel=new BroadcastChannel("sangar-test-"+nonce);
  const info=document.getElementById("status"),open=document.getElementById("open");
  let order,checkout,ended=false,submitted=false;
  function end(text){
    if(ended)return;
    ended=true;
    open.hidden=true;
    info.textContent=text;
    channel.close();
    if(checkout && !submitted)checkout.close();
  }
  function cancel(){
    if(ended||submitted)return;
    channel.postMessage({type:"cancel"});
    end("Test closed. Return to the admin tab.");
  }
  addEventListener("pagehide",cancel);
  info.textContent="Connecting to the admin tab…";
  const timer=setTimeout(()=>end("Unable to connect. Return to the admin tab and try again."),30000);
  channel.onmessage=({data})=>{
    if(ended||!data)return;
    if(data.type==="stop"||data.type==="failed")return end("Test stopped. Return to the admin tab.");
    if(data.type==="verified"&&submitted)return end("Test payment verified. You can close this tab.");
    if(data.type==="unconfirmed"&&submitted){
      info.textContent="No verified result yet. Return to the admin tab to check again.";return;
    }
    if(data.type!=="order"||order||!/^rzp_test_[a-zA-Z0-9]+$/.test(data.key)||!/^order_[a-zA-Z0-9]+$/.test(data.order_id))return;
    order=data;
    clearTimeout(timer);
    info.textContent="Preparing Razorpay Test Mode…";
    const script=document.createElement("script");
    script.src="https://checkout.razorpay.com/v1/checkout.js";
    script.onerror=cancel;
    script.onload=()=>{
      if(ended)return;
      info.textContent="Your test order is ready.";
      open.hidden=false;
    };
    document.head.append(script);
  };
  open.onclick=()=>{
    if(ended||!order||checkout)return;
    open.hidden=true;
    try{
      checkout=new Razorpay({key:order.key,order_id:order.order_id,amount:10000,currency:"INR",
        name:"Sangar Systems",description:"Internal checkout test",modal:{ondismiss:cancel},
        handler(response){
          if(ended||submitted)return;
          submitted=true;
          info.textContent="Checking the result. Keep the admin tab open.";
          channel.postMessage({type:"result",razorpay_order_id:response.razorpay_order_id,
            razorpay_payment_id:response.razorpay_payment_id,razorpay_signature:response.razorpay_signature});
        }});
      checkout.open();
    }catch{cancel();}
  };
  channel.postMessage({type:"ready"});
})();
