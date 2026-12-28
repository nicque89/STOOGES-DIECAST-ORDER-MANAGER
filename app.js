/* STOOGES DIECAST ORDER MANAGER V1.1.2 — navigation, activity, pricing, ETA, storage and iOS fixes */
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const menus={OVERVIEW:['DASHBOARD','ACTION REQUIRED','COMING SOON RELEASE'],'PREORDER BATCH':['BATCH LIST','ACTIVE BATCHES','CREATE NEW BATCH','ITEM LISTING','BATCH SUMMARY'],'PARTNER ALLOCATION':['PARTNER ALLOCATION','SUPPLIER SUBMISSION','ORDER SUMMARY'],'MASTER INVOICE':['SUPPLIER INVOICES','OUTSTANDING INVOICES','PARTNER INVOICES','PAYMENT RECORDS'],'RECONCILIATION':['ORDER VS INVOICE','INVOICE VS RECEIVING','HISTORY'],'SHIPMENT & RECEIVING':['SHIPMENT & TRACKING','RECEIVING CHECKLIST'],'ORDER HISTORY':['ORDER SEARCH','ORDER DETAILS'],'REPORTS':['PERFORMANCE OVERVIEW','PARTNER PERFORMANCE','BATCH & SUPPLIER REPORT','FINANCIAL SUMMARY'],'SETTINGS':['SUPPLIER MANAGEMENT','BRAND MANAGEMENT','ITEM MANAGEMENT','GENERAL SETTINGS'],'PERSONAL WORKSPACE':['CUSTOMER DATABASE','CUSTOMER ORDERS','CUSTOMER ORDER SEARCH','INVOICE GENERATOR','PAYMENT TRACKER','PERSONAL SALES REPORT']};
const seed={suppliers:[],brands:[],batches:[],items:[],allocations:[],supplierInvoices:[],partnerInvoices:[],shipments:[],receivings:[],customers:[],customerOrders:[],activity:[],theme:'dark'};
let db=structuredClone(seed),menu='OVERVIEW',sub='DASHBOARD',selectedBatch='b1';
const id=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random());
let cloudReady=false, cloudTimer=null, cloudBusy=false, workspaceId=null, partnerCode=null, cloudLastError='', cloudChannel=null;
const SHARED_KEYS=['suppliers','brands','batches','items','allocations','supplierInvoices','partnerInvoices','shipments','receivings','activity'];
const PERSONAL_KEYS=['customers','customerOrders','theme'];
const productImageUrls=new Map();
function persist(){
  try{localStorage.setItem('stooges-v108-backup',JSON.stringify(db));}catch(e){}
  if(window.indexedDB){const req=indexedDB.open('StoogesOrderManagerV108',1);req.onupgradeneeded=()=>req.result.createObjectStore('state');req.onsuccess=()=>{const tx=req.result.transaction('state','readwrite');tx.objectStore('state').put(db,'main');tx.oncomplete=()=>req.result.close()}}
  if(cloudReady && supabaseClient && workspaceId && partnerCode){clearTimeout(cloudTimer);setCloudStatus('SAVING…');cloudTimer=setTimeout(()=>syncCloud(),500);}
}
function load(){return new Promise(resolve=>{try{const r=indexedDB.open('StoogesOrderManagerV108',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>{const q=r.result.transaction('state').objectStore('state').get('main');q.onsuccess=()=>{if(q.result)db=q.result;else {const old=localStorage.getItem('stooges-v108-backup');if(old)try{db=JSON.parse(old)}catch(e){}}r.result.close();resolve()};q.onerror=()=>resolve()};r.onerror=()=>resolve()}catch(e){resolve()}})}
function setCloudStatus(t,isError=false){const el=$('#cloudStatus');if(el){el.textContent=t;el.classList.toggle('cloud-error',!!isError)}}
function pickKeys(keys){const o={};keys.forEach(k=>o[k]=db[k]);return o}
async function syncCloud(){
  if(cloudBusy||!cloudReady||!workspaceId||!partnerCode)return;
  cloudBusy=true;
  try{
    const rows=[
      {workspace_id:workspaceId,scope:'SHARED',partner_code:'SHARED',payload:pickKeys(SHARED_KEYS),updated_by:signedInUser.id},
      {workspace_id:workspaceId,scope:'PERSONAL',partner_code:partnerCode,payload:pickKeys(PERSONAL_KEYS),updated_by:signedInUser.id}
    ];
    for(const row of rows){
      const {error}=await supabaseClient.from('app_state').upsert(row,{onConflict:'workspace_id,scope,partner_code'});
      if(error)throw error;
    }
    cloudLastError='';setCloudStatus('CLOUD SYNCED');
  }catch(e){cloudLastError=e.message||String(e);setCloudStatus('SYNC ERROR · '+cloudLastError,true);console.error('STOOGES cloud sync failed',e)}
  finally{cloudBusy=false}
}

function applyRemoteRow(row){
  if(!row?.payload)return;
  if(row.scope==='SHARED')Object.assign(db,row.payload);
  if(row.scope==='PERSONAL'&&row.partner_code===partnerCode)Object.assign(db,row.payload);
  try{localStorage.setItem('stooges-v108-backup',JSON.stringify(db));}catch(e){}
  renderHome();if($('#module')?.classList.contains('active'))render();
  setCloudStatus('CLOUD UPDATED');
}
function subscribeCloud(){
  if(cloudChannel)supabaseClient.removeChannel(cloudChannel);
  cloudChannel=supabaseClient.channel('stooges-state-'+workspaceId+'-'+partnerCode)
    .on('postgres_changes',{event:'*',schema:'public',table:'app_state',filter:'workspace_id=eq.'+workspaceId},payload=>{
      if(payload.eventType==='DELETE')return;
      const row=payload.new;
      if(row.scope==='SHARED'||(row.scope==='PERSONAL'&&row.partner_code===partnerCode)){applyRemoteRow(row);if(row.scope==='SHARED')hydrateProductImages().then(()=>{if($('#module')?.classList.contains('active'))render()});}
    }).subscribe();
}

async function pullCloudState(){
  const {data,error}=await supabaseClient.from('app_state').select('scope,partner_code,payload').eq('workspace_id',workspaceId);
  if(error)throw error;
  const shared=data?.find(x=>x.scope==='SHARED'&&x.partner_code==='SHARED');
  const personal=data?.find(x=>x.scope==='PERSONAL'&&x.partner_code===partnerCode);
  if(shared?.payload)Object.assign(db,shared.payload);
  if(personal?.payload){const legacyActivity=personal.payload.activity||[];Object.assign(db,personal.payload);if(legacyActivity.length){const merged=[...(db.activity||[]),...legacyActivity];const seen=new Set();db.activity=merged.filter(a=>{const k=a.id||a.date+'|'+a.action+'|'+a.detail;if(seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,300)}}
  cloudReady=true;persist();subscribeCloud();setCloudStatus('CLOUD SYNC READY');
}
async function establishWorkspace(user){
  const {data:members,error}=await supabaseClient.from('workspace_members').select('workspace_id,partner_code,role').eq('user_id',user.id);
  if(error)throw error;
  if(!members?.length)throw new Error('No workspace membership found for this account.');
  const own=members[0];workspaceId=own.workspace_id;partnerCode=String(own.partner_code||'NICK').toUpperCase();
  if(!['NICK','SCUBY','NEL'].includes(partnerCode))throw new Error('Unsupported partner code: '+partnerCode);
  return {workspaceId,partnerCode,role:own.role};
}
function currentActor(){const code=String(partnerCode||signedInUser?.user_metadata?.partner_code||'').toUpperCase();if(code==='NICK')return 'Nick';if(code==='SCUBY')return 'Scuby';if(code==='NEL')return 'Nel';return 'User not identified'}
function log(action,detail){const actor=currentActor();db.activity.unshift({id:id(),date:new Date().toISOString(),action,detail,user:actor,partnerCode});db.activity=db.activity.slice(0,300);persist()}
function supplierName(sid){return db.suppliers.find(x=>x.id===sid)?.name||'NOT LINKED'}
function batchItems(bid){return db.items.filter(x=>x.batchId===bid)}
function money(n){return 'RM '+Number(n||0).toFixed(2)}
function goHome(){moduleHistory=[];menu='OVERVIEW';sub='DASHBOARD';$('#module').classList.remove('active');$('#home').classList.add('active');renderHome()}
function applyTheme(){document.body.dataset.theme=db.theme||'dark';$('#themeToggle').textContent=db.theme==='dark'?'☀️ DARK':'🌙 LIGHT'}
$('#themeToggle').onclick=()=>{db.theme=db.theme==='dark'?'light':'dark';applyTheme();persist()};
$('#today').textContent=new Intl.DateTimeFormat('en-MY',{weekday:'short',day:'2-digit',month:'short',year:'numeric'}).format(new Date());
$('#brandHome').onclick=e=>{e.preventDefault();goHome()};$('#backHome').onclick=goHome;
function drawer(){let d=$('#navDrawer');if(!d){d=document.createElement('aside');d.id='navDrawer';d.className='nav-drawer';d.innerHTML='<div class="drawer-head"><b>MAIN MENU</b><button id="drawerClose" class="remove-btn">✕</button></div><div id="drawerLinks"></div>';document.body.append(d);$('#drawerClose').onclick=()=>d.classList.remove('open')}$('#drawerLinks').innerHTML=Object.keys(menus).map((m,i)=>`<button class="drawer-link" data-m="${esc(m)}"><span>${String(i+1).padStart(2,'0')}</span>${esc(m)}</button>`).join('');$('#drawerLinks').querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>openModule(b.dataset.m));d.classList.toggle('open')}
$('#mobileMenu').onclick=drawer;

// iOS-only edge-swipe back navigation. Ignore form controls, horizontal carousels and modals.
let moduleHistory=[];
function isIOSDevice(){return /iPhone|iPad|iPod/.test(navigator.userAgent)|| (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function goPrevious(){if($('#navDrawer')?.classList.contains('open')){$('#navDrawer').classList.remove('open');return}if(moduleHistory.length){const prev=moduleHistory.pop();if(prev.menu==='OVERVIEW'){goHome();return}menu=prev.menu;sub=prev.sub;openModule(menu,sub)}else if($('#module')?.classList.contains('active'))goHome()}
if(isIOSDevice()){let sx=0,sy=0,tracking=false;document.addEventListener('touchstart',e=>{if(e.touches.length!==1)return;const t=e.target;if(t.closest('input,textarea,select,button,a,[contenteditable="true"],.modal-backdrop,.nav-drawer'))return;sx=e.touches[0].clientX;sy=e.touches[0].clientY;tracking=sx<24},{passive:true});document.addEventListener('touchend',e=>{if(!tracking)return;tracking=false;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(dx>85&&Math.abs(dy)<65)goPrevious()},{passive:true})}

function openModule(m,s){if($('#module')?.classList.contains('active')&&(menu!==m||sub!==(s||menus[m][0])))moduleHistory.push({menu,sub});menu=m;sub=s||menus[m][0];$('#home').classList.remove('active');$('#module').classList.add('active');$('#moduleEyebrow').textContent=m;$('#moduleTitle').textContent=m;$('#subnav').innerHTML=menus[m].map(x=>`<button class="${x===sub?'active':''}" data-sub="${esc(x)}">${esc(x)}</button>`).join('');$('#subnav').querySelectorAll('button').forEach(b=>b.onclick=()=>openModule(m,b.dataset.sub));$('#navDrawer')?.classList.remove('open');render()}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{const [m,s]=b.dataset.go.split('|');openModule(m,s)});
function modal(title,body,onSave){const el=document.createElement('div');el.className='modal-backdrop';el.innerHTML=`<div class="item-modal"><div class="panel-head"><h4>${esc(title)}</h4><button class="remove-btn" data-x>CLOSE ✕</button></div><div class="form-grid">${body}</div><div class="modal-actions"><button class="outline-btn" data-x>CANCEL</button><button class="gold-btn" id="saveModal">SAVE</button></div><div id="modalError" class="error-text"></div></div>`;document.body.append(el);el.querySelectorAll('[data-x]').forEach(x=>x.onclick=()=>el.remove());el.querySelector('#saveModal').onclick=async()=>{const btn=el.querySelector('#saveModal');btn.disabled=true;btn.textContent='SAVING…';try{await onSave(el);el.remove();persist();render()}catch(e){el.querySelector('#modalError').textContent=e.message||'Unable to save';btn.disabled=false;btn.textContent='SAVE'}};return el}
function field(label,name,value='',type='text',extra=''){return `<div class="span-2"><label>${esc(label)}</label><input id="f_${name}" type="${type}" value="${esc(value)}" ${extra}></div>`}
function selectField(label,name,opts,val){return `<div class="span-2"><label>${esc(label)}</label><select id="f_${name}">${opts.map(o=>`<option value="${esc(o.value)}" ${o.value===val?'selected':''}>${esc(o.label)}</option>`).join('')}</select></div>`}
function val(el,n){return el.querySelector('#f_'+n)?.value?.trim()||''}
function supplierOptions(){return db.suppliers.filter(x=>x.status==='ACTIVE').map(x=>({value:x.id,label:x.name}))}
function brandOptions(){return db.brands.filter(x=>x.status==='ACTIVE').map(x=>({value:x.name,label:x.name}))}
function addSupplier(x){modal('ADD SUPPLIER',field('SUPPLIER NAME','name') ,m=>{const n=val(m,'name').toUpperCase();if(!n)throw Error('Supplier name required');if(db.suppliers.some(s=>s.name.toLowerCase()===n.toLowerCase()))throw Error('Supplier already exists');db.suppliers.push({id:id(),name:n,status:'ACTIVE'});log('SUPPLIER ADDED',n)})}
function editSupplier(x){modal('EDIT SUPPLIER',field('SUPPLIER NAME','name',x.name),m=>{const n=val(m,'name').toUpperCase();if(!n)throw Error('Name required');x.name=n;log('SUPPLIER UPDATED',n)})}
function addBrand(x){modal('ADD BRAND',field('BRAND NAME','name'),m=>{const n=val(m,'name').toUpperCase();if(!n)throw Error('Brand required');if(db.brands.some(b=>b.name===n))throw Error('Brand already exists');db.brands.push({id:id(),name:n,status:'ACTIVE'});log('BRAND ADDED',n)})}
function addBatch(x){const b=x||{};modal(x?'EDIT BATCH':'CREATE NEW BATCH',selectField('SUPPLIER','supplier',supplierOptions(),b.supplierId||'s1')+selectField('BRAND','brand',brandOptions(),b.brand||'KAIDO HOUSE')+field('PO OPEN DATE','open',b.open||'2026-12-28','date')+field('PO DEADLINE','deadline',b.deadline||'2026-12-30','date'),m=>{const supplierId=val(m,'supplier'),brand=val(m,'brand'),open=val(m,'open'),deadline=val(m,'deadline');if(!supplierId||!brand||!open||!deadline)throw Error('Complete all required fields');if(deadline<open)throw Error('Deadline cannot be before open date');if(x){Object.assign(x,{supplierId,brand,open,deadline,name:brand+' ('+open.slice(8,10)+'/'+open.slice(5,7)+')'});log('BATCH UPDATED',x.name)}else{const z={id:id(),supplierId,brand,open,deadline,name:brand+' ('+open.slice(8,10)+'/'+open.slice(5,7)+')',status:status(open,deadline)};db.batches.push(z);selectedBatch=z.id;log('BATCH CREATED',z.name)}})}
function localDateISO(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
function status(open,deadline){const d=localDateISO();return d<open?'UPCOMING':d<=deadline?'ACTIVE':'CLOSED'}
function addItem(x,batchId){
  const b=x||{};const batchOpts=db.batches.map(z=>({value:z.id,label:z.name}));
  const form=selectField('BATCH','batch',batchOpts,b.batchId||batchId||selectedBatch)+field('ITEM CODE','code',b.code||'')+field('ITEM NAME','name',b.name||'')+selectField('BRAND','brand',brandOptions(),b.brand||db.batches.find(z=>z.id===(b.batchId||batchId||selectedBatch))?.brand)+field('RRP (RM)','rrp',b.rrp??'','number','step="0.01" min="0" placeholder="Enter RRP"')+field('DISCOUNT / MARGIN (%)','discount',b.discount??'','number','step="0.01" min="0" max="100" placeholder="Enter %"')+field('COST (RM)','cost',b.cost??'','number','step="0.01" readonly placeholder="Auto calculated"')+field('PACKAGING','packaging',b.packaging||'BOX')+`<div class="span-2 eta-field"><label>ETA TYPE</label><select id="f_etaType"><option value="">SELECT ETA TYPE</option><option value="SINGLE_MONTH" ${((b.etaType|| (b.eta?'SINGLE_MONTH':''))==='SINGLE_MONTH')?'selected':''}>SINGLE MONTH</option><option value="DATE_RANGE" ${b.etaType==='DATE_RANGE'?'selected':''}>DATE RANGE</option></select></div><div class="span-2 eta-field" id="etaSingleWrap" ${((b.etaType|| (b.eta?'SINGLE_MONTH':''))==='SINGLE_MONTH')?'':'hidden'}><label>SELECT MONTH</label><input id="f_etaMonth" type="month" value="${esc(b.etaMonth||(b.eta?String(b.eta).slice(0,7):''))}"></div><div class="span-2 eta-field" id="etaRangeWrap" ${b.etaType==='DATE_RANGE'?'':'hidden'}><label>ETA DATE RANGE</label><div class="eta-range"><label class="eta-date-field"><span>FROM</span><input id="f_etaFrom" type="month" aria-label="ETA from month" value="${esc(b.etaFrom||'')}"></label><span class="eta-to-label">TO</span><label class="eta-date-field"><span>TO</span><input id="f_etaTo" type="month" aria-label="ETA to month" min="${esc(b.etaFrom||'')}" value="${esc(b.etaTo||'')}"></label></div></div>`+`<div class="span-2"><label>PRODUCT IMAGE PREVIEW</label><div class="image-preview-area" id="itemImagePreview">${b.imagePath||b.image?`<img src="${b.imagePath?esc(productImageUrls.get(b.id)||''):esc(b.image)}" alt="Product image">`:'No product image selected'}</div><label>UPLOAD IMAGE</label><input id="f_file" type="file" accept="image/jpeg,image/png,image/webp"></div>`;
  const m=modal(x?'EDIT ITEM':'ADD ITEM',form,async el=>{
    const code=val(el,'code').toUpperCase();if(!code)throw Error('Item code required');if(db.items.some(i=>i.code===code&&i.id!==x?.id))throw Error('Duplicate item code');
    const rrp=val(el,'rrp')===''?null:Number(val(el,'rrp'));const discount=val(el,'discount')===''?null:Number(val(el,'discount'));
    if(rrp!==null&&(!Number.isFinite(rrp)||rrp<0))throw Error('RRP must be zero or higher');if(discount!==null&&(!Number.isFinite(discount)||discount<0||discount>100))throw Error('Discount / Margin must be between 0 and 100');
    const cost=rrp===null||discount===null?null:Math.round((rrp*(1-discount/100)+Number.EPSILON)*100)/100;
    const etaType=val(el,'etaType');let etaMonth=null,etaFrom=null,etaTo=null,eta=null;if(etaType==='SINGLE_MONTH'){etaMonth=val(el,'etaMonth');if(!etaMonth)throw Error('Select ETA month');eta=etaMonth+'-01'}else if(etaType==='DATE_RANGE'){etaFrom=val(el,'etaFrom');etaTo=val(el,'etaTo');if(!etaFrom||!etaTo)throw Error('Select both ETA FROM and TO months');if(etaTo<etaFrom)throw Error('ETA TO cannot be earlier than ETA FROM');eta=etaFrom+'-01'}else if(etaType)throw Error('Select a valid ETA type');const obj={...(x||{id:id(),label:''}),batchId:val(el,'batch'),code,name:val(el,'name').toUpperCase(),brand:val(el,'brand'),rrp,discount,cost,packaging:val(el,'packaging'),etaType,etaMonth,etaFrom,etaTo,eta};
    if(!obj.name)throw Error('Item name required');
    const file=el.querySelector('#f_file').files[0];
    if(file){
      if(file.size>5*1024*1024)throw Error('Image exceeds 5 MB. Please choose a smaller image.');
      if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Only JPG, PNG or WEBP images are supported.');
      if(!supabaseClient||!signedInUser||!workspaceId)throw Error('Please sign in before uploading product images.');
      const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const path=`${workspaceId}/${obj.id}/${Date.now()}.${ext}`;
      const {data:uploaded,error:uploadError}=await supabaseClient.storage.from('product-images').upload(path,file,{contentType:file.type,upsert:true});
      if(uploadError)throw Error('Image upload failed: '+uploadError.message);
      obj.imagePath=uploaded.path;delete obj.image;
      const {data:signed,error:signedError}=await supabaseClient.storage.from('product-images').createSignedUrl(uploaded.path,86400);
      if(signedError)throw Error('Image uploaded but preview link could not be created: '+signedError.message);
      productImageUrls.set(obj.id,signed.signedUrl);
    } else if(x?.imagePath){obj.imagePath=x.imagePath;}
    if(x)Object.assign(x,obj);else db.items.push(obj);
    log(x?'ITEM UPDATED':'ITEM ADDED',code);
  });
  const rrpInput=m.querySelector('#f_rrp'),discInput=m.querySelector('#f_discount'),costInput=m.querySelector('#f_cost');
  const recalc=()=>{const r=rrpInput.value.trim(),d=discInput.value.trim();costInput.value=r===''||d===''?'':(Math.round((Number(r)*(1-Number(d)/100)+Number.EPSILON)*100)/100).toFixed(2)};
  rrpInput.addEventListener('input',recalc);discInput.addEventListener('input',recalc);recalc();
  const etaTypeInput=m.querySelector('#f_etaType'),singleWrap=m.querySelector('#etaSingleWrap'),rangeWrap=m.querySelector('#etaRangeWrap'),etaFromInput=m.querySelector('#f_etaFrom'),etaToInput=m.querySelector('#f_etaTo');etaTypeInput.addEventListener('change',()=>{singleWrap.hidden=etaTypeInput.value!=='SINGLE_MONTH';rangeWrap.hidden=etaTypeInput.value!=='DATE_RANGE'});if(etaFromInput&&etaToInput){const syncEtaMin=()=>{etaToInput.min=etaFromInput.value||'';if(etaToInput.value&&etaFromInput.value&&etaToInput.value<etaFromInput.value)etaToInput.value=etaFromInput.value};etaFromInput.addEventListener('change',syncEtaMin);syncEtaMin();}
  m.querySelector('#f_file').addEventListener('change',e=>{const file=e.target.files[0],box=m.querySelector('#itemImagePreview');if(!file){box.textContent='No product image selected';return}const url=URL.createObjectURL(file);box.innerHTML=`<img src="${url}" alt="Selected product image">`});
}
function addAllocation(a){const itemOpts=db.items.map(i=>({value:i.id,label:i.code+' · '+i.name}));modal(a?'EDIT ALLOCATION':'ADD ALLOCATION',selectField('ITEM','item',itemOpts,a?.itemId||db.items[0]?.id)+field('NICK QTY','nick',a?.nick||0,'number','min="0"')+field('SCUBY QTY','scuby',a?.scuby||0,'number','min="0"')+field('NEL QTY','nel',a?.nel||0,'number','min="0"'),m=>{const d={itemId:val(m,'item'),nick:+val(m,'nick'),scuby:+val(m,'scuby'),nel:+val(m,'nel')};if(Object.values(d).slice(1).some(n=>!Number.isInteger(n)||n<0))throw Error('Quantities must be non-negative whole numbers');if(a)Object.assign(a,d);else db.allocations.push({id:id(),...d});log('ALLOCATION SAVED',db.items.find(i=>i.id===d.itemId)?.code||'')})}
function addInvoice(type,x){const isSupplier=type==='SUPPLIER';const list=isSupplier?db.supplierInvoices:db.partnerInvoices;const body=(isSupplier?selectField('SUPPLIER','supplier',supplierOptions(),x?.supplierId||'s1'):selectField('PARTNER','partner',['Nick','Scuby','Nel'].map(n=>({value:n,label:n})),x?.partner||'Nick'))+selectField('BATCH','batch',db.batches.map(b=>({value:b.id,label:b.name})),x?.batchId||selectedBatch)+field('INVOICE DATE','date',x?.date||new Date().toISOString().slice(0,10),'date')+selectField('ITEM','item',db.items.map(i=>({value:i.id,label:i.code+' · '+i.name})),x?.lines?.[0]?.itemId||db.items[0]?.id)+field('QUANTITY','qty',x?.lines?.[0]?.qty||1,'number','min="1"')+field('UNIT COST (RM)','cost',x?.lines?.[0]?.cost??0,'number','step="0.01"')+field('SHIPPING (RM)','shipping',x?.shipping||0,'number','step="0.01"')+selectField('PAYMENT STATUS','status',['UNPAID','PARTIAL','PAID'].map(n=>({value:n,label:n})),x?.status||'UNPAID');modal((x?'EDIT ':'ADD ')+type+' INVOICE',body,m=>{const itemId=val(m,'item'),qty=+val(m,'qty'),cost=+val(m,'cost'),shipping=+val(m,'shipping');if(!Number.isInteger(qty)||qty<1||cost<0||shipping<0)throw Error('Check quantity, cost and shipping');const line={itemId,qty,cost,amount:qty*cost};const obj={id:x?.id||id(),...(isSupplier?{supplierId:val(m,'supplier')}:{partner:val(m,'partner')}),batchId:val(m,'batch'),date:val(m,'date'),lines:[line],shipping,total:line.amount+shipping,status:val(m,'status')};if(x)Object.assign(x,obj);else list.push(obj);log(type+' INVOICE SAVED',obj.id)})}
function addShipment(s){modal(s?'EDIT SHIPMENT':'CREATE SHIPMENT',selectField('SUPPLIER INVOICE','invoice',db.supplierInvoices.map(i=>({value:i.id,label:i.id+' · '+supplierName(i.supplierId)})),s?.invoiceId||db.supplierInvoices[0]?.id||'')+field('TRACKING NUMBER','tracking',s?.tracking||'')+field('CARRIER','carrier',s?.carrier||'')+field('SHIP DATE','date',s?.date||new Date().toISOString().slice(0,10),'date'),m=>{if(!val(m,'invoice'))throw Error('Add supplier invoice first');const obj={id:s?.id||id(),invoiceId:val(m,'invoice'),tracking:val(m,'tracking'),carrier:val(m,'carrier'),date:val(m,'date'),status:'IN TRANSIT'};if(s)Object.assign(s,obj);else db.shipments.push(obj);log('SHIPMENT SAVED',obj.tracking||obj.id)})}
function addReceiving(s){modal('RECORD RECEIVING',selectField('SHIPMENT','shipment',db.shipments.map(x=>({value:x.id,label:x.tracking||x.id})),s?.shipmentId||db.shipments[0]?.id||'')+field('EXPECTED QTY','expected',s?.expected||1,'number')+field('RECEIVED QTY','received',s?.received||0,'number')+field('NOTES','notes',s?.notes||''),m=>{if(!val(m,'shipment'))throw Error('Create shipment first');const obj={id:s?.id||id(),shipmentId:val(m,'shipment'),expected:+val(m,'expected'),received:+val(m,'received'),notes:val(m,'notes'),date:new Date().toISOString()};if(s)Object.assign(s,obj);else db.receivings.push(obj);log('RECEIVING SAVED',obj.received+'/'+obj.expected)})}
function addCustomer(c){modal(c?'EDIT CUSTOMER':'ADD CUSTOMER',field('CUSTOMER NAME','name',c?.name||'')+field('PHONE','phone',c?.phone||'')+field('NOTES','notes',c?.notes||''),m=>{const name=val(m,'name').toUpperCase();if(!name)throw Error('Customer name required');const obj={id:c?.id||id(),name,phone:val(m,'phone'),notes:val(m,'notes')};if(c)Object.assign(c,obj);else db.customers.push(obj);log('CUSTOMER SAVED',name)})}
function addCustomerOrder(o){modal('ADD CUSTOMER ORDER',selectField('CUSTOMER','customer',db.customers.map(c=>({value:c.id,label:c.name})),o?.customerId||db.customers[0]?.id||'')+selectField('ITEM','item',db.items.map(i=>({value:i.id,label:i.code+' · '+i.name})),o?.itemId||db.items[0]?.id)+field('QUANTITY','qty',o?.qty||1,'number')+field('UNIT PRICE (RM)','price',o?.price||0,'number','step="0.01"')+field('AMOUNT PAID (RM)','paid',o?.paid||0,'number','step="0.01"'),m=>{const obj={id:o?.id||id(),customerId:val(m,'customer'),itemId:val(m,'item'),qty:+val(m,'qty'),price:+val(m,'price'),paid:+val(m,'paid')};if(!obj.customerId||!obj.itemId||obj.qty<1)throw Error('Complete customer, item and quantity');if(o)Object.assign(o,obj);else db.customerOrders.push(obj);log('CUSTOMER ORDER SAVED',obj.id)})}
function archive(arr,x,label){if(!confirm('Archive this '+label+'? Related records will be retained.'))return;x.status='ARCHIVED';log(label.toUpperCase()+' ARCHIVED',x.name||x.code||x.id);persist();render()}
function table(headers,rows){return `<div class="table-wrap compact-table"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows||'<tr><td colspan="9">NO RECORDS YET</td></tr>'}</tbody></table></div>`}
function actions(edit,archiveFn){return `<button class="outline-btn" data-edit="${edit}">EDIT</button> <button class="outline-btn" data-archive="${edit}">ARCHIVE</button>`}
function cards(title,desc,button,content){return `<div class="eyebrow">${esc(title)}</div><h3>${esc(title)}</h3><p>${esc(desc||'')}</p><div class="search-row"><input id="filter" placeholder="SEARCH / FILTER RECORDS"><button class="gold-btn" id="add">＋ ${esc(button||'ADD NEW')}</button></div><div id="records">${content}</div>`}
function batchIsOpen(b){const today=localDateISO();return today>=b.open&&today<=b.deadline&&b.status!=='ARCHIVED'}
function etaText(i){if(i.etaType==='DATE_RANGE'&&i.etaFrom&&i.etaTo)return `${monthLabel(i.etaFrom)} – ${monthLabel(i.etaTo)}`;if(i.etaType==='SINGLE_MONTH'&&i.etaMonth)return monthLabel(i.etaMonth);if(i.eta)return new Date(i.eta+'T00:00:00').toLocaleDateString('en-GB');return '—'}
function monthLabel(v){if(!v)return '—';const [y,m]=v.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString('en-MY',{month:'long',year:'numeric'}).toUpperCase()}
function etaState(i){if(i?.received||i?.status==='RECEIVED')return 'RECEIVED';if(!i||!i.etaType)return '—';const today=new Date().toISOString().slice(0,7),from=i.etaType==='DATE_RANGE'?i.etaFrom:i.etaMonth,to=i.etaType==='DATE_RANGE'?i.etaTo:i.etaMonth;if(!from||!to)return '—';if(today<from)return 'UPCOMING';if(today>to)return 'OVERDUE';return 'EXPECTED'}
function etaOverdue(i){return etaState(i)==='OVERDUE'}
function listBatches(activeOnly=false){const visibleBatches=db.batches.filter(b=>b.status!=='ARCHIVED'&&(!activeOnly||batchIsOpen(b)));return `<div class="batch-list-head"><div class="eyebrow">BATCH LIST</div><h3>BATCH LIST</h3><p>Select a batch to inspect all PO items, allocations, invoices and receiving.</p><div class="search-row"><input id="filter" placeholder="SEARCH / FILTER RECORDS"><button class="gold-btn" id="add">＋ CREATE BATCH</button></div></div><div id="records" class="batch-list-compact">${visibleBatches.map(b=>{const open=batchIsOpen(b),items=batchItems(b.id).length;return `<section class="batch-list-card"><div class="batch-list-title"><h3>${esc(b.name)}</h3><span class="po-state">PO ${open?'OPEN':'CLOSED'}</span></div><div class="batch-list-meta">${esc(supplierName(b.supplierId))} · ${esc(b.brand)} · ${b.open} – ${b.deadline} · ${items} ITEMS</div><div class="batch-list-actions"><button class="outline-btn" data-view="${b.id}">VIEW PO ITEMS</button><button class="outline-btn" data-edit="${b.id}">EDIT</button><button class="outline-btn" data-archive="${b.id}">ARCHIVE</button></div></section>`}).join('')||'<p class="muted">No batches yet.</p>'}</div>`}
function batchDetail(b){const its=batchItems(b.id),open=batchIsOpen(b);return `<div class="panel batch-detail-panel"><div class="panel-head"><div><h3 class="batch-detail-title">${esc(b.name)}</h3><small>${esc(supplierName(b.supplierId))} · ${esc(b.brand)} · ${b.open} · DEADLINE ${b.deadline}</small><div class="po-state">PO ${open?'OPEN':'CLOSED'}</div></div><button class="gold-btn" id="addBatchItem">＋ ADD ITEM</button></div>${its.map((i,n)=>`<div class="submission-row batch-item-row compact-item-row" data-item-row="${i.id}"><div class="batch-item-copy"><b>${esc(i.label||String.fromCharCode(65+n))} · ${esc(i.code)}</b><strong>${esc(i.name)}</strong><small>RRP ${i.rrp==null?'—':money(i.rrp)} · COST ${i.cost==null?'—':money(i.cost)} · ETA ${esc(etaText(i))} · ${etaState(i)}</small>${(i.imagePath&&productImageUrls.get(i.id))?`<img class="batch-product-image" src="${esc(productImageUrls.get(i.id))}" alt="${esc(i.code)}">`:i.image?`<img class="batch-product-image" src="${esc(i.image)}" alt="${esc(i.code)}">`:'<small>NO PRODUCT IMAGE</small>'}</div><span class="row-actions"><button class="outline-btn" data-edit-item="${i.id}">EDIT</button></span></div>`).join('')||'<p>No items in this batch.</p>'}<h4 class="batch-total">TOTAL ITEMS: ${its.length} · TOTAL ALLOCATED: ${its.reduce((s,i)=>s+allocTotal(i.id),0)} UNITS</h4></div>`}
function allocTotal(itemId){const a=db.allocations.find(x=>x.itemId===itemId);return a?(+a.nick||0)+(+a.scuby||0)+(+a.nel||0):0}
function render(){const c=$('#moduleContent');let out='';
if(sub==='DASHBOARD'){const total=db.allocations.reduce((s,a)=>s+a.nick+a.scuby+a.nel,0),outstanding=db.supplierInvoices.filter(x=>x.status!=='PAID').reduce((s,x)=>s+x.total,0);out=`<div class="stats-grid"><div class="stat-card"><span class="stat-label">BATCHES</span><strong>${db.batches.length}</strong></div><div class="stat-card"><span class="stat-label">ITEMS</span><strong>${db.items.length}</strong></div><div class="stat-card"><span class="stat-label">ALLOCATED QTY</span><strong>${total}</strong></div><div class="stat-card"><span class="stat-label">SUPPLIER OUTSTANDING</span><strong>${money(outstanding)}</strong></div></div><h3>RECENT BATCHES</h3>${db.batches.map(b=>`<div class="submission-row"><b>${esc(b.name)}</b><button class="outline-btn" data-view="${b.id}">VIEW</button></div>`).join('')}<h3>RECENT ACTIVITY</h3>${db.activity.slice(0,10).map(a=>`<div class="activity-compact-row"><span><b>${esc(a.action)}</b> · ${esc(a.detail)} · ${esc(a.user&&a.user!=='User'?a.user:({NICK:'Nick',SCUBY:'Scuby',NEL:'Nel'}[String(a.partnerCode||'').toUpperCase()]||'User not identified'))}</span><time>${new Date(a.date).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</time></div>`).join('')}<button class="text-btn" id="viewAllActivity">VIEW ALL ACTIVITY →</button>`;}
else if(sub==='BATCH LIST')out=listBatches(false);
else if(sub==='ACTIVE BATCHES')out=listBatches(true);
else if(sub==='CREATE NEW BATCH')out=`<h3>CREATE NEW BATCH</h3><p>Create and save a batch record.</p><button class="gold-btn" id="add">＋ CREATE BATCH</button>`;
else if(sub==='ITEM LISTING')out=cards('ITEM LISTING','Master item catalogue. Product images are stored locally and persist across refresh.','ADD ITEM',db.items.map(i=>`<div class="submission-row"><span>${(i.imagePath&&productImageUrls.get(i.id))?`<img src="${esc(productImageUrls.get(i.id))}" style="width:64px;height:64px;object-fit:contain;vertical-align:middle">`:i.image?`<img src="${i.image}" style="width:64px;height:64px;object-fit:contain;vertical-align:middle">`:''}<b>${esc(i.code)}</b><small>${esc(i.name)} · ${esc(i.brand)} · ${esc(db.batches.find(b=>b.id===i.batchId)?.name||'NO BATCH')} · ${money(i.cost)}</small></span><button class="outline-btn" data-edit-item="${i.id}">EDIT</button></div>`).join(''));
else if(sub==='BATCH SUMMARY')out=`<h3>BATCH SUMMARY</h3>${db.batches.map(b=>`<div class="submission-row"><b>${esc(b.name)}</b><span>${batchItems(b.id).length} items · ${batchItems(b.id).reduce((s,i)=>s+allocTotal(i.id),0)} allocated</span></div>`).join('')}`;
else if(sub==='PARTNER ALLOCATION')out=cards('PARTNER ALLOCATION','Edit quantity for each partner. Allocation does not change original preorder quantities.','ADD ALLOCATION',db.items.map(i=>{const a=db.allocations.find(x=>x.itemId===i.id)||{nick:0,scuby:0,nel:0};return `<div class="submission-row"><span><b>${esc(i.code)}</b><small>${esc(i.name)} · Nick ${a.nick} / Scuby ${a.scuby} / Nel ${a.nel} · Total ${a.nick+a.scuby+a.nel}</small></span><button class="outline-btn" data-alloc="${a.id||''}" data-item="${i.id}">EDIT QTY</button></div>`}).join(''));
else if(sub==='SUPPLIER SUBMISSION')out=`<h3>SUPPLIER SUBMISSION</h3>${db.batches.map(b=>`<div class="panel"><h4>${esc(b.name)} · ${esc(supplierName(b.supplierId))}</h4>${batchItems(b.id).map((i,n)=>`<div class="submission-row">${i.label||String.fromCharCode(65+n)} - ${esc(i.code)}: ${allocTotal(i.id)} UNITS</div>`).join('')}<b>TOTAL: ${batchItems(b.id).reduce((s,i)=>s+allocTotal(i.id),0)} UNITS</b><button class="outline-btn" data-copy="${b.id}">COPY SUBMISSION</button></div>`).join('')}`;
else if(sub==='ORDER SUMMARY')out=`<h3>PARTNER ORDER SUMMARY</h3>${['nick','scuby','nel'].map(p=>`<div class="submission-row"><b>${p.toUpperCase()}</b><strong>${db.allocations.reduce((s,a)=>s+(+a[p]||0),0)} UNITS</strong></div>`).join('')}`;
else if(sub==='SUPPLIER INVOICES'||sub==='INVOICE LIST'||sub==='OUTSTANDING INVOICES')out=cards(sub==='OUTSTANDING INVOICES'?'OUTSTANDING INVOICES':'SUPPLIER INVOICES','Supplier invoices are separate records; reconciliation links by batch and item.','ADD SUPPLIER INVOICE',(sub==='OUTSTANDING INVOICES'?db.supplierInvoices.filter(i=>i.status!=='PAID'):db.supplierInvoices).map(i=>`<div class="submission-row"><span><b>${esc(i.id)}</b><small>${esc(supplierName(i.supplierId))} · ${i.date} · ${money(i.total)} · ${i.status}</small></span><button class="outline-btn" data-invoice="${i.id}">VIEW / EDIT</button></div>`).join(''));
else if(sub==='PARTNER INVOICES')out=cards('PARTNER INVOICES','Separate invoice records for each partner.','ADD PARTNER INVOICE',db.partnerInvoices.map(i=>`<div class="submission-row"><span><b>${esc(i.partner)} · ${esc(i.id)}</b><small>${i.date} · ${money(i.total)} · ${i.status}</small></span><button class="outline-btn" data-invoice="${i.id}" data-type="partner">VIEW / EDIT</button></div>`).join(''));
else if(sub==='PAYMENT RECORDS')out=`<h3>PAYMENT RECORDS</h3>${[...db.supplierInvoices,...db.partnerInvoices].map(i=>`<div class="submission-row"><b>${esc(i.id)}</b><span>${money(i.total)} · ${i.status}</span></div>`).join('')}`;
else if(sub==='ORDER VS INVOICE'||sub==='INVOICE VS RECEIVING'||sub==='HISTORY')out=`<h3>RECONCILIATION · ${esc(sub)}</h3>${db.batches.map(b=>{const po=batchItems(b.id).reduce((s,i)=>s+allocTotal(i.id),0),si=db.supplierInvoices.filter(x=>x.batchId===b.id).reduce((s,x)=>s+x.lines.reduce((z,l)=>z+l.qty,0),0),pi=db.partnerInvoices.filter(x=>x.batchId===b.id).reduce((s,x)=>s+x.lines.reduce((z,l)=>z+l.qty,0),0);return `<div class="submission-row"><span><b>${esc(b.name)}</b><small>Allocation ${po} · Supplier invoice ${si} · Partner invoice ${pi}</small></span><strong>${si===pi&&si>0?'MATCHED':si===0?'PENDING':si>pi?'SHORT':'EXTRA'}</strong></div>`}).join('')}`;
else if(sub==='SHIPMENT & TRACKING')out=cards('SHIPMENT & TRACKING','Shipment can be created once a supplier invoice exists.','CREATE SHIPMENT',db.shipments.map(s=>`<div class="submission-row"><span><b>${esc(s.tracking||s.id)}</b><small>${esc(s.carrier)} · ${s.date} · ${s.status}</small></span><button class="outline-btn" data-shipment="${s.id}">EDIT</button></div>`).join(''));
else if(sub==='RECEIVING CHECKLIST')out=cards('RECEIVING CHECKLIST','Record full or partial receiving against shipment.','RECORD RECEIVING',db.receivings.map(r=>`<div class="submission-row"><span><b>${r.received}/${r.expected} UNITS</b><small>${esc(r.notes)} · ${new Date(r.date).toLocaleDateString()}</small></span><strong>${r.received===r.expected?'COMPLETE':r.received<r.expected?'SHORT':'EXCESS'}</strong></div>`).join(''));
else if(sub==='ORDER SEARCH'||sub==='ORDER DETAILS')out=`<div class="eyebrow">ACTIVITY HISTORY</div><h3>ACTIVITY HISTORY</h3><div class="search-row"><input id="activityFilter" placeholder="SEARCH ACTIVITY / ITEM / USER"><select id="activityUser"><option value="">ALL USERS</option><option>Nick</option><option>Scuby</option><option>Nel</option></select><select id="activityType"><option value="">ALL ACTIONS</option>${[...new Set(db.activity.map(a=>a.action))].map(a=>`<option>${esc(a)}</option>`).join('')}</select></div><div id="activityHistoryRows"></div><div class="activity-pagination"><button class="outline-btn" id="activityPrev">PREVIOUS</button><span id="activityPageLabel"></span><button class="outline-btn" id="activityNext">NEXT</button></div>`;
else if(sub.includes('REPORT')||sub==='FINANCIAL SUMMARY'){const totalQty=db.allocations.reduce((s,a)=>s+a.nick+a.scuby+a.nel,0),supTotal=db.supplierInvoices.reduce((s,i)=>s+i.total,0),partnerTotal=db.partnerInvoices.reduce((s,i)=>s+i.total,0);out=`<h3>${esc(sub)}</h3><div class="stats-grid"><div class="stat-card"><span class="stat-label">BATCHES</span><strong>${db.batches.length}</strong></div><div class="stat-card"><span class="stat-label">ITEMS</span><strong>${db.items.length}</strong></div><div class="stat-card"><span class="stat-label">ALLOCATED QTY</span><strong>${totalQty}</strong></div><div class="stat-card"><span class="stat-label">SUPPLIER INVOICES</span><strong>${money(supTotal)}</strong></div></div><div class="submission-row">Partner invoices total <b>${money(partnerTotal)}</b></div><div class="submission-row">Nick <b>${db.allocations.reduce((s,a)=>s+a.nick,0)} units</b></div><div class="submission-row">Scuby <b>${db.allocations.reduce((s,a)=>s+a.scuby,0)} units</b></div><div class="submission-row">Nel <b>${db.allocations.reduce((s,a)=>s+a.nel,0)} units</b></div><button class="gold-btn" id="exportCsv">EXPORT CSV</button>`}
else if(sub==='SUPPLIER MANAGEMENT')out=cards('SUPPLIER MANAGEMENT','Manage supplier master records.','ADD SUPPLIER',db.suppliers.map(s=>`<div class="submission-row"><span><b>${esc(s.name)}</b><small>${s.status} · linked batches ${db.batches.filter(b=>b.supplierId===s.id).length}</small></span><button class="outline-btn" data-supplier="${s.id}">EDIT</button><button class="outline-btn" data-archive-supplier="${s.id}">ARCHIVE</button></div>`).join(''));
else if(sub==='BRAND MANAGEMENT'||sub==='BRAND & ITEM MANAGEMENT')out=cards('BRAND MANAGEMENT','Manage brand master records.','ADD BRAND',db.brands.map(b=>`<div class="submission-row"><b>${esc(b.name)}</b><span>${db.items.filter(i=>i.brand===b.name).length} items</span></div>`).join(''));
else if(sub==='ITEM MANAGEMENT')out=cards('ITEM MANAGEMENT','Manage item catalogue.','ADD ITEM',db.items.map(i=>`<div class="submission-row"><b>${esc(i.code)} · ${esc(i.name)}</b><button class="outline-btn" data-edit-item="${i.id}">EDIT</button></div>`).join(''));
else if(sub==='GENERAL SETTINGS')out=`<h3>GENERAL SETTINGS</h3><p>Local browser storage is used temporarily in this foundation build; business data is not cloud-synced yet.</p><button class="outline-btn" id="backup">EXPORT BACKUP JSON</button> <button class="outline-btn" id="restore">IMPORT BACKUP JSON</button> <button class="outline-btn" id="reset">CLEAR LOCAL DATA</button><input id="restoreFile" type="file" accept="application/json" hidden>`;
else if(sub==='CUSTOMER DATABASE'||sub==='CUSTOMER ORDER SEARCH')out=cards('CUSTOMER DATABASE','Local demo customer records.','ADD CUSTOMER',db.customers.map(c=>`<div class="submission-row"><span><b>${esc(c.name)}</b><small>${esc(c.phone)}</small></span><button class="outline-btn" data-customer="${c.id}">EDIT</button></div>`).join(''));
else if(sub==='CUSTOMER ORDERS')out=cards('CUSTOMER ORDERS','Personal customer orders, isolated in this local demo profile.','ADD CUSTOMER ORDER',db.customerOrders.map(o=>`<div class="submission-row"><span><b>${esc(db.customers.find(c=>c.id===o.customerId)?.name||'')}</b><small>${esc(db.items.find(i=>i.id===o.itemId)?.code||'')} × ${o.qty} · ${money(o.qty*o.price)} · paid ${money(o.paid)}</small></span></div>`).join(''));
else if(sub==='INVOICE GENERATOR')out=`<h3>INVOICE GENERATOR</h3><p>Customer invoice preview is generated from saved customer orders.</p><button class="gold-btn" id="generateCustomerInvoice">GENERATE PREVIEW</button><div id="customerInvoicePreview"></div>`;
else if(sub==='PAYMENT TRACKER')out=`<h3>PAYMENT TRACKER</h3>${db.customerOrders.map(o=>`<div class="submission-row"><b>${esc(db.customers.find(c=>c.id===o.customerId)?.name||'')}</b><span>${money(o.paid)} paid / ${money(o.qty*o.price)} total</span></div>`).join('')}`;
else if(sub==='PERSONAL SALES REPORT')out=`<h3>PERSONAL SALES REPORT</h3><div class="stats-grid"><div class="stat-card"><span class="stat-label">ORDERS</span><strong>${db.customerOrders.length}</strong></div><div class="stat-card"><span class="stat-label">SALES</span><strong>${money(db.customerOrders.reduce((s,o)=>s+o.qty*o.price,0))}</strong></div><div class="stat-card"><span class="stat-label">PAID</span><strong>${money(db.customerOrders.reduce((s,o)=>s+o.paid,0))}</strong></div></div>`;
else out=`<h3>${esc(sub)}</h3><p>No records yet. Add data from the related module to populate this view.</p>`;
c.innerHTML=out;wire();}
function wireActivityHistory(){let page=0;const size=20,renderPage=()=>{const q=($('#activityFilter')?.value||'').toLowerCase(),u=$('#activityUser')?.value||'',t=$('#activityType')?.value||'';const rows=db.activity.filter(a=>{const actor=a.user&&a.user!=='User'?a.user:({NICK:'Nick',SCUBY:'Scuby',NEL:'Nel'}[String(a.partnerCode||'').toUpperCase()]||'User not identified');return (!u||actor===u)&&(!t||a.action===t)&&(!q||`${a.action} ${a.detail} ${actor}`.toLowerCase().includes(q))}).sort((a,b)=>new Date(b.date)-new Date(a.date));const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,pages-1);$('#activityHistoryRows').innerHTML=rows.slice(page*size,(page+1)*size).map(a=>`<div class="activity-compact-row history-compact-row"><span><b>${esc(a.action)}</b> · ${esc(a.detail)} · ${esc(a.user&&a.user!=='User'?a.user:({NICK:'Nick',SCUBY:'Scuby',NEL:'Nel'}[String(a.partnerCode||'').toUpperCase()]||'User not identified'))}</span><time>${new Date(a.date).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})}</time></div>`).join('')||'<p class="muted">No activity found.</p>';$('#activityPageLabel').textContent=`PAGE ${page+1} / ${pages} · ${rows.length} RECORDS`;$('#activityPrev').disabled=page===0;$('#activityNext').disabled=page>=pages-1};['activityFilter','activityUser','activityType'].forEach(id=>$('#'+id)?.addEventListener('input',()=>{page=0;renderPage()}));$('#activityPrev').onclick=()=>{page--;renderPage()};$('#activityNext').onclick=()=>{page++;renderPage()};renderPage()}
function wire(){const add=$('#add');if(add)add.onclick=()=>{if(sub==='BATCH LIST'||sub==='ACTIVE BATCHES'||sub==='CREATE NEW BATCH')addBatch();else if(sub==='ITEM LISTING'||sub==='ITEM MANAGEMENT')addItem();else if(sub==='PARTNER ALLOCATION')addAllocation();else if(sub==='SUPPLIER INVOICES'||sub==='INVOICE LIST')addInvoice('SUPPLIER');else if(sub==='PARTNER INVOICES')addInvoice('PARTNER');else if(sub==='SHIPMENT & TRACKING')addShipment();else if(sub==='RECEIVING CHECKLIST')addReceiving();else if(sub==='SUPPLIER MANAGEMENT')addSupplier();else if(sub==='BRAND MANAGEMENT'||sub==='BRAND & ITEM MANAGEMENT')addBrand();else if(sub==='CUSTOMER DATABASE'||sub==='CUSTOMER ORDER SEARCH')addCustomer();else if(sub==='CUSTOMER ORDERS')addCustomerOrder()};$('#filter')?.addEventListener('input',e=>{$$('#records .submission-row, #records .batch-list-card').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(e.target.value.toLowerCase())?'':'none')});
$('#viewAllActivity')?.addEventListener('click',()=>openModule('ORDER HISTORY','ORDER SEARCH'));if($('#activityHistoryRows'))wireActivityHistory();
$$('[data-view]').forEach(b=>b.onclick=()=>{const x=db.batches.find(x=>x.id===b.dataset.view);if(x){selectedBatch=x.id;$('#moduleContent').innerHTML=batchDetail(x);$('#addBatchItem').onclick=()=>addItem(null,x.id);$$('[data-edit-item]').forEach(z=>z.onclick=()=>addItem(db.items.find(i=>i.id===z.dataset.editItem)));}});
$$('[data-edit]').forEach(b=>b.onclick=()=>{const x=db.batches.find(x=>x.id===b.dataset.edit);if(x)addBatch(x)});
$$('[data-archive]').forEach(b=>b.onclick=()=>{const x=db.batches.find(x=>x.id===b.dataset.archive);if(x)archive(db.batches,x,'batch')});
$$('[data-edit-item]').forEach(b=>b.onclick=()=>{const x=db.items.find(i=>i.id===b.dataset.editItem);if(x)addItem(x)});
$$('[data-alloc]').forEach(b=>b.onclick=()=>{const a=db.allocations.find(x=>x.id===b.dataset.alloc)||{itemId:b.dataset.item,nick:0,scuby:0,nel:0};addAllocation(a)});
$$('[data-supplier]').forEach(b=>b.onclick=()=>{const x=db.suppliers.find(s=>s.id===b.dataset.supplier);if(x)editSupplier(x)});
$$('[data-archive-supplier]').forEach(b=>b.onclick=()=>{const x=db.suppliers.find(s=>s.id===b.dataset.archiveSupplier);if(x){if(db.batches.some(z=>z.supplierId===x.id))alert('Supplier is linked to batches. Reassign those batches before archiving.');else archive(db.suppliers,x,'supplier')}});
$$('[data-invoice]').forEach(b=>b.onclick=()=>{const type=b.dataset.type==='partner'?'partner':'supplier',arr=type==='partner'?db.partnerInvoices:db.supplierInvoices,x=arr.find(i=>i.id===b.dataset.invoice);if(x)addInvoice(type.toUpperCase(),x)});
$$('[data-shipment]').forEach(b=>b.onclick=()=>{const x=db.shipments.find(s=>s.id===b.dataset.shipment);if(x)addShipment(x)});
$$('[data-customer]').forEach(b=>b.onclick=()=>{const x=db.customers.find(c=>c.id===b.dataset.customer);if(x)addCustomer(x)});
$$('[data-copy]').forEach(b=>b.onclick=()=>{const x=db.batches.find(z=>z.id===b.dataset.copy),text=[x.name,...batchItems(x.id).map((i,n)=>`${i.label||String.fromCharCode(65+n)} - ${i.code}: ${allocTotal(i.id)}`),`TOTAL: ${batchItems(x.id).reduce((s,i)=>s+allocTotal(i.id),0)} UNITS`].join('\n');navigator.clipboard?.writeText(text).then(()=>alert('Supplier submission copied')).catch(()=>alert(text))});
$('#exportCsv')?.addEventListener('click',()=>download('stooges-report.csv','Code,Name,Brand,Cost,Quantity\n'+db.items.map(i=>`${i.code},"${i.name}",${i.brand},${i.cost},${allocTotal(i.id)}`).join('\n')));
$('#backup')?.addEventListener('click',()=>download('stooges-v107-local-backup.json',JSON.stringify(db,null,2),'application/json'));
$('#restore')?.addEventListener('click',()=>$('#restoreFile').click());$('#restoreFile')?.addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{db=JSON.parse(r.result);persist();render();alert('Backup restored')}catch(err){alert('Invalid backup file')}};r.readAsText(f)});
$('#reset')?.addEventListener('click',()=>{if(confirm('Clear all local browser data? This does not delete cloud data.')){db=structuredClone(seed);persist();render()}});
$('#generateCustomerInvoice')?.addEventListener('click',()=>{$('#customerInvoicePreview').innerHTML=db.customerOrders.map(o=>`<div class="submission-row">${esc(db.customers.find(c=>c.id===o.customerId)?.name||'')} · ${esc(db.items.find(i=>i.id===o.itemId)?.code||'')} × ${o.qty}<b>${money(o.qty*o.price)}</b></div>`).join('')||'No customer orders yet.'});}
function $$(s){return [...document.querySelectorAll(s)]}function download(name,text,type='text/csv'){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
function renderHome(){const active=db.batches.filter(batchIsOpen).length,total=db.allocations.reduce((s,a)=>s+(+a.nick||0)+(+a.scuby||0)+(+a.nel||0),0),outstanding=db.supplierInvoices.filter(i=>i.status!=='PAID').reduce((s,i)=>s+(+i.total||0),0);const stats=$$('#home .stats-grid .stat-card strong');if(stats[0])stats[0].textContent=active;if(stats[1])stats[1].textContent=total;if(stats[2])stats[2].textContent=money(outstanding);if(stats[3])stats[3].textContent='0';$('#homeBatches').innerHTML=db.batches.filter(b=>b.status!=='ARCHIVED').slice(0,5).map(b=>`<div class="home-batch-row"><b>${esc(b.name)}</b><span>${batchItems(b.id).length} ITEMS · PO ${batchIsOpen(b)?'OPEN':'CLOSED'}</span><button class="outline-btn" data-homebatch="${b.id}">VIEW</button></div>`).join('')||'<p class="muted">No batches yet.</p>';const act=$('#homeActivity');if(act)act.innerHTML=db.activity.slice(0,10).map(a=>`<div class="activity-compact-row"><span><b>${esc(a.action)}</b> · ${esc(a.detail)} · ${esc(a.user&&a.user!=='User'?a.user:({NICK:'Nick',SCUBY:'Scuby',NEL:'Nel'}[String(a.partnerCode||'').toUpperCase()]||'User not identified'))}</span><time>${new Date(a.date).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</time></div>`).join('');$$('[data-homebatch]').forEach(b=>b.onclick=()=>{openModule('PREORDER BATCH','BATCH LIST');setTimeout(()=>{$(`[data-view="${b.dataset.homebatch}"]`)?.click()},20)});$$('[data-home-menu]').forEach(b=>b.onclick=()=>openModule(b.dataset.homeMenu,menus[b.dataset.homeMenu][0]));}


const SUPABASE_URL='https://ehkdnmgdazdtnvicrvko.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_NzJGgsVa9TgwH4IKXFX00w_ErTsuiV2';
let supabaseClient=null, signedInUser=null;
function authMessage(message,isError=false){const el=$('#authMessage');if(el){el.textContent=message;el.className=isError?'auth-message error':'auth-message';}}

async function hydrateProductImages(){
  if(!supabaseClient)return;
  for(const item of db.items){if(item.imagePath&&!productImageUrls.has(item.id)){try{const {data,error}=await supabaseClient.storage.from('product-images').createSignedUrl(item.imagePath,86400);if(!error&&data?.signedUrl)productImageUrls.set(item.id,data.signedUrl);else console.warn('Product image could not be loaded',item.code,error?.message)}catch(e){console.warn('Product image load failed',item.code,e.message)}}}
}

async function showApp(user,workspaceLabel){
  signedInUser=user;
  $('#authGate').hidden=true;
  $('.app-shell').hidden=false;
  $('#accountEmail').textContent=user.email||'SIGNED IN';
  if($('#workspaceStatus'))$('#workspaceStatus').textContent=workspaceLabel||'STOOGES WORKSPACE';
  applyTheme();renderHome();setCloudStatus('CONNECTING…');
  await load();
  try{await establishWorkspace(user);await pullCloudState();await hydrateProductImages();applyTheme();renderHome();render();}
  catch(e){cloudReady=false;setCloudStatus('SETUP REQUIRED · '+(e.message||'Cloud unavailable'),true);console.error(e);alert('Cloud sync belum aktif. Jalankan fail SQL V1.0.8 terlebih dahulu.\n\n'+(e.message||''));}
}
async function initSupabaseAuth(){
  if(!window.supabase?.createClient){authMessage('Supabase library could not load. Check internet connection and refresh.',true);return;}
  supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
  });
  const {data:{session}}=await supabaseClient.auth.getSession();
  if(session){
    const {data:workspaces,error}=await supabaseClient.from('workspaces').select('*');
    if(error){authMessage('Workspace check failed: '+error.message,true);return;}
    await showApp(session.user,workspaces?.[0]?.name||'STOOGES WORKSPACE');
  }
}
$('#loginForm')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const email=$('#loginEmail').value.trim(),password=$('#loginPassword').value;
  const btn=$('#loginSubmit');btn.disabled=true;btn.textContent='SIGNING IN…';authMessage('');
  try{
    const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});
    if(error)throw error;
    const {data:workspaces,error:workspaceError}=await supabaseClient.from('workspaces').select('*');
    if(workspaceError)throw workspaceError;
    if(!workspaces?.length)throw new Error('Login berjaya tetapi tiada workspace yang boleh diakses untuk akaun ini.');
    await showApp(data.user,workspaces[0].name||'STOOGES WORKSPACE');
  }catch(err){authMessage(err.message||'Login failed.',true);}
  finally{btn.disabled=false;btn.textContent='LOGIN';}
});
$('#signOutBtn')?.addEventListener('click',async()=>{
  if(supabaseClient)await supabaseClient.auth.signOut();
  signedInUser=null;cloudReady=false;workspaceId=null;partnerCode=null;if(cloudChannel){await supabaseClient.removeChannel(cloudChannel);cloudChannel=null;}$('.app-shell').hidden=true;$('#authGate').hidden=false;
  $('#loginPassword').value='';authMessage('You have signed out.');
});

