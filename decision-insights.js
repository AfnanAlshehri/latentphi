(function(){
function serviceDecision(a){
 const incomplete=a.all.filter(x=>x.status!=='مكتملة'&&x.status!=='غير معروف');
 const dueOpen=incomplete.filter(x=>x.day<=a.now),map=new Map(a.all.map(x=>[x.id,x])),items=[];
 for(const t of dueOpen){const seen=new Set(),q=[...t.next];for(let i=0;i<q.length;i++){const id=q[i];if(seen.has(id))continue;seen.add(id);q.push(...map.get(id).next)}
 const affected=[...seen].filter(id=>map.get(id).status!=='مكتملة').map(id=>map.get(id).name);
 items.push({name:t.name,id:t.id,days:a.now-t.day,affected,status:t.status})}
 items.sort((x,y)=>y.affected.length-x.affected.length||y.days-x.days||x.id.localeCompare(y.id));
 return {dueOpen:dueOpen.length,priorities:items,unknown:a.unknown,suspended:a.suspended}
}
function interventionSteps(rows,chosen,options,cpm){let work=rows.map(r=>({...r})),before=cpm(work).duration;const result=[];for(const id of chosen){const r=work.find(x=>x.id===id),o=options.find(x=>x.id===id);if(!r||!o)throw Error('Missing option');const old=Number(r.duration);r.duration=Number(o.duration);const after=cpm(work).duration;result.push({id,name:r.name||id,old,updated:r.duration,before,after,saved:before-after,cost:o.cost,hours:o.hours});before=after}return result}
function node(tag,str,cls){const e=document.createElement(tag);if(str!=null)e.textContent=str;if(cls)e.className=cls;return e}
function decisionBlock(root,title,lead,lines){root.replaceChildren();const h=node('h3',title),p=node('p',lead,'decision-lead');root.append(h,p);for(const [label,desc] of lines){const d=node('div',null,'decision-line');d.append(node('b',label),node('p',desc));root.append(d)}}
function scenarioBlock(root,data){root.replaceChildren();root.append(node('h3','القرار المقترح ضمن البدائل المدخلة'),node('p',data.lead,'decision-lead'));const grid=node('div',null,'decision-grid');for(const [label,val] of data.kpis){const d=node('div',null,'decision-metric');d.append(node('small',label),node('strong',val));grid.append(d)}root.append(grid);if(data.steps.length){const table=node('table',null,'decision-table'),head=table.createTHead().insertRow();for(const label of ['التدخل المقترح','مدة النشاط قبل ← بعد','مدة الخطة بعد هذا التدخل','الوفر الإضافي'])head.append(node('th',label));const body=table.createTBody();for(const s of data.steps){const tr=body.insertRow();for(const v of [s.name,s.old+' ← '+s.updated+' يوم',s.after+' يوم',s.saved+' يوم'])tr.insertCell().textContent=v}const wrap=node('div',null,'scroll');wrap.append(table);root.append(wrap);root.append(node('small','الترتيب هنا للشرح فقط؛ الوفر الإضافي يعتمد على التدخلات السابقة وليس أثرًا سببيًا مستقلًا.'))}root.append(node('p',data.caution,'note'))}
window.LPDecision={serviceDecision,interventionSteps,decisionBlock,scenarioBlock};
})();