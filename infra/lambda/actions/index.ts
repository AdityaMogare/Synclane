import { writeAutomationLog } from '../shared/automation-log';
import type { ActionInput, ActionType } from '../shared/types';
import { fulfillmentHandoff } from './fulfillment-handoff';
import { logAutomation } from './log-automation';
import { notifyCustomer } from './notify-customer';
import { updateInventory } from './update-inventory';

const actions: Record<
  ActionType,
  (input: ActionInput) => Promise<string>
> = {
  NotifyCustomer: notifyCustomer,
  UpdateInventory: updateInventory,
  LogAutomation: logAutomation,
  FulfillmentHandoff: fulfillmentHandoff,
};

export async function handler(event: ActionInput) {
  const action = actions[event.actionType];
  if (!action) {
    throw new Error(`Unknown action type: ${event.actionType}`);
  }

  const startedAt = Date.now();

  try {
    const details = await action(event);

    await writeAutomationLog({
      orderId: event.order.orderId,
      triggerEvent: event.triggerEvent,
      actionType: event.actionType,
      status: 'success',
      details,
      executionTimeMs: Date.now() - startedAt,
    });

    return {
      status: 'success',
      actionType: event.actionType,
      details,
    };
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error);

    await writeAutomationLog({
      orderId: event.order.orderId,
      triggerEvent: event.triggerEvent,
      actionType: event.actionType,
      status: 'failed',
      details,
      executionTimeMs: Date.now() - startedAt,
    });

    throw error;
  }
}
