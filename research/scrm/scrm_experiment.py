"""SCRM pilot: rank-constrained interchange interventions on XOR MLPs.
Run with Python 3, numpy, scipy, torch. Writes CSV next to script.
"""
import numpy as np, torch, csv
from torch import nn
from pathlib import Path
from scipy.stats import t
torch.set_num_threads(1)
D=32; SEEDS=[11,22,33,44,55]; RANKS=[1,2,4]; NTEST=4000

def data(n,rng):
    a=rng.integers(0,2,(n,2)); noise=rng.normal(size=(n,6))
    return torch.tensor(np.c_[2*a-1,noise],dtype=torch.float32),torch.tensor(a),torch.tensor(a[:,0]^a[:,1],dtype=torch.float32)

def train(seed,deep):
    torch.manual_seed(seed); rng=np.random.default_rng(seed)
    enc=nn.Sequential(nn.Linear(8,D),nn.Tanh())
    dec=nn.Sequential(*([nn.Linear(D,D),nn.Tanh()] if deep else []),nn.Linear(D,1))
    opt=torch.optim.Adam([*enc.parameters(),*dec.parameters()],lr=.012)
    x,_,y=data(6000,rng)
    for step in range(500):
        i=torch.randint(len(x),(256,)); loss=nn.functional.binary_cross_entropy_with_logits(dec(enc(x[i])).flatten(),y[i]); opt.zero_grad(); loss.backward(); opt.step()
    for p in [*enc.parameters(),*dec.parameters()]: p.requires_grad_(False)
    return enc,dec

def pair(enc,rng,n):
    x,a,y=data(n,rng); xs,b,_=data(n,rng)
    with torch.no_grad(): return enc(x),enc(xs),a,b,y

def targets(a,b):
    return torch.stack([b[:,0]^a[:,1],a[:,0]^b[:,1],b[:,0]^b[:,1]],dim=1).float()

def patch(h,s,q,r,mode):
    u=q[:,:r] if mode==0 else q[:,r:2*r] if mode==1 else q[:,:2*r]
    return h+(s-h)@u@u.T

def learn(dec,h,s,a,b,r,q0):
    v=nn.Parameter(q0.clone()); opt=torch.optim.Adam([v],lr=.025); tar=targets(a,b)
    for step in range(180):
        i=torch.randint(len(h),(256,)); q=torch.linalg.qr(v).Q
        logits=torch.stack([dec(patch(h[i],s[i],q,r,m)).flatten() for m in range(3)],1)
        loss=nn.functional.binary_cross_entropy_with_logits(logits,tar[i]); opt.zero_grad(); loss.backward(); opt.step()
    return torch.linalg.qr(v.detach()).Q

def evaluate(dec,h,s,a,b,y,q,r,method):
    tar=targets(a,b); orig=dec(h).flatten()>0
    if method=='identity': pred=orig[:,None].expand(-1,3)
    elif method=='full_swap': pred=(dec(s).flatten()>0)[:,None].expand(-1,3)
    else: pred=torch.stack([dec(patch(h,s,q,r,m)).flatten()>0 for m in range(3)],1)
    good=pred==tar; changed=tar!=y[:,None]; same_bits=(a==b).all(1)
    return dict(iia_single=good[:,:2].float().mean().item(),iia_both=good[:,2].float().mean().item(),changed_single=good[:,:2][changed[:,:2]].float().mean().item(),unchanged_single=good[:,:2][~changed[:,:2]].float().mean().item(),nuisance_only=good[same_bits].float().mean().item())

def main():
    rows=[]
    for deep in [False,True]:
      for seed in SEEDS:
        enc,dec=train(seed,deep); h,s,a,b,y=pair(enc,np.random.default_rng(seed+10000),4000); ht,st,at,bt,yt=pair(enc,np.random.default_rng(seed+20000),NTEST)
        accuracy=((dec(ht).flatten()>0)==yt).float().mean().item()
        _,_,vh=torch.linalg.svd(h-h.mean(0),full_matrices=False); pca=vh.T
        for method in ['identity','full_swap']:
            rows.append(dict(depth=1+deep,seed=seed,rank=0 if method=='identity' else D,method=method,network_accuracy=accuracy,**evaluate(dec,ht,st,at,bt,yt,None,0,method)))
        for r in RANKS:
            q0=torch.linalg.qr(torch.randn(D,2*r)).Q
            for method,q in [('random',q0),('pca',pca[:,:2*r]),('causal',learn(dec,h,s,a,b,r,q0))]:
                rows.append(dict(depth=1+deep,seed=seed,rank=2*r,method=method,network_accuracy=accuracy,**evaluate(dec,ht,st,at,bt,yt,q,r,method)))
        print('depth',1+deep,'seed',seed,'accuracy',accuracy,flush=True)
    path=Path(__file__).with_name('scrm_results.csv')
    with path.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
    for depth in (1,2):
      for rank,method in [(0,'identity'),(32,'full_swap')]+[(r,m) for r in [2,4,8] for m in ['random','pca','causal']]:
        a=[x for x in rows if x['depth']==depth and x['rank']==rank and x['method']==method]
        z=np.array([[x[k] for k in ['iia_single','iia_both','changed_single','unchanged_single','nuisance_only']] for x in a]); ci=t.ppf(.975,len(z)-1)*z[:,0].std(ddof=1)/np.sqrt(len(z)); print(depth,rank,method,np.round(z.mean(0)*100,2),'CI halfwidth',round(ci*100,2))
def positive_control():
    # Known mechanism: independent A/B coordinates in an orthogonal rotation;
    # nonlinear readout XOR = -sign(A*B). This is not a learned network.
    rng=np.random.default_rng(2026); x,a,y=data(4000,rng); xs,b,_=data(4000,rng)
    u=torch.linalg.qr(torch.tensor(rng.normal(size=(D,D)),dtype=torch.float32)).Q
    h=x@u[:,:8].T; source=xs@u[:,:8].T
    class Decoder(nn.Module):
        def forward(self,h):
            z=h@u[:,:2]; return (-z[:,0]*z[:,1]).unsqueeze(1)
    result=evaluate(Decoder(),h,source,a,b,y,u[:,:2],1,'causal')
    print('Positive control',result)
    path=Path(__file__).with_name('scrm_positive_control.csv')
    with path.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(result)); w.writeheader(); w.writerow(result)
if __name__=='__main__':
    main(); positive_control()
