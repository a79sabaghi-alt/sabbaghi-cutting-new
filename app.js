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
 const parts=input.map(p=>({...p})).sort((a,b)=>partOrder(a,b,orderMode)),rem=parts.map(p=>p.qty),placements=[];let used=0,partArea=0,kerfArea=0,cuts=0,rotations=0,remainders=[],cutLines=[];
 for(let sh=1;sh<=stock&&rem.some(q=>q>0);sh++){let offset=0,had=false;while(offset<L-eps&&rem.some(q=>q>0)){const slabLen=Math.min(blade,L-offset);if(slabLen<=eps)break;let free=[{x:offset,y:0,w:slabLen,h:W,active:true}],slabPlaced=0;
  while(true){let best=null,bestScore=Infinity;for(let fi=0;fi<free.length;fi++){const fr=free[fi];if(!fr.active)continue;for(let pi=0;pi<parts.length;pi++){if(rem[pi]<=0)continue;const p=parts[pi];for(let rot=0;rot<=1;rot++){if(rot===1&&(!p.canRotate||Math.abs(p.l-p.w)<eps))continue;const pw=rot?p.w:p.l,ph=rot?p.l:p.w;if(pw>fr.w+eps||ph>fr.h+eps)continue;const waste=fr.w*fr.h-pw*ph,side=Math.abs((fr.w-pw)-(fr.h-ph));let sc;switch(strategy){case 1:sc=waste+side*.001-pw*ph*1e-7;break;case 2:sc=Math.min(fr.w-pw,fr.h-ph)*1e6+Math.max(fr.w-pw,fr.h-ph)-pw*ph*1e-7;break;case 3:sc=Math.max(fr.w-pw,fr.h-ph)*1e6+Math.min(fr.w-pw,fr.h-ph)-pw*ph*1e-7;break;case 4:sc=waste+(fr.w-pw)*(fr.h-ph)*1e-5+side*1e-4-pw*ph*1e-6;break;default:sc=-pw*ph;}if(sc<bestScore){bestScore=sc;best={fi,pi,rot,pw,ph,fr:{...fr}};}}}}
   if(!best)break;const {fi,pi,rot,pw,ph,fr}=best,rw=Math.max(0,fr.w-pw-kerf),rh=Math.max(0,fr.h-ph-kerf),remNow=rem.slice();remNow[pi]--;const splitA=rw*fr.h+pw*rh,splitB=rw*ph+fr.w*rh,futureA=splitFutureScore(parts,remNow,rw,fr.h,pw,rh,kerf),futureB=splitFutureScore(parts,remNow,rw,ph,fr.w,rh,kerf),useA=futureA>futureB+eps||(Math.abs(futureA-futureB)<=eps&&splitA>=splitB);
   placements.push({sheet:sh,x:fr.x,y:fr.y,w:pw,h:ph,i:pi,rot,cutNo:placements.length+1,slab:offset});rem[pi]--;partArea+=pw*ph;slabPlaced++;had=true;if(rot)rotations++;free[fi].active=false;
   if(useA){if(rw>eps&&fr.h>eps){cutLines.push({sheet:sh,x:fr.x+pw+kerf/2,y:fr.y,w:0,h:fr.h});free.push({x:fr.x+pw+kerf,y:fr.y,w:rw,h:fr.h,active:true});cuts++;if(kerf>0)kerfArea+=kerf*fr.h;}if(rh>eps&&pw>eps){cutLines.push({sheet:sh,x:fr.x,y:fr.y+ph+kerf/2,w:pw,h:0});free.push({x:fr.x,y:fr.y+ph+kerf,w:pw,h:rh,active:true});cuts++;if(kerf>0)kerfArea+=kerf*pw;}}
   else{if(rw>eps&&ph>eps){cutLines.push({sheet:sh,x:fr.x+pw+kerf/2,y:fr.y,w:0,h:ph});free.push({x:fr.x+pw+kerf,y:fr.y,w:rw,h:ph,active:true});cuts++;if(kerf>0)kerfArea+=kerf*ph;}if(rh>eps&&fr.w>eps){cutLines.push({sheet:sh,x:fr.x,y:fr.y+ph+kerf/2,w:fr.w,h:0});free.push({x:fr.x,y:fr.y+ph+kerf,w:fr.w,h:rh,active:true});cuts++;if(kerf>0)kerfArea+=kerf*fr.w;}}
  }
  if(slabPlaced===0)break;
  // Preserve the actual free rectangles left by the guillotine split tree.
  for(const fr of free){if(fr.active&&fr.w>eps&&fr.h>eps)remainders.push({sheet:sh,x:fr.x,y:fr.y,w:fr.w,h:fr.h,single:true,kerf});}
  if(offset+slabLen<L-eps){cutLines.push({sheet:sh,x:offset+slabLen+kerf/2,y:0,w:0,h:W});cuts++;if(kerf>0)kerfArea+=W*kerf;offset+=slabLen+kerf;}else break;
 }if(had)used=sh;else break;}
 return {parts,rem,placements,remainders,cutLines,used,partArea,kerfArea,cuts,rotations,orderMode,strategy,placed:placements.length};
}
function optimizeBands(parts,L,W,blade,kerf,stock){
 // Guillotine band optimizer: each row is a real one-dimensional pattern;
 // horizontal full-width cuts separate bands, then vertical cuts separate parts.
 const eps=1e-7, maxPerBand=6, beamLimit=160, patternLimit=1600;
 const variants=[];
 parts.forEach((p,i)=>{
  const opts=[{w:p.l,h:p.w,rot:0}];
  if(p.canRotate&&Math.abs(p.l-p.w)>eps)opts.push({w:p.w,h:p.l,rot:1});
  opts.forEach(o=>variants.push({...o,i}));
 });
 const patterns=[],seen=new Set(),counts=parts.map(p=>p.qty);
 function gen(start,items,cnt,width,height,area){
  if(patterns.length>=patternLimit)return;
  if(items.length){
   const key=cnt.join(",")+"|"+items.map(z=>z.i+":"+z.rot).join(",");
   if(!seen.has(key)){seen.add(key);patterns.push({items:items.slice(),cnt:cnt.slice(),width,height,area});}
  }
  if(items.length>=maxPerBand)return;
  for(let vi=start;vi<variants.length;vi++){
   const v=variants[vi],p=parts[v.i];
   if(cnt[v.i]>=p.qty)continue;
   const nw=width+(items.length?kerf:0)+v.w;
   if(nw>L+eps)continue;
   // The shear cuts only across the sheet width. Keep every band (feed-direction cut span) within blade capacity.
   if(Math.max(height,v.h)>blade+eps)continue;
   cnt[v.i]++;items.push(v);
   gen(vi,items,cnt,nw,Math.max(height,v.h),area+v.w*v.h);
   items.pop();cnt[v.i]--;
  }
 }
 gen(0,[],parts.map(()=>0),0,0,0);
 patterns.sort((a,b)=>(b.area/Math.max(1,b.height))-(a.area/Math.max(1,a.height))||b.area-a.area);
 const remaining=parts.map(p=>p.qty),placements=[],remainders=[],cutLines=[];
 let used=0,partArea=0,cuts=0,rotations=0,cutNo=0;
 for(let sh=1;sh<=stock&&remaining.some(q=>q>0);sh++){
  let beam=[{y:0,rem:remaining.slice(),bands:[],area:0,placed:0}];
  let best=beam[0];
  for(let depth=0;depth<Math.min(8,Math.floor(W/Math.max(1,Math.min(...variants.map(v=>v.h))))+1);depth++){
   const next=[],dedup=new Set();
   for(const st of beam){
    if(st.area>best.area+eps||(Math.abs(st.area-best.area)<=eps&&st.placed>best.placed))best=st;
    for(const pat of patterns){
     if(pat.height<=0||st.y+pat.height+(st.bands.length?kerf:0)>W+eps)continue;
     if(pat.cnt.some((n,i)=>n>st.rem[i]))continue;
     const y=st.y+(st.bands.length?kerf:0),nr=st.rem.map((n,i)=>n-pat.cnt[i]);
     const ns={y:y+pat.height,rem:nr,bands:st.bands.concat([{pat,y}]),area:st.area+pat.area,placed:st.placed+pat.items.length};
     const key=ns.y.toFixed(3)+"|"+nr.join(",");
     if(!dedup.has(key)){dedup.add(key);next.push(ns);}
    }
   }
   if(!next.length)break;
   next.sort((a,b)=>b.area-a.area||b.placed-a.placed||a.y-b.y);
   beam=next.slice(0,beamLimit);
  }
  for(const st of beam)if(st.area>best.area+eps||(Math.abs(st.area-best.area)<=eps&&st.placed>best.placed))best=st;
  if(!best.placed)break;
  let sheetHas=false;
  best.bands.forEach((band,bi)=>{
   const pat=band.pat;let x=0;
   pat.items.forEach((it,ii)=>{
    if(ii)x+=kerf;
    const p={sheet:sh,x,y:band.y,w:it.w,h:it.h,i:it.i,rot:it.rot,cutNo:++cutNo,slab:0};
    placements.push(p);partArea+=it.w*it.h;rotations+=it.rot;sheetHas=true;x+=it.w;
    if(band.pat.height>it.h+eps)remainders.push({sheet:sh,x:p.x,y:band.y+it.h+kerf,w:it.w,h:band.pat.height-it.h-kerf,single:true,kerf});
    if(ii<pat.items.length-1)cutLines.push({sheet:sh,x:x+kerf/2,y:band.y,w:0,h:pat.height});
   });
   if(x<L-eps)remainders.push({sheet:sh,x:x+kerf,y:band.y,w:L-x-kerf,h:pat.height,single:true,kerf});
   if(bi<best.bands.length-1)cutLines.push({sheet:sh,x:0,y:band.y+pat.height+kerf/2,w:L,h:0});
  });
  const bottom= W-best.y;
  if(bottom>eps)remainders.push({sheet:sh,x:0,y:best.y+kerf,w:L,h:Math.max(0,bottom-kerf),single:true,kerf});
  best.rem.forEach((n,i)=>remaining[i]=n);
  if(sheetHas)used=sh;else break;
 }
 // Align nearby vertical cut edges between neighboring bands.  A whole suffix
 // of a band is shifted together, so dimensions and part order never change.
 const maxShift=100;
 for(let pass=0;pass<2;pass++){
  for(let sh=1;sh<=used;sh++){
   const sheetBands=[...new Set(placements.filter(p=>p.sheet===sh).map(p=>p.y))].sort((a,b)=>a-b);
   for(const y of sheetBands){
    const band=placements.filter(p=>p.sheet===sh&&Math.abs(p.y-y)<eps).sort((a,b)=>a.x-b.x);
    if(band.length<2)continue;
    const otherEdges=[];
    for(const oy of sheetBands){if(Math.abs(oy-y)<eps)continue;for(const q of placements.filter(p=>p.sheet===sh&&Math.abs(p.y-oy)<eps)){otherEdges.push(q.x,q.x+q.w);}}
    if(!otherEdges.length)continue;
    for(let i=1;i<band.length;i++){
     const next=band[i],prev=band[i-1],minStart=prev.x+prev.w+kerf;
     let bestDelta=0,bestAbs=Infinity;
     for(const edge of otherEdges){
      for(const targetStart of [edge,edge-next.w]){
       const delta=targetStart-next.x,ad=Math.abs(delta);
       if(ad<0.01||ad>maxShift||ad>=bestAbs)continue;
       if(targetStart<minStart-eps)continue;
       const suffix=band.slice(i);
       const end=Math.max(...suffix.map(p=>p.x+p.w))+delta;
       if(end>L+eps)continue;
       let valid=true;
       for(let j=i+1;j<band.length;j++)if(band[j].x+delta<band[j-1].x+band[j-1].w+kerf-eps)valid=false;
       if(valid){bestDelta=delta;bestAbs=ad;}
      }
     }
     if(bestAbs<Infinity){for(let j=i;j<band.length;j++)band[j].x+=bestDelta;}
    }
   }
  }
 }
 // Rebuild cut paths and usable offcuts from the adjusted geometry.
 const horizontalCuts=cutLines.filter(v=>v.w>0);
 const alignedCuts=horizontalCuts.slice(),alignedRemainders=[];
 for(let sh=1;sh<=used;sh++){
  const ys=[...new Set(placements.filter(p=>p.sheet===sh).map(p=>p.y))].sort((a,b)=>a-b);
  let bottom=0;
  for(const y of ys){
   const band=placements.filter(p=>p.sheet===sh&&Math.abs(p.y-y)<eps).sort((a,b)=>a.x-b.x);
   const bh=Math.max(...band.map(p=>p.h));bottom=Math.max(bottom,y+bh);
   for(let i=0;i<band.length;i++){
    const p=band[i],right=p.x+p.w;
    if(i<band.length-1){
     alignedCuts.push({sheet:sh,x:right+kerf/2,y,w:0,h:bh});
     const gapStart=right+kerf,gapEnd=band[i+1].x;
     if(gapEnd>gapStart+eps)alignedCuts.push({sheet:sh,x:gapEnd-kerf/2,y,w:0,h:bh});
     if(gapEnd>gapStart+eps)alignedRemainders.push({sheet:sh,x:gapStart,y,w:gapEnd-gapStart,h:bh,single:true,kerf});
    }else if(L>right+kerf+eps){
     alignedRemainders.push({sheet:sh,x:right+kerf,y,w:L-right-kerf,h:bh,single:true,kerf});
    }
    const topY=y+p.h+kerf,topH=bh-p.h-kerf;
    if(topH>eps)alignedRemainders.push({sheet:sh,x:p.x,y:topY,w:p.w,h:topH,single:true,kerf});
   }
  }
  if(W>bottom+kerf+eps)alignedRemainders.push({sheet:sh,x:0,y:bottom+kerf,w:L,h:W-bottom-kerf,single:true,kerf});
 }
 cutLines.splice(0,cutLines.length,...alignedCuts);
 remainders.splice(0,remainders.length,...alignedRemainders);
 const result={parts,rem:remaining,placements,remainders,cutLines,used,partArea,kerfArea:0,cuts:cutLines.length,rotations,orderMode:0,strategy:0,placed:placements.length};
 return result;
}
// Multi-start deterministic search: compare independent guillotine packing orders
// and retain the candidate that produces the most parts with the fewest sheets.
function optimize(parts,L,W,blade,kerf,stock){
 const candidates=[];
 for(let order=0;order<=12;order++){
  for(let strategy=0;strategy<=4;strategy++){
   const r=packOneTrial(parts,L,W,blade,kerf,stock,order,strategy);
   candidates.push(r);
  }
 }
 // Keep the band planner as another candidate; it may find layouts the free-rectangle
 // planner misses. A stable tie-break makes identical inputs produce identical output.
 candidates.push(optimizeBands(parts,L,W,blade,kerf,stock));
 candidates.sort((a,b)=>
   b.placed-a.placed ||
   a.used-b.used ||
   b.partArea-a.partArea ||
   a.cuts-b.cuts ||
   a.orderMode-b.orderMode ||
   a.strategy-b.strategy
 );
 return candidates[0];
}
function calc(){try{const L=+$('sheetL').value,W=+$('sheetW').value,t=+$('thickness').value,stock=+$('stockQty').value,k=+$('kerf').value,d=+$('density').value,blade=+$('blade').value,global=$('rotate').value==='yes';if(![L,W,t,stock,d,blade].every(Number.isFinite)||L<=0||W<=0||t<=0||stock<1||stock>500||d<=0||blade<=0||k<0)throw Error('مشخصات ورق، تیغه، چگالی یا دستگاه را بررسی کنید.');const feed=Math.max(L,W),cross=Math.min(L,W);if(cross>blade+eps)throw Error('عرض ورق از حداکثر طول برش دستگاه بیشتر است.');const parts=[...$('parts').rows].map((tr,i)=>{const a=tr.querySelectorAll('input,select');return {code:a[0].value.trim()||`P${i+1}`,l:+a[1].value,w:+a[2].value,qty:+a[3].value,rot:a[4].value,canRotate:a[4].value==='default'?global:a[4].value==='yes'}}).filter(p=>p.qty>0);if(!parts.length||parts.some(p=>p.l<=0||p.w<=0||!Number.isInteger(p.qty)||p.qty<0))throw Error('ابعاد و تعداد قطعات را بررسی کنید.');if(parts.reduce((a,p)=>a+p.qty,0)>50000)throw Error('تعداد کل قطعات از سقف آزمایشی ۵۰۰۰۰ بیشتر است.');const result=optimize(parts,cross,feed,blade,k,stock);
// Optimize in the machine orientation: x is sheet width (under the blade), y is feed direction.
// Transpose all geometry back to the familiar 2500 x 1250 display orientation.
for(const p of result.placements){const x=p.x,y=p.y,w=p.w,h=p.h;p.x=y;p.y=x;p.w=h;p.h=w;}
for(const q of result.remainders){const x=q.x,y=q.y,w=q.w,h=q.h;q.x=y;q.y=x;q.w=h;q.h=w;}
for(const q of result.cutLines){const x=q.x,y=q.y,w=q.w,h=q.h;q.x=y;q.y=x;q.w=h;q.h=w;}
if(result.cutLines.some(q=>Math.max(q.w,q.h)>blade+eps))throw Error('مسیر برش از حداکثر طول تیغه دستگاه بیشتر شده است.');
result.feed=feed;result.cross=cross;result.thickness=t;result.density=d;result.stock=stock;result.kerf=k;result.sheetArea=feed*cross;result.total=parts.reduce((a,p)=>a+p.qty,0);result.sheetWeight=result.sheetArea*t*d/1e6;lastResult=result;render(result);$('status').textContent=result.rem.reduce((a,b)=>a+b,0)?`محاسبه انجام شد؛ ${result.rem.reduce((a,b)=>a+b,0)} قطعه باقی مانده است.`:'محاسبه انجام شد.';$('results').classList.remove('hidden');localStorage.setItem('nik-last-input',JSON.stringify({L,W,t,stock,k,d,blade,global,parts,material:$('material').value}));}catch(e){$('status').textContent=e.message;$('results').classList.add('hidden')}}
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
  const cutOverlay=(r.cutLines||[]).filter(v=>v.sheet===sh).map(v=>'<line x1="'+(v.x*scale)+'" y1="'+(v.y*scale)+'" x2="'+((v.x+v.w)*scale)+'" y2="'+((v.y+v.h)*scale)+'" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5 3"/>').join('');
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
