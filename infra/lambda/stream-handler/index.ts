import { SFNClient, StartExecutionCommand } from '@aws-sdk/client-sfn';
import type { DynamoDBStreamEvent } from 'aws-lambda';
import { parseStatusTransition } from './parse-status-transition';

const sfnClient = new SFNClient({});

function executionName(orderId: string): string {
  const safeId = orderId.replace(/[^a-zA-Z0-9-_]/g, '').slice(0, 40);
  return `${safeId}-${Date.now()}`.slice(0, 80);
}

export async function handler(event: DynamoDBStreamEvent): Promise<void> {
  const stateMachineArn = process.env.STATE_MACHINE_ARN;
  if (!stateMachineArn) {
    throw new Error('STATE_MACHINE_ARN is not set');
  }

  for (const record of event.Records) {
    const payload = parseStatusTransition(record);
    if (!payload) {
      continue;
    }

    console.log(
      JSON.stringify({
        message: 'Starting automation',
        orderId: payload.order.orderId,
        triggerEvent: payload.triggerEvent,
      }),
    );

    await sfnClient.send(
      new StartExecutionCommand({
        stateMachineArn,
        name: executionName(payload.order.orderId),
        input: JSON.stringify(payload),
      }),
    );
  }
}
