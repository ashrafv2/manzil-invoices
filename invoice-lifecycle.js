// Invoice lifecycle: drafts can be edited or deleted; issued documents are locked and
// corrected only through credit notes. Also: VAT registration status and the
// editable beneficiaries phrase (remembered per customer).
(()=>{
const DEFAULT_PEOPLE_TEXT='لعدد {n} مستفيد';
let ctx={kind:'invoice'};
const doc=()=>editId?data.invoices.find(x=>x.id===editId):null;
const locked=()=>{const o=doc();return !!o&&isIssued(o)};
window.docMeta=()=>{const o=doc();return {kind:ctx.kind,state:o?o.state:'draft',refNumber:ctx.refNumber,reason:ctx.kind==='credit'?$('creditReason').value.trim():''}};

// ---------- editor additions ----------
$('number').closest('.grid').insertAdjacentHTML('beforebegin','<div id="lockNote" class="locked-note hidden"></div>');
$('number').closest('.grid').insertAdjacentHTML('beforeend','<label id="creditBox" class="hidden" style="grid-column:1/-1">سبب الإشعار الدائن — مرجع الفاتورة <b id="creditRefLabel"></b><input id="creditReason" placeholder="مثال: إلغاء الخدمة، خطأ في السعر، خصم لاحق"></label>');
$('save').insertAdjacentHTML('afterend','<button class="primary" id="issue">✓ &nbsp; إصدار واعتماد الفاتورة</button><button id="creditFromEditor" class="hidden">إصدار إشعار دائن على هذه الفاتورة</button>');
$('save').classList.remove('primary');
document.querySelector('.summary .note').textContent='تُحسب الضريبة بعد الخصم. بعد إصدار الفاتورة تُقفل ولا تُحذف، ويكون التصحيح بإشعار دائن. هذا التطبيق غير مرتبط بمنصة الفوترة الإلكترونية (فاتورة).';
$('creditReason').addEventListener('input',dirty);

// ---------- settings additions ----------
$('bizName').closest('.grid').insertAdjacentHTML('beforeend','<label class="check" style="display:flex;gap:8px;align-items:center;grid-column:1/-1"><input type="checkbox" id="bizVatRegistered" style="width:auto;margin:0">المنشأة مسجلة في ضريبة القيمة المضافة (يتطلب رقمًا ضريبيًا من 15 خانة)</label><label style="grid-column:1/-1">العبارة الافتراضية لعدد المستفيدين (اكتب {n} مكان العدد)<input id="bizPeopleText"></label>');
function fillSettings(){$('bizVatRegistered').checked=!!data.settings.vatRegistered;$('bizPeopleText').value=data.settings.peopleTemplate??DEFAULT_PEOPLE_TEXT;$('bizRate').disabled=!data.settings.vatRegistered}
$('bizVatRegistered').onchange=()=>{$('bizRate').disabled=!$('bizVatRegistered').checked};
const settingsSave=$('saveSettings').onclick;
$('saveSettings').onclick=()=>{
  const reg=$('bizVatRegistered').checked,tax=$('bizTax').value.trim();
  if(reg&&!/^3\d{13}3$/.test(tax))return toast('الرقم الضريبي يجب أن يكون 15 رقمًا يبدأ وينتهي بالرقم 3.');
  if(reg&&!(+$('bizRate').value>0)&&!confirm('نسبة الضريبة الافتراضية صفر مع أن المنشأة مسجلة. متابعة؟'))return;
  settingsSave();
  data.settings.vatRegistered=reg;data.settings.peopleTemplate=$('bizPeopleText').value.trim();
  persist();fillSettings();if(!locked())applyVat();
};

// ---------- helpers ----------
function applyVat(){if(!data.settings.vatRegistered){$('tax').value=0;$('tax').disabled=true}else $('tax').disabled=false;calculate()}
const ALWAYS_ENABLED=new Set(['status','save','print','new','previewInvoice','includeStamp','includeQr','creditFromEditor']);
function updateUi(){
  const o=doc(),lock=locked(),credit=ctx.kind==='credit';
  $('editor').querySelectorAll('input,select,textarea,button').forEach(el=>{if(!ALWAYS_ENABLED.has(el.id))el.disabled=lock});
  // A credit note keeps the original invoice's VAT rate.
  if(!lock){if(credit)$('tax').disabled=true;else applyVat()}
  $('issue').classList.toggle('hidden',lock);
  $('issue').innerHTML=credit?'✓ &nbsp; إصدار واعتماد الإشعار الدائن':'✓ &nbsp; إصدار واعتماد الفاتورة';
  $('save').innerHTML=lock?'حفظ حالة السداد':'حفظ كمسودة';
  const remaining=o&&!credit?totals(o).total-creditedFor(o):0;
  $('creditFromEditor').classList.toggle('hidden',!(lock&&!credit&&remaining>0.001));
  $('creditBox').classList.toggle('hidden',!credit);$('creditRefLabel').textContent=ctx.refNumber||'';
  $('mode').textContent=credit?(lock?'إشعار دائن مُصدر — مقفل':'مسودة إشعار دائن'):(lock?'فاتورة مُصدرة — مقفلة':o?'مسودة محفوظة':'فاتورة جديدة');
  $('lockNote').classList.toggle('hidden',!lock);
  if(lock)$('lockNote').textContent=(credit?'هذا الإشعار الدائن مُصدر':'هذه الفاتورة مُصدرة')+' بتاريخ '+(o.issuedAt?new Date(o.issuedAt).toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'}):'سابق')+' ومقفلة للتعديل. يمكنك تحديث حالة السداد أو الطباعة'+(credit?'.':'، وللتصحيح أصدر إشعارًا دائنًا.');
}
const LEGACY_PEOPLE_TEXT='لعدد {n} مستفيد من خدمات الجمعية';
const peopleTextOf=o=>typeof o.peopleText==='string'?o.peopleText:LEGACY_PEOPLE_TEXT;
function lastPeopleText(customer){const prev=[...data.invoices].reverse().find(x=>x.customer===customer);return prev?{text:peopleTextOf(prev),include:prev.includePeople!==false}:null}
function defaultPeopleText(){return data.settings.peopleTemplate??DEFAULT_PEOPLE_TEXT}
function creditCheck(){
  if(ctx.kind!=='credit')return true;
  if(!$('creditReason').value.trim())return toast('أدخل سبب الإشعار الدائن.'),false;
  const orig=data.invoices.find(x=>x.id===ctx.refId);if(!orig)return toast('الفاتورة الأصلية غير موجودة.'),false;
  const remaining=totals(orig).total-creditedFor(orig,editId),t=totals({...current(),items});
  if(t.total>remaining+0.001)return toast('قيمة الإشعار ('+money(t.total)+') تتجاوز المتبقي من الفاتورة ('+money(remaining)+').'),false;
  if(t.total<=0)return toast('قيمة الإشعار الدائن يجب أن تكون أكبر من صفر.'),false;
  return true;
}
function nextNumber(kind){const prefix=kind==='credit'?'CN-':'INV-',re=new RegExp('^'+prefix+'(\\d+)$');return prefix+String(Math.max(0,...data.invoices.filter(x=>(x.kind||'invoice')===kind&&x.id!==editId).map(x=>+(re.exec(x.number)||[])[1]||0))+1).padStart(4,'0')}

// A new (unsaved) document keeps the number given when the form was reset. If invoices
// were added since (import, another document issued), that number may now be taken.
function fixStaleNumber(){
  if(editId)return false;
  const n=$('number').value.trim();
  if(!n||!data.invoices.some(x=>x.number===n))return false;
  $('number').value=nextNumber(ctx.kind);return true;
}
const baseRefresh=refresh;
refresh=function(){baseRefresh();fixStaleNumber()};

// ---------- reset / open hooks ----------
const baseReset=reset;
reset=function(){baseReset();if(!$('dueDate').value)$('dueDate').value=$('date').value;if(!$('invoiceTime').value)$('invoiceTime').value=new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Riyadh',hour12:false});ctx={kind:'invoice'};$('creditReason').value='';$('peopleText').value=defaultPeopleText();updateUi()};
const baseRenderLines=renderLines;
renderLines=function(){baseRenderLines();if(locked())updateUi()};
$('customer').addEventListener('change',()=>{if(editId||ctx.kind==='credit')return;const p=lastPeopleText($('customer').value.trim());if(p){$('peopleText').value=p.text;$('includePeople').checked=p.include}});
function loadDoc(o){
  ctx=o.kind==='credit'?{kind:'credit',refId:o.refId,refNumber:o.refNumber}:{kind:'invoice'};
  $('creditReason').value=o.reason||'';
  // Legacy invoices used a fixed phrase; peopleTextOf keeps their printed text unchanged.
  $('peopleText').value=peopleTextOf(o);
  $('saveState').textContent=isIssued(o)?'مستند مُصدر':'مسودة محفوظة';
  updateUi();
}
$('invoiceRows').addEventListener('click',e=>{
  if(e.target.dataset.edit){const o=doc();if(o)loadDoc(o)}
  if(e.target.dataset.credit)createCredit(e.target.dataset.credit);
});

// ---------- save / issue ----------
const baseSave=$('save').onclick;
function saveDoc(){
  if(locked()){const o=doc();o.status=$('status').value;o.includeStamp=$('includeStamp').checked;o.includeQr=$('includeQr').checked;if(persist()){$('saveState').textContent='تم حفظ حالة السداد';refresh();toast('تم تحديث حالة السداد')}return true}
  if(fixStaleNumber())toast('رقم الفاتورة كان مستخدمًا، فأُعطيت الرقم '+$('number').value+'.');
  if(!creditCheck())return false;
  baseSave();
  if(!(editId&&$('saveState').textContent==='تم حفظ آخر التعديلات'))return false;
  const o=doc();o.peopleText=$('peopleText').value;
  if(ctx.kind==='credit')Object.assign(o,{kind:'credit',refId:ctx.refId,refNumber:ctx.refNumber,reason:$('creditReason').value.trim()});
  persist();refresh();updateUi();return true;
}
$('save').onclick=()=>{if(saveDoc()&&!locked())$('saveState').textContent='تم حفظ المسودة'};
function issue(){
  if(locked())return true;
  fixStaleNumber();
  if(!valid()||!creditCheck())return false;
  if(!$('dueDate').value)return toast('أدخل تاريخ الاستحقاق.'),false;
  const expected=nextNumber(ctx.kind),typed=$('number').value.trim();
  if(typed!==expected&&!data.invoices.some(x=>x.number===expected&&x.id!==editId)&&confirm('الرقم المتسلسل التالي هو '+expected+'. هل تريد استخدامه بدل '+typed+' لتجنّب الفجوات في الترقيم؟'))$('number').value=expected;
  const label=ctx.kind==='credit'?'الإشعار الدائن':'الفاتورة';
  if(!confirm('إصدار '+label+' رقم '+$('number').value.trim()+'؟\nبعد الإصدار لا يمكن تعديلها أو حذفها، ويكون أي تصحيح بإشعار دائن.'))return false;
  if(!saveDoc())return false;
  const o=doc();o.state='issued';o.issuedAt=new Date().toISOString();
  if(!persist()){o.state='draft';delete o.issuedAt;return false}
  refresh();updateUi();$('saveState').textContent='تم إصدار '+label;toast('تم إصدار '+label+' واعتمادها');return true;
}
$('issue').onclick=issue;

// ---------- print: drafts are marked, and the user is offered to issue first ----------
const basePrint=$('print').onclick;
$('print').onclick=()=>{
  if(!locked()){
    if(confirm('هذا المستند مسودة غير مُصدرة.\nموافق = إصدار واعتماد ثم الطباعة\nإلغاء = طباعة كمسودة (تظهر عليها كلمة «مسودة»)')){if(!issue())return}
  }
  basePrint();
};

// ---------- credit notes ----------
function createCredit(id){
  const orig=data.invoices.find(x=>x.id===id);
  if(!orig||!isIssued(orig)||isCredit(orig))return toast('يمكن إصدار إشعار دائن على فاتورة مُصدرة فقط.');
  const remaining=totals(orig).total-creditedFor(orig);
  if(remaining<=0.001)return toast('هذه الفاتورة ملغاة بالكامل بإشعارات دائنة.');
  if($('saveState').textContent.includes('غير محفوظة')&&!confirm('توجد تعديلات غير محفوظة. تجاهلها وإنشاء إشعار دائن؟'))return;
  reset();
  ctx={kind:'credit',refId:orig.id,refNumber:orig.number};
  ['customer','phone','address','people','customerTax','discount','tax','poNumber','project'].forEach(f=>{if($(f))$(f).value=orig[f]??''});
  $('peopleText').value=peopleTextOf(orig);
  $('includePeople').checked=orig.includePeople!==false;
  $('number').value=nextNumber('credit');$('notes').value='';
  items=structuredClone(orig.items);
  page('editor');renderLines();updateUi();dirty();
  toast(remaining<totals(orig).total-0.001?'المتبقي القابل للإشعار '+money(remaining)+' — عدّل الكميات أو الأسعار.':'تم تجهيز إشعار دائن بكامل قيمة الفاتورة. عدّل المبالغ إن كان الإشعار جزئيًا.');
  $('creditReason').focus();
}
$('creditFromEditor').onclick=()=>createCredit(editId);

// ---------- init ----------
fillSettings();$('peopleText').value=defaultPeopleText();$('peopleText').addEventListener('input',dirty);updateUi();
})();
