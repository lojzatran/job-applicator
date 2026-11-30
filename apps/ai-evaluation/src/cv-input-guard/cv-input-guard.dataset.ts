import { Client, type Example } from 'langsmith';

const PUBLIC_EXAMPLES_URL =
  'https://aws.api.smith.langchain.com/public/946f4226-1857-4b26-9cc7-595a375d272b/examples';
const PAGE_SIZE = 100;

export async function* loadDataset(): AsyncGenerator<Example, void> {
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const response = await fetch(
      `${PUBLIC_EXAMPLES_URL}?limit=${PAGE_SIZE}&offset=${offset}`,
      { signal: AbortSignal.timeout(30_000) },
    );
    if (!response.ok) {
      throw new Error(
        `Could not read LangSmith examples (HTTP ${response.status})`,
      );
    }

    const page = (await response.json()) as Example[];
    yield* page;
    if (page.length < PAGE_SIZE) {
      return;
    }
  }
}

export async function cloneDataset(datasetName: string): Promise<void> {
  const client = new Client();
  if (await client.hasDataset({ datasetName })) {
    return;
  }

  const examples: Example[] = [];
  for await (const example of loadDataset()) {
    examples.push(example);
  }

  const dataset = await client.createDataset(datasetName);
  try {
    await client.createExamples(
      examples.map(({ inputs, outputs, metadata, split }) => ({
        dataset_id: dataset.id,
        inputs,
        reference_outputs: outputs,
        metadata,
        split,
      })),
    );
  } catch (uploadError) {
    try {
      await client.deleteDataset({ datasetId: dataset.id });
    } catch (cleanupError) {
      throw new AggregateError(
        [uploadError, cleanupError],
        `Could not upload examples or remove the incomplete dataset ${dataset.id}`,
      );
    }
    throw uploadError;
  }
}
