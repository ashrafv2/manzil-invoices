// Add (merge) invoice records without replacing existing data.
// Sources: a URL fragment (#invoice-import=..., never sent to hosting) or a JSON file
// chosen from the invoices page. Records are treated as already-issued documents.
(()=>{
const allowed=['صيانة','تركيب','قطع غيار'];
function check(payload){
  if(payload.version!==1||!Array.isArray(payload.invoices)||!payload.invoices.length||payload.invoices.length>100)throw Error();
  for(const x of payload.invoices){if(typeof x.id!=='string'||!x.id||typeof x.number!=='string'||typeof x.customer!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Array.isArray(x.items)||!x.items.length||!(x.people===null&&x.beneficiariesUnknown||Number.isInteger(x.people)&&x.people>0)||!Number.isFinite(x.discount)||x.discount<0||!Number.isFinite(x.tax)||x.tax<0||x.tax>100||x.items.some(l=>typeof l.name!=='string'||!allowed.includes(l.type)||!Number.isFinite(l.qty)||l.qty<=0||!Number.isFinite(l.price)||l.price<0))throw Error();if(!Number.isFinite(totals(x).total)||x.discount>totals(x).sub)throw Error()}
}
function nextFree(){return 'INV-'+String(Math.max(0,...data.invoices.map(x=>+(/^INV-(\d+)$/.exec(x.number)||[])[1]||0))+1).padStart(4,'0')}
function importInvoices(payload){
  check(payload);
  const previous=structuredClone(data.invoices),prevCustomers=structuredClone(data.customers);
  let added=0;const renamed=[];
  for(const src of payload.invoices){
    if(data.invoices.some(y=>y.id===src.id||(src.sourceDocument&&y.sourceDocument===src.sourceDocument)))continue;
    const x={...structuredClone(src),kind:'invoice',state:'issued',issuedAt:src.issuedAt||new Date().toISOString()};
    if(data.invoices.some(y=>y.number===x.number)){const n=nextFree();renamed.push(x.number+' ← '+n);x.originalNumber=x.originalNumber||x.number;x.number=n}
    data.invoices.push(x);added++;
    if(Array.isArray(data.customers)&&x.customer.trim()&&!data.customers.some(c=>c.name.trim()===x.customer.trim()))data.customers.push({id:crypto.randomUUID(),name:x.customer.trim(),phone:x.phone||'',address:x.address||'',customerTax:x.customerTax||'',people:Number.isInteger(x.people)&&x.people>0?x.people:1,peopleText:typeof x.peopleText==='string'?x.peopleText:'لعدد {n} مستفيد',includePeople:x.includePeople!==false});
  }
  if(!persist()){data.invoices=previous;data.customers=prevCustomers;return}
  refresh();page('invoices');
  toast(added?'تمت إضافة '+added+' فاتورة إلى السجل'+(renamed.length?' (أُعيد ترقيم: '+renamed.join('، ')+' لتجنّب التكرار)':'')+'. خذ نسخة احتياطية الآن.':'هذه الفواتير موجودة في السجل مسبقًا.');
}
window.importInvoices=importInvoices;

// From a JSON file (invoices page).
$('restore').insertAdjacentHTML('afterend','<button id="mergeImport" title="يضيف الفواتير إلى السجل دون حذف الموجود">إضافة فواتير من ملف</button><input id="mergeFile" type="file" accept="application/json" hidden>');
$('mergeImport').onclick=()=>$('mergeFile').click();
$('mergeFile').onchange=async()=>{try{const payload=JSON.parse(await $('mergeFile').files[0].text());if(!confirm('إضافة '+(payload.invoices?.length||0)+' فاتورة من الملف إلى السجل؟ لن تُحذف أي بيانات موجودة.'))return;importInvoices(payload)}catch{toast('الملف غير صالح. اختر ملف فواتير للإضافة (وليس نسخة احتياطية كاملة).')}finally{$('mergeFile').value=''}};

// From a URL fragment.
(async()=>{
if(!location.hash.startsWith('#invoice-import='))return;
const token=location.hash.slice('#invoice-import='.length);history.replaceState(null,'',location.pathname+location.search);
try{
if(token.length>100000)throw Error();
const bytes=Uint8Array.from(atob(token.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
importInvoices(JSON.parse(await new Response(stream).text()));
}catch{toast('تعذّر استيراد الفواتير من الرابط. افتح رابط الاستيراد في متصفح حديث.');}
})();
})();
