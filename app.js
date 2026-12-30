let products=[],cart=[],filter='All';
const $=s=>document.querySelector(s), ru=n=>'₹'+Number(n).toLocaleString('en-IN');
function notify(s){const t=$('#toast');t.textContent=s;t.style.display='block';setTimeout(()=>t.style.display='none',2200)}
function wa(text){const n=window.STORE_CONFIG?.whatsappNumber;if(!n){notify('WhatsApp number is not configured.');return}window.open('https://wa.me/'+n+'?text='+encodeURIComponent(text),'_blank','noopener')}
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
 $('#count').textContent=cart.reduce((s,p)=>s+p.qty,0);$('#total').textContent=ru(total);
 $('#items').innerHTML=cart.length?cart.map(p=>`<div class="line"><span><b>${p.name}</b><br>Colour: ${p.colour} · Size: ${p.size}<br>SKU: ${p.variantSku}<br>${ru(p.price)} × ${p.qty}</span><span><button data-minus="${p.key}">−</button> ${p.qty} <button data-plus="${p.key}">+</button></span></div>`).join(''):'<p>Your bag is waiting for something lovely.</p>';
}
function message(){
 return window.STORE_CONFIG.whatsappGreeting+'\n\n'+cart.map(p=>p.name+' | '+p.colour+' | Size '+p.size+' | SKU '+p.variantSku+' x '+p.qty+' — '+ru(p.price*p.qty)).join('\n')+'\n\nSubtotal: '+ru(cart.reduce((s,p)=>s+p.price*p.qty,0))+'\nPlease confirm availability, delivery and final amount.';
}
fetch('/data/products.json').then(r=>{if(!r.ok)throw Error('catalogue');return r.json()}).then(d=>{products=d;render()}).catch(()=>notify('Catalogue could not be loaded. Please refresh.'));
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-add]');
 if(a){const p=products.find(x=>x.id===a.dataset.add),sel=$('#size-'+p.id),v=p.variants.find(x=>x.sku===sel.value),key=p.id+'-'+v.sku,old=cart.find(x=>x.key===key);
 old?old.qty++:cart.push({...p,key,size:v.size,variantSku:v.sku,qty:1});cartView();notify('Added to your bag');return}
 const plus=e.target.closest('[data-plus]'),minus=e.target.closest('[data-minus]');
 if(plus||minus){const key=(plus||minus).dataset.plus||(plus||minus).dataset.minus,p=cart.find(x=>x.key===key);p.qty+=plus?1:-1;if(p.qty<1)cart=cart.filter(x=>x.key!==key);cartView()}
});
$('#filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));render()};
$('#bag').onclick=()=>{document.body.classList.add('open');cartView()};$('#close').onclick=()=>document.body.classList.remove('open');$('#shade').onclick=()=>document.body.classList.remove('open');
$('#wa').onclick=()=>cart.length?wa(message()):notify('Your bag is empty');
$('#pay').onclick=()=>{if(!cart.length)return notify('Your bag is empty');if(!window.STORE_CONFIG.onlinePaymentUrl)return notify('Online payment is not configured yet. Please order on WhatsApp.');window.open(window.STORE_CONFIG.onlinePaymentUrl,'_blank','noopener')};
$('#contact-wa').onclick=e=>{e.preventDefault();wa('Hello Fashionable Andaaz! I would like to know more about your collection.')};
$('#menu').onclick=()=>$('#mobile').classList.toggle('show');$('#year').textContent=new Date().getFullYear();cartView();
