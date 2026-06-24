import type { DynamoDBRecord } from 'aws-lambda';
import { parseStatusTransition } from '../lambda/stream-handler/parse-status-transition';

function streamRecord(
  eventName: string,
  oldStatus?: string,
  newStatus?: string,
  orderId = 'order-1',
): DynamoDBRecord {
  const newImage: Record<string, { S: string } | { N: string } | { L: [] }> = {
    orderId: { S: orderId },
    customerId: { S: 'cust-1' },
    status: { S: newStatus ?? 'paid' },
    items: { L: [] },
    totalAmount: { N: '100' },
    createdAt: { S: '2026-01-01T00:00:00.000Z' },
    updatedAt: { S: '2026-01-02T00:00:00.000Z' },
  };

  const record: DynamoDBRecord = {
    eventName: eventName as DynamoDBRecord['eventName'],
    dynamodb: {
      NewImage: newImage,
    },
  };

  if (oldStatus !== undefined) {
    record.dynamodb!.OldImage = {
      ...newImage,
      status: { S: oldStatus },
    };
  }

  return record;
}

describe('parseStatusTransition', () => {
  test('returns payload when status changes on MODIFY', () => {
    const result = parseStatusTransition(
      streamRecord('MODIFY', 'paid', 'fulfilled'),
    );

    expect(result).toEqual({
      order: expect.objectContaining({
        orderId: 'order-1',
        status: 'fulfilled',
      }),
      previousStatus: 'paid',
      newStatus: 'fulfilled',
      triggerEvent: 'paid → fulfilled',
    });
  });

  test('returns null when status is unchanged', () => {
    expect(
      parseStatusTransition(streamRecord('MODIFY', 'paid', 'paid')),
    ).toBeNull();
  });

  test('returns payload on INSERT with no old image', () => {
    const result = parseStatusTransition(streamRecord('INSERT', undefined, 'created'));

    expect(result?.triggerEvent).toBe('none → created');
    expect(result?.previousStatus).toBeNull();
  });

  test('ignores REMOVE events', () => {
    expect(parseStatusTransition(streamRecord('REMOVE', 'paid', 'paid'))).toBeNull();
  });
});
