import torch as t, pandas as pd
from torch import nn
import torch.nn.functional as F
from pathlib import Path
t.set_num_threads(1)
D=32; KS=[1,2,3,4,6,8,12,16,24,32]; OUT=Path(__file__).parent
class Net(nn.Module):
 def __init__(self):
  super().__init__(); self.a=nn.Linear(12,D);self.b=nn.Linear(D,D);self.c=nn.Linear(D,3)
 def hidden(self,x,l):
  h=t.tanh(self.a(x));return h if l==1 else t.tanh(self.b(h))
 def tail(self,h,l):return self.c(t.tanh(self.b(h))) if l==1 else self.c(h)
 def forward(self,x):return self.tail(self.hidden(x,1),1)
def data(n):
 x=t.rand(n,12)*2-1;y=t.stack([x[:,0]+1.5*x[:,1]*x[:,2],t.sin(2*x[:,3])+x[:,4]*x[:,5],x[:,6]*x[:,7]*2+x[:,8]],1);return x,y
def basis(M):return t.linalg.eigh(M)[1].flip(1)
def pairs(h,n,kind):
 a=h[t.randint(len(h),(n,))];delta=h[t.randint(len(h),(n,))]-a if kind=='donor' else F.normalize(t.randn_like(a),dim=1)*(h-h.mean(0)).square().sum(1).mean().sqrt();return a,delta
def resp(net,l,a,d):return net.tail(a+d,l)-net.tail(a,l)
rows=[];scores=[];drifts=[]
for seed in range(5):
 t.manual_seed(841+seed);net=Net();opt=t.optim.Adam(net.parameters(),lr=.006);x,y=data(12000);xt,yt=data(3000)
 for step in range(1500):
  i=t.randint(len(x),(256,));loss=F.mse_loss(net(x[i]),y[i]);opt.zero_grad();loss.backward();opt.step()
 with t.no_grad():
  r2=1-((net(xt)-yt)**2).sum(0)/((yt-yt.mean(0))**2).sum(0);scores.append(dict(seed=seed,**{f'r2_{j}':float(v) for j,v in enumerate(r2)}))
 for p in net.parameters():p.requires_grad_(False)
 xd,_=data(5000);xv,_=data(2500);xe,_=data(4000)
 for l in [1,2]:
  with t.no_grad():hd=net.hidden(xd,l);hv=net.hidden(xv,l);he=net.hidden(xe,l)
  hc=hd-hd.mean(0);pca=basis(hc.T@hc/len(hc));rand=t.linalg.qr(t.randn(D,D))[0];h=hd[:2500].clone().requires_grad_(True);o=net.tail(h,l);grams=[]
  for j in range(3):
   g=t.autograd.grad(o[:,j].sum(),h,retain_graph=True)[0].detach();grams.append(g.T@g/len(g))
  active=basis(sum(grams));sae=nn.Sequential(nn.Linear(D,64),nn.ReLU(),nn.Linear(64,D));so=t.optim.Adam(sae.parameters(),lr=.003);zdata=hc/hc.std().clamp_min(1e-6)
  for step in range(350):
   z=zdata[t.randint(len(hc),(256,))];code=sae[1](sae[0](z));loss=F.mse_loss(sae[2](code),z)+.02*code.abs().mean();so.zero_grad();loss.backward();so.step()
   with t.no_grad():sae[2].weight.copy_(F.normalize(sae[2].weight,dim=0))
  with t.no_grad():
   codes=sae[1](sae[0](zdata));order=codes.var(0).argsort(descending=True);saeb=t.linalg.qr(sae[2].weight[:,order[:D]])[0];ps=[];ranks=[]
   for G in grams:
    vals,vec=t.linalg.eigh(G);vals=vals.flip(0).clamp_min(0);vec=vec.flip(1);k=int(t.searchsorted(vals.cumsum(0)/vals.sum(),.95))+1;ranks.append(k);ps.append(vec[:,:k]@vec[:,:k].T)
   M=sum(ps)/3;eff=float(t.trace(M)**2/t.trace(M@M));meanrank=sum(ranks)/3;delta2=float(sum(((p-M)**2).sum() for p in ps)/3)/meanrank;drifts.append(dict(seed=seed,layer=l,ranks=str(ranks),meanrank=meanrank,delta2=delta2,eff=eff,identity=meanrank/(1-delta2)))
  a,d=pairs(hd,3500,'donor');target=resp(net,l,a,d).detach();splits={s:{kind:pairs(H,n,kind) for kind in ['donor','isotropic']} for s,H,n in [('val',hv,2000),('test',he,3500)]}
  with t.random.fork_rng():
   t.manual_seed(19000+seed*10+l); ai,di=pairs(hd,3500,'isotropic')
  ti=resp(net,l,ai,di).detach(); scale_d=target.square().mean(0).clamp_min(1e-9); scale_i=ti.square().mean(0).clamp_min(1e-9)
  for k in KS:
   methods={'PCA':pca[:,:k],'Random':rand[:,:k],'Active':active[:,:k],'SAE-span':saeb[:,:k]}
   if k==D:U=t.eye(D)
   else:
    raw=nn.Parameter(active[:,:k].clone());op=t.optim.Adam([raw],lr=.015)
    for step in range(100):
     ix=t.randint(len(a),(256,));u=t.linalg.qr(raw)[0];ld=((resp(net,l,a[ix],(d[ix]@u)@u.T)-target[ix]).square()/scale_d).mean(0);li=((resp(net,l,ai[ix],(di[ix]@u)@u.T)-ti[ix]).square()/scale_i).mean(0);loss=t.cat([ld,li]).mean();op.zero_grad();loss.backward();op.step()
    U=t.linalg.qr(raw.detach())[0]
   methods['SCRM-mixed']=U
   for method,u in methods.items():
    for split,pp in splits.items():
     for kind,(aa,dd) in pp.items():
      with t.no_grad():
       yy=resp(net,l,aa,dd);yp=resp(net,l,aa,(dd@u)@u.T);num=(yy-yp).square().sum(0);den=yy.square().sum(0);ee=num/den.clamp_min(1e-12);e=float(num.sum()/den.sum());
      rows.append(dict(seed=seed,layer=l,k=k,method=method,split=split,kind=kind,error=e,**{f'task{j}':float(v) for j,v in enumerate(ee)}))
 print(seed,r2.tolist(),flush=True)
pd.DataFrame(rows).to_csv(OUT/'scrm_trained_network_mixed_results.csv',index=False);pd.DataFrame(scores).to_csv(OUT/'scrm_trained_network_mixed_accuracy.csv',index=False);pd.DataFrame(drifts).to_csv(OUT/'scrm_trained_network_mixed_drift.csv',index=False)
