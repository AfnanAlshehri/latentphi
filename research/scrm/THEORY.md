# SCRM — theory, hypotheses and handover

## Established algebra under stated assumptions
Let P_i be rank-k orthogonal projectors for m contexts, M=mean(P_i), and Delta²=mean_{i,j}(||P_i-P_j||_F²/(2k)). Then tr(M)=k, Delta²=1-tr(M²)/k, and the participation ratio K_eff=tr(M)²/tr(M²)=k/(1-Delta²). The exact union dimension is rank(M), between k and min(d,mk). K_eff is not the functional CED. Orthogonal changes of basis preserve these quantities.

For small independent isotropic interventions and differentiable f, G=E[J_f^T J_f]. In the first-order model, the optimal rank-q projector retains the top q eigenvectors of G; relative residual energy is the discarded eigenvalue sum divided by tr(G). Exact for linear f; local approximation otherwise.

For scalar quadratic f, delta~N(0,sigma² I), gradient g, symmetric Hessian H and A=H-PHP:
N(P,sigma)=sigma²||(I-P)g||² + sigma^4/4 * (2||A||_F² + tr(A)²).
This follows from Gaussian fourth moments and vanishing odd moments. It is exact for a quadratic model; it is not a proof that eigenvectors of G1+eta G2 minimize the second-order loss. The proposed weight sigma²/4 applies to the bracketed loss, not directly to H^T H.

## Identifiability
For a linear-in-parameters design Phi, ICI=rank(Phi)/p, IBR=1-ICI, and CII=lambda_min(F)/lambda_max(F) for a nonzero Fisher matrix F. Full rank is a structural diagnostic under the specified model, not a proof of mechanism uniqueness or statistical precision. CII is scale dependent.
Spurious mechanisms can fit a restricted intervention set perfectly. Test native path use, necessity, sufficiency, alternative paths, and robustness; allow an inconclusive verdict.

## Next experiments
1. Stage 8 — evaluate exact second-order loss vs spectral heuristics using quadratic ground truth and frozen trained MLPs. Vary intervention scale and distribution; compare PCA, active subspaces and SCRM; hold out context and intervention families.
2. Measure first- vs second-order CED at 1%, 5%, 10% relative squared error. Compare at equal intervention and computational budgets, use paired uncertainty across independent network seeds; select ranks on validation only.
3. Test robust worst-group loss (task/context/intervention). Include confidence bounds; do not confuse validation choice with test success.
4. Test low-rank Hessian recovery and coordinate invariance; vary rank, noise, context drift and budget. Compare exact recovery and prediction errors. Degrees of freedom are not a sufficient sample complexity theorem.
5. Use a small open-weight Transformer, first on known synthetic tasks, then GPT-2 if resources permit. Report activation locations, prompts, metrics and controls. Test native paths separately from projected response sufficiency.
6. Review existing literature, conduct independent replication and write a manuscript with negative results and limitations.

## Research handover
Start by reading README.md and this file. Preserve all previous experiments, keep hypotheses distinct from verified results, log seeds and environment versions, and do not claim general black-box resolution. The next priority is Stage 8, not a new unrelated application.
