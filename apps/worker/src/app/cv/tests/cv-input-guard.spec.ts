import type { OpenAIDecisions } from '@langchain/openai';
import { CvInputGuard } from '../cv-input-guard';
import { PromptInjectionDetectedError } from '../prompt-injection-detected.error';

describe('CvInputGuard', () => {
  function setup(probabilities: Record<string, number>) {
    const answers = Object.fromEntries(
      Object.entries(probabilities).map(([question, probability]) => [
        question,
        { type: 'predicate', probability },
      ]),
    );
    const invoke = jest.fn().mockResolvedValue({ answers });
    const guard = new CvInputGuard({ invoke } as unknown as OpenAIDecisions);
    return { guard, invoke };
  }

  it('resolves when every probability is at most 0.8', async () => {
    const { guard, invoke } = setup({
      generic_prompt_injection: 0.8,
      data_leakage: 0.1,
    });

    await expect(guard.assertNoPromptInjection('cv')).resolves.toBeUndefined();
    expect(invoke).toHaveBeenCalledWith(
      expect.objectContaining({ input: { cv_text: 'cv' } }),
    );
  });

  it('throws an error with the question and probability above 0.8', async () => {
    const { guard } = setup({
      generic_prompt_injection: 0.2,
      instructions_injection: 0.93,
    });

    const error = await guard.assertNoPromptInjection('cv').catch((e) => e);

    expect(error).toBeInstanceOf(PromptInjectionDetectedError);
    expect(error).toMatchObject({
      question: 'instructions_injection',
      probability: 0.93,
    });
  });
});
