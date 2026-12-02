export const DEAD_LETTER_EXCHANGE = 'job_application.dlx';

export const getDeadLetterQueueName = (queueName: string): string =>
  `${queueName}.dlq`;

export interface ProcessQueueOptions {
  durable: boolean;
  deadLetterExchange: string;
  deadLetterRoutingKey: string;
}

/**
 * Options of the processing queue. Website and worker must assert the queue
 * with identical options, otherwise RabbitMQ rejects it with PRECONDITION_FAILED.
 */
export const getProcessQueueOptions = (
  queueName: string,
): ProcessQueueOptions => ({
  durable: false,
  deadLetterExchange: DEAD_LETTER_EXCHANGE,
  deadLetterRoutingKey: getDeadLetterQueueName(queueName),
});
