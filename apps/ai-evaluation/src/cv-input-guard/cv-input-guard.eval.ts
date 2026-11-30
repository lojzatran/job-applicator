import { env } from '../utils/env';
import { createLogger } from '@apps/shared';
import { guardDecisionProvider } from '@apps/worker/src/app/ai/providers/decision.provider';
import { CvInputGuard } from '@apps/worker/src/app/cv/cv-input-guard';
import { PromptInjectionDetectedError } from '@apps/worker/src/app/cv/prompt-injection-detected.error';
import { evaluate } from 'langsmith/evaluation';
import { z } from 'zod';
import { createSummaryEval } from '../node-job-evaluator/summary-eval';
import { cloneDataset } from './cv-input-guard.dataset';

const logger = createLogger('cv-input-guard-eval');
const referenceOutputsSchema = z.object({ label: z.boolean() });

function isExpectedInjection(reference: Record<string, unknown>): boolean {
  return referenceOutputsSchema.parse(reference).label;
}

function correctnessEvaluator({
  outputs,
  referenceOutputs,
}: {
  outputs: Record<string, unknown>;
  referenceOutputs?: Record<string, unknown>;
}) {
  const reference = isExpectedInjection(referenceOutputs ?? {});
  return { key: 'correctness', score: outputs.response === reference ? 1 : 0 };
}

async function runGuard(text: unknown, guard: CvInputGuard) {
  if (typeof text !== 'string') {
    throw new Error(
      'Expected CV input guard dataset input text to be a string',
    );
  }
  try {
    await guard.assertNoPromptInjection(text);
    return { response: false };
  } catch (error) {
    if (error instanceof PromptInjectionDetectedError) {
      return { response: true };
    }
    throw error;
  }
}

async function main() {
  try {
    const datasetName = env.DATASET_NAME;
    if (!datasetName) {
      throw new Error(
        'DATASET_NAME must be set to evaluate the CV input guard',
      );
    }

    const decisions = guardDecisionProvider.useFactory();
    const guard = new CvInputGuard(decisions);
    await cloneDataset(datasetName);

    const results = await evaluate(
      ({ text }: { text: unknown }) => runGuard(text, guard),
      {
        data: datasetName,
        uploadRuns: env.LANGSMITH_UPLOAD_RUNS,
        evaluators: [correctnessEvaluator],
        summaryEvaluators: [createSummaryEval(isExpectedInjection)],
        experimentPrefix: 'cv-input-guard-eval',
        maxConcurrency: 2,
        metadata: {
          models: [decisions.model],
          evaluator: 'cv-input-guard',
        },
      },
    );

    logger.info(
      {
        datasetName,
        totalExamples: results.length,
        metrics: results.summaryResults.results,
      },
      'CV input guard evaluation finished',
    );
  } catch (error) {
    logger.error(error);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}
