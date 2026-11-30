# AI Evaluation Docs

This folder documents how I evaluate the AI parts of Job Applicator: which models to use, how to improve them, and how to keep them safe. Each article is a self-contained experiment with datasets, metrics, costs and conclusions. The evaluations are run by the [`ai-evaluation`](..) app and tracked in [LangSmith](https://smith.langchain.com/).

The strategy behind them is described in the [eval ADR](../../../docs/adr/adr-001-eval-strategy-for-job-matching.md).

## Contents

| #   | Article                                                         | Question it answers                                                                                                | Outcome                                                                                                                                                                       |
| --- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 001 | [Evaluation 1](001-eval.md)                                     | Which approach matches a CV to a job best: LLM, embeddings or a decision (System One) model?                       | Baseline of F1, latency and cost per model. LLMs were most accurate, decision models fastest.                                                                                 |
| 002 | [Improvements after Evaluation 1](002-eval-improvements.md)     | Can the two best candidates (`baseten/elephant-1`, `google/gemma-4-31b-it`) be improved, and can they be combined? | Step-by-step tuning, verified on holdout cases. A hybrid of decision model + LLM reached ~96–98% accuracy with 40–44% lower cost and 45–61% less time than tuned Gemma alone. |
| 003 | [CV prompt injection guard](003-prompt-injection-guard-eval.md) | How well can a decision model detect prompt injection hidden in a CV?                                              | Five models compared on 258 examples. `modaic/mo` chosen as default for its price and ~95% recall.                                                                            |

## 001 – Evaluation 1

- Hypotheses on accuracy, speed and cost of three approaches.
- Model selection criteria: cost, Czech and English support, hosted, no fine-tuning.
- Results and comments per approach, hypotheses verification and next steps.

## 002 – Improvements after Evaluation 1

- Improving the decision model (Steps 1–2): scoring and decision rules.
- Improving the LLM (Steps 3–4): prompt changes and the decision model + LLM hybrid.
- Final verification on two unseen holdout sets.

## 003 – CV prompt injection guard

- Rationale: what an injected CV can actually do in this app.
- The four yes/no predicates of `CvInputGuard` and the rejection threshold.
- Dataset, scoring, results, pricing and what all models missed.
