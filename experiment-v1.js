// LatentPhi V1.0 exploratory simulation. Node.js >=18 or browser console.
const original={"intercept":4.351985875548328,"coefficients":{"delay":0.11219642105656888,"progress":-0.045298848834596395,"resources":-0.02439795408337944,"dependencies":0.27025032022568274,"quality":-0.016337600914420318}};
function runExperiment(original){
 const sigmoid=z=>1/(1+Math.exp(-Math.max(-35,Math.min(35,z))));
 const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
 function rng(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return(seed+.5)/4294967296}}
 function generate(n,seed,scenario){const r=rng(seed),normal=()=>Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());const rows=[];
 for(let i=0;i<n;i++){const stress=normal(),delay=Math.round(clamp(7+5*stress+4*normal(),0,30)),planned=clamp(65+15*normal(),20,95),progress=clamp(planned-8-13*stress+12*normal(),0,100),resources=clamp(83-10*stress+12*normal(),0,100),dependencies=Math.round(clamp(2+stress+1.6*normal(),0,10)),quality=clamp(80-5*stress+10*normal(),0,100),criticalDelay=Math.round(clamp(delay*.5+5*normal(),0,30)),gap=planned-progress,criticalResourceGap=clamp(100-resources+19*normal(),0,100),exposure=dependencies?clamp(dependencies*8+15*normal(),0,100):0;
 const legacy=[delay,progress,resources,dependencies,quality],next=[delay,criticalDelay,gap,100-resources,criticalResourceGap,dependencies,exposure];
 const legacyZ=original.intercept+Object.values(original.coefficients).reduce((s,b,j)=>s+b*legacy[j],0);
 const newZ=-1.7+.045*delay+.095*criticalDelay+.050*gap+.013*(100-resources)+.020*criticalResourceGap+.09*dependencies+.012*exposure;
 const z=scenario==="legacy"?legacyZ:scenario==="shift"?-.8+.075*delay+.02*criticalDelay+.022*gap+.025*(100-resources)+.005*criticalResourceGap+.23*dependencies+.003*exposure:newZ;
 rows.push({legacy,next,y:Number(r()<sigmoid(z)),planned});}return rows;}
 function fit(xs,ys,steps=600){const n=xs.length,d=xs[0].length,mu=Array(d).fill(0),sd=Array(d).fill(0);for(const x of xs)x.forEach((v,j)=>mu[j]+=v/n);for(const x of xs)x.forEach((v,j)=>sd[j]+=(v-mu[j])**2/n);for(let j=0;j<d;j++)sd[j]=Math.sqrt(sd[j])||1;const X=xs.map(x=>x.map((v,j)=>(v-mu[j])/sd[j]));let b=Array(d+1).fill(0);for(let k=0;k<steps;k++){const g=Array(d+1).fill(0);for(let i=0;i<n;i++){let z=b[0];for(let j=0;j<d;j++)z+=b[j+1]*X[i][j];const e=sigmoid(z)-ys[i];g[0]+=e;for(let j=0;j<d;j++)g[j+1]+=e*X[i][j];}for(let j=0;j<=d;j++)b[j]-=.18*(g[j]/n+(j?0.0001*b[j]:0));}const raw=b.slice(1).map((v,j)=>v/sd[j]);return {intercept:b[0]-raw.reduce((a,v,j)=>a+v*mu[j],0),coef:raw}}
 const score=(model,x)=>model.intercept+model.coef.reduce((a,v,j)=>a+v*x[j],0);
 function calibrate(model,rows,key){const c=fit(rows.map(r=>[score(model,r[key])]),rows.map(r=>r.y));return {intercept:c.intercept+c.coef[0]*model.intercept,coef:model.coef.map(b=>b*c.coef[0])}}
 function metrics(y,p){const n=y.length,pos=y.reduce((a,b)=>a+b,0),neg=n-pos;const a=p.map((v,i)=>({v,y:y[i]})).sort((a,b)=>a.v-b.v);let rank=0;for(let i=0;i<n;){let j=i+1;while(j<n&&a[j].v===a[i].v)j++;for(let k=i;k<j;k++)if(a[k].y)rank+=(i+1+j)/2;i=j}const brier=p.reduce((s,v,i)=>s+(v-y[i])**2,0)/n;const mean=p.reduce((s,v)=>s+v,0)/n;return {auc:pos&&neg?(rank-pos*(pos+1)/2)/(pos*neg):null,brier,observed:pos/n,predicted:mean,bias:mean-pos/n}}
 function ci(y,p,q,seed){const r=rng(seed),n=y.length,d=p.map((v,i)=>(q[i]-y[i])**2-(v-y[i])**2),out=[];for(let b=0;b<300;b++){let s=0;for(let i=0;i<n;i++)s+=d[Math.floor(r()*n)];out.push(s/n)}out.sort((a,b)=>a-b);return [out[7],out[292]]}
 const frozen={intercept:original.intercept,coef:["delay","progress","resources","dependencies","quality"].map(k=>original.coefficients[k])};
 const result={protocol:{training:4000,calibration:1500,test:3000,seed:4812,threshold:.5,bootstrap:300},scenarios:[]}; 
 for(const [i,name] of ["legacy","alternative"].entries()){const train=generate(4000,4812+i*100,name),cal=generate(1500,4813+i*100,name),test=generate(3000,4814+i*100,name),f=calibrate(fit(train.map(r=>r.legacy),train.map(r=>r.y)),cal,"legacy"),g=calibrate(fit(train.map(r=>r.next),train.map(r=>r.y)),cal,"next");
 function evaluate(rows,label){const y=rows.map(r=>r.y),p0=rows.map(r=>sigmoid(score(frozen,r.legacy))),p1=rows.map(r=>sigmoid(score(f,r.legacy))),p2=rows.map(r=>sigmoid(score(g,r.next))),base=Array(rows.length).fill(train.reduce((a,r)=>a+r.y,0)/train.length);return {label,baseline:metrics(y,base),frozen:metrics(y,p0),refit:metrics(y,p1),revised:metrics(y,p2),deltaBrier:metrics(y,p2).brier-metrics(y,p1).brier,ci:ci(y,p1,p2,4829+i)}}
 const out={name,clean:evaluate(test,"same-generating-regime"),shift:evaluate(generate(3000,4815+i*100,"shift"),"different-generating-regime"),model:g};
 if(name==="alternative"){const r=rng(9901),all=[],accepted=[];let missing=0;for(const row of test){const x=[...row.next],miss=r()<.30;if(miss)missing++;const low=[...x],high=[...x];if(miss){low[2]=row.planned-100;high[2]=row.planned;x[2]=row.planned-50}const l=Math.min(sigmoid(score(g,low)),sigmoid(score(g,high))),h=Math.max(sigmoid(score(g,low)),sigmoid(score(g,high))),err=Number((sigmoid(score(g,x))>=.5)!==Boolean(row.y));all.push(err);if(l>=.5||h<.5)accepted.push(err)}out.selective={n:test.length,missing,accepted:accepted.length,coverage:accepted.length/test.length,forcedError:all.reduce((a,b)=>a+b,0)/all.length,acceptedError:accepted.length?accepted.reduce((a,b)=>a+b,0)/accepted.length:null};}
 result.scenarios.push(out);}
 return result;
}
const result=runExperiment(original);
console.log(JSON.stringify(result,null,2));
