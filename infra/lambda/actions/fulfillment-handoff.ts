import type { ActionInput } from '../shared/types';

/**
 * Stub: replace with ShipBob, Flexport, EasyPost, or internal WMS API.
 */
export async function fulfillmentHandoff(input: ActionInput): Promise<string> {
  const { order, newStatus } = input;

  console.log(
    JSON.stringify({
      integration: 'FulfillmentHandoff',
      orderId: order.orderId,
      status: newStatus,
      itemCount: order.items.length,
      totalAmount: order.totalAmount,
    }),
  );

  if (newStatus === 'cancelled' || newStatus === 'refunded') {
    return `Mock fulfillment skipped for terminal status "${newStatus}"`;
  }

  return `Mock 3PL handoff queued for order ${order.orderId} (${order.items.length} line items)`;
}
