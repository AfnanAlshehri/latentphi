import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import brier_score_loss, roc_auc_score, log_loss
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from catboost import CatBoostClassifier
from xgboost import XGBClassifier
from lightgbm import LGBMClassifier
import json
from scipy.special import expit

def gen(n,seed,shift=False):
 r=np.random.default_rng(seed);s=r.normal(size=n)
 d=np.clip(np.rint(7+5*s+4*r.normal(size=n)),0,30);p=np.clip(65+15*r.normal(size=n),20,95);a=np.clip(p-8-13*s+12*r.normal(size=n),0,100);res=np.clip(83-10*s+12*r.normal(size=n),0,100);dep=np.clip(np.rint(2+s+1.6*r.normal(size=n)),0,10);cd=np.clip(np.rint(d*.5+5*r.normal(size=n)),0,30);cg=np.clip(100-res+19*r.normal(size=n),0,100);ex=np.where(dep>0,np.clip(dep*8+15*r.normal(size=n),0,100),0);gap=p-a
 X=np.column_stack([d,cd,gap,100-res,cg,dep,ex]);z=(-.8+.075*d+.02*cd+.022*gap+.025*(100-res)+.005*cg+.23*dep+.003*ex) if shift else (-1.7+.045*d+.095*cd+.05*gap+.013*(100-res)+.02*cg+.09*dep+.012*ex)
 return X,(r.random(n)<expit(z)).astype(int)
X,y=gen(4000,4812);C,c=gen(1000,4813);S,s=gen(1000,4814);T,t=gen(3000,4815);U,u=gen(3000,4816,True)
models={'Logistic':make_pipeline(StandardScaler(),LogisticRegression(max_iter=2000)), 'Random Forest':RandomForestClassifier(n_estimators=200,min_samples_leaf=12,n_jobs=2,random_state=42),'CatBoost':CatBoostClassifier(iterations=300,depth=5,learning_rate=.05,verbose=False,thread_count=2,random_seed=42,allow_writing_files=False),'XGBoost':XGBClassifier(n_estimators=300,max_depth=4,learning_rate=.05,n_jobs=2,random_state=42,eval_metric='logloss'),'LightGBM':LGBMClassifier(n_estimators=300,num_leaves=15,learning_rate=.05,n_jobs=2,random_state=42,verbosity=-1)}
def logit(p):
 p=np.clip(p,1e-7,1-1e-7);return np.log(p/(1-p)).reshape(-1,1)
def measure(y,p,q):
 sets=np.column_stack([p<=q,1-p<=q]);size=sets.sum(axis=1);single=size==1;return dict(auc=roc_auc_score(y,p),brier=brier_score_loss(y,p),logloss=log_loss(y,p),coverage=sets[np.arange(len(y)),y].mean(),singleton=single.mean(),both=(size==2).mean(),empty=(size==0).mean(),single_error=float(np.mean(sets[single,1]!=y[single])) if single.any() else None)
result={}
for name,m in models.items():
 m.fit(X,y);cal=LogisticRegression(C=1e6,max_iter=2000).fit(logit(m.predict_proba(C)[:,1]),c)
 def pred(x):return cal.predict_proba(logit(m.predict_proba(x)[:,1]))[:,1]
 ps=pred(S);scores=np.where(s==1,1-ps,ps);k=int(np.ceil((len(s)+1)*.90));q=np.sort(scores)[k-1] if k<=len(s) else 1.
 result[name]={'q':float(q),'test':measure(t,pred(T),q),'shift':measure(u,pred(U),q)}
print(json.dumps(result,indent=2))
