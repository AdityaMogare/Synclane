import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { AutomationLogEntry } from './types';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export async function writeAutomationLog(
  entry: Omit<AutomationLogEntry, 'timestamp'> & { timestamp?: string },
): Promise<void> {
  const tableName = process.env.AUTOMATION_LOG_TABLE_NAME;
  if (!tableName) {
    throw new Error('AUTOMATION_LOG_TABLE_NAME is not set');
  }

  await client.send(
    new PutCommand({
      TableName: tableName,
      Item: {
        ...entry,
        timestamp: entry.timestamp ?? new Date().toISOString(),
      },
    }),
  );
}
