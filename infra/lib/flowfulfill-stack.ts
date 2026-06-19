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
export class FlowFulfillStack extends cdk.Stack {
  public readonly ordersTable: dynamodb.Table;
  public readonly automationLogTable: dynamodb.Table;

  constructor(scope: Construct, id: string, props?: FlowFulfillStackProps) {
    super(scope, id, props);

    const stage = props?.stage ?? 'dev';
    const namePrefix = `FlowFulfill-${stage}`;

    cdk.Tags.of(this).add('Project', 'FlowFulfill');
    cdk.Tags.of(this).add('Stage', stage);

    this.ordersTable = new dynamodb.Table(this, 'OrdersTable', {
      tableName: `${namePrefix}-Orders`,
      partitionKey: {
        name: 'orderId',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      /**
       * NEW_AND_OLD_IMAGES is the critical setting for Phase 2:
       * the stream Lambda will compare OldImage.status vs NewImage.status
       * and only start Step Functions when the status actually changed.
       */
      stream: dynamodb.StreamViewType.NEW_AND_OLD_IMAGES,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: false,
      },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.automationLogTable = new dynamodb.Table(this, 'AutomationLogTable', {
      tableName: `${namePrefix}-AutomationLog`,
      partitionKey: {
        name: 'orderId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'timestamp',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: false,
      },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    new cdk.CfnOutput(this, 'OrdersTableName', {
      value: this.ordersTable.tableName,
      description: 'DynamoDB Orders table name',
      exportName: `${namePrefix}-OrdersTableName`,
    });

    new cdk.CfnOutput(this, 'OrdersTableArn', {
      value: this.ordersTable.tableArn,
      description: 'DynamoDB Orders table ARN',
      exportName: `${namePrefix}-OrdersTableArn`,
    });

    new cdk.CfnOutput(this, 'OrdersTableStreamArn', {
      value: this.ordersTable.tableStreamArn ?? 'STREAM_NOT_ENABLED',
      description:
        'DynamoDB Stream ARN on Orders — Lambda event source in Phase 2',
      exportName: `${namePrefix}-OrdersTableStreamArn`,
    });

    new cdk.CfnOutput(this, 'AutomationLogTableName', {
      value: this.automationLogTable.tableName,
      description: 'DynamoDB AutomationLog table name',
      exportName: `${namePrefix}-AutomationLogTableName`,
    });

    new cdk.CfnOutput(this, 'AutomationLogTableArn', {
      value: this.automationLogTable.tableArn,
      description: 'DynamoDB AutomationLog table ARN',
      exportName: `${namePrefix}-AutomationLogTableArn`,
    });
  }
}
