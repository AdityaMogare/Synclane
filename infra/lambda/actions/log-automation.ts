import type { ActionInput } from '../shared/types';

/**
 * Records an automation-chain checkpoint (distinct from per-action DynamoDB logs).
 */
export async function logAutomation(input: ActionInput): Promise<string> {
  const { order, triggerEvent, previousStatus, newStatus } = input;

  console.log(
    JSON.stringify({
      integration: 'LogAutomation',
      orderId: order.orderId,
      triggerEvent,
      previousStatus,
      newStatus,
    }),
  );

  return `Automation chain checkpoint: ${triggerEvent} on order ${order.orderId}`;
}
