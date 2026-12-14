import numpy as np, csv
from pathlib import Path
rng=np.random.default_rng(20261130)
d=16;r=4;n=256;budget=12;sig=.10;trials=200
rows=[]
for scenario in ('axis','rotated'):
 for trial in range(trials):
  perm=rng.permutation(d); Q=np.eye(d)[:,perm] if scenario=='axis' else np.linalg.qr(rng.normal(size=(d,d)))[0]
  z=rng.normal(size=(n,r)); H=np.column_stack((z,z,np.zeros((n,8))))@Q.T
  w0=np.r_[np.ones(4),np.zeros(4),2.,-1.5,np.zeros(6)]; w=Q@w0
  y=H@w+rng.normal(0,sig,n)
  _,s,Vt=np.linalg.svd(H,full_matrices=False); rank=int(np.sum(s>s[0]*1e-10))
  a,b=rng.normal(size=(2,128)); delta=b-a
  Hb=np.zeros((128,d));Hb[:,0]=Hb[:,4]=a; Hb=Hb@Q.T
  true=Hb+delta[:,None]*Q[:,0]; fake=Hb+delta[:,None]*(Q[:,4]+Q[:,8])/2
  target=b
  for method in ('active_null','random_dense','random_coordinate'):
   if method=='active_null': V=Vt[rank:rank+budget]
   elif method=='random_dense':
    V=rng.normal(size=(budget,d)); V/=np.linalg.norm(V,axis=1,keepdims=True)
   else: V=np.eye(d)[rng.choice(d,budget,replace=False)]
   # Each directional observation is obtained using two calls at +v and -v.
   slopes=V@w+(rng.normal(0,sig,budget)-rng.normal(0,sig,budget))/2
   A=np.vstack([H,np.sqrt(2)*V]); obs=np.r_[y,np.sqrt(2)*slopes]
   wh=np.linalg.lstsq(A,obs,rcond=None)[0]
   flagged=(np.var(H,axis=0)<1e-10)&(np.abs(wh)>.5)
   ct=true.copy();cf=fake.copy();ct[:,flagged]=Hb[:,flagged];cf[:,flagged]=Hb[:,flagged]
   dormant_truth=np.abs(Q[:,8])>.999999; dormant_truth|=np.abs(Q[:,9])>.999999
   rows.append(dict(scenario=scenario,trial=trial,method=method,rank=np.linalg.matrix_rank(A),coef_rmse=np.sqrt(np.mean((wh-w)**2)),flagged=int(flagged.sum()),recall=(flagged&dormant_truth).sum()/2 if scenario=='axis' else float('nan'),true_patch_rmse=np.sqrt(np.mean((true@w-target)**2)),fake_patch_rmse=np.sqrt(np.mean((fake@w-target)**2)),true_clamp_rmse=np.sqrt(np.mean((ct@w-target)**2)),fake_clamp_rmse=np.sqrt(np.mean((cf@w-target)**2))))
p=Path(__file__).with_name('scrm_active_probe_results.csv')
with p.open('w',newline='') as f:
 writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
for scenario in ('axis','rotated'):
 for method in ('active_null','random_dense','random_coordinate'):
  a=[x for x in rows if x['scenario']==scenario and x['method']==method]
  print(scenario,method,'fullrank',np.mean([x['rank']==d for x in a]),'median rmse',np.median([x['coef_rmse'] for x in a]),'mean recall',np.mean([x['recall'] for x in a]),'reject fake',np.mean([x['fake_clamp_rmse']>.1 for x in a]),'reject true',np.mean([x['true_clamp_rmse']>.1 for x in a]),'flags',np.mean([x['flagged'] for x in a]))
