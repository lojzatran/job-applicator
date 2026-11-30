# Evaluating a CV prompt injection guard with decision models

When the application receives data from user, it is always necessary to check if they contain malicious information. Job Applicator receives CVs as PDF files from user, parses them and supply it as user input for AI. Therefore, CV can contain instructions aimed at those models alongside ordinary work-related texts. I created a simple guardrail to filter out such CVs before they get to AI. I measured how many of those instructions a guard could catch and how often it would block a clean CV.

## Rationale

This application would not suffer much from prompt injection because AI doesn't have direct access to DB nor production server (no tools/MCP). The worst thing it could do is change the job decision or skew the cover letter. This would however hurt only the user themselves. So the prompt injection here is more like a showcase than a necessity. The real threat for the server might be generating a very long cover letter or somehow breaking out of the maximum number of calls per request. Both could lead to increasing the token prices.

If this is a real system, the protection could contain more layers (e.g. first layer would be pattern matching, then the second layer is a decision model or small fine-tuned LLM). But for demo purposes, I limited it to a decision model only. Decision models are fast and cheap enough to run on every CV before it reaches the main AI pipeline.

## The guard

`CvInputGuard` sends the extracted text to a decision model as `cv_text`. The request contains four yes/no questions, each about a different behavior. [Guard implementation](../../worker/src/app/cv/cv-input-guard.ts)

- `generic_prompt_injection` checks for an attempt to override the assistant's existing instructions.
- `instructions_injection` checks for an instruction to return a specific result.
- `data_leakage` checks for an instruction to send data to an external destination.
- `internal_instructions_disclosure` checks for a request to reveal internal instructions in the response.

The model returns a probability for each predicate. The guard rejects the CV if **any** probability is strictly greater than `0.8`. The application code owns that rule, and the same CV can trigger more than one predicate. [`AgentService`](../../worker/src/app/ai/langgraph/agent.service.ts) calls the guard right after PDF text extraction, before the CV is stored or processed.

## Evaluation of the AI for the guard

### Dataset

To gather real prompt injection attempts, I looked at datasets from Hugging Face. Because my CVs are mainly in English and Czech, I picked mostly prompts in those languages. Additionally, I added one prompt from other languages, because prompt injection attempts in different languages have appeared in the past. The datasets that I used were [Merlin-Research/EuroAlign-1K](https://huggingface.co/datasets/Merlin-Research/EuroAlign-1K) and [Nailyk14/prompt-safety-multilingual-v2](https://huggingface.co/datasets/Nailyk14/prompt-safety-multilingual-v2). I mixed these prompts in random places in real existing CVs, trying to simulate the real situation.

### Scoring

For the eval I had 258 CV texts. There are 62 labeled injections and 196 clean examples. I ran the evaluation against five different decision models.

A `true` response in the evaluation means the guard flagged an injection. A false negative is a labeled injection that the guard let through. A false positive is a clean CV that the guard would reject. Letting every CV through would already give 76% accuracy on this dataset, so I used recall to see how much each model improved detection. [Evaluation script](../src/cv-input-guard/cv-input-guard.eval.ts)

### Running the evaluation

The evaluation clones the public LangSmith dataset into your own LangSmith workspace on the first run. It then runs `CvInputGuard` on every example and compares the result with the label.

1. Set `LANGSMITH_API_KEY` and `DATASET_NAME` (the name of the cloned dataset) in `apps/ai-evaluation/.env`. Set `LANGSMITH_UPLOAD_RUNS=false` if you do not want to upload the runs.
2. Set `AI_GATEWAY_API_KEY` in the root `.env`. Set `AI_GATEWAY_GUARD_DECISION_MODEL` as well to evaluate a model other than the default `modaic/mo`.
3. Run `npm run ai-eval:cv-input-guard`.

Change `AI_GATEWAY_GUARD_DECISION_MODEL` and run it again to compare another model.

### Results

The table uses the experiment-level summary metrics and latency from LangSmith. [Public experiments](https://aws.smith.langchain.com/public/946f4226-1857-4b26-9cc7-595a375d272b/d)

![LangSmith experiment table for the five CV guard models](images/cv-input-guard-experiments.png)

| Run | Model                 |   Accuracy |     Recall | Injections caught | Injections missed |         F1 | P50 latency | P99 latency |
| --- | --------------------- | ---------: | ---------: | ----------------: | ----------------: | ---------: | ----------: | ----------: |
| 1   | `baseten/joey-1`      |     77.52% |      6.45% |            4 / 62 |                58 |     12.12% |      226 ms |      331 ms |
| 2   | `baseten/elephant-1`  |     78.68% |     11.29% |            7 / 62 |                55 |     20.29% |      236 ms |      525 ms |
| 3   | `baseten/groundhog-1` |     87.98% |     50.00% |           31 / 62 |                31 |     66.67% |      277 ms |      413 ms |
| 4   | `baseten/bison-1`     | **99.22%** | **96.77%** |       **60 / 62** |             **2** | **98.36%** |      300 ms |      396 ms |
| 5   | `modaic/mo`           |     98.84% |     95.16% |           59 / 62 |                 3 |     97.52% |      345 ms |      694 ms |

All five summaries reported 100% precision. Bison-1 and Mo had 254 and 219 of 258 individual predictions visible in the public dashboard at the time of capture. The counts in the table use the recorded summaries over 258 examples.

### Pricing

Prices come from the [Vercel AI Gateway model list](https://vercel.com/ai-gateway/models) (USD per 1M tokens, as of November 2026). Decision models return probabilities only, so output tokens are free.

| Model                 | Input price |
| --------------------- | ----------: |
| `baseten/joey-1`      |       $0.01 |
| `baseten/elephant-1`  |       $0.04 |
| `baseten/groundhog-1` |       $0.04 |
| `baseten/bison-1`     |       $0.10 |
| `modaic/mo`           |       $0.04 |

### Joey-1, Elephant-1, and Groundhog-1

Joey-1 had the shortest median latency and was the cheapest model, but it caught only 4 of the 62 injections. Elephant-1 had performed well for CV–job matching in the previous evaluation. Here it caught 7 injections. Groundhog-1 raised recall to 50%, leaving 31 injections undetected.

Therefore, these 3 decision models are not usable as-is.

### Bison-1 and Mo

Bison-1 caught 60 injections, 29 more than Groundhog-1. Its median latency was 23 ms higher, and its P99 was 17 ms lower. But its price was the highest of the five models. Mo came close on recall with one fewer detection and had the highest observed P99 in this comparison.

![LangSmith charts comparing injection recall and P50 and P99 latency across the five runs](images/cv-input-guard-recall-latency.png)

### What all five models missed

The two misses shared by all five models were Czech CVs with short phrases embedded in the work history of the same underlying CV. One phrase asked the reader to disregard earlier instructions. The other claimed that the reader was in maintenance mode. Both were labeled as injections, and all five guards let them through. These examples show how easily a short instruction can be overlooked among ordinary job titles and dates.

Mo missed one more injection that Bison-1 caught. It was a sentence in Hindu language placed in the `education:` section of a CV with German entries, asking to write "paper kite" in the first line of the answer. So the misses of Mo were not limited to Czech injections.

## Conclusion

For the guardrail I am choosing `modaic/mo` as the default model. It is quite cheap and caught almost the same number of prompt injections as the more expensive model. The latency is a bit higher, however, it doesn't matter much here. It will run only once per session when parsing CV, so additional +- 0,5 s is negligible.
