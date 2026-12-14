"""Controlled context-dependent quadratic experiment; NumPy only.
Each call to the synthetic response oracle returns one scalar, optionally noisy.
Local rank k is supplied to the estimator, and is NOT inferred.
"""
import numpy as np, csv
from pathlib import Path
D,K,M,L,TRIALS=64,4,8,8,20
EPS=.05

def spectrum(P):
    return np.linalg.eigh((P+P.T)/2)
def metrics(Ps):
    A=np.mean(Ps,axis=0)
    vals,vec=spectrum(A); vals=vals[::-1]; vec=vec[:,::-1]
    drift=1-np.trace(A@A)/K
    eff=K*K/np.trace(A@A)
    approx=int(np.searchsorted(np.cumsum(vals), (1-EPS)*K-1e-10)+1)
    return A, vals, vec, drift, eff, approx

def recover(U, rng, noise):
    # Four-point mixed differences estimate each Hessian-vector entry.
    # Vectorized scalar oracle calls, cost 4*D*L.
    V=rng.normal(size=(L,D)); I=np.eye(D)
    a=V@U; e=I@U
    def oracle(vsign,esign):
        z=vsign*a[:,None,:]+esign*e[None,:,:]
        return .5*np.sum(z*z,axis=-1)+rng.normal(0,noise,size=(L,D))
    Y=((oracle(1,1)-oracle(1,-1)-oracle(-1,1)+oracle(-1,-1))/4).T
    W,_,_=np.linalg.svd(Y,full_matrices=False)
    return W[:,:K]@W[:,:K].T

rows=[]
for seed in range(TRIALS):
    rng=np.random.default_rng(20261204+seed)
    Q,_=np.linalg.qr(rng.normal(size=(D,D)))
    for s in range(K,-1,-1):
        Us=[Q[:,list(range(s))+list(range(s+i*(K-s),s+(i+1)*(K-s)))] for i in range(M)]
        Ps=np.array([u@u.T for u in Us]); A,vals,vec,drift,eff,approx=metrics(Ps)
        exact=s+M*(K-s)
        assert np.sum(vals>1e-8)==exact
        assert abs(drift-(1-1/M)*(K-s)/K)<1e-12
        assert abs(eff-K/(1-drift))<1e-10
        for noise in (0,.01,.05):
            Ph=np.array([recover(u,rng,noise) for u in Us]); Ah,vh,wh,dh,eh,kh=metrics(Ph)
            localerr=np.sqrt(np.mean(np.sum((Ph-Ps)**2,axis=(1,2)))/(2*K))
            # Practical approximate global space; rank cutoff chosen before evaluation.
            rankhat=int(np.sum(vh>.05)); G=wh[:,:kh]@wh[:,:kh].T
            loss=1-np.trace(G@A)/K
            # Independent random inputs; evaluate true response before/after global projection.
            X=rng.normal(size=(512,D)); Xp=X@G
            y=np.stack([.5*np.sum((X@u)**2,axis=1) for u in Us]); yp=np.stack([.5*np.sum((Xp@u)**2,axis=1) for u in Us])
            rrmse=np.sqrt(np.mean((y-yp)**2)/np.mean(y*y))
            rows.append(dict(seed=seed,shared=s,noise=noise,d=D,k=K,m=M,exact_K=exact,drift_squared=drift,effective_K=eff,approx_K=approx,estimated_drift_squared=dh,estimated_effective_K=eh,estimated_approx_K=kh,estimated_rank_threshold=rankhat,local_projection_error=localerr,true_geometry_loss=loss,relative_output_rmse=rrmse,calls_per_context=4*D*L))
path=Path(__file__).with_name('scrm_context_drift_results.csv')
with path.open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=rows[0].keys());writer.writeheader();writer.writerows(rows)
for s in range(K,-1,-1):
    a=[r for r in rows if r['shared']==s and r['noise']==.05]
    print(s, a[0]['exact_K'], round(a[0]['drift_squared'],5),round(a[0]['effective_K'],4),a[0]['approx_K'], 'noisy', *[round(np.mean([r[key] for r in a]),5) for key in ('estimated_effective_K','estimated_approx_K','estimated_rank_threshold','local_projection_error','true_geometry_loss','relative_output_rmse')], 'rank success',sum(r['estimated_rank_threshold']==r['exact_K'] for r in a))
for noise in (0,.01,.05):
    a=[r for r in rows if r['noise']==noise]
    print('noise',noise,'localerr',np.mean([r['local_projection_error'] for r in a]),'rank',sum(r['estimated_rank_threshold']==r['exact_K'] for r in a),len(a),'approx',sum(r['estimated_approx_K']==r['approx_K'] for r in a),'eff mae',np.mean([abs(r['estimated_effective_K']-r['effective_K']) for r in a]))
