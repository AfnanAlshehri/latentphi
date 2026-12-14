import numpy as np
import csv
from pathlib import Path
rng=np.random.default_rng(42)
n=10000
# Independent base/source examples; nontrivial contrasts almost surely.
a,b=rng.normal(size=(2,n)); d=b-a
base=np.column_stack([a,a,np.zeros(n)])
source=np.column_stack([b,b,np.zeros(n)])
weights=np.array([1.,0.,2.])
vecs={'native_coordinate':np.array([1.,0.,0.]),'natural_transition':np.array([1.,1.,0.])/np.sqrt(2),'spurious':np.array([0.,1.,1.])/np.sqrt(2)}
rows=[]
for name,u in vecs.items():
    h=base+(source-base)@np.outer(u,u)
    y=h@weights
    blocked=h.copy(); blocked[:,2]=0
    y_block=blocked@weights
    dist=np.sqrt((h[:,0]-h[:,1])**2/2+h[:,2]**2)
    rmse=lambda x: np.sqrt(np.mean(x*x))
    rows.append(dict(candidate=name,output_rmse=rmse(y-b),blocked_rmse=rmse(y_block-b),manifold_rmse=rmse(dist),normalized_blocked_error=rmse(y_block-b)/rmse(d)))
# Identifiability of a linear readout: natural observations vs coordinate interventions.
# Equal sample count: independent natural states or randomized single-coordinate interventions.
X=base
Xint=np.zeros((n,3)); coord=rng.integers(0,3,n); Xint[np.arange(n),coord]=rng.normal(size=n)
for name,x in [('natural',X),('intervention',Xint)]:
    y=x@weights+rng.normal(0,.1,n)
    beta=np.linalg.lstsq(x,y,rcond=None)[0]
    print(name, 'rank=',np.linalg.matrix_rank(x),'estimated weights=',beta,'gram eigenvalues=',np.linalg.eigvalsh(x.T@x/n))
for row in rows: print(row)
out=Path(__file__).with_name('scrm_identifiability_results.csv')
with out.open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
