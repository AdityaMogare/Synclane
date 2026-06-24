import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import type { DynamoDBRecord } from 'aws-lambda';
import type { AutomationInput, OrderRecord } from '../shared/types';

function parseOrder(image: Record<string, AttributeValue>): OrderRecord {
  return unmarshall(image) as OrderRecord;
}

/**
 * Returns an automation payload when status changed, otherwise null.
 */
export function parseStatusTransition(
  record: DynamoDBRecord,
): AutomationInput | null {
  if (record.eventName !== 'INSERT' && record.eventName !== 'MODIFY') {
    return null;
  }

  const newImage = record.dynamodb?.NewImage;
  if (!newImage) {
    return null;
  }

  const order = parseOrder(newImage as Record<string, AttributeValue>);
  const oldImage = record.dynamodb?.OldImage;
  const previousStatus = oldImage
    ? (parseOrder(oldImage as Record<string, AttributeValue>).status ?? null)
    : null;
  const newStatus = order.status;

  if (!newStatus || previousStatus === newStatus) {
    return null;
  }

  return {
    order,
    previousStatus,
    newStatus,
    triggerEvent: `${previousStatus ?? 'none'} → ${newStatus}`,
  };
}
