import * as cdk from 'aws-cdk-lib/core';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { DynamoEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import { Construct } from 'constructs';
import * as path from 'path';

export interface SynclaneStackProps extends cdk.StackProps {
  /** Prefix applied to physical table names (e.g. "dev", "prod"). */
  readonly stage?: string;
}

const ACTION_RETRY: sfn.RetryProps = {
  errors: ['States.ALL'],
  interval: cdk.Duration.seconds(2),
  maxAttempts: 3,
  backoffRate: 2,
};

/**
 * Synclane infrastructure:
 * - Orders + AutomationLog DynamoDB tables
 * - DynamoDB Stream → Lambda → Step Functions action chain
 */
export class SynclaneStack extends cdk.Stack {
  public readonly ordersTable: dynamodb.Table;
  public readonly automationLogTable: dynamodb.Table;
  public readonly stateMachine: sfn.StateMachine;
  public readonly streamHandler: lambda.Function;
  public readonly actionHandler: lambda.Function;

  constructor(scope: Construct, id: string, props?: SynclaneStackProps) {
    super(scope, id, props);

    const stage = props?.stage ?? 'dev';
    const namePrefix = `Synclane-${stage}`;

    cdk.Tags.of(this).add('Project', 'Synclane');
    cdk.Tags.of(this).add('Stage', stage);

    this.ordersTable = new dynamodb.Table(this, 'OrdersTable', {
      tableName: `${namePrefix}-Orders`,
      partitionKey: {
        name: 'orderId',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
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

    const lambdaDefaults = {
      runtime: lambda.Runtime.NODEJS_20_X,
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      bundling: {
        minify: true,
        sourceMap: true,
        target: 'node20',
      },
    };

    this.actionHandler = new NodejsFunction(this, 'ActionHandler', {
      ...lambdaDefaults,
      functionName: `${namePrefix}-ActionHandler`,
      entry: path.join(__dirname, '../lambda/actions/index.ts'),
      handler: 'handler',
      description: 'Runs a single automation action and writes AutomationLog',
      environment: {
        AUTOMATION_LOG_TABLE_NAME: this.automationLogTable.tableName,
      },
    });

    this.automationLogTable.grantWriteData(this.actionHandler);

    const actionPayload = (actionType: string) => ({
      actionType,
      order: sfn.JsonPath.objectAt('$.order'),
      previousStatus: sfn.JsonPath.objectAt('$.previousStatus'),
      newStatus: sfn.JsonPath.stringAt('$.newStatus'),
      triggerEvent: sfn.JsonPath.stringAt('$.triggerEvent'),
    });

    const notifyCustomer = new tasks.LambdaInvoke(this, 'NotifyCustomer', {
      lambdaFunction: this.actionHandler,
      payload: sfn.TaskInput.fromObject(actionPayload('NotifyCustomer')),
      resultPath: '$.notifyCustomer',
    });
    notifyCustomer.addRetry(ACTION_RETRY);

    const updateInventory = new tasks.LambdaInvoke(this, 'UpdateInventory', {
      lambdaFunction: this.actionHandler,
      payload: sfn.TaskInput.fromObject(actionPayload('UpdateInventory')),
      resultPath: '$.updateInventory',
    });
    updateInventory.addRetry(ACTION_RETRY);

    const logAutomation = new tasks.LambdaInvoke(this, 'LogAutomation', {
      lambdaFunction: this.actionHandler,
      payload: sfn.TaskInput.fromObject(actionPayload('LogAutomation')),
      resultPath: '$.logAutomation',
    });
    logAutomation.addRetry(ACTION_RETRY);

    const fulfillmentHandoff = new tasks.LambdaInvoke(this, 'FulfillmentHandoff', {
      lambdaFunction: this.actionHandler,
      payload: sfn.TaskInput.fromObject(actionPayload('FulfillmentHandoff')),
      resultPath: '$.fulfillmentHandoff',
    });
    fulfillmentHandoff.addRetry(ACTION_RETRY);

    const definition = notifyCustomer
      .next(updateInventory)
      .next(logAutomation)
      .next(fulfillmentHandoff);

    this.stateMachine = new sfn.StateMachine(this, 'OrderAutomationStateMachine', {
      stateMachineName: `${namePrefix}-OrderAutomation`,
      definitionBody: sfn.DefinitionBody.fromChainable(definition),
      timeout: cdk.Duration.minutes(5),
      tracingEnabled: true,
    });

    this.streamHandler = new NodejsFunction(this, 'StreamHandler', {
      ...lambdaDefaults,
      functionName: `${namePrefix}-StreamHandler`,
      entry: path.join(__dirname, '../lambda/stream-handler/index.ts'),
      handler: 'handler',
      description: 'Detects order status transitions and starts Step Functions',
      environment: {
        STATE_MACHINE_ARN: this.stateMachine.stateMachineArn,
      },
    });

    this.stateMachine.grantStartExecution(this.streamHandler);

    this.streamHandler.addEventSource(
      new DynamoEventSource(this.ordersTable, {
        startingPosition: lambda.StartingPosition.LATEST,
        batchSize: 10,
        bisectBatchOnError: true,
        retryAttempts: 3,
        filters: [
          lambda.FilterCriteria.filter({
            eventName: lambda.FilterRule.or('INSERT', 'MODIFY'),
          }),
        ],
      }),
    );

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
      description: 'DynamoDB Stream ARN on Orders',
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

    new cdk.CfnOutput(this, 'StateMachineArn', {
      value: this.stateMachine.stateMachineArn,
      description: 'Order automation Step Functions state machine ARN',
      exportName: `${namePrefix}-StateMachineArn`,
    });

    new cdk.CfnOutput(this, 'StreamHandlerArn', {
      value: this.streamHandler.functionArn,
      description: 'DynamoDB stream Lambda ARN',
      exportName: `${namePrefix}-StreamHandlerArn`,
    });
  }
}
