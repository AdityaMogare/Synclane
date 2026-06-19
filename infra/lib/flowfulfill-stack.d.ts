import * as cdk from 'aws-cdk-lib/core';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
export interface FlowFulfillStackProps extends cdk.StackProps {
    /** Prefix applied to physical table names (e.g. "dev", "prod"). */
    readonly stage?: string;
}
/**
 * Phase 1 infrastructure: DynamoDB tables only.
 *
 * Orders
 *   PK: orderId
 *   Stream: NEW_AND_OLD_IMAGES (required for status-transition detection)
 *
 * AutomationLog
 *   PK: orderId
 *   SK: timestamp
 */
export declare class FlowFulfillStack extends cdk.Stack {
    readonly ordersTable: dynamodb.Table;
    readonly automationLogTable: dynamodb.Table;
    constructor(scope: Construct, id: string, props?: FlowFulfillStackProps);
}
