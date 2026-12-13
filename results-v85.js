/* LatentPhi · decision summaries. No data leaves the current page. */
(function () {
  'use strict';
  const number = new Intl.NumberFormat('en-US', {maximumFractionDigits: 1});
  const format = n => number.format(n);
  const months = 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' ');
  const date = day => {
    const d = new Date(day * 86400000);
    return d.getUTCDate() + ' ' + months[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  };
  const days = n => n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : format(n) + (n >= 3 && n <= 10 ? ' أيام' : ' يومًا');
  const span = n => n === 2 ? 'يومين' : days(n);
  const hours = n => format(n) + ' ساعة';
  const money = n => format(n) + ' ريال';
  const durationChange = (before, after) => {
    const start = Number(after)<=2 || Number(before)<=2 ? span(Number(before)) : format(before);
    const end = Number(after)===2?'يومين':Number(after)===1?'يوم واحد':span(Number(after));
    return 'من ' + start + ' إلى ' + end;
  };
  const named = r => (r.name || '').trim() || r.id;
  const quote = x => '«' + x + '»';
  function node(tag, cls, content) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (content != null) e.textContent = content;
    return e;
  }
  const text = s => node('p', 'lp-copy', s);
  const caption = s => node('p', 'lp-caption', s);
  function fold(title, ...parts) {
    const panel = node('details','lp-fold');
    panel.append(node('summary', '', title), ...parts);
    return panel;
  }
  function copy(el) {
    const c = el.cloneNode(true);
    c.removeAttribute('id');
    c.removeAttribute('hidden');
    c.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    c.querySelectorAll('button, input, textarea, select, .actions, .no-print, .lp-trial').forEach(e => e.remove());
    if (c.tagName !== 'TABLE') return c;
    const wrap = node('div', 'scroll');
    wrap.append(c);
    return wrap;
  }
  function context(title, when, example) {
    const row = node('div','lp-context');
    const tag = node('span','lp-kicker',title);
    row.append(tag);
    if (example) row.append(node('span','lp-example','مثال افتراضي'));
    if (when != null) row.append(node('span','lp-dateline','تاريخ القياس · ' + date(when)));
    return row;
  }
  function facts(items) {
    const strip = node('dl','lp-facts');
    for (const [label, v, unit, tone] of items) {
      const group = node('div','lp-fact');
      const val = node('dd', tone || '', v);
      if (unit) val.append(node('span','lp-unit',unit));
      group.append(node('dt','',label), val);
      strip.append(group);
    }
    return strip;
  }
  function priority(rows, due, service) {
    const map = new Map(rows.map(r => [r.id,{...r,next:[]}]));
    for (const r of map.values()) for (const id of r.pred) map.get(id).next.push(r.id);
    const pending = r => service ? r.status !== 'مكتملة' : r.earned < 100;
    const items = due.map(r => {
      const queue = new Set(map.get(r.id).next);
      const examples = [];
      let count = 0;
      for (const id of queue) {
        const child = map.get(id);
        if (pending(child)) {
          count++;
          if (examples.length < 3) examples.push(named(child));
        }
        child.next.forEach(n => queue.add(n));
      }
      return {...r, count, examples};
    });
    return items.sort((a,b) => b.count - a.count || b.days - a.days || a.id.localeCompare(b.id,'ar',{numeric:true}));
  }
  function rankedList(items, service) {
    const list = node('div','lp-rank');
    for (const r of items.slice(0,5)) {
      const row = node('div','lp-rank-row');
      const main = node('div');
      main.append(node('b','',named(r)));
      const dep = r.count ? 'أعمال لاحقة لم يتأكد اكتمالها · ' + r.examples.join('، ') + (r.count > r.examples.length ? ' وغيرها' : '') : 'لا تظهر أعمال لاحقة غير مكتملة في الروابط المدخلة.';
      main.append(caption(dep));
      const label = r.days ? 'تجاوز الموعد · ' + days(r.days) : 'الاستحقاق في تاريخ القياس';
      row.append(main, node('span',r.days ? 'lp-late' : 'lp-neutral', label));
      list.append(row);
    }
    list.append(caption((items.length>5?'تظهر أول خمس أولويات. ':'')+'تتقدم المهام التي يعتمد عليها عدد أكبر من الأعمال غير المكتملة، ثم الأطول تأخرًا. هذا ترتيب للمتابعة. يُحسب أثر التسريع بشكل منفصل من المدد المتبقية.'));
    return fold(service ? 'سبب ترتيب المهام المستحقة' : 'سبب ترتيب الأنشطة المتأخرة', list);
  }
  function highlight(root, title, body, metrics, caution) {
    root.append(node('h3','lp-headline',title),text(body),facts(metrics));
    if (caution) root.append(caption(caution));
  }
  function serviceSnapshot(root, a, name, example) {
    root.className = 'lp-insight';
    root.replaceChildren(context(name || 'خطة الخدمة',a.now,example));
    const due = a.all.filter(r => r.day <= a.now && !['مكتملة','غير معروف'].includes(r.status)).map(r=>({...r,days:a.now-r.day}));
    const ranked = priority(a.all,due,true), top = ranked[0];
    const uncertain = a.all.filter(r => ['غير معروف','معلقة'].includes(r.status)).sort((a,b)=>a.day-b.day);
    let title, lead;
    const open=a.all.filter(r=>r.status!=='مكتملة');
    if(!uncertain.length && open.length && open.every(r=>r.milestone)){
      title='بانتظار تأكيد المعالم الزمنية';
      lead='لا توجد مهام تستغرق وقتًا إضافيًا. تحقّق من '+open.slice(0,3).map(r=>quote(named(r))).join('، ')+(open.length>3?' وبقية المعالم المفتوحة':'')+' قبل اعتماد الجاهزية.';
    } else if (top) {
      title = (top.status === 'معلقة' ? 'الأولوية لحسم تعليق ' : 'الأولوية لمتابعة ') + quote(named(top));
      const reason = top.days ? 'مضى على الموعد ' + span(top.days) : 'يحل الموعد في تاريخ القياس';
      lead = reason + (top.count ? '، وترتبط بها أعمال لاحقة منها ' + quote(top.examples[0]) + '.' : '.');
      lead += top.status === 'معلقة' ? ' حدّد موعد استئنافها مع المسؤول عنها.' : top.milestone?' تحقّق من إنجاز المعلم مع المسؤول عنه.':' راجع المدة المتبقية مع المسؤول عنها قبل تقدير موعد الإكمال.';
    } else if (uncertain.length) {
      title = 'يلزم التحقق من حالة ' + quote(named(uncertain[0]));
      lead = 'توجد مهام معلّقة أو غير معروفة الحالة. استكمل حالاتها قبل مقارنة المدد.';
    } else if (a.done === a.all.length) {
      title = 'اكتملت جميع المهام المسجّلة';
      lead = 'الخطوة التالية هي التحقق من أدلة التنفيذ ومتطلبات قبول الخدمة.';
    } else {
      const next = a.all.filter(x=>x.status!=='مكتملة').sort((a,b)=>a.day-b.day)[0];
      title = 'لا توجد مهام متأخرة حتى تاريخ القياس';
      lead = 'أقرب استحقاق هو ' + quote(named(next)) + ' في ' + date(next.day) + '. راجع ما يلزم لإتمامه في موعده.';
    }
    const percent = a.due ? format(100*a.dueDone/a.due) + '%' : '—';
    highlight(root,title,lead,[
      ['إنجاز المستحقات',percent, a.due ? a.dueDone + ' من ' + a.due : 'لا مستحقات'],
      ['متأخرة وغير مكتملة',format(a.late.length),'',a.late.length?'lp-late':''],
      ['مستحقة يوم القياس ولم تكتمل',format(a.today)]
    ],a.all.some(r=>r.milestone)?'تشمل النسبة المهام والمعالم المستحقة، ويُحسب كل بند مرة واحدة. يلزم تأكيد تحقق المعالم.':'نسبة الإنجاز تحسب المهام المكتملة من إجمالي المستحقات حتى تاريخ القياس. جاهزية الخدمة تحتاج تحققًا مستقلًا.');
    if (uncertain.length) {
      const warn = node('div','lp-notice');
      warn.append(node('b','','قبل مقارنة المدد'),text('معلّقة ' + a.suspended + ' · غير معروفة الحالة ' + a.unknown + '، منها ' + a.dueUnknown + ' مستحقة غير معروفة الحالة. يستبعد العدّ المهام مجهولة الحالة من التأخر المؤكد.'));
      const ul=node('ul','lp-names');
      for (const r of uncertain) ul.append(node('li','',named(r) + ' · ' + r.status + ' · ' + date(r.day)));
      warn.append(fold('المهام التي تحتاج تحديثًا',ul));
      root.append(warn);
    }
    if (ranked.length) root.append(rankedList(ranked,true));
  }
  function valueGap(v) {
    const gap = Math.abs(v.pv-v.ev)<1e-8 ? 0 : v.pv-v.ev;
    if (!gap) return 'القيمة المكتسبة توازي المخطط عند القياس';
    const size = Math.abs(gap);
    const label = size < 0.1 ? 'أقل من 0.1' : format(size);
    return 'القيمة المكتسبة ' + (gap>0?'أقل من':'أعلى من') + ' المخطط بفارق ' + label + ' نقطة مئوية';
  }
  function projectSnapshot(root,r,example) {
    root.className='lp-insight';
    root.replaceChildren(context('أداء المشروع',r.statusDay,example));
    const ranked=priority(r.schedule,r.overdue,false), top=ranked[0];
    let lead;
    if (top) {
      const ties = ranked.filter(t=>t.count===top.count && t.days===top.days);
      const candidates = ties.slice(0,3).map(x=>quote(named(x))).join('، ');
      lead = 'الأولوية لمراجعة ' + candidates + (ties.length>3?' وغيرها':'') + '. ';
      lead += (ties.length>1?'تجاوزت هذه الأنشطة موعدها بمقدار ':'تجاوز النشاط موعده بمقدار ') + span(top.days) + '.';
      if (top.count) lead += ' يرتبط إتمام ' + quote(named(top)) + ' ببدء ' + quote(top.examples[0]) + '.';
    } else {
      lead = 'لا توجد أنشطة متأخرة غير مكتملة. راجع المدد المتبقية للتأكد من ملاءمة الجدول للموعد المعتمد.';
    }
    if(r.onlyMilestones)lead='اكتمل تنفيذ الأنشطة. تبقى المعالم المفتوحة بانتظار تأكيد المسؤولين عنها قبل إغلاق المشروع.';
    highlight(root,r.onlyMilestones?'بانتظار تأكيد المعالم الزمنية':valueGap(r.output),lead,[
      ['القيمة المخططة', format(r.output.pv)+'%'],['القيمة المكتسبة',format(r.output.ev)+'%'],
      ['أنشطة متأخرة',format(r.late),r.knownDue?'من '+r.knownDue+' حلّ موعدها قبل القياس':'',r.late?'lp-late':'']
    ],'الموعد المعتمد ' + date(r.deadlineDay) + '. تقدير موعد الإكمال يعتمد على مدد الأنشطة المتبقية وتسلسلها.');
    if (ranked.length) root.append(rankedList(ranked,false));
  }
  function manual(root, values) {
    root.replaceChildren(node('h3','lp-title',valueGap(values)));
    root.append(text(values.spit<1 ? 'العمل المنجز يعادل فترة أقصر من الزمن المنقضي. راجع المدد المتبقية للأنشطة الحرجة قبل اختيار معالجة.' : 'راجع مواعيد الأنشطة المتبقية وارتباطاتها للتحقق من إمكانية الالتزام بموعد الإكمال.'));
    root.append(caption('هذه المؤشرات المجمّعة لا تحدد نشاطًا بعينه أو عدد أيام التأخر.'));
  }
  function timing(delta) {
    if (delta === 0) return 'في الموعد';
    return (delta>0 ? 'تأخر بمقدار ' : 'قبل الموعد بمقدار ') + span(Math.abs(delta));
  }
  function finish(data,n){return data.calendar?data.calendar.finish(n):data.now+n}
  function gap(data,n){return data.calendar?finish(data,n)-data.calendar.deadline:n-data.target}
  function durationLabel(data,n) {
    if(!data.calendar?.working)return days(n);
    return n===1?'يوم عمل واحد':n===2?'يوما عمل':format(n)+(n>=3&&n<=10?' أيام عمل':' يوم عمل');
  }
  function calendarNote(data){
    const c=data.calendar;
    if(!c?.working)return caption('مدة التنفيذ بالأيام التقويمية، بدءًا من اليوم التالي للقياس.');
    const block=node('div','lp-cal-note');
    block.append(node('b','','أيام العمل · '+c.description),
      caption('المتاح حتى الموعد '+durationLabel(data,c.capacity)+'. المدد والاختصارات بأيام العمل، وفروق التواريخ بالأيام التقويمية.'+
      (c.isOpen(c.deadline)?'':' يصادف الموعد يوم توقف، لذلك يجب إنهاء العمل قبله.')));
    if(c.holidays.length)block.append(caption('أيام التوقف المدخلة · '+c.holidays.map(d=>date(Date.parse(d+'T00:00:00Z')/86400000)).join('، ')));
    return block;
  }
  function renderMilestones(host,data){
    const markers=data.rows.filter(r=>r.milestone);
    if(!markers.length)return;
    const baseline=data.cpm(data.rows);
    const selected=new Set(data.best.chosen);
    const durations=new Map(data.options.filter(o=>selected.has(o.id)).map(o=>[o.id,o.duration]));
    const after=selected.size ? data.cpm(data.rows.map(r=>({...r,duration:durations.get(r.id)??r.duration}))) : baseline;
    const times=result=>new Map(result.activities.filter(a=>a.milestone).map(a=>[a.id,finish(data,a.ef)]));
    const current=times(baseline), revised=times(after);
    const box=node('section','lp-ms');
    box.append(node('h4','lp-title','المعالم الزمنية'));
    const count=current.size;
    box.append(caption('المكتملة '+(markers.length-count)+' من '+markers.length+' · '+(count?'التواريخ تمثّل أبكر وقت تسمح به المتطلبات السابقة. يلزم تأكيد تحقق كل معلم.':'اكتملت جميع المعالم المسجلة.')));
    const list=node('div','lp-ms-list');
    for(const r of markers) {
      const row=node('div','lp-ms-row');
      const label=node('div');label.append(node('b','',named(r)));
      if(Number.isFinite(r.day))label.append(caption('المخطط · '+date(r.day)));
      const when=node('div');
      if(!current.has(r.id))when.append(node('b','lp-good','مكتمل'));
      else {
        const prev=current.get(r.id), next=revised.get(r.id);
        when.append(node('b','',next===data.now?'بانتظار التأكيد الآن':date(next)));
        if(prev!==next)when.append(caption('قبل التعديل · '+date(prev)));
        if(Number.isFinite(r.day)&&next>r.day)when.append(node('small','lp-late','بعد موعد المعلم بمقدار '+span(next-r.day)));
      }
      row.append(label,when);list.append(row);
    }
    if(markers.length>4){
      const d=fold('تفاصيل المعالم ('+markers.length+')',list);d.classList.add('lp-print-data');box.append(d);
    }else box.append(list);
    host.append(box);
  }
  function comparisonChart(data) {
    const {base,now,best,project} = data;
    const target=(data.calendar?.deadline??(now+data.target))-now;
    const end = Math.max(finish(data,base)-now,finish(data,best.duration)-now,target,1);
    const chart = node('div','lp-chart');
    const cap=node('div','lp-chart-cap');
    cap.append(node('b','','موعد الإكمال المحسوب'),node('span','lp-target',(project?'الموعد المعتمد':'الموعد المستهدف')+' · '+date(now+target)));
    chart.append(cap);
    const list = [['الخطة الحالية',base]];
    if (best.chosen.length || best.duration!==base) list.push([data.timeOnly?'السيناريو المدخل':'بعد المعالجة',best.duration]);
    for (const [label,effort] of list) {
      const d=finish(data,effort)-now;
      const row=node('div','lp-bar-row');
      const labelBox=node('div','lp-bar-label',label);
      labelBox.append(node('b','',durationLabel(data,effort)));
      const track=node('div','lp-track');
      track.setAttribute('aria-hidden','true');
      const bar=node('i','lp-bar');
      bar.style.width=(Math.min(d,target)/end*100)+'%';
      const late=node('i','lp-excess');
      late.style.width=(Math.max(0,d-target)/end*100)+'%';
      const marker=node('i','lp-marker');
      marker.style.insetInlineStart='calc('+(target/end*100)+'% - 1px)';
      track.append(bar,late,marker);
      const eta=node('div','lp-eta');
      eta.append(node('b','',date(now+d)),node('span',d>target?'lp-late':'lp-good',timing(d-target)));
      row.append(labelBox,track,eta);
      chart.append(row);
    }
    return chart;
  }
  // Recompute the whole dependency network. Individual reductions can overlap.
  function simulate(data, chosen) {
    const changes=new Map(data.options.filter(o=>chosen.has(o.id)).map(o=>[o.id,o]));
    const rows=data.rows.map(r=>({...r,duration:changes.get(r.id)?.duration ?? r.duration}));
    const duration=data.cpm(rows).duration;
    let cost=0, hours=0;
    for (const r of changes.values()) {cost+=Number(r.cost||0);hours+=Number(r.hours||0)}
    const excess=data.project && (cost>data.budget || hours>data.hoursLimit);
    return {duration,cost,hours,excess:!!excess};
  }
  function interventions(data) {
    const {best,rows,options,project,target,timeOnly}=data;
    const box=node('div','lp-actions-list');
    const title = timeOnly?'التغييرات التي اختبرتها':'التدخلات المقترحة';
    box.append(node('h4','lp-title',title));
    const byId=new Map(rows.map(x=>[x.id,x]));
    const optionMap=new Map(options.map(x=>[x.id,x]));
    for (const id of best.chosen) {
      const r=byId.get(id),opt=optionMap.get(id);
      const row=node('div','lp-action');
      const main=node('div','lp-action-name');
      main.append(node('b','',named(r)));
      if (r.name && (project || !/^\d+$/.test(r.id))) main.append(node('bdi','lp-id',r.id));
      const reduced=node('span','lp-reduce',durationChange(r.duration,opt.duration));
      const impact = node('div','lp-omit');
      if (!timeOnly) {
        const rest=new Set(best.chosen);rest.delete(id);
        const w=simulate(data,rest);
        impact.textContent='عند استبعاده · '+timing(gap(data,w.duration));
        if (w.duration>target) impact.classList.add('lp-late');
      }
      row.append(main,reduced);
      if (project && !timeOnly) row.append(node('div','lp-expense',money(opt.cost)+' · '+hours(opt.hours)));
      if (!timeOnly) row.append(impact);
      box.append(row);
    }
    if (!timeOnly && best.chosen.length>1) box.append(caption('حُسب أثر استبعاد كل تدخل مع إبقاء البقية. قد تتداخل آثار التدخلات عند تنفيذ الأعمال بالتوازي.'));
    return box;
  }
  function trial(data) {
    const {best,options,rows,now,target,project}=data;
    const panel=fold('اختبر أثر تغيير التدخلات');
    panel.classList.add('lp-trial','no-print');
    const hint=caption('غيّر الاختيارات لمقارنة أثرها. تبقى التوصية الأصلية محفوظة في التقرير.');
    const choices=node('div','lp-picks');
    const controls=[];
    const fromHome = data.fromHome && /^[01]{3}$/.test(data.fromHome) && options.length===3;
    const names=new Map(rows.map(r=>[r.id,r]));
    for (const [i,o] of options.entries()) {
      const r=names.get(o.id);
      const label=node('label','lp-pick');
      const input=node('input');
      input.type='checkbox';
      input.value=o.id;
      input.checked=fromHome?data.fromHome[i]==='1':best.chosen.includes(o.id);
      const detail = durationChange(r.duration,o.duration) + (project ? ' · '+money(o.cost)+' · '+hours(o.hours) : '');
      label.append(input,node('span','',named(r)),node('span','lp-pick-detail',detail));
      choices.append(label);
      controls.push(input);
      input.addEventListener('change',refresh);
    }
    const box=node('div','lp-trial-feedback');
    box.setAttribute('role','status');
    box.setAttribute('aria-live','polite');
    const reset=node('button','lp-reset','استعادة المقترح');
    reset.type='button';
    reset.onclick=()=>{
      controls.forEach(c=>{c.checked=best.chosen.includes(c.value)});
      refresh();controls[0]?.focus({preventScroll:true});
    };
    function refresh() {
      const selection=new Set(controls.filter(c=>c.checked).map(c=>c.value));
      const result=simulate(data,selection);
      const delta=gap(data,result.duration);
      const same=selection.size===best.chosen.length && best.chosen.every(id=>selection.has(id));
      const heading = result.excess?'الاختيار يتجاوز القيود':(same?'المقترح':'اختيارك')+' · '+timing(delta);
      box.classList.toggle('is-late',delta>0||result.excess);
      box.replaceChildren(node('b','',heading));
      const lines=[durationLabel(data,result.duration),date(finish(data,result.duration))];
      if(project) lines.push(money(result.cost),hours(result.hours));
      box.append(text(lines.join(' · ')));
      if(result.excess){
        const issues=[];
        if(result.cost>data.budget)issues.push('زيادة على الميزانية بمقدار '+money(result.cost-data.budget));
        if(result.hours>data.hoursLimit)issues.push('زيادة على الساعات بمقدار '+hours(result.hours-data.hoursLimit));
        box.append(text(issues.join('، ')+'. الموعد المعروض افتراضي ويتطلب موارد إضافية.'));
      } else if (!same && selection.size && result.duration===data.base && result.duration>target) {
        box.append(text('لم يتغيّر موعد الإكمال. ما زالت أعمال أخرى تحدد مدة الخطة.'));
      }
      if(!same && rows.some(r=>r.milestone)){
        renderMilestones(box,{...data,best:{...result,chosen:[...selection]}});
      }
      reset.disabled=same;
    }
    panel.append(hint,choices,box,reset);
    if(fromHome)panel.open=true;
    refresh();
    return panel;
  }
  const onlyOpenMilestones=data=>data.base===0 && data.rows?.some(r=>r.milestone && r.status!=='مكتملة' && r.earned!==100 && !r.done);
  function verdict(data) {
    const {base,target,best,project,options,timeOnly}=data;
    const saved=base-best.duration, remaining=gap(data,best.duration);
    if(onlyOpenMilestones(data))return ['بانتظار تأكيد المعالم الزمنية','لا توجد أعمال تستغرق أيامًا إضافية. تأكّد من تحقق المعالم المفتوحة قبل اعتماد الإكمال.'];
    if(timeOnly){
      const label=best.chosen.length?'السيناريو المدخل':'الجدول الحالي';
      return [remaining>0?label+' يتجاوز الموعد بمقدار '+span(remaining):label+' يحقق الموعد وفق المدد المدخلة',
        (data.criticalNames?.length?'من الأنشطة الحرجة في هذا الحساب '+data.criticalNames.slice(0,3).map(quote).join('، ')+'. ':'')+
        'تقدير زمني فقط. لم تُقارن تكاليف البدائل أو ساعات العمل.'];
    }
    if(base<=target) return ['يمكن الالتزام بالموعد دون تسريع',
      best.chosen.length?'يعرض الحساب أيضًا بديلًا أسرع بنفس التكلفة. تحقّق من توفر الساعات اللازمة قبل اختياره.':'الأولوية لمتابعة التنفيذ وفق المدد الحالية والتحقق من توفر الموارد.'];
    if(!options.length) return ['الخطة تتجاوز الموعد بمقدار '+span(remaining),'لا توجد مدد بديلة للمقارنة. راجع الأنشطة الحرجة وحدد ما يمكن تسريعه.'];
    if(remaining>0) return [saved>0?'يتبقى تأخر بمقدار '+span(remaining)+' بعد المعالجة':'التأخر المتوقع '+days(remaining),
      (saved>0?'هذا أقصر بديل متاح ضمن القيود المدخلة. ':'البدائل المتاحة ضمن القيود لا تختصر مدة الخطة. ')+
      (project?'راجع خيارات الأنشطة الحرجة وحدود الميزانية والساعات قبل تعديل الموعد.':'راجع مدد الأنشطة الحرجة أو ناقش تعديل الموعد مع المسؤول.')];
    const labels=best.chosen.map(id=>named(data.rows.find(r=>r.id===id)));
    let action;
    if(best.chosen.length === 1) {
      const id=best.chosen[0];
      const before=data.rows.find(r=>r.id===id).duration;
      const after=options.find(o=>o.id===id).duration;
      action='المقترح تقليص مدة '+quote(labels[0])+' '+durationChange(before,after)+'.';
    } else if(labels.length<=3 && labels.join('').length<94) {
      action='المقترح تسريع '+labels.map(quote).slice(0,-1).join('، ')+' و'+quote(labels.at(-1))+'.';
    } else {
      action='المقترح تنفيذ التدخلات الواردة أدناه معًا.';
    }
    return ['يمكن استعادة '+(data.calendar?.working?(saved===2?'يومي عمل':durationLabel(data,saved)):span(saved))+' والالتزام بالموعد',action+' '+(project?
      'هذا أقل البدائل تكلفةً ضمن الميزانية والساعات المتاحة لتحقيق الموعد.':
      'هذه أقل مجموعة تدخلات تحقق الموعد وفق المدد المدخلة.')];
  }
  // Finish-to-start, zero lag, independent resources. Input was validated by
  // calculateCPM. Removing vertex i partitions any surviving path at i:
  // it ends before i, starts after i, or crosses i on an edge u -> v.
  // The longest path avoiding i caps the gain from ANY reduction at i.
  function impactAnalysis(rows, options = []) {
    const live = rows.filter(r => Number(r.duration)>0 || (r.milestone && r.status!=='مكتملة' && r.earned!==100 && !r.done));
    const graph = new Map(live.map(r=>[r.id, {
      id:r.id, name:r.name, duration:Number(r.duration), before:0, after:0,
      children:[], degree:0
    }]));
    for (const r of live) {
      const v = graph.get(r.id);
      for (const id of r.pred || []) {
        const u=graph.get(id);
        if (u) {u.children.push(v); v.degree++}
      }
    }
    const order = [...graph.values()].filter(v=>!v.degree);
    let base=0;
    for (let i=0;i<order.length;i++) {
      const u=order[i];
      u.index=i;
      u.before+=u.duration;
      base=Math.max(base,u.before);
      for (const v of u.children) {
        v.before=Math.max(v.before,u.before);
        if (!--v.degree) order.push(v);
      }
    }
    const n=order.length;
    if (n!==graph.size) throw Error('توجد دورة في شبكة الأنشطة.');
    // Interval maxima for edges skipping one or more positions. Reachability
    // bitsets count a shared successor once, including diamonds and joins.
    const tree = new Float64Array(2*n), blocks=Math.ceil(n/32);
    function bypass(left,right,length) {
      for (let l=left+n,r=right+n;l<r;l>>=1,r>>=1) {
        if(l&1){tree[l]=Math.max(tree[l],length);l++}
        if(r&1){--r;tree[r]=Math.max(tree[r],length)}
      }
    }
    let suffix=0;
    for (let i=n-1;i>=0;i--) {
      const u=order[i], set=u.reach=new Uint32Array(blocks);
      u.avoid=suffix;
      for (const v of u.children) {
        u.after=Math.max(u.after,v.after);
        bypass(i+1,v.index,u.before+v.after);
        set[v.index>>>5]|=1<<(v.index&31);
        for(let j=v.index>>>5;j<blocks;j++)set[j]|=v.reach[j];
      }
      u.after+=u.duration;
      suffix=Math.max(suffix,u.after);
      u.count=0;
      for (let bits of set) {
        while(bits){bits&=bits-1;u.count++}
      }
    }
    for (let i=1;i<n;i++){
      tree[2*i]=Math.max(tree[2*i],tree[i]);
      tree[2*i+1]=Math.max(tree[2*i+1],tree[i]);
    }
    const projected=new Map(options.map(o=>[o.id,Number(o.duration)]));
    let prefix=0;
    const items=order.map((u,i)=>{
      const avoid=Math.max(prefix,u.avoid,tree[n+i]);
      prefix=Math.max(prefix,u.before);
      // One day is the shortest permitted unfinished activity. Never turn
      // tomorrow's work into a completed activity in a what-if test.
      const limit=Math.max(0,Math.min(u.duration-1,base-avoid));
      const alt=projected.get(u.id);
      const cut=Number.isInteger(alt)&&alt>=1&&alt<u.duration ? u.duration-alt : null;
      return {id:u.id,name:u.name,duration:u.duration,count:u.count,
        limit,one:u.duration>1?Math.min(limit,1):null,cut,
        saving:cut==null?null:Math.min(limit,cut)};
    });
    // A milestone transmits dependencies but cannot be shortened.
    const actions=items.filter(v=>v.duration>0);
    actions.sort((a,b)=>b.limit-a.limit || (b.saving||0)-(a.saving||0) ||
      b.count-a.count || a.id.localeCompare(b.id,'ar',{numeric:true}));
    return {base,items:actions};
  }
  function renderImpact(host,rows,options=[],compact=false) {
    const {items}=impactAnalysis(rows,options);
    if (!items.length)return;
    const panel=node('section','lp-impact');
    const first=items[0], tied=items.filter(r=>r.limit===first.limit);
    let lead;
    if(first.limit>0){
      const label=tied.slice(0,2).map(r=>quote(named(r))).join(' أو ');
      lead='اختصار يوم من '+label+' يختصر مدة التنفيذ يومًا واحدًا وفق تقويم الخطة.';
      if(first.limit>1) lead+=' الحد النظري للوفر من '+(tied.length>1?'مهمة واحدة منهما':'هذه المهمة')+' هو '+days(first.limit)+'.';
    }else{
      lead=items.some(v=>v.duration>1)
        ?'تسريع مهمة واحدة لن يقدّم الإكمال. راجع الأعمال المتوازية التي تنتظر الخطة اكتمالها معًا.'
        :'كل مهمة متبقية مدتها يوم واحد. لا يمكن اختصارها أكثر بوحدة اليوم الكامل.';
    }
    panel.append(node('h4','lp-impact-title','أين يفيد التسريع؟'),node('p','lp-impact-lead',lead));
    const sub=caption('يُحسب أثر كل مهمة بمفردها على الخطة الحالية. يلزم التحقق من إمكانية التسريع وتوفر الفريق.');
    panel.append(sub);
    const body=node('div','lp-impact-body');
    const anyAlt=items.some(r=>r.cut!=null);
    body.append(caption('كل صف يختبر مهمة واحدة مع ثبات بقية المدد. الحد الأقصى يفترض بقاء يوم واحد على الأقل للمهمة. يشمل عدد الأعمال اللاحقة كل المهام والمعالم غير المكتملة المرتبطة بها مباشرة أو عبر غيرها، دون تكرار.'));
    const table=node('table','lp-impact-table'),head=table.createTHead().insertRow();
    table.setAttribute('aria-label','أثر تسريع المهام على وقت إكمال الخطة بالأيام');
    for (const s of ['المهمة والمدة المتبقية','الأعمال اللاحقة','تقديم الإكمال عند اختصار يوم','أقصى وفر نظري',...(anyAlt?['أثر البديل المدخل']:[])]) {
      const th=node('th','',s);th.scope='col';head.append(th);
    }
    const tbody=table.createTBody();
    const gain=n=>n==null?'لا ينطبق':n===0?'لا تغيير':days(n);
    for (const v of items){
      const tr=tbody.insertRow();
      const title=node('th');title.scope='row';
      title.append(node('b','',named(v)),node('small','',(v.name&&v.name!==v.id?v.id+' · ':'')+days(v.duration)));
      tr.append(title);
      tr.insertCell().textContent=format(v.count);
      tr.insertCell().textContent=gain(v.one);
      const cell=tr.insertCell();
      cell.textContent=gain(v.limit);if(v.limit)cell.className='lp-impact-positive';
      if(anyAlt){
        const ac=tr.insertCell();
        if(v.cut==null)ac.textContent='—';
        else ac.append(node('b','',gain(v.saving)),node('small','','اختصار '+span(v.cut)));
      }
    }
    for (const tr of tbody.rows) for(let j=1;j<tr.cells.length;j++)tr.cells[j].dataset.label=head.cells[j].textContent;
    const wrap=node('div','scroll lp-impact-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','تفاصيل أثر المهام');
    wrap.append(table);body.append(wrap);
    body.append(caption('تُقاس المدد وفق تقويم التنفيذ. لا يُجمع الوفر بين الصفوف. قد يتطلب تغيير الموعد تسريع عدة مهام معًا.'+(anyAlt?' تشير الشرطة إلى عدم إدخال بديل أقصر.':'')));
    const details=fold('أثر كل مهمة على الموعد ('+format(items.length)+')',body);
    if(!compact && items.length<=20) details.classList.add('lp-print-data');
    panel.append(details);
    host.append(panel);
  }

  function previewImpact(host,rows,options,cpm) {
    host.querySelectorAll('.lp-impact,.lp-impact-help').forEach(el=>el.remove());
    if (!rows.length || rows.every(r=>String(r.duration).trim()==='0'))return;
    if (rows.some(r=>r.duration==null || String(r.duration).trim()==='')){
      host.append(node('p','lp-caption lp-impact-help','يظهر أثر تسريع كل مهمة عند إدخال جميع المدد المتبقية، حتى دون إدخال بدائل.'));
      return;
    }
    try { cpm(rows); }
    catch(e) {
      host.append(node('p','lp-notice lp-impact-help',e.message));
      return;
    }
    renderImpact(host,rows,options,true);
  }
  function renderComparison(root,data,report=false) {
    const {now,base,best,project,example,timeOnly}=data;
    const [title,lead]=verdict(data);
    root.className='lp-insight lp-comparison';
    root.replaceChildren(context(data.name||(project?'نتيجة المشروع':'نتيجة الخدمة'),now,example));
    root.append(node('h3','lp-headline',title.replace(/(\d+) (أيام|يومًا)/g,'$1\u00a0$2')),text(lead));
    if (report && data.fromHome && /^[01]{3}$/.test(data.fromHome) && data.options.length===3) {
      const selected = new Set(data.options.filter((_,i)=>data.fromHome[i]==='1').map(o=>o.id));
      const current = simulate(data,selected);
      root.append(node('p','lp-original no-print','اختيارك في المثال · '+days(current.duration)+'، '+timing(gap(data,current.duration))+'. المقارنة أدناه تعرض المقترح الأفضل.'));
    }
    if(onlyOpenMilestones(data)){
      root.append(caption('الموعد المستهدف · '+date(data.calendar?.deadline??now+data.target)+' · يحدّد تاريخ الإكمال الفعلي بعد تأكيد المعالم.'));
      renderMilestones(root,data);
      return;
    }
    root.append(comparisonChart(data),calendarNote(data));
    renderMilestones(root,data);
    if(project && !timeOnly)root.append(facts([
      ['التكلفة الإضافية',format(best.cost),'من '+money(data.budget)],
      ['ساعات العمل الإضافية',format(best.hours),'من '+hours(data.hoursLimit)],
      [data.calendar?.working?'أيام العمل المستعادة':'الأيام المستعادة',format(base-best.duration)]
    ]));
    if(best.chosen.length)root.append(interventions(data));
    if(!timeOnly && data.options.length && report)root.append(trial(data));
    renderImpact(root,data.rows,data.impactOptions || data.options,!report);
    root.append(caption(project?'يعتمد الحساب على الاعتماديات المدخلة ولا يتحقق من تزامن توفر الموارد.':'هذا تقدير زمني يعتمد على المدد والاعتماديات المدخلة. تحقّق من توفر الفرق وجاهزية الخدمة ميدانيًا.'));
  }
  function page(index, finalIndex) {
    document.body.classList.toggle('lp-view',index===2||index===finalIndex);
    requestAnimationFrame(alignStep);
  }
  function alignStep() {
    const current=document.querySelector('.journey-step[aria-current="step"]');
    if(current && current.parentElement.scrollWidth>current.parentElement.clientWidth) {
      const rail=current.parentElement;
      rail.scrollLeft+=current.getBoundingClientRect().left-rail.getBoundingClientRect().left-(rail.clientWidth-current.clientWidth)/2;
    }
  }
  // Direct demo links generate their report before the browser restores its anchor.
  window.addEventListener('load',()=>{
    alignStep();
    if(document.body.classList.contains('lp-view') && new URLSearchParams(location.search).get('demo')?.match(/^(decision|workweek)$/)){
      requestAnimationFrame(()=>{window.scrollTo(0,0);alignStep()});
    }
  },{once:true});
  // Open evidence only in the printed copy, then restore the reader's choices.
  let opened=[];
  window.addEventListener('beforeprint',()=>{
    if(opened.length)return;
    opened=[...document.querySelectorAll('.journey-page:not([hidden]) .lp-print-data:not([open])')];
    opened.forEach(el=>el.open=true);
  });
  window.addEventListener('afterprint',()=>{opened.forEach(el=>el.open=false);opened=[]});
  window.LPDecision={node,copy,fold,caption,context,priority,calendarNote,renderMilestones,impactAnalysis,renderImpact,previewImpact,serviceSnapshot,projectSnapshot,manual,simulate,renderComparison,verdict,page,date,days};
})();
