// Saudi invoice extras: amount in Arabic words (تفقيط), payment details (IBAN),
// seller national address and contacts, optional reference fields (PO / project /
// service date) and an authorized-signature block.
(()=>{
// ---------- amount in words ----------
const M1=['','واحد','اثنان','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة','عشرة'];
const F1=['','واحدة','اثنتان','ثلاث','أربع','خمس','ست','سبع','ثماني','تسع','عشر'];
const TENS=['','عشرة','عشرون','ثلاثون','أربعون','خمسون','ستون','سبعون','ثمانون','تسعون'];
const HUND=['','مائة','مائتان','ثلاثمائة','أربعمائة','خمسمائة','ستمائة','سبعمائة','ثمانمائة','تسعمائة'];
function below100(n,fem){
  const U=fem?F1:M1;
  if(n<=10)return U[n];
  if(n===11)return fem?'إحدى عشرة':'أحد عشر';
  if(n===12)return fem?'اثنتا عشرة':'اثنا عشر';
  if(n<20)return U[n-10]+(fem?' عشرة':' عشر');
  const u=n%10,t=Math.floor(n/10);
  if(!u)return TENS[t];
  return (u===1&&fem?'إحدى':U[u])+' و'+TENS[t];
}
function below1000(n,fem){const h=Math.floor(n/100),r=n%100,p=[];if(h)p.push(HUND[h]);if(r)p.push(below100(r,fem));return p.join(' و')}
// Counted scale word (ألف / مليون / مليار) agrees with the last two digits of its count.
function scale(n,one,two,plural,single){if(n===1)return one;if(n===2)return two;const r=n%100;return below1000(n,false)+' '+(r>=3&&r<=10?plural:single)}
function intWords(N,fem){
  const parts=[],bil=Math.floor(N/1e9),mil=Math.floor(N/1e6)%1000,th=Math.floor(N/1e3)%1000,rest=N%1000;
  if(bil)parts.push(scale(bil,'مليار','ملياران','مليارات','مليار'));
  if(mil)parts.push(scale(mil,'مليون','مليونان','ملايين','مليون'));
  if(th)parts.push(scale(th,'ألف','ألفان','آلاف','ألف'));
  if(rest)parts.push(below1000(rest,fem));
  return parts.join(' و');
}
function riyals(N){if(N===1)return 'ريال سعودي واحد';if(N===2)return 'ريالان سعوديان';const r=N%100;return intWords(N,false)+' '+(r>=3&&r<=10?'ريالات سعودية':r>=11?'ريالاً سعودياً':'ريال سعودي')}
function halalas(h){if(h===1)return 'هللة واحدة';if(h===2)return 'هللتان';return intWords(h,true)+' '+(h<=10?'هللات':'هللة')}
function tafqeet(amount){
  const cents=Math.round(Math.abs(Number(amount)||0)*100),N=Math.floor(cents/100),h=cents%100;
  const parts=[];if(N)parts.push(riyals(N));if(h)parts.push(halalas(h));
  return 'فقط '+(parts.length?parts.join(' و'):'صفر ريال')+' لا غير';
}

// ---------- settings ----------
const S=()=>data.settings;
const pick=(s,k)=>(s&&s[k])||S()[k]||'';
const DEFAULT_TERMS='السداد خلال 15 يومًا من تاريخ الفاتورة';
const settingsGrid=$('bizName').closest('.grid');
settingsGrid.insertAdjacentHTML('beforeend',`
<h3 class="settings-sub">العنوان الوطني والتواصل</h3>
<label>رقم المبنى<input id="addrBuilding" inputmode="numeric" maxlength="4" placeholder="4 أرقام"></label>
<label>اسم الشارع<input id="addrStreet"></label>
<label>الحي<input id="addrDistrict"></label>
<label>المدينة<input id="addrCity"></label>
<label>الرمز البريدي<input id="addrPostal" inputmode="numeric" maxlength="5" placeholder="5 أرقام"></label>
<label>الرقم الإضافي<input id="addrAdditional" inputmode="numeric" maxlength="4" placeholder="4 أرقام"></label>
<label>البريد الإلكتروني<input id="bizEmail" type="email" dir="ltr"></label>
<h3 class="settings-sub">بيانات السداد (تظهر في الفاتورة عند إدخال الآيبان)</h3>
<label>اسم البنك<input id="bankName" placeholder="مثال: مصرف الراجحي"></label>
<label>رقم الآيبان<input id="bankIban" dir="ltr" placeholder="SA00 0000 0000 0000 0000 0000"></label>
<label>اسم صاحب الحساب<input id="bankAccountName"></label>
<label>شروط السداد<input id="paymentTerms"></label>
<h3 class="settings-sub">التوقيع</h3>
<label>اسم المفوض بالتوقيع<input id="signatoryName"></label>
<label>الصفة<input id="signatoryTitle" placeholder="مثال: المدير العام"></label>
<label class="check" style="display:flex;gap:8px;align-items:center;grid-column:1/-1"><input type="checkbox" id="showSignature" style="width:auto;margin:0">إظهار خانة التوقيع في الفواتير</label>`);
const MAP={addrBuilding:'addrBuilding',addrStreet:'addrStreet',addrDistrict:'addrDistrict',addrCity:'addrCity',addrPostal:'addrPostal',addrAdditional:'addrAdditional',bizEmail:'email',bankName:'bankName',bankIban:'iban',bankAccountName:'accountName',paymentTerms:'paymentTerms',signatoryName:'signatoryName',signatoryTitle:'signatoryTitle'};
const cleanIban=v=>String(v||'').replace(/\s+/g,'').toUpperCase();
const groupIban=v=>cleanIban(v).replace(/(.{4})/g,'$1 ').trim();
function fill(){for(const [id,k] of Object.entries(MAP))$(id).value=k==='iban'?groupIban(S()[k]):(S()[k]??(k==='paymentTerms'?DEFAULT_TERMS:''));$('showSignature').checked=S().showSignature!==false}
const prevSave=$('saveSettings').onclick;
$('saveSettings').onclick=()=>{
  const v=id=>$(id).value.trim(),iban=cleanIban(v('bankIban'));
  if(v('addrBuilding')&&!/^\d{4}$/.test(v('addrBuilding')))return toast('رقم المبنى 4 أرقام.');
  if(v('addrPostal')&&!/^\d{5}$/.test(v('addrPostal')))return toast('الرمز البريدي 5 أرقام.');
  if(v('addrAdditional')&&!/^\d{4}$/.test(v('addrAdditional')))return toast('الرقم الإضافي 4 أرقام.');
  if(v('bizEmail')&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('bizEmail')))return toast('تحقق من البريد الإلكتروني.');
  if(iban&&!/^SA\d{22}$/.test(iban))return toast('رقم الآيبان السعودي يبدأ بـ SA ويليه 22 رقمًا.');
  prevSave();
  for(const [id,k] of Object.entries(MAP))S()[k]=k==='iban'?iban:v(id);
  S().showSignature=$('showSignature').checked;
  persist();fill();
};
fill();

// ---------- invoice reference fields ----------
fields.push('poNumber','project','serviceDate');
$('dueDate').closest('.grid').insertAdjacentHTML('beforeend','<label>رقم أمر الشراء / العقد (اختياري)<input id="poNumber"></label><label>المشروع / البرنامج (اختياري)<input id="project" placeholder="مثال: برنامج صيانة منازل المستفيدين"></label><label>تاريخ تنفيذ الخدمة (اختياري)<input id="serviceDate" placeholder="مثال: 2026-08-05 إلى 2026-08-10"></label>');
['poNumber','project','serviceDate'].forEach(f=>$(f).addEventListener('input',dirty));
// Opening an older invoice without these fields would otherwise show "undefined".
$('invoiceRows').addEventListener('click',e=>{if(!e.target.dataset.edit)return;const o=data.invoices.find(x=>x.id===e.target.dataset.edit);if(o)['poNumber','project','serviceDate'].forEach(f=>$(f).value=o[f]??'')});

// ---------- HTML pieces used by the invoice template ----------
const row=(ar,val,en)=>val?'<tr><td><b>'+ar+'</b></td><td>'+esc(val)+'</td><td class="en"><b>'+en+'</b></td></tr>':'';
window.invoiceExtras={
  tafqeet,
  sellerLines(s){
    const num=v=>'<span class="num">'+esc(v)+'</span>';
    const l1=[pick(s,'addrBuilding')&&'مبنى '+num(pick(s,'addrBuilding')),pick(s,'addrStreet')&&esc(pick(s,'addrStreet')),pick(s,'addrDistrict')&&'حي '+esc(pick(s,'addrDistrict')),pick(s,'addrCity')&&esc(pick(s,'addrCity'))].filter(Boolean).join('، ');
    const l2=[pick(s,'addrPostal')&&'الرمز البريدي '+num(pick(s,'addrPostal')),pick(s,'addrAdditional')&&'الرقم الإضافي '+num(pick(s,'addrAdditional'))].filter(Boolean).join(' · ');
    if(l1||l2)return (l1?'<div class="seller-extra">'+l1+'</div>':'')+(l2?'<div class="seller-extra">'+l2+'</div>':'');
    return s.address?'<div class="seller-extra">'+esc(s.address)+'</div>':'';
  },
  sellerLinesEn(s){const ph=s.phone||S().phone,em=pick(s,'email');return (ph?'<br>Tel '+esc(ph):'')+(em?'<br>'+esc(em):'')},
  refRows(o){return row('رقم أمر الشراء / العقد',o.poNumber,'PO / Contract No.')+row('المشروع / البرنامج',o.project,'Project')+row('تاريخ تنفيذ الخدمة',o.serviceDate,'Service date')},
  wordsHtml(total){return '<div class="amount-words"><b>المبلغ كتابةً:</b> '+esc(tafqeet(total))+'</div>'},
  paymentHtml(s,credit){
    const iban=cleanIban(pick(s,'iban'));if(credit||!iban)return '';
    const cell=(ar,en,val,ltr)=>val?'<div><span class="pay-label">'+ar+' <small>'+en+'</small></span><span'+(ltr?' class="num"':'')+'>'+esc(val)+'</span></div>':'';
    return '<div class="payment"><div class="pay-title">بيانات السداد <small>Payment details</small></div><div class="pay-grid">'+cell('البنك','Bank',pick(s,'bankName'))+cell('اسم الحساب','Account name',pick(s,'accountName'))+cell('رقم الآيبان','IBAN',groupIban(iban),true)+cell('شروط السداد','Terms',S().paymentTerms??DEFAULT_TERMS)+'</div></div>';
  },
  signoffHtml(s,stampSrc){
    const sig=S().showSignature!==false;if(!sig&&!stampSrc)return '';
    const name=pick(s,'signatoryName'),title=pick(s,'signatoryTitle');
    return '<div class="signoff">'+(sig?'<div class="signature"><div class="sig-head">المفوض بالتوقيع <small>Authorized signatory</small></div>'+(name?'<div>'+esc(name)+'</div>':'')+(title?'<div class="sig-title">'+esc(title)+'</div>':'')+'<div class="sig-line">التوقيع</div></div>':'<div></div>')+(stampSrc?'<img class="stamp" alt="ختم المنشأة" src="'+stampSrc+'">':'')+'</div>';
  }
};
})();
