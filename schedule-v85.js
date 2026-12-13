/* LatentPhi scheduling. Integer UTC dates avoid timezone and DST shifts.
   The measurement day is already over. Offset zero is the measurement date. */
(function(root) {
  'use strict';
  const DAY=86400000;
  const names=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const iso=day=>new Date(day*DAY).toISOString().slice(0,10);
  function parseDate(value) {
    const day=Date.parse(value+'T00:00:00Z')/DAY;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isInteger(day)||iso(day)!==value)
      throw Error('تاريخ إجازة غير صالح. استخدم صيغة سنة-شهر-يوم مثل 2026-12-20.');
    return day;
  }
  const dow=day=>((day+4)%7+7)%7;
  function calendar(start,deadline,week=[0,1,2,3,4,5,6],closed=[]) {
    if(!Number.isInteger(start)||!Number.isInteger(deadline)||deadline<start)throw Error('يجب أن يكون الموعد في تاريخ القياس أو بعده.');
    const open=[...new Set(week)].sort((a,b)=>a-b);
    if(!open.length||open.some(x=>!Number.isInteger(x)||x<0||x>6))throw Error('اختر يوم عمل واحدًا على الأقل.');
    const holidays=[...new Set(closed.map(parseDate))].sort((a,b)=>a-b);
    const excluded=holidays.filter(day=>day>start&&open.includes(dow(day)));
    function count(end){
      const delta=end-start, remainder=delta%7;
      let n=Math.floor(delta/7)*open.length;
      for(let i=1;i<=remainder;i++)if(open.includes(dow(start+i)))n++;
      let l=0,r=excluded.length;
      while(l<r){const m=(l+r)>>>1;if(excluded[m]<=end)l=m+1;else r=m}
      return n-l;
    }
    const working=open.length!==7||holidays.length>0;
    function finish(n){
      if(!Number.isSafeInteger(n)||n<0)throw Error('تحقق من عدد أيام التنفيذ.');
      if(!n)return start;
      if(!working)return start+n;
      let lo=start+n,hi=start+7*Math.ceil((n+excluded.length)/open.length);
      while(lo<hi){const mid=Math.floor((lo+hi)/2);if(count(mid)<n)lo=mid+1;else hi=mid}
      if(lo>100000000)throw Error('تاريخ الإكمال يتجاوز نطاق التواريخ المدعوم.');
      return lo;
    }
    const description=open.length===7?'جميع أيام الأسبوع':open.join()==='0,1,2,3,4'?'الأحد إلى الخميس':open.map(d=>names[d]).join('، ');
    return {start,deadline,capacity:count(deadline),working,description,finish,holidays:holidays.map(iso),
      unit:working?'يوم عمل':'يوم تقويمي',isOpen:d=>open.includes(dow(d))&&!holidays.includes(d)};
  }
  function milestoneType(value,id='') {
    const s=String(value??'').trim().toLowerCase();
    if(['','مهمة','نشاط','task','activity'].includes(s))return false;
    if(['معلم زمني','معلم','مَعلم زمني','milestone'].includes(s))return true;
    throw Error('نوع غير معروف للبند '+id+'. اختر «مهمة» أو «معلم زمني».');
  }
  function validateMilestone(id,pct,remaining,alternatives=[]){
    if(pct!=null&&Number(pct)!==0&&Number(pct)!==100)throw Error('المعلم الزمني '+id+' يقبل 0% أو 100% فقط.');
    if(remaining!=null&&Number(remaining)!==0)throw Error('مدة المعلم الزمني '+id+' يجب أن تكون صفرًا.');
    if(alternatives.some(x=>x!=null&&String(x).trim()!==''&&Number(x)!==0))throw Error('لا يمكن تسريع المعلم الزمني '+id+' أو تخصيص تكلفة أو ساعات لتسريعه.');
  }
  // Milestones retain their incoming and outgoing edges. Zero effort does
  // not mark a milestone as achieved. Only explicit status/earned does.
  function calculate(rows) {
    if(!Array.isArray(rows)||!rows.length||rows.length>5000)throw Error('يلزم من نشاط واحد إلى 5000 نشاط.');
    const map=new Map();
    for(const r of rows) {
      const id=String(r.id??'').trim(), m=r.milestone===true;
      if(!id||map.has(id))throw Error('رمز نشاط مفقود أو مكرر: '+id);
      if(!m&&(r.duration==null||String(r.duration).trim()===''))throw Error('أدخل المدة المتبقية للنشاط '+id);
      if(m)validateMilestone(id,r.earned,r.duration,[r.alt,r.alternative,r.extraCost,r.extraHours]);
      const duration=m?0:Number(r.duration);
      if(!Number.isInteger(duration)||duration<0||duration>3650)throw Error('مدة غير صالحة للنشاط '+id+'. استخدم عدد أيام صحيحًا من 0 إلى 3650.');
      const done=r.earned!=null ? Number(r.earned)===100 : r.status!=null ? r.status==='مكتملة' : (r.done??(!m&&duration===0));
      if(!m&&done!==(duration===0)){
        const error=Error('تعارض في النشاط '+id+(r.earned!=null?' ('+r.earned+'%)':'')+'. '+(done?'أدخل صفرًا للنشاط المكتمل.':'أدخل المدة المتبقية الفعلية. الصفر مخصص للمكتمل أو لمعلم زمني محدد صراحةً.'));
        error.activityId=id;throw error;
      }
      const pred=r.pred||[];
      if(!Array.isArray(pred)||new Set(pred).size!==pred.length)throw Error('علاقات غير صالحة: '+id);
      map.set(id,{id,name:r.name||'',milestone:m,done,duration,pred,next:[],degree:pred.length,es:0,ef:0,ls:0,lf:0});
    }
    for(const v of map.values()) for(const id of v.pred){
      const u=map.get(id);
      if(!u||id===v.id)throw Error('علاقة غير صالحة: '+id+' → '+v.id);
      if(v.done&&!u.done)throw Error('النشاط '+v.id+' مسجل كمكتمل مع وجود متطلب سابق غير مكتمل ('+id+'). راجع الإنجاز أو ترتيب الاعتماديات.');
      u.next.push(v.id);
    }
    const q=[...map.values()].filter(r=>r.degree===0);let total=0;
    for(let i=0;i<q.length;i++){
      const v=q[i];v.ef=v.es+v.duration;total=Math.max(total,v.ef);
      for(const id of v.next){const u=map.get(id);u.es=Math.max(u.es,v.ef);if(!--u.degree)q.push(u)}
    }
    if(q.length!==map.size)throw Error('توجد دورة في شبكة الاعتماديات.');
    for(let i=q.length-1;i>=0;i--){
      const v=q[i];v.lf=v.next.reduce((min,id)=>Math.min(min,map.get(id).ls),total);
      v.ls=v.lf-v.duration;v.float=v.ls-v.es;
    }
    const activities=q.filter(v=>!v.done).map(({id,name,duration,es,ef,float,milestone})=>({id,name,duration,es,ef,float,critical:float===0,milestone}));
    return {duration:total,activities,critical:activities.filter(v=>v.critical).map(v=>v.id)};
  }
  function mount(container,changed,range) {
    const wrap=document.createElement('div');
    wrap.className='lp-calendar';
    wrap.innerHTML='<div class="lp-calendar-line"><label>تقويم التنفيذ<select aria-label="تقويم التنفيذ"><option value="all">جميع الأيام</option><option value="sun">الأحد إلى الخميس</option><option value="custom">أيام مخصّصة</option></select></label><output aria-live="polite"></output></div>'+
      '<fieldset hidden><legend>أيام العمل</legend></fieldset>'+
      '<details><summary>الإجازات والاستثناءات</summary><div class="lp-exception"><label>يوم إجازة<input type="date" aria-label="يوم إجازة"></label><button type="button">إضافة إجازة</button></div><div class="lp-calendar-dates"></div><small>أضف أيام التوقف المعتمدة في خطتك. لا تُضاف الإجازات الرسمية تلقائيًا.</small></details>'+
      '<small>تُحسب المدة من اليوم التالي للقياس. أدخل مدد جميع الأنشطة وفق التقويم المختار. يبقى الموعد المستهدف ثابتًا.</small>';
    container.append(wrap);
    const select=wrap.querySelector('select'),output=wrap.querySelector('output'),field=wrap.querySelector('fieldset');
    const input=wrap.querySelector('input'),add=wrap.querySelector('button'),list=wrap.querySelector('.lp-calendar-dates');
    const days=names.map((name,i)=>{
      const l=document.createElement('label'),cb=document.createElement('input');cb.type='checkbox';cb.checked=i<5;
      l.append(cb,document.createTextNode(name));field.append(l);return cb;
    });
    const holidays=new Set();
    function read(){
      if(input.value||input.validity.badInput)throw Error('أضف تاريخ الإجازة أو امسحه أولًا.');
      const week=days.flatMap((cb,i)=>(select.value==='all'||(select.value==='sun'?i<5:cb.checked))?[i]:[]);
      return calendar(...range(),week,[...holidays]);
    }
    function refresh(){
      field.hidden=select.value!=='custom';
      try{
        const c=read();
        output.classList.remove('is-error');
        const available=c.capacity===1?(c.working?'يوم عمل واحد':'يوم تقويمي واحد'):
          c.capacity===2?(c.working?'يوما عمل':'يومان تقويميان'):
          c.capacity+' '+(c.capacity>=3&&c.capacity<=10?(c.working?'أيام عمل':'أيام تقويمية'):(c.working?'يوم عمل':'يومًا تقويميًا'));
        output.textContent='المتاح حتى الموعد · '+available+
          (c.isOpen(c.deadline)?'':' · الموعد يصادف يوم توقف');
      }catch(e){output.textContent=e.message;output.classList.add('is-error')}
      const count=holidays.size;
      wrap.querySelector('summary').textContent='الإجازات والاستثناءات'+(count?' ('+count+')':'');
    }
    function modified(){changed();refresh()}
    function draw(){
      list.replaceChildren();
      for(const date of [...holidays].sort()){
        const b=document.createElement('button');b.type='button';b.textContent=date+' ×';b.setAttribute('aria-label','حذف إجازة '+date);
        b.onclick=()=>{holidays.delete(date);draw();modified()};list.append(b);
      }
    }
    select.onchange=modified;days.forEach(cb=>cb.onchange=modified);
    input.oninput=modified;
    add.onclick=()=>{
      if(!input.value){input.focus();output.textContent='اختر تاريخ الإجازة أولًا.';return}
      try {parseDate(input.value)}catch(e){output.textContent=e.message;return}
      holidays.add(input.value);input.value='';draw();modified();
    };
    function reset(mode='all',dates=[]){
      select.value=mode;days.forEach((cb,i)=>cb.checked=i<5);input.value='';holidays.clear();
      for(const d of dates)holidays.add(d);
      wrap.querySelector('details').open=false;draw();refresh();
    }
    return {read,reset,refresh,wrap};
  }
  root.LPSchedule={calendar,iso,milestoneType,validateMilestone,calculate,mount};
})(typeof window==='undefined'?globalThis:window);
