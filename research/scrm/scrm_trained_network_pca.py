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
rows=[];scores=[]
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
  hc=hd-hd.mean(0); vals=t.linalg.eigvalsh(hc.T@hc/len(hc)).flip(0).clamp_min(0);c=vals.cumsum(0)/vals.sum();rows.append(dict(seed=seed,layer=l,var3=float(c[2]),var8=float(c[7]),var12=float(c[11]),k95=int(t.searchsorted(c,.95))+1))
pd.DataFrame(rows).to_csv(OUT/'scrm_trained_network_pca.csv',index=False)
print(pd.DataFrame(rows).groupby('layer').mean())
