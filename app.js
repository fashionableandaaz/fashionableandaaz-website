let products=[],cart=[],filter='All';
const $=s=>document.querySelector(s), ru=n=>'₹'+Number(n).toLocaleString('en-IN');
// GA4 ecommerce and enquiry events
function track(eventName, params={}) {
 if (typeof window.gtag === 'function') window.gtag('event', eventName, params);
}
function notify(s){const t=$('#toast');t.textContent=s;t.style.display='block';setTimeout(()=>t.style.display='none',2200)}
function wa(text){track('whatsapp_click',{event_category:'engagement',event_label:'WhatsApp order/enquiry'});const n=window.STORE_CONFIG?.whatsappNumber;if(!n){notify('WhatsApp number is not configured.');return}window.open('https://wa.me/'+n+'?text='+encodeURIComponent(text),'_blank','noopener')}
function render(){
 const list=products.filter(p=>p.active&&(filter==='All'||p.category===filter));
 $('#products').innerHTML=list.map(p=>`<article class="product">
 <div class="photo product-photo"><img src="${p.image}" alt="${p.name} - ${p.colour}" loading="lazy" onerror="this.style.display='none';this.parentElement.classList.add('photo-missing')"></div>
 <div class="pinfo"><div class="pmeta"><div><h3>${p.name}</h3><p>${p.colour} · ${p.fabric}</p><p class="sku">Style: ${p.sku}</p></div><strong>${ru(p.price)}</strong></div>
 <label class="size-label" for="size-${p.id}">Select size</label><select id="size-${p.id}" class="size-select">${p.variants.map(v=>`<option value="${v.sku}">${v.size} · ${v.sku}</option>`).join('')}</select>
 <button data-add="${p.id}">Add to bag</button></div></article>`).join('');
}
function cartView(){
 const total=cart.reduce((s,p)=>s+p.price*p.qty,0);
 const itemCount=cart.reduce((s,p)=>s+p.qty,0);$('#count').textContent=itemCount;$('#total').textContent=ru(total);const floating=$('#floating-bag');$('#floating-count').textContent=itemCount;floating.classList.toggle('visible',itemCount>0);
 $('#items').innerHTML=cart.length?cart.map(p=>`<div class="line"><span><b>${p.name}</b><br>Colour: ${p.colour} · Size: ${p.size}<br>SKU: ${p.variantSku}<br>${ru(p.price)} × ${p.qty}</span><span><button data-minus="${p.key}">−</button> ${p.qty} <button data-plus="${p.key}">+</button></span></div>`).join(''):'<p>Your bag is waiting for something lovely.</p>';
}
function message(){
 return window.STORE_CONFIG.whatsappGreeting+'\n\n'+cart.map(p=>p.name+' | '+p.colour+' | Size '+p.size+' | SKU '+p.variantSku+' x '+p.qty+' — '+ru(p.price*p.qty)).join('\n')+'\n\nSubtotal: '+ru(cart.reduce((s,p)=>s+p.price*p.qty,0))+'\nPlease confirm availability, delivery and final amount.';
}
fetch('/data/products.json').then(r=>{if(!r.ok)throw Error('catalogue');return r.json()}).then(d=>{products=d;render();track('view_item_list',{item_list_name:'Homepage collection',items:products.filter(p=>p.active).map(p=>({item_id:p.sku||String(p.id),item_name:p.name,item_category:p.category,price:Number(p.price)}))})}).catch(()=>notify('Catalogue could not be loaded. Please refresh.'));
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-add]');
 if(a){const p=products.find(x=>x.id===a.dataset.add),sel=$('#size-'+p.id),v=p.variants.find(x=>x.sku===sel.value),key=p.id+'-'+v.sku,old=cart.find(x=>x.key===key);
 old?old.qty++:cart.push({...p,key,size:v.size,variantSku:v.sku,qty:1});track('add_to_cart',{currency:'INR',value:Number(p.price),items:[{item_id:v.sku||String(p.id),item_name:p.name,item_category:p.category,item_variant:v.size,price:Number(p.price),quantity:1}]});cartView();notify(p.name+' · Size '+v.size+' added to your bag');return}
 const plus=e.target.closest('[data-plus]'),minus=e.target.closest('[data-minus]');
 if(plus||minus){const key=(plus||minus).dataset.plus||(plus||minus).dataset.minus,p=cart.find(x=>x.key===key);p.qty+=plus?1:-1;if(p.qty<1)cart=cart.filter(x=>x.key!==key);cartView()}
});
$('#filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));render()};
$('#bag').onclick=()=>{document.body.classList.add('open');cartView()};$('#floating-bag').onclick=()=>{document.body.classList.add('open');cartView()};$('#close').onclick=()=>document.body.classList.remove('open');$('#shade').onclick=()=>document.body.classList.remove('open');
$('#wa').onclick=()=>{if(!cart.length)return notify('Your bag is empty');track('begin_checkout',{currency:'INR',value:cart.reduce((s,p)=>s+p.price*p.qty,0),checkout_method:'whatsapp',items:cart.map(p=>({item_id:p.variantSku,item_name:p.name,item_category:p.category,item_variant:p.size,price:Number(p.price),quantity:p.qty}))});wa(message())};
async function loadRazorpay(){if(window.Razorpay)return true;return new Promise(resolve=>{const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=()=>resolve(true);s.onerror=()=>resolve(false);document.head.appendChild(s)})}
function checkoutCustomer(){
 const get=id=>$('#'+id).value.trim();
 const customer={name:get('checkout-name'),phone:get('checkout-phone'),address:get('checkout-address'),city:get('checkout-city'),state:get('checkout-state'),pincode:get('checkout-pincode')};
 if(!customer.name||!customer.phone||!customer.address||!customer.city||!customer.state||!customer.pincode){notify('Please complete all delivery details.');return null}
 if(!/^[6-9]\d{9}$/.test(customer.phone.replace(/\D/g,''))||!/^\d{6}$/.test(customer.pincode)){notify('Please check your mobile number and PIN code.');return null}
 return customer
}
$('#pay').onclick=async()=>{
 if(!cart.length)return notify('Your bag is empty');
 const customer=checkoutCustomer();if(!customer)return;
 track('begin_checkout',{currency:'INR',value:cart.reduce((s,p)=>s+p.price*p.qty,0),checkout_method:'razorpay',items:cart.map(p=>({item_id:p.variantSku,item_name:p.name,item_category:p.category,item_variant:p.size,price:Number(p.price),quantity:p.qty}))});
 const button=$('#pay');button.disabled=true;button.textContent='Connecting to secure checkout…';
 try{
  const ready=await loadRazorpay();if(!ready)throw Error('Secure checkout could not load. Please try again.');
  const response=await fetch('/api/payments/create-order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({customer,items:cart.map(p=>({productId:p.id,variantSku:p.variantSku,quantity:p.qty}))})});
  const order=await response.json();if(!response.ok)throw Error(order.error||'Could not start payment.');
  const options={key:order.keyId,amount:order.amount,currency:order.currency,name:'Fashionable Andaaz',description:'Your Fashionable Andaaz order',order_id:order.orderId,prefill:{name:customer.name,contact:customer.phone},notes:{delivery_city:customer.city,delivery_pincode:customer.pincode},theme:{color:'#700d2b'},
   handler:async function(result){
    button.textContent='Verifying payment…';
    try{
     const vr=await fetch('/api/payments/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(result)});
     const verified=await vr.json();if(!vr.ok||!verified.verified)throw Error(verified.error||'Payment verification is pending.');
     const orderText='Fashionable Andaaz payment confirmed\nPayment ID: '+verified.paymentId+'\nRazorpay Order: '+verified.orderId+'\nCustomer: '+customer.name+'\nMobile: '+customer.phone+'\nAddress: '+customer.address+', '+customer.city+', '+customer.state+' - '+customer.pincode+'\n\n'+order.items.map(x=>x.sku+' | '+x.name+' | '+x.size+' x '+x.quantity+' — '+ru(x.unit_price*x.quantity)).join('\n')+'\nSubtotal: '+ru(order.subtotal)+'\nShipping: '+ru(order.shipping)+'\nTotal paid: '+ru(order.total);
     track('purchase',{transaction_id:verified.orderId||verified.paymentId,value:Number(order.total),currency:'INR',shipping:Number(order.shipping||0),items:order.items.map(x=>({item_id:x.sku,item_name:x.name,item_variant:x.size,price:Number(x.unit_price),quantity:Number(x.quantity)}))});cart=[];cartView();document.body.classList.remove('open');wa('Please record this paid website order:\n\n'+orderText);notify('Payment verified. Thank you!');
    }catch(err){notify(err.message+' Please contact us before paying again.')}
    finally{button.disabled=false;button.textContent='Pay securely with Razorpay'}
   },
   modal:{ondismiss:()=>{button.disabled=false;button.textContent='Pay securely with Razorpay'}}
  };
  const rz=new window.Razorpay(options);rz.on('payment.failed',()=>notify('Payment was not completed. You can try again.'));rz.open();
 }catch(err){notify(err.message||'Payment could not be started.');button.disabled=false;button.textContent='Pay securely with Razorpay'}
};
$('#contact-wa').onclick=e=>{e.preventDefault();wa('Hello Fashionable Andaaz! I would like to know more about your collection.')};
$('#menu').onclick=()=>$('#mobile').classList.toggle('show');$('#year').textContent=new Date().getFullYear();cartView();
