import type { ActionInput } from '../shared/types';

/**
 * Stub: replace the body with SES, SendGrid, Klaviyo, etc.
 * Keep the function signature stable so integrations drop in cleanly.
 */
export async function notifyCustomer(input: ActionInput): Promise<string> {
  const { order, newStatus } = input;

  console.log(
    JSON.stringify({
      integration: 'NotifyCustomer',
      customerId: order.customerId,
      orderId: order.orderId,
      status: newStatus,
      message: `Your order ${order.orderId} is now ${newStatus}.`,
    }),
  );

  return `Mock email sent to customer ${order.customerId} for status "${newStatus}"`;
}
