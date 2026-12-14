# SCRM — Statistical Causal Reduction Model
**Research lead:** Afnan Alshehri  
**Status:** Exploratory research snapshot, 2026-12-14; AI-assisted, not peer reviewed.

SCRM studies how many internal dimensions are needed to preserve a model's response to specified interventions, and when that compression can be distinguished from spurious causal explanations. It is not a solution to the general black-box problem. All experiments here use synthetic data or small neural networks trained on synthetic data; no ministry or other private data is included.

## Research question
For a frozen model tail f, activation h and intervention delta, define R(h,delta)=f(h+delta)-f(h). For an orthogonal projector P, E(P)=E[||R(h,delta)-R(h,P delta)||²]/E[||R(h,delta)||²], when the denominator is positive.
CED_epsilon is the minimum rank of P with E(P)<=epsilon; CRI=1-CED/d. Empirical searches give upper bounds, not proofs of global minima. Scope includes layer, task, context, intervention distribution and scale.

## Results (archived pilot outputs)
- XOR: 10 trained MLPs; a two-hidden-layer network reached 77.24% mean single-variable intervention agreement with rank 8, vs 50.84% PCA. One-hidden-layer results were near chance. These are not general mechanistic explanations.
- Linear identifiability: natural observations can have deficient rank; independent interventions recover information. The illustrative spurious direction reproduces outputs yet fails after clamping the dormant pathway.
- Active probing: 400 synthetic systems, 1,200 method runs. Median coefficient RMSE for active-null probing was 0.05877 (axis) and 0.05899 (rotated). Coordinate-based detection does not generalize to rotated representations.
- Context drift: 300 synthetic experiments, d=64, local k=4, 8 contexts. Exact union dimension varied from 4 to 32; local rank was supplied to the estimator.
- Trained networks: five small MLPs, 12,000 training samples per model, mean test R² 0.99822. At layer 1, rank 3, mean normalized squared intervention error was 2.214% for SCRM vs 3.739% Active Subspaces and 67.180% PCA on donor interventions; on isotropic interventions SCRM was 2.964% vs 1.781% Active Subspaces. Mixed SCRM improved isotropic error to 1.968% but did not dominate every test. Three dimensions out of 32 correspond to 90.625% compression under the tested criterion.

See [results-summary.csv](results-summary.csv), [theory and roadmap](THEORY.md) and [الموجز العربي](README.ar.md).

## Reproduce
Python 3 with NumPy, SciPy, pandas and PyTorch. Install:
```bash
python -m pip install -r requirements.txt
```
Run the seven original scripts independently from this directory:
```bash
python scrm_identifiability_demo.py
python scrm_active_probe.py
python scrm_context_drift.py
python scrm_experiment.py
python scrm_trained_network.py
python scrm_trained_network_mixed.py
python scrm_trained_network_pca.py
```
They write CSV files next to the scripts. Dependencies are unpinned because original environment versions were not recorded; exact numerical reproduction may vary. Archived outputs were inspected, not all rerun at publication. The full original CSV archive is retained separately in the research handover bundle.

## Limitations
No language-model validation yet. Small exploratory samples, limited intervention families, known synthetic ground truth, and rank grids limit conclusions. Functional sufficiency is not proof of native-path use, uniqueness or causal abstraction. SAE-span is a simplified comparison. No claim of novelty or general superiority. No formal software license has been selected.

## Foundational literature
- Geiger et al. (2025), [Causal Abstraction: A Theoretical Foundation for Mechanistic Interpretability](https://www.jmlr.org/papers/v26/23-0058.html).
- Li, Kaba & Ravanbakhsh (2025), [On the Identifiability of Causal Abstractions](https://proceedings.mlr.press/v258/li25g.html).
These works provide prior foundations; SCRM must be compared with them before asserting novelty.
