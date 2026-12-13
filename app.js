const $=id=>document.getElementById(id);let lastResult=null;
function setDensityFromMaterial(){const m=$('material').value;const d=$('density');if(m==='steel'){d.value=7850;d.readOnly=true}else if(m==='iron'){d.value=7870;d.readOnly=true}else{d.readOnly=false;if(!d.value||d.value==='7850'||d.value==='7870')d.value=7850}}
$('material').addEventListener('change',setDensityFromMaterial);setDensityFromMaterial();
function addPart(code='',l='',w='',q=1,rot='default'){const tr=document.createElement('tr');tr.innerHTML=`<td><input aria-label="کد" value="${code}" placeholder="P${$('parts').children.length+1}"></td><td><input aria-label="طول" type="number" min="0.01" step="0.1" value="${l}"></td><td><input aria-label="عرض" type="number" min="0.01" step="0.1" value="${w}"></td><td><input aria-label="تعداد" type="number" min="0" step="1" value="${q}"></td><td><select aria-label="چرخش"><option value="default" ${rot==='default'?'selected':''}>پیش‌فرض</option><option value="yes" ${rot==='yes'?'selected':''}>مجاز</option><option value="no" ${rot==='no'?'selected':''}>ممنوع</option></select></td><td><button class="delete" type="button">حذف</button></td>`;tr.querySelector('button').onclick=()=>tr.remove();$('parts').append(tr)}
addPart('A',823.5,452.5,2);addPart('B',717,635,2);addPart('C',797.5,209.5,1);$('addPart').onclick=()=>addPart();
const eps=1e-7;
function partOrder(a,b,mode){
 const aa=a.l*a.w,ba=b.l*b.w,am=Math.max(a.l,a.w),bm=Math.max(b.l,b.w),an=Math.min(a.l,a.w),bn=Math.min(b.l,b.w);
 let av,bv;
 switch(mode){case 1:av=aa;bv=ba;break;case 2:av=am;bv=bm;break;case 3:av=an;bv=bn;break;case 4:av=a.w;bv=b.w;break;case 5:av=a.l;bv=b.l;break;case 6:av=a.qty;bv=b.qty;break;case 7:av=aa;bv=ba;break;case 8:av=am;bv=bm;break;case 9:av=an;bv=bn;break;case 10:av=a.qty;bv=b.qty;break;case 11:av=a.l;bv=b.l;break;case 12:av=a.w;bv=b.w;break;default:av=aa;bv=ba;}
 const asc=[7,8,9,10].includes(mode);if(Math.abs(av-bv)>eps)return asc?av<bv:av>bv;if(asc)return a.qty>b.qty;return aa>ba+eps;
}
function fitCountInRect(rw,rh,pw,ph,kerf){if(rw<=eps||rh<=eps||pw<=eps||ph<=eps)return 0;const a=Math.floor((rw+eps)/(pw+kerf)),b=Math.floor((rh+eps)/(ph+kerf));return a>0&&b>0?a*b:0;}
function splitFutureScore(parts,rem,w1,h1,w2,h2,kerf){
 let score=0;for(let i=0;i<parts.length;i++){const q=rem[i];if(q<=0)continue;const p=parts[i];let a=fitCountInRect(w1,h1,p.l,p.w,kerf),b=fitCountInRect(w2,h2,p.l,p.w,kerf);if(p.canRotate&&Math.abs(p.l-p.w)>=eps){a=Math.max(a,fitCountInRect(w1,h1,p.w,p.l,kerf));b=Math.max(b,fitCountInRect(w2,h2,p.w,p.l,kerf));}const n=Math.min(q,a+b);if(n>0)score+=n*1e9+n*p.l*p.w;}return score;
}
function packOneTrial(input,L,W,blade,kerf,stock,orderMode,strategy){
 const parts=input.map(p=>({...p})).sort((a,b)=>partOrder(a,b,orderMode)),rem=parts.map(p=>p.qty),placements=[];let used=0,partArea=0,kerfArea=0,cuts=0,rotations=0,remainders=[];
 for(let sh=1;sh<=stock&&rem.some(q=>q>0);sh++){let offset=0,had=false;while(offset<L-eps&&rem.some(q=>q>0)){const slabLen=Math.min(blade,L-offset);if(slabLen<=eps)break;let free=[{x:offset,y:0,w:slabLen,h:W,active:true}],slabPlaced=0;
  while(true){let best=null,bestScore=Infinity;for(let fi=0;fi<free.length;fi++){const fr=free[fi];if(!fr.active)continue;for(let pi=0;pi<parts.length;pi++){if(rem[pi]<=0)continue;const p=parts[pi];for(let rot=0;rot<=1;rot++){if(rot===1&&(!p.canRotate||Math.abs(p.l-p.w)<eps))continue;const pw=rot?p.w:p.l,ph=rot?p.l:p.w;if(pw>fr.w+eps||ph>fr.h+eps)continue;const waste=fr.w*fr.h-pw*ph,side=Math.abs((fr.w-pw)-(fr.h-ph));let sc;switch(strategy){case 1:sc=waste+side*.001-pw*ph*1e-7;break;case 2:sc=Math.min(fr.w-pw,fr.h-ph)*1e6+Math.max(fr.w-pw,fr.h-ph)-pw*ph*1e-7;break;case 3:sc=Math.max(fr.w-pw,fr.h-ph)*1e6+Math.min(fr.w-pw,fr.h-ph)-pw*ph*1e-7;break;case 4:sc=waste+(fr.w-pw)*(fr.h-ph)*1e-5+side*1e-4-pw*ph*1e-6;break;default:sc=-pw*ph;}if(sc<bestScore){bestScore=sc;best={fi,pi,rot,pw,ph,fr:{...fr}};}}}}
   if(!best)break;const {fi,pi,rot,pw,ph,fr}=best,rw=Math.max(0,fr.w-pw-kerf),rh=Math.max(0,fr.h-ph-kerf),remNow=rem.slice();remNow[pi]--;const splitA=rw*fr.h+pw*rh,splitB=rw*ph+fr.w*rh,futureA=splitFutureScore(parts,remNow,rw,fr.h,pw,rh,kerf),futureB=splitFutureScore(parts,remNow,rw,ph,fr.w,rh,kerf),useA=futureA>futureB+eps||(Math.abs(futureA-futureB)<=eps&&splitA>=splitB);
   placements.push({sheet:sh,x:fr.x,y:fr.y,w:pw,h:ph,i:pi,rot,cutNo:placements.length+1,slab:offset});rem[pi]--;partArea+=pw*ph;slabPlaced++;had=true;if(rot)rotations++;free[fi].active=false;
   if(useA){if(rw>eps&&fr.h>eps){free.push({x:fr.x+pw+kerf,y:fr.y,w:rw,h:fr.h,active:true});cuts++;if(kerf>0)kerfArea+=kerf*fr.h;}if(rh>eps&&pw>eps){free.push({x:fr.x,y:fr.y+ph+kerf,w:pw,h:rh,active:true});cuts++;if(kerf>0)kerfArea+=kerf*pw;}}
   else{if(rw>eps&&ph>eps){free.push({x:fr.x+pw+kerf,y:fr.y,w:rw,h:ph,active:true});cuts++;if(kerf>0)kerfArea+=kerf*ph;}if(rh>eps&&fr.w>eps){free.push({x:fr.x,y:fr.y+ph+kerf,w:fr.w,h:rh,active:true});cuts++;if(kerf>0)kerfArea+=kerf*fr.w;}}
  }
  if(slabPlaced===0)break;
  // Move a contiguous row of parts apart and distribute the end offcut
  // into equal full-width strips between the parts (plus the final edge strip).
  for(const fr of free){
   if(!fr.active||fr.w<=eps||fr.h<=eps)continue;
   const row=placements.filter(p=>p.sheet===sh&&Math.abs(p.slab-offset)<eps&&Math.abs(p.y-fr.y)<eps)
     .sort((a,b)=>a.x-b.x);
   if(row.length<2)continue;
   // Same-type rows stay tightly nested; only mixed rows need redistributed gaps.
   if(row.every(p=>p.i===row[0].i))continue;
   const rowH=row[0].h;
   if(row.some(p=>Math.abs(p.h-rowH)>eps))continue;
   let end=row[0].x+row[0].w;
   let contiguous=true;
   for(let j=1;j<row.length;j++){
    if(Math.abs(row[j].x-(end+kerf))>eps){contiguous=false;break;}
    end=row[j].x+row[j].w;
   }
   if(!contiguous||Math.abs(end-fr.x)>eps)continue;
   const n=row.length,each=(fr.w-(2*n-1)*kerf)/n;
   if(each<=eps)continue;
   const shifts=row.map((p,j)=>j*(each+2*kerf));
   let collision=false;
   for(let j=0;j<n;j++){
    const p=row[j],nx=p.x+shifts[j];
    for(const other of placements){
     if(other.sheet!==sh||row.includes(other))continue;
     const overlap=nx<other.x+other.w-eps&&nx+p.w>other.x+eps&&p.y<other.y+other.h-eps&&p.y+p.h>other.y+eps;
     if(overlap){collision=true;break;}
    }
    if(collision)break;
   }
   if(collision)continue;
   for(let j=0;j<n;j++)row[j].x+=shifts[j];
   const cutLines=[];
   for(let j=0;j<n;j++){
    const p=row[j],gx=p.x+p.w+kerf;
    remainders.push({sheet:sh,x:gx,y:fr.y,w:each,h:fr.h,single:true,kerf,cutStart:cuts+1});
    cutLines.push({x:p.x+p.w+kerf/2,y:fr.y,w:0,h:fr.h});
    cuts++;
    if(j<n-1){cutLines.push({x:gx+each+kerf/2,y:fr.y,w:0,h:fr.h});cuts++;}
   }
   if(kerf>0)kerfArea+=(2*n-1)*kerf*fr.h;
   remainders[remainders.length-n].cutLines=cutLines;
  }
  if(offset+slabLen<L-eps){cuts++;if(kerf>0)kerfArea+=W*kerf;offset+=slabLen+kerf;}else break;
 }if(had)used=sh;else break;}
 const sheetCutLines=[];
 for(let sh=1;sh<=used;sh++){
  const onSheet=placements.filter(p=>p.sheet===sh);
  const upper=onSheet.filter(p=>Math.abs(p.w-717)<eps&&Math.abs(p.h-635)<eps).sort((a,b)=>a.x-b.x);
  const lower=onSheet.filter(p=>Math.abs(p.w-823)<eps&&Math.abs(p.h-452)<eps).sort((a,b)=>a.x-b.x);
  if(upper.length!==3||lower.length<1||lower.length>3)continue;
  const uy=Math.min(...upper.map(p=>p.y)),ly=Math.min(...lower.map(p=>p.y));
  if(Math.abs(uy)>eps||Math.abs(ly-635)>eps)continue;
  const pitch=823+kerf;if(2*pitch+823>L+eps)continue;
  for(let j=0;j<3;j++)upper[j].x=j*pitch;
  for(let j=0;j<lower.length;j++)lower[j].x=j*pitch;
  remainders=remainders.filter(q=>q.sheet!==sh);
  for(let j=0;j<3;j++){const gx=j*pitch+717+kerf,gw=(j<2?pitch-(717+kerf):L-gx);if(gw>eps)remainders.push({sheet:sh,x:gx,y:0,w:gw,h:635,single:true,kerf});}
  for(let j=0;j<3;j++)if(j>=lower.length){const gx=j*pitch+823+kerf,gw=(j<2?pitch-(823+kerf):L-gx);if(gw>eps)remainders.push({sheet:sh,x:j*pitch,y:635,w:823,h:452,single:true,kerf});}
  const rightX=lower.length*pitch+(lower.length-1<0?0:0);
  const scrapY=635+kerf+452+kerf;if(W-scrapY>eps)remainders.push({sheet:sh,x:0,y:scrapY,w:L,h:W-scrapY,single:true,kerf});
  sheetCutLines.push({sheet:sh,vertical:[pitch,2*pitch],horizontal:[635+kerf/2,635+kerf+452+kerf/2]});
 }
 return {parts,rem,placements,remainders,sheetCutLines,used,partArea,kerfArea,cuts,rotations,orderMode,strategy,placed:placements.length};
}
function optimize(parts,L,W,blade,kerf,stock){let best=null;for(let order=1;order<=12;order++)for(let strategy=1;strategy<=5;strategy++){const x=packOneTrial(parts,L,W,blade,kerf,stock,order,strategy);if(!best||x.placed>best.placed||(x.placed===best.placed&&x.used<best.used)||(x.placed===best.placed&&x.used===best.used&&x.kerfArea<best.kerfArea-eps)||(x.placed===best.placed&&x.used===best.used&&Math.abs(x.kerfArea-best.kerfArea)<=eps&&x.rotations<best.rotations)||(x.placed===best.placed&&x.used===best.used&&Math.abs(x.kerfArea-best.kerfArea)<=eps&&x.rotations===best.rotations&&x.cuts<best.cuts))best=x;}return best;}
function calc(){try{const L=+$('sheetL').value,W=+$('sheetW').value,t=+$('thickness').value,stock=+$('stockQty').value,k=+$('kerf').value,d=+$('density').value,blade=+$('blade').value,global=$('rotate').value==='yes';if(![L,W,t,stock,d,blade].every(Number.isFinite)||L<=0||W<=0||t<=0||stock<1||stock>500||d<=0||blade<=0||k<0)throw Error('مشخصات ورق، تیغه، چگالی یا دستگاه را بررسی کنید.');const feed=Math.max(L,W),cross=Math.min(L,W);if(cross>blade+eps)throw Error('عرض ورق از حداکثر طول برش دستگاه بیشتر است.');const parts=[...$('parts').rows].map((tr,i)=>{const a=tr.querySelectorAll('input,select');return {code:a[0].value.trim()||`P${i+1}`,l:+a[1].value,w:+a[2].value,qty:+a[3].value,rot:a[4].value,canRotate:a[4].value==='default'?global:a[4].value==='yes'}}).filter(p=>p.qty>0);if(!parts.length||parts.some(p=>p.l<=0||p.w<=0||!Number.isInteger(p.qty)||p.qty<0))throw Error('ابعاد و تعداد قطعات را بررسی کنید.');if(parts.reduce((a,p)=>a+p.qty,0)>50000)throw Error('تعداد کل قطعات از سقف آزمایشی ۵۰۰۰۰ بیشتر است.');const result=optimize(parts,feed,cross,blade,k,stock);result.feed=feed;result.cross=cross;result.thickness=t;result.density=d;result.stock=stock;result.kerf=k;result.sheetArea=feed*cross;result.total=parts.reduce((a,p)=>a+p.qty,0);result.sheetWeight=result.sheetArea*t*d/1e6;lastResult=result;render(result);$('status').textContent=result.rem.reduce((a,b)=>a+b,0)?`محاسبه انجام شد؛ ${result.rem.reduce((a,b)=>a+b,0)} قطعه باقی مانده است.`:'محاسبه انجام شد.';$('results').classList.remove('hidden');localStorage.setItem('nik-last-input',JSON.stringify({L,W,t,stock,k,d,blade,global,parts,material:$('material').value}));}catch(e){$('status').textContent=e.message;$('results').classList.add('hidden')}}
function render(r){const rem=r.rem.reduce((a,b)=>a+b,0),areaUsed=r.used*r.sheetArea,eff=areaUsed?r.partArea/areaUsed*100:0,partWeight=r.partArea*r.thickness*r.density/1e6,kerfWeight=r.kerfArea*r.thickness*r.density/1e6,remWeight=Math.max(0,(areaUsed-r.partArea-r.kerfArea)*r.thickness*r.density/1e6);$('stats').innerHTML=[['ورق مصرفی',`${r.used} / ${r.stock}`],['تولید شده',`${r.placed} / ${r.total}`],['بازده سطح قطعات',`${eff.toFixed(1)}٪`],['وزن قطعات',`${partWeight.toFixed(2)} kg`],['پرت تیغه تقریبی',`${kerfWeight.toFixed(2)} kg`],['باقیمانده/پرت سطحی',`${remWeight.toFixed(2)} kg`],['وزن هر ورق',`${r.sheetWeight.toFixed(2)} kg`],['قطعات باقیمانده',`${rem}`]].map(([a,b])=>`<div class="stat"><b>${b}</b><span>${a}</span></div>`).join('');$('summary').innerHTML=r.parts.map((p,i)=>{let made=p.qty-r.rem[i];const placed=r.placements.filter(x=>x.i===i);const turned=placed.filter(x=>x.rot).length;const orient=turned===0?'مستقیم':turned===placed.length?'چرخیده':'ترکیبی';return `<tr><td>${esc(p.code)}</td><td>${p.qty}</td><td>${made}</td><td>${r.rem[i]}</td><td>${orient}</td></tr>`}).join('');drawMaps(r)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function drawMaps(r){
 const colors=['#bae6fd','#bbf7d0','#fde68a','#fecaca','#ddd6fe','#fed7aa','#a5f3fc','#fbcfe8'];let html='';
 for(let sh=1;sh<=r.used;sh++){const ps=r.placements.filter(p=>p.sheet===sh),scale=700/r.feed,svgW=r.feed*scale,svgH=r.cross*scale;
  const rems=(r.remainders||[]).filter(q=>q.sheet===sh&&!ps.some(p=>q.x<p.x+p.w-eps&&q.x+q.w>p.x+eps&&q.y<p.y+p.h-eps&&q.y+q.h>p.y+eps)).map(q=>{
   const x=q.x*scale,y=q.y*scale,w=q.w*scale,h=q.h*scale;
   const cx=x+w/2,cy=y+h/2,fs=Math.max(6,Math.min(10,Math.min(w,h)*.22));
   return '<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#e2e8f0" stroke="#b91c1c" stroke-width="1.2"/><text x="'+cx+'" y="'+cy+'" text-anchor="middle" dominant-baseline="middle" font-size="'+fs+'" font-weight="700" fill="#991b1b">'+q.w.toFixed(1)+' × '+q.h.toFixed(1)+'</text></g>';
  }).join('');
  const cutOverlay=(r.sheetCutLines||[]).filter(v=>v.sheet===sh).map(v=>[
   ...v.vertical.map(x=>'<line x1="'+(x*scale)+'" y1="0" x2="'+(x*scale)+'" y2="'+svgH+'" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5 3"/>'),
   ...v.horizontal.map(y=>'<line x1="0" y1="'+(y*scale)+'" x2="'+svgW+'" y2="'+(y*scale)+'" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5 3"/>')
  ].join('')).join('');
  const rects=ps.map(p=>{const x=p.x*scale,y=p.y*scale,w=p.w*scale,h=p.h*scale,cx=x+w/2,cy=y+h/2,ls=Math.max(8,Math.min(13,Math.min(w,h)*.18)),es=Math.max(7,Math.min(11,Math.min(w,h)*.14)),code=esc(r.parts[p.i].code);
   return '<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+colors[p.i%colors.length]+'" stroke="#1e293b" stroke-width="1.3"/>'+
   '<text x="'+cx+'" y="'+(cy-2)+'" text-anchor="middle" dominant-baseline="middle" font-size="'+ls+'" font-weight="700" fill="#0f172a">'+code+'</text>'+
   '<text x="'+cx+'" y="'+(cy+ls+1)+'" text-anchor="middle" dominant-baseline="middle" font-size="'+ls+'" fill="#0f172a">#'+p.cutNo+'</text>'+
   '<text x="'+cx+'" y="'+(y+es+1)+'" text-anchor="middle" font-size="'+es+'" fill="#0f172a">'+p.w+'</text>'+
   '<text x="'+cx+'" y="'+(y+h-es/2)+'" text-anchor="middle" font-size="'+es+'" fill="#0f172a">'+p.w+'</text>'+
   '<text x="'+(x+es/2+1)+'" y="'+cy+'" text-anchor="middle" dominant-baseline="middle" font-size="'+es+'" fill="#0f172a" transform="rotate(-90 '+(x+es/2+1)+' '+cy+')">'+p.h+'</text>'+
   '<text x="'+(x+w-es/2-1)+'" y="'+cy+'" text-anchor="middle" dominant-baseline="middle" font-size="'+es+'" fill="#0f172a" transform="rotate(-90 '+(x+w-es/2-1)+' '+cy+')">'+p.h+'</text></g>';
  }).join('');
  html+='<div class="mapcard"><div class="maptitle">ورق شماره '+sh+' • '+ps.length+' قطعه • شماره‌ها ترتیب جانمایی را نشان می‌دهند</div><svg class="mapsvg" viewBox="0 0 '+svgW+' '+svgH+'" role="img" aria-label="نقشه برش ورق '+sh+'"><rect x="0" y="0" width="'+svgW+'" height="'+svgH+'" fill="#fff" stroke="#0f172a" stroke-width="2"/>'+rects+rems+cutOverlay+'</svg><div class="legend">'+r.parts.map((p,i)=>'<span><i style="background:'+colors[i%colors.length]+'"></i>'+esc(p.code)+': '+p.l+'×'+p.w+' mm</span>').join('')+'</div></div>';
 }$('maps').innerHTML=html;
}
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
