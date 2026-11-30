export class PromptInjectionDetectedError extends Error {
  constructor(
    readonly question: string,
    readonly probability: number,
  ) {
    super(
      `Prompt injection detected by "${question}" with probability ${probability}`,
    );
    this.name = 'PromptInjectionDetectedError';
  }
}
