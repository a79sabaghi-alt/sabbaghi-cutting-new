const $=id=>document.getElementById(id);let lastResult=null;
function setDensityFromMaterial(){const m=$('material').value;const d=$('density');if(m==='steel'){d.value=7850;d.readOnly=true}else if(m==='iron'){d.value=7870;d.readOnly=true}else{d.readOnly=false;if(!d.value||d.value==='7850'||d.value==='7870')d.value=7850}}
$('material').addEventListener('change',setDensityFromMaterial);setDensityFromMaterial();
function addPart(code='',l='',w='',q=1,rot='default'){const tr=document.createElement('tr');tr.innerHTML=`<td><input aria-label="کد" value="${code}" placeholder="P${$('parts').children.length+1}"></td><td><input aria-label="طول" type="number" min="0.01" step="0.1" value="${l}"></td><td><input aria-label="عرض" type="number" min="0.01" step="0.1" value="${w}"></td><td><input aria-label="تعداد" type="number" min="0" step="1" value="${q}"></td><td><select aria-label="چرخش"><option value="default" ${rot==='default'?'selected':''}>پیش‌فرض</option><option value="yes" ${rot==='yes'?'selected':''}>مجاز</option><option value="no" ${rot==='no'?'selected':''}>ممنوع</option></select></td><td><button class="delete" type="button">حذف</button></td>`;tr.querySelector('button').onclick=()=>tr.remove();$('parts').append(tr)}
addPart('A',823.5,452.5,2);addPart('B',717,635,2);addPart('C',797.5,209.5,1);$('addPart').onclick=()=>addPart();
const eps=1e-7;function score(f,w,s){switch(s){case 1:return f;case 2:return-f;case 3:return f*w;case 4:return-w;case 5:return w*1e6+f;case 6:return w*1e6-f;case 7:return f*1e6+w;default:return f*w+w*1000}}
function simulate(parts,L,W,blade,kerf,stock,rotMask,strategy){let rem=parts.map(p=>p.qty),placements=[],used=0,partArea=0,kerfArea=0;for(let sh=1;sh<=stock&&rem.some(x=>x>0);sh++){let offset=0,had=false;while(offset<L-eps){let slab=Math.min(blade,L-offset),y=0,bands=0,slabHas=false;while(y<W-eps){let x=0,bw=0,row=[],n=0;while(true){let best=-1,bs=-Infinity,gap=n?kerf:0,avail=slab-x-gap;for(let i=0;i<parts.length;i++){let p=parts[i],f=rotMask[i]?p.w:p.l,w=rotMask[i]?p.l:p.w;if(rem[i]>0&&f<=avail+eps&&w<=W-y+eps&&w<=blade+eps){let sc=score(f,w,strategy);if(sc>bs){bs=sc;best=i}}}if(best<0)break;let p=parts[best],f=rotMask[best]?p.w:p.l,w=rotMask[best]?p.l:p.w;if(n)x+=kerf;row.push({i:best,x:offset+x,y,w,h:f,rot:rotMask[best]});x+=f;bw=Math.max(bw,w);rem[best]--;n++;partArea+=f*w;}
if(!n)break;row.forEach(p=>p.sheet=sh);placements.push(...row);let rowKerfCount=x<slab-eps?n:n-1;kerfArea+=rowKerfCount*bw*kerf;bands++;slabHas=had=true;y+=bw+kerf;if(y<W-eps)kerfArea+=slab*kerf;}
if(!bands)break;if(offset+slab<L-eps)kerfArea+=W*kerf;offset+=slab+kerf;}
if(had)used=sh;else break;}
return {rem,placements,used,partArea,kerfArea,rotMask,strategy};}
function rotations(parts,global){let can=parts.map(p=>p.rot==='default'?global:p.rot==='yes');let idx=can.map((v,i)=>v?i:-1).filter(i=>i>=0),profiles=[];if(idx.length<=8&&parts.reduce((a,p)=>a+p.qty,0)<=500){for(let mask=0;mask<2**idx.length;mask++){let r=parts.map(()=>false);idx.forEach((i,j)=>r[i]=!!(mask&(1<<j)));profiles.push(r)}}else{profiles.push(parts.map(()=>false),can.slice());idx.slice(0,10).forEach(i=>{let r=parts.map(()=>false);r[i]=true;profiles.push(r);let c=can.slice();c[i]=false;profiles.push(c)})}return profiles}
function optimize(parts,L,W,blade,kerf,stock,global){let best=null,total=parts.reduce((a,p)=>a+p.qty,0);for(const r of rotations(parts,global)){for(let s=1;s<=8;s++){const x=simulate(parts,L,W,blade,kerf,stock,r,s),placed=total-x.rem.reduce((a,b)=>a+b,0);if(!best||placed>best.placed||(placed===best.placed&&(x.used<best.used||(x.used===best.used&&x.kerfArea<best.kerfArea))) )best={...x,placed,score:s};}}return best}
function calc(){try{const L=+$('sheetL').value,W=+$('sheetW').value,t=+$('thickness').value,stock=+$('stockQty').value,k=+$('kerf').value,d=+$('density').value,blade=+$('blade').value,global=$('rotate').value==='yes';if(![L,W,t,stock,d,blade].every(Number.isFinite)||L<=0||W<=0||t<=0||stock<1||stock>500||d<=0||blade<=0||k<0)throw Error('مشخصات ورق، تیغه، چگالی یا دستگاه را بررسی کنید.');const feed=Math.max(L,W),cross=Math.min(L,W);if(cross>blade+eps)throw Error('عرض ورق از حداکثر طول برش دستگاه بیشتر است.');const parts=[...$('parts').rows].map((tr,i)=>{const a=tr.querySelectorAll('input,select');return {code:a[0].value.trim()||`P${i+1}`,l:+a[1].value,w:+a[2].value,qty:+a[3].value,rot:a[4].value}}).filter(p=>p.qty>0);if(!parts.length||parts.some(p=>p.l<=0||p.w<=0||!Number.isInteger(p.qty)||p.qty<0))throw Error('ابعاد و تعداد قطعات را بررسی کنید.');if(parts.reduce((a,p)=>a+p.qty,0)>50000)throw Error('تعداد کل قطعات از سقف آزمایشی ۵۰۰۰۰ بیشتر است.');const result=optimize(parts,feed,cross,blade,k,stock,global);result.parts=parts;result.feed=feed;result.cross=cross;result.thickness=t;result.density=d;result.stock=stock;result.sheetArea=feed*cross;result.total=parts.reduce((a,p)=>a+p.qty,0);result.sheetWeight=result.sheetArea*t*d/1e6;lastResult=result;render(result);$('status').textContent=result.rem.reduce((a,b)=>a+b,0)?`محاسبه انجام شد؛ ${result.rem.reduce((a,b)=>a+b,0)} قطعه باقی مانده است.`:'محاسبه انجام شد.';$('results').classList.remove('hidden');localStorage.setItem('nik-last-input',JSON.stringify({L,W,t,stock,k,d,blade,global,parts,material:$('material').value}));}catch(e){$('status').textContent=e.message;$('results').classList.add('hidden')}}
function render(r){const rem=r.rem.reduce((a,b)=>a+b,0),areaUsed=r.used*r.sheetArea,eff=areaUsed?r.partArea/areaUsed*100:0,partWeight=r.partArea*r.thickness*r.density/1e6,kerfWeight=r.kerfArea*r.thickness*r.density/1e6,remWeight=Math.max(0,(areaUsed-r.partArea-r.kerfArea)*r.thickness*r.density/1e6);$('stats').innerHTML=[['ورق مصرفی',`${r.used} / ${r.stock}`],['تولید شده',`${r.placed} / ${r.total}`],['بازده سطح قطعات',`${eff.toFixed(1)}٪`],['وزن قطعات',`${partWeight.toFixed(2)} kg`],['پرت تیغه تقریبی',`${kerfWeight.toFixed(2)} kg`],['باقیمانده/پرت سطحی',`${remWeight.toFixed(2)} kg`],['وزن هر ورق',`${r.sheetWeight.toFixed(2)} kg`],['قطعات باقیمانده',`${rem}`]].map(([a,b])=>`<div class="stat"><b>${b}</b><span>${a}</span></div>`).join('');$('summary').innerHTML=r.parts.map((p,i)=>{let made=p.qty-r.rem[i];return `<tr><td>${esc(p.code)}</td><td>${p.qty}</td><td>${made}</td><td>${r.rem[i]}</td><td>${r.rotMask[i]?'چرخیده':'مستقیم'}</td></tr>`}).join('');drawMaps(r)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function drawMaps(r){const colors=['#bae6fd','#bbf7d0','#fde68a','#fecaca','#ddd6fe','#fed7aa','#a5f3fc','#fbcfe8'];let html='';for(let sh=1;sh<=r.used;sh++){let ps=r.placements.filter(p=>p.sheet===sh);const scale=700/r.feed,svgW=r.feed*scale,svgH=r.cross*scale;let rects=ps.map(p=>{const x=p.x*scale,y=p.y*scale,w=(p.rot?r.parts[p.i].w:r.parts[p.i].l)*scale,h=(p.rot?r.parts[p.i].l:r.parts[p.i].w)*scale;return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${colors[p.i%colors.length]}" stroke="#334155" stroke-width="1"/><text x="${x+w/2}" y="${y+h/2}" text-anchor="middle" dominant-baseline="middle" font-size="${Math.max(9,Math.min(16,scale*22))}" fill="#0f172a">${esc(r.parts[p.i].code)} ${p.rot?'↻':''}</text>`}).join('');html+=`<div class="mapcard"><div class="maptitle">ورق شماره ${sh} • ${ps.length} قطعه</div><svg class="mapsvg" viewBox="0 0 ${svgW} ${svgH}" role="img"><rect x="0" y="0" width="${svgW}" height="${svgH}" fill="#fff" stroke="#0f172a" stroke-width="2"/>${rects}</svg><div class="legend">${r.parts.map((p,i)=>`<span><i style="background:${colors[i%colors.length]}"></i>${esc(p.code)}: ${p.l}×${p.w}</span>`).join('')}</div></div>`}$('maps').innerHTML=html}
$('calculate').onclick=calc;
async function printResults(){
  if(!lastResult){alert('ابتدا محاسبه را انجام دهید تا گزارش و نقشه‌ها آماده چاپ شود.');return}
  const stats=$('stats').outerHTML;
  const summaryPanel=$('results').querySelector('.panel');
  const mapsPanel=$('mapsPanel').cloneNode(true);
  const controls=mapsPanel.querySelectorAll('button');
  controls.forEach(el=>el.remove());
  const reportHtml=`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OPTIMIZE CUTTING</title><style>
    @page{size:A4 landscape;margin:10mm}
    *{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#111;background:#fff;margin:0;font-size:11pt}
    h1{font-size:18pt;text-align:center;margin:0 0 5mm;color:#123b60}
    h2{font-size:14pt;margin:0 0 5mm}
    .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:4mm;margin-bottom:7mm}
    .stat{border:1px solid #aaa;border-radius:5px;padding:3mm;text-align:center;break-inside:avoid}
    .stat b{display:block;font-size:15pt;margin-bottom:2mm}.stat span{font-size:9pt}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:2.5mm;text-align:center;font-size:10pt}
    th{background:#e8eef4}
    .report-summary{break-after:page;page-break-after:always}
    #mapsPanel{display:block!important}
    #mapsPanel h2{margin-bottom:5mm}
    .mapcard{display:block;width:100%;height:175mm;margin:0;padding:0;border:0;break-after:page;page-break-after:always;break-inside:avoid;page-break-inside:avoid}
    .mapcard:last-child{break-after:auto;page-break-after:auto}
    .maptitle{font-weight:bold;font-size:14pt;margin-bottom:5mm}
    .mapsvg{display:block;width:auto;max-width:100%;height:auto;max-height:145mm;margin:0 auto;border:1px solid #555}
    .legend{display:flex;flex-wrap:wrap;gap:4mm;margin-top:4mm;font-size:9pt}
    .legend i{display:inline-block;width:3mm;height:3mm;margin-left:1mm}
  </style></head><body><h1>OPTIMIZE CUTTING | گزارش برش ورق</h1><section class="report-summary">${stats}<h2>خلاصه قطعات</h2>${summaryPanel.innerHTML}</section>${mapsPanel.outerHTML}</body></html>`;
  const isNativeApp=!!(window.Capacitor&&typeof window.Capacitor.isNativePlatform==='function'&&window.Capacitor.isNativePlatform());
  if(window.NIKPrinter&&typeof window.NIKPrinter.printHtml==='function'){
    try{
      await window.NIKPrinter.printHtml({name:'OPTIMIZE CUTTING - Report and Cutting Maps',html:reportHtml});
      return;
    }catch(err){
      console.error('HTML print failed:',err);
      if(isNativeApp){
        alert('باز کردن پنجره چاپ ناموفق بود. لطفاً سرویس چاپ اندروید را بررسی کنید و دوباره بزنید.');
        return;
      }
    }
  }
  if(isNativeApp){
    alert('افزونه چاپ در این نسخه بارگذاری نشده است. برنامه را به‌روزرسانی کنید.');
    return;
  }
  let printWindow=null;
  try{printWindow=window.open('','_blank');}catch(err){console.error(err)}
  if(!printWindow){
    alert('مرورگر پنجره چاپ را مسدود کرده است. اجازه باز شدن پنجره را فعال کنید و دوباره بزنید.');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(reportHtml);
  printWindow.document.close();
  const startPrint=()=>setTimeout(()=>{try{printWindow.focus();printWindow.print()}catch(err){console.error('Browser print failed:',err)}},500);
  if(printWindow.document.readyState==='complete')startPrint();
  else printWindow.addEventListener('load',startPrint,{once:true});
}
$('print').onclick=printResults;
$('menuPrint').onclick=()=>{ $('appMenu').hidden=true; $('menuToggle').setAttribute('aria-expanded','false'); printResults(); };
function setMenuOpen(open){
  $('appMenu').hidden=!open;
  $('menuToggle').setAttribute('aria-expanded',String(open));
  $('menuToggle').setAttribute('aria-label',open?'بستن منو':'باز کردن منو');
}
$('menuToggle').onclick=()=>setMenuOpen($('appMenu').hidden);
$('appMenu').querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{
  setMenuOpen(false);
}));
document.addEventListener('click',e=>{
  if(!$('appMenu').hidden && !e.target.closest('.app-toolbar')){
    setMenuOpen(false);
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !$('appMenu').hidden){
    setMenuOpen(false);
    $('menuToggle').focus();
  }
});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