function runQuickItemSearch(){
 const input=$('#quickSearch'),results=$('#quickResults');if(!input||!results)return;
 const q=input.value.trim().toLowerCase();
 if(!q){results.innerHTML='<span class="muted">Enter an item code, name or brand.</span>';return;}
 const found=db.items.filter(i=>[i.code,i.name,i.brand].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,30);
 results.innerHTML=found.length?found.map(i=>{const b=db.batches.find(x=>x.id===i.batchId);return `<button type="button" class="quick-result" data-quick-item="${esc(i.id)}"><b>${esc(i.code)}</b><span>${esc(i.name)}</span><small>${esc(i.brand||'')} · ${esc(b?.name||'NO BATCH')}</small></button>`}).join(''):'<span class="muted">NO MATCHING ITEMS</span>';
 results.querySelectorAll('[data-quick-item]').forEach(btn=>btn.onclick=()=>{
  const item=db.items.find(x=>x.id===btn.dataset.quickItem);if(!item)return;
  const batch=db.batches.find(x=>x.id===item.batchId);
  if(!batch){openModule('PREORDER BATCH','ITEM LISTING');return;}
  openModule('PREORDER BATCH','BATCH LIST');
  setTimeout(()=>{const view=$(`[data-view="${batch.id}"]`);if(view){view.click();setTimeout(()=>{$(`[data-item-row="${item.id}"]`)?.scrollIntoView({behavior:'smooth',block:'center'})},60)}},40);
 });
}

function start(){applyTheme();renderHome();$('#quickSearchBtn')?.addEventListener('click',runQuickItemSearch);$('#quickSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runQuickItemSearch()}});window.addEventListener('beforeunload',persist);initSupabaseAuth()}
start();
