/* node tests/scheduling.cjs from the repository root. No installed packages,
   downloads, original workbooks, or identifying project data are needed. */
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const get = name => fs.readFileSync(name, 'utf8');
function part(s,a,b) {
  const i=s.indexOf(a), j=s.indexOf(b,i);
  assert.ok(i>=0 && j>i, 'Missing script boundary '+a);
  return s.slice(i,j);
}
const script = get('plan-import.html');
const service = get('service-readiness.html');
const p={}, a={}, window={addEventListener(){}};
vm.runInNewContext(get('results-v84.js'),{window});
const D=window.LPDecision;
vm.runInNewContext(part(script,'function topologyMetrics','const $=id=>document.getElementById(id);')+
  ';Object.assign(this,{meta,activities,curve})',p);
vm.runInNewContext(part(service,'function calculateCPM','let last=null,journey=null')+
  ';Object.assign(this,{EX,KEYS})',a);
const demo=a.EX.map(vals=>Object.fromEntries(a.KEYS.map((k,i)=>[k,vals[i]])));
const assessment=p.computePlan(p.meta,p.activities,p.curve);
const task=(id,duration,pred=[],earned=0)=>({id,duration,pred,earned});
const option=(id,duration,cost=0,hours=0)=>({id,duration,cost,hours});
const date='2026-12-12';
function testGuards(){
  const bad=task('B2',0,[],50);
  assert.throws(()=>p.calculateCPM([bad]),/B2/);
  assert.throws(()=>p.optimizeOptions([bad,task('A',2)],[option('A',1)],0,0,2),/B2/);
  assert.throws(()=>p.computePlan(p.meta,p.activities.map(t=>t.id==='B2'?{...t,remaining_duration:0}:t),p.curve),/B2/);
  assert.throws(()=>p.calculateCPM([task('A',4,[],100)]),/A/);
  assert.throws(()=>p.computePlan(p.meta,p.activities.map(t=>t.id==='C1'?{...t,earned_pct:100}:t),p.curve),/C1/);
  assert.throws(()=>a.serviceAudit(demo.map(t=>t.id==='4'?{...t,status:'مكتملة',duration:'0'}:t),date),
    e=>e.conflicts.length===2&&e.message.includes('تجهيز مواقع الخدمة'));
  assert.throws(()=>a.serviceAudit(demo.map(t=>t.id==='2'?{...t,duration:'0'}:t),date),/الصفر|صفر/);
  assert.throws(()=>a.serviceAudit(demo.map(t=>t.id==='1'?{...t,pred:'5'}:t),date),/دورة/);
  for(const status of ['معلقة','غير معروف']){
    const pending=a.serviceAudit(demo.map(t=>t.id==='2'?{...t,status}:t),date);
    assert.throws(()=>a.serviceOptimize(pending,8));
  }
  const jobs=[task('A',10),task('B',5)],opts=[option('A',8,100,10),option('B',4)];
  for (const order of [opts,[...opts].reverse()]) {
    const result=p.optimizeOptions(jobs,order,100,10,8).recommended;
    assert.deepEqual([...result.chosen],['A']);
  }
  const rows=assessment.schedule.map((r,i)=>({...r,duration:[0,0,0,0,20,25,18,20,15,18][i]}));
  const options=[option('B1',16,4000,24),option('B2',17,6000,40),option('C1',16,3500,20)];
  const plan=p.optimizeOptions(rows,options,10000,64,40);
  assert.equal(plan.base,45);assert.equal(plan.recommended.duration,40);
  assert.equal(plan.recommended.cost,6000);assert.equal(plan.recommended.hours,40);
  assert.equal(p.optimizeOptions(rows,options,10000,39,40).recommended.duration,43);
  assert.equal(p.optimizeOptions(rows,options,0,0,40).recommended.duration,45);
  const effects=D.impactAnalysis(rows,options).items;
  assert.equal(effects.find(t=>t.id==='B1').saving,0);
  assert.equal(effects.find(t=>t.id==='C1').saving,2);
  assert.equal(effects.find(t=>t.id==='B2').saving,5);
  const audit=a.serviceAudit(demo,date);
  const decision=a.serviceOptimize(audit,8);
  assert.equal(decision.base,12);assert.equal(decision.best.duration,8);
  assert.equal(decision.best.chosen.length,3);
  const eq=D.impactAnalysis([task('A',5),task('B',5),task('C',2,['A','B'])]);
  assert.equal(eq.items.find(r=>r.id==='A').one,0);
  assert.equal(eq.items.find(r=>r.id==='C').one,1);
  assert.equal(D.impactAnalysis([task('A',1)]).items[0].one,null);
  const diamond=[task('A',2),task('B',1,['A']),task('C',1,['A']),task('D',1,['B','C'])];
  assert.equal(D.impactAnalysis(diamond).items.find(x=>x.id==='A').count,3);
}
// The test oracle explicitly enumerates paths and then evaluates all subsets.
// It does not call the application's CPM or impact algorithm for expectations.
function crossCheck(seed=20261213,nets=500,zeroCost=false) {
  const rand=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor((seed/4294967296)*n)};
  const lex=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0};
  let combinations=0,checks=0;
  for(let t=0;t<nets;t++){
    const n=3+rand(8),jobs=[],paths=[],opts=[];
    for(let i=0;i<n;i++){
      const id='n'+i,duration=2+rand(13),pred=[];
      for(let j=0;j<i;j++)if(rand(4)===0)pred.push('n'+j);
      jobs.push(task(id,duration,pred));
      if((i===0||rand(3)>0)&&opts.length<6)opts.push(option(id,1+rand(duration-1),zeroCost?rand(3)*100:(1+rand(12))*100,zeroCost?rand(3):1+rand(20)));
      paths.push(pred.length?pred.flatMap(k=>paths[Number(k.slice(1))].map(path=>[...path,i])):[[i]]);
    }
    const all=paths.flat(),money=rand(33)*100,hours=rand(58);
    const longest=changes=>Math.max(...all.map(path=>path.reduce((s,i)=>s+(changes.get(jobs[i].id)??jobs[i].duration),0)));
    const combos=[];
    for(let m=0;m<2**opts.length;m++){
      const use=opts.filter((o,j)=>m&(1<<j));
      combos.push({chosen:use.map(o=>o.id),duration:longest(new Map(use.map(o=>[o.id,o.duration]))),
        cost:use.reduce((s,o)=>s+o.cost,0),hours:use.reduce((s,o)=>s+o.hours,0)});
    }
    const base=combos[0].duration,target=rand(base+5),rows=[...jobs].reverse();
    const sk=x=>x.duration<=target?[0,x.chosen.length,x.duration]:[1,x.duration,x.chosen.length];
    const pk=x=>x.duration<=target?[0,x.cost,x.duration,x.hours,x.chosen.length]:[1,x.duration,x.cost,x.hours,x.chosen.length];
    const oracleS=[...combos].sort((x,y)=>lex(sk(x),sk(y)))[0];
    const oracleP=combos.filter(x=>x.cost<=money&&x.hours<=hours).sort((x,y)=>lex(pk(x),pk(y)))[0];
    const project=p.optimizeOptions(rows,opts,money,hours,target);
    const audit=a.serviceAudit(rows.map(r=>({id:r.id,name:r.id,status:'جارية',due:date,pred:r.pred.join(';'),
      duration:String(r.duration),alt:String(opts.find(o=>o.id===r.id)?.duration??'')})),date);
    const svc=a.serviceOptimize(audit,target);
    assert.equal(project.base,base);assert.equal(svc.base,base);
    assert.deepEqual(sk(svc.best),sk(oracleS));assert.deepEqual(pk(project.recommended),pk(oracleP));
    for(const [out,key] of [[svc.best,sk],[project.recommended,pk]]){
      const feasible=combos.find(c=>c.chosen.length===out.chosen.length&&c.chosen.every(k=>out.chosen.includes(k)));
      assert.deepEqual(key(out),key(feasible));
    }
    const impact=D.impactAnalysis(rows,opts);assert.equal(impact.base,base);
    for(const r of impact.items){
      const ref=d=>base-longest(new Map([[r.id,d]]));
      assert.equal(r.one,ref(r.duration-1));assert.equal(r.limit,ref(1));
      if(r.cut!=null)assert.equal(r.saving,ref(r.duration-r.cut));
      checks++;
    }
    combinations+=combos.length;
  }
  return {nets,combinations,checks,zeroCost};
}
if (require.main===module) {
  testGuards();
  console.log('All regression checks passed',crossCheck(),crossCheck(42,200,true));
}
module.exports={a,p,D,part,script};
