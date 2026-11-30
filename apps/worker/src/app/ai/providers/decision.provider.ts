import { OpenAIDecisions } from '@langchain/openai';
import { env } from '../../../utils/env';
import { DECISION_MODEL, GUARD_DECISION_MODEL } from '../ai.constants';

function createAiGatewayDecision(model: string): OpenAIDecisions {
  if (!env.AI_GATEWAY_API_KEY) {
    throw new Error(
      'AI_GATEWAY_API_KEY must be set to use decision model from ai gateway',
    );
  }

  return new OpenAIDecisions({
    apiKey: env.AI_GATEWAY_API_KEY,
    model,
    configuration: {
      baseURL: 'https://ai-gateway.vercel.sh/v1',
    },
  });
}

export const decisionProvider = {
  provide: DECISION_MODEL,
  useFactory: (): OpenAIDecisions | null => {
    const model = env.AI_GATEWAY_DECISION_MODEL;
    return model ? createAiGatewayDecision(model) : null;
  },
};

export const guardDecisionProvider = {
  provide: GUARD_DECISION_MODEL,
  useFactory: (): OpenAIDecisions => {
    return createAiGatewayDecision(env.AI_GATEWAY_GUARD_DECISION_MODEL);
  },
};
