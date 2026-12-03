// Customer directory: enter a customer's details once, then pick them on any invoice.
(()=>{
const FIELDS=['name','phone','address','customerTax','people','peopleText'];
const LEGACY_PEOPLE_TEXT='لعدد {n} مستفيد من خدمات الجمعية';
const norm=s=>String(s??'').trim().replace(/\s+/g,' ');
const findByName=name=>data.customers.find(c=>norm(c.name)===norm(name));

// First run (or a restored backup without customers): build the list from past invoices.
function ensureCustomers(){
  if(Array.isArray(data.customers))return false;
  data.customers=[];
  [...data.invoices].sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(x=>{
    if(!norm(x.customer))return;
    const rec={name:norm(x.customer),phone:x.phone||'',address:x.address||'',customerTax:x.customerTax||'',people:Number.isInteger(+x.people)&&+x.people>0?+x.people:1,peopleText:typeof x.peopleText==='string'?x.peopleText:LEGACY_PEOPLE_TEXT,includePeople:x.includePeople!==false};
    const c=findByName(rec.name);if(c)Object.assign(c,rec);else data.customers.push({id:crypto.randomUUID(),...rec});
  });
  return true;
}
if(ensureCustomers())persist();

// ---------- customers page ----------
const section=document.createElement('section');section.id='customers';section.className='hidden';
section.innerHTML=`<div class="card"><div class="cardhead"><div><h2>دليل العملاء</h2><p>أضف بيانات العميل مرة واحدة، ثم اختره من شاشة الفاتورة لتُعبأ بياناته تلقائيًا. في عبارة المستفيدين اكتب <bdi>{n}</bdi> مكان العدد. التعديل هنا لا يغيّر الفواتير السابقة.</p></div><button class="primary" id="addCustomer">＋ إضافة عميل</button></div><input class="search" id="customerSearch" placeholder="بحث بالاسم أو الجوال أو الرقم الضريبي"><div class="tablewrap"><table><thead><tr><th>اسم العميل / الجهة</th><th>الجوال</th><th>العنوان</th><th>الرقم الضريبي</th><th>المستفيدون</th><th>عبارة المستفيدين</th><th></th></tr></thead><tbody id="customerRows"></tbody></table></div><button class="primary" id="saveCustomers" style="margin-top:20px">حفظ دليل العملاء</button><p class="note" id="customersNote"></p></div>`;
$('catalog').before(section);
pageInfo.customers=['العملاء','بيانات عملائك محفوظة.. وتُستدعى بضغطة.'];
const nav=document.createElement('button');nav.dataset.page='customers';nav.innerHTML='☺ &nbsp; العملاء';nav.onclick=()=>page('customers');
document.querySelector('nav [data-page=catalog]').before(nav);

let draftList=null; // unsaved edits on the customers page
function renderCustomers(){
  if(!draftList)draftList=structuredClone(data.customers);
  const q=norm($('customerSearch').value).toLowerCase();
  const rows=draftList.map((c,i)=>({c,i})).filter(({c})=>!q||[c.name,c.phone,c.customerTax].join(' ').toLowerCase().includes(q));
  $('customerRows').innerHTML=rows.length?rows.map(({c,i})=>`<tr><td><input data-cu="${i}" data-k="name" value="${esc(c.name)}" aria-label="اسم العميل"></td><td><input data-cu="${i}" data-k="phone" type="tel" value="${esc(c.phone)}" aria-label="الجوال"></td><td><input data-cu="${i}" data-k="address" value="${esc(c.address)}" aria-label="العنوان"></td><td><input data-cu="${i}" data-k="customerTax" value="${esc(c.customerTax)}" aria-label="الرقم الضريبي"></td><td><input data-cu="${i}" data-k="people" type="number" min="1" step="1" value="${esc(c.people)}" aria-label="عدد المستفيدين" style="min-width:60px"></td><td><input data-cu="${i}" data-k="peopleText" value="${esc(c.peopleText)}" aria-label="عبارة المستفيدين"></td><td><button data-cudel="${i}">حذف</button></td></tr>`).join(''):'<tr><td colspan="7" class="empty">لا يوجد عملاء. أضف أول عميل أو احفظه من شاشة الفاتورة.</td></tr>';
  $('customersNote').textContent='عدد العملاء: '+draftList.length;
}
$('customerRows').oninput=e=>{const {cu,k}=e.target.dataset;if(cu===undefined)return;draftList[cu][k]=k==='people'?Number(e.target.value):e.target.value};
$('customerRows').onclick=e=>{const i=e.target.dataset.cudel;if(i===undefined)return;if(!confirm('حذف العميل «'+(draftList[i].name||'بدون اسم')+'» من الدليل؟ لن تتأثر فواتيره.'))return;draftList.splice(+i,1);renderCustomers()};
$('customerSearch').oninput=renderCustomers;
$('addCustomer').onclick=()=>{$('customerSearch').value='';draftList.unshift({id:crypto.randomUUID(),name:'',phone:'',address:'',customerTax:'',people:1,peopleText:data.settings.peopleTemplate??'لعدد {n} مستفيد',includePeople:true});renderCustomers();$('customerRows').querySelector('input').focus()};
function checkList(list){
  const seen=new Set();
  for(const c of list){
    const n=norm(c.name);if(!n)return 'أدخل اسم كل عميل أو احذف الصف الفارغ.';
    if(seen.has(n))return 'اسم العميل «'+n+'» مكرر.';seen.add(n);
    if(!Number.isInteger(+c.people)||+c.people<1)return 'عدد المستفيدين للعميل «'+n+'» يجب أن يكون عددًا صحيحًا أكبر من صفر.';
    if(c.customerTax&&!/^\d{15}$/.test(String(c.customerTax).trim()))return 'الرقم الضريبي للعميل «'+n+'» يجب أن يكون 15 رقمًا.';
  }
  return '';
}
$('saveCustomers').onclick=()=>{
  const err=checkList(draftList);if(err)return toast(err);
  const old=data.customers;data.customers=draftList.map(c=>({...c,name:norm(c.name),customerTax:String(c.customerTax||'').trim(),people:+c.people}));
  if(!persist()){data.customers=old;return}
  draftList=null;renderCustomers();fillPicker();toast('تم حفظ دليل العملاء');
};
const basePage=page;
page=function(p){if(p==='customers'){draftList=null;$('customerSearch').value='';renderCustomers()}basePage(p)};
document.querySelectorAll('nav [data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page));

// ---------- invoice editor: pick / save customer ----------
$('customer').closest('.grid').insertAdjacentHTML('beforebegin','<div class="customer-picker noprint"><label>اختيار عميل من الدليل<select id="customerPick"><option value="">— اختر عميلًا محفوظًا لتعبئة بياناته —</option></select></label><button type="button" id="saveCustomerFromInvoice">＋ حفظ بيانات العميل في الدليل</button></div>');
$('customer').setAttribute('list','customerNames');$('customer').insertAdjacentHTML('afterend','<datalist id="customerNames"></datalist>');
function fillPicker(){
  const sorted=[...data.customers].sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  $('customerPick').innerHTML='<option value="">— اختر عميلًا محفوظًا لتعبئة بياناته —</option>'+sorted.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}${c.phone?' — '+esc(c.phone):''}</option>`).join('');
  $('customerNames').innerHTML=sorted.map(c=>`<option value="${esc(c.name)}"></option>`).join('');
}
function applyCustomer(c){
  $('customer').value=c.name;$('phone').value=c.phone||'';$('address').value=c.address||'';$('customerTax').value=c.customerTax||'';
  $('people').value=c.people||1;
  if(typeof c.peopleText==='string')$('peopleText').value=c.peopleText;
  $('includePeople').checked=c.includePeople!==false;
  dirty();toast('تمت تعبئة بيانات العميل «'+c.name+'»');
}
$('customerPick').onchange=()=>{const c=data.customers.find(x=>x.id===$('customerPick').value);$('customerPick').value='';if(c)applyCustomer(c)};
// Typing/choosing an exact saved name fills the rest (runs after the lifecycle's phrase memory).
$('customer').addEventListener('change',()=>{if($('customer').disabled)return;const c=findByName($('customer').value);if(c)applyCustomer(c)});
$('saveCustomerFromInvoice').onclick=()=>{
  const rec={name:norm($('customer').value),phone:$('phone').value.trim(),address:$('address').value.trim(),customerTax:$('customerTax').value.trim(),people:+$('people').value||1,peopleText:$('peopleText').value,includePeople:$('includePeople').checked};
  if(!rec.name)return toast('أدخل اسم العميل أولًا.');
  const existing=findByName(rec.name);
  if(existing&&!confirm('العميل «'+rec.name+'» موجود في الدليل. تحديث بياناته بالبيانات الحالية؟'))return;
  const list=structuredClone(data.customers);
  if(existing)Object.assign(list.find(c=>c.id===existing.id),rec);else list.push({id:crypto.randomUUID(),...rec});
  const err=checkList(list);if(err)return toast(err);
  const old=data.customers;data.customers=list;if(!persist()){data.customers=old;return}
  fillPicker();toast(existing?'تم تحديث بيانات العميل في الدليل':'تمت إضافة العميل إلى الدليل');
};

// Keep the directory in step with restores/imports, which go through refresh().
const baseRefresh=refresh;
refresh=function(){baseRefresh();if(ensureCustomers())persist();fillPicker()};
fillPicker();
})();
