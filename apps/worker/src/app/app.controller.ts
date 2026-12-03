import { Controller } from '@nestjs/common';
import { AgentService } from './ai/langgraph/agent.service';
import { EventPattern, Payload, RmqContext, Ctx } from '@nestjs/microservices';
import { createLogger } from '@apps/shared';

@Controller()
export class AppController {
  private readonly logger = createLogger('app-controller');

  constructor(private readonly agentService: AgentService) {}

  @EventPattern()
  async getData(
    @Ctx() context: RmqContext,
    @Payload()
    {
      filePath,
      linkedinEnabled,
      startupJobsEnabled,
      maxJobs,
      threadId,
      userId,
    }: {
      filePath: string;
      linkedinEnabled: boolean;
      startupJobsEnabled: boolean;
      maxJobs: number;
      threadId: string;
      userId: string;
    },
  ) {
    this.logger.info('Processing job applications...');
    try {
      if (await this.isNewRun(threadId)) {
        await this.agentService.executeAgent(userId, filePath, {
          maxJobs,
          linkedinEnabled,
          startupJobsEnabled,
          threadId,
        });
      }
      this.ack(context, threadId);
    } catch (error) {
      this.logger.error(
        { err: error, threadId },
        'Error processing job applications',
      );
      this.reject(context, threadId);
    }
  }

  /**
   * Tries to update the job processing run to in progress. If update is successful,
   * it is considered a new run and true is returned.
   */
  private async isNewRun(threadId: string): Promise<boolean> {
    const claimed = await this.agentService.claimProcessingRun(threadId);
    if (!claimed) {
      this.logger.warn(
        { threadId },
        'Processing run is already in progress or finished, skipping message',
      );
    }
    return claimed;
  }

  private ack(context: RmqContext, threadId: string): void {
    try {
      context.getChannelRef().ack(context.getMessage());
    } catch (error) {
      this.logger.error(
        { err: error, threadId },
        'Failed to ack message, the channel was probably closed',
      );
    }
  }

  /**
   * Rejects without requeue so the message is routed to the dead letter queue.
   * https://amqp-node.github.io/amqplib/channel_api.html#channel_nack
   */
  private reject(context: RmqContext, threadId: string): void {
    try {
      context.getChannelRef().nack(context.getMessage(), false, false);
    } catch (error) {
      this.logger.error(
        { err: error, threadId },
        'Failed to nack message, the channel was probably closed',
      );
    }
  }
}
