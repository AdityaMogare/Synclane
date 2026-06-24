import type { ActionInput } from '../shared/types';

/**
 * Stub: replace with DynamoDB inventory table updates, Shopify API, etc.
 */
export async function updateInventory(input: ActionInput): Promise<string> {
  const { order } = input;

  const adjustments = order.items.map(
    (item) => `${item.sku}: -${item.quantity}`,
  );

  console.log(
    JSON.stringify({
      integration: 'UpdateInventory',
      orderId: order.orderId,
      adjustments,
    }),
  );

  return `Mock inventory decremented: ${adjustments.join(', ')}`;
}
