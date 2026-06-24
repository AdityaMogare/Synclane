"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.FlowFulfillStack = void 0;
const cdk = __importStar(require("aws-cdk-lib/core"));
const dynamodb = __importStar(require("aws-cdk-lib/aws-dynamodb"));
const lambda = __importStar(require("aws-cdk-lib/aws-lambda"));
const aws_lambda_nodejs_1 = require("aws-cdk-lib/aws-lambda-nodejs");
const aws_lambda_event_sources_1 = require("aws-cdk-lib/aws-lambda-event-sources");
const sfn = __importStar(require("aws-cdk-lib/aws-stepfunctions"));
const tasks = __importStar(require("aws-cdk-lib/aws-stepfunctions-tasks"));
const path = __importStar(require("path"));
const ACTION_RETRY = {
    errors: ['States.ALL'],
    interval: cdk.Duration.seconds(2),
    maxAttempts: 3,
    backoffRate: 2,
};
/**
 * FlowFulfill infrastructure:
 * - Orders + AutomationLog DynamoDB tables
 * - DynamoDB Stream → Lambda → Step Functions action chain
 */
class FlowFulfillStack extends cdk.Stack {
    ordersTable;
    automationLogTable;
    stateMachine;
    streamHandler;
    actionHandler;
    constructor(scope, id, props) {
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
        this.actionHandler = new aws_lambda_nodejs_1.NodejsFunction(this, 'ActionHandler', {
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
        const actionPayload = (actionType) => ({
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
        this.streamHandler = new aws_lambda_nodejs_1.NodejsFunction(this, 'StreamHandler', {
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
        this.streamHandler.addEventSource(new aws_lambda_event_sources_1.DynamoEventSource(this.ordersTable, {
            startingPosition: lambda.StartingPosition.LATEST,
            batchSize: 10,
            bisectBatchOnError: true,
            retryAttempts: 3,
            filters: [
                lambda.FilterCriteria.filter({
                    eventName: lambda.FilterRule.or('INSERT', 'MODIFY'),
                }),
            ],
        }));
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
exports.FlowFulfillStack = FlowFulfillStack;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZmxvd2Z1bGZpbGwtc3RhY2suanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyJmbG93ZnVsZmlsbC1zdGFjay50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQSxzREFBd0M7QUFDeEMsbUVBQXFEO0FBQ3JELCtEQUFpRDtBQUNqRCxxRUFBK0Q7QUFDL0QsbUZBQXlFO0FBQ3pFLG1FQUFxRDtBQUNyRCwyRUFBNkQ7QUFFN0QsMkNBQTZCO0FBTzdCLE1BQU0sWUFBWSxHQUFtQjtJQUNuQyxNQUFNLEVBQUUsQ0FBQyxZQUFZLENBQUM7SUFDdEIsUUFBUSxFQUFFLEdBQUcsQ0FBQyxRQUFRLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQztJQUNqQyxXQUFXLEVBQUUsQ0FBQztJQUNkLFdBQVcsRUFBRSxDQUFDO0NBQ2YsQ0FBQztBQUVGOzs7O0dBSUc7QUFDSCxNQUFhLGdCQUFpQixTQUFRLEdBQUcsQ0FBQyxLQUFLO0lBQzdCLFdBQVcsQ0FBaUI7SUFDNUIsa0JBQWtCLENBQWlCO0lBQ25DLFlBQVksQ0FBbUI7SUFDL0IsYUFBYSxDQUFrQjtJQUMvQixhQUFhLENBQWtCO0lBRS9DLFlBQVksS0FBZ0IsRUFBRSxFQUFVLEVBQUUsS0FBNkI7UUFDckUsS0FBSyxDQUFDLEtBQUssRUFBRSxFQUFFLEVBQUUsS0FBSyxDQUFDLENBQUM7UUFFeEIsTUFBTSxLQUFLLEdBQUcsS0FBSyxFQUFFLEtBQUssSUFBSSxLQUFLLENBQUM7UUFDcEMsTUFBTSxVQUFVLEdBQUcsZUFBZSxLQUFLLEVBQUUsQ0FBQztRQUUxQyxHQUFHLENBQUMsSUFBSSxDQUFDLEVBQUUsQ0FBQyxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsU0FBUyxFQUFFLGFBQWEsQ0FBQyxDQUFDO1FBQ2hELEdBQUcsQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksQ0FBQyxDQUFDLEdBQUcsQ0FBQyxPQUFPLEVBQUUsS0FBSyxDQUFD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QUksQ0FBQyxrQkFBa0IsQ0FBQyxRQUFRO1lBQ3ZDLFdBQVcsRUFBRSxrQ0FBa0M7WUFDL0MsVUFBVSxFQUFFLEdBQUcsVUFBVSx3QkFBd0I7U0FDbEQsQ0FBQyxDQUFDO1FBRUgsSUFBSSxHQUFHLENBQUMsU0FBUyxDQUFDLElBQUksRUFBRSxpQkFBaUIsRUFBRTtZQUN6QyxLQUFLLEVBQUUsSUFBSSxDQUFDLFlBQVksQ0FBQyxlQUFlO1lBQ3hDLFdBQVcsRUFBRSxtREFBbUQ7WUFDaEUsVUFBVSxFQUFFLEdBQUcsVUFBVSxrQkFBa0I7U0FDNUMsQ0FBQyxDQUFDO1FBRUgsSUFBSSxHQUFHLENBQUMsU0FBUyxDQUFDLElBQUksRUFBRSxrQkFBa0IsRUFBRTtZQUMxQyxLQUFLLEVBQUUsSUFBSSxDQUFDLGFBQWEsQ0FBQyxXQUFXO1lBQ3JDLFdBQVcsRUFBRSw0QkFBNEI7WUFDekMsVUFBVSxFQUFFLEdBQUcsVUFBVSxtQkFBbUI7U0FDN0MsQ0FBQyxDQUFDO0lBQ0wsQ0FBQztDQUNGO0FBNUxELDRDQTRMQyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCAqIGFzIGNkayBmcm9tICdhd3MtY2RrLWxpYi9jb3JlJztcbmltcG9ydCAqIGFzIGR5bmFtb2RiIGZyb20gJ2F3cy1jZGstbGliL2F3cy1keW5hbW9kYic7XG5pbXBvcnQgKiBhcyBsYW1iZGEgZnJvbSAnYXdzLWNkay1saWIvYXdzLWxhbWJkYSc7XG5pbXBvcnQgeyBOb2RlanNGdW5jdGlvbiB9IGZyb20gJ2F3cy1jZGstbGliL2F3cy1sYW1iZGEtbm9kZWpzJztcbmltcG9ydCB7IER5bmFtb0V2ZW50U291cmNlIH0gZnJvbSAnYXdzLWNkay1saWIvYXdzLWxhbWJkYS1ldmVudC1zb3VyY2VzJztcbmltcG9ydCAqIGFzIHNmbiBmcm9tICdhd3MtY2RrLWxpYi9hd3Mtc3RlcGZ1bmN0aW9ucyc7XG5pbXBvcnQgKiBhcyB0YXNrcyBmcm9tICdhd3MtY2RrLWxpYi9hd3Mtc3RlcGZ1bmN0aW9ucy10YXNrcyc7XG5pbXBvcnQgeyBDb25zdHJ1Y3QgfSBmcm9tICdjb25zdHJ1Y3RzJztcbmltcG9ydCAqIGFzIHBhdGggZnJvbSAncGF0aCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgRmxvd0Z1bGZpbGxTdGFja1Byb3BzIGV4dGVuZHMgY2RrLlN0YWNrUHJvcHMge1xuICAvKiogUHJlZml4IGFwcGxpZWQgdG8gcGh5c2ljYWwgdGFibGUgbmFtZXMgKGUuZy4gXCJkZXZcIiwgXCJwcm9kXCIpLiAqL1xuICByZWFkb25seSBzdGFnZT86IHN0cmluZztcbn1cblxuY29uc3QgQUNUSU9OX1JFVFJZOiBzZm4uUmV0cnlQcm9wcyA9IHtcbiAgZXJyb3JzOiBbJ1N0YXRlcy5BTEwnXSxcbiAgaW50ZXJ2YWw6IGNkay5EdXJhdGlvbi5zZWNvbmRzKDIpLFxuICBtYXhBdHRlbXB0czogMyxcbiAgYmFja29mZlJhdGU6IDIsXG59O1xuXG4vKipcbiAqIEZsb3dGdWxmaWxsIGluZnJhc3RydWN0dXJlOlxuICogLSBPcmRlcnMgKyBBdXRvbWF0aW9uTG9nIER5bmFtb0RCIHRhYmxlc1xuICogLSBEeW5hbW9EQiBTdHJlYW0g4oaSIExhbWJkYSDihpIgU3RlcCBGdW5jdGlvbnMgYWN0aW9uIGNoYWluXG4gKi9cbmV4cG9ydCBjbGFzcyBGbG93RnVsZmlsbFN0YWNrIGV4dGVuZHMgY2RrLlN0YWNrIHtcbiAgcHVibGljIHJlYWRvbmx5IG9yZGVyc1RhYmxlOiBkeW5hbW9kYi5UYWJsZTtcbiAgcHVibGljIHJlYWRvbmx5IGF1dG9tYXRpb25Mb2dUYWJsZTogZHluYW1vZGIuVGFibGU7XG4gIHB1YmxpYyByZWFkb25seSBzdGF0ZU1hY2hpbmU6IHNmbi5TdGF0ZU1hY2hpbmU7XG4gIHB1YmxpYyByZWFkb25seSBzdHJlYW1IYW5kbGVyOiBsYW1iZGEuRnVuY3Rpb247XG4gIHB1YmxpYyByZWFkb25seSBhY3Rpb25IYW5kbGVyOiBsYW1iZGEuRnVuY3Rpb247XG5cbiAgY29uc3RydWN0b3Ioc2NvcGU6IENvbnN0cnVjdCwgaWQ6IHN0cmluZywgcHJvcHM/OiBGbG93RnVsZmlsbFN0YWNrUHJvcHMpIHtcbiAgICBzdXBlcihzY29wZSwgaWQsIHByb3BzKTtcblxuICAgIGNvbnN0IHN0YWdlID0gcHJvcHM/LnN0YWdlID8/ICdkZXYnO1xuICAgIGNvbnN0IG5hbWVQcmVmaXggPSBgRmxvd0Z1bGZpbGwtJHtzdGFnZX1gO1xuXG4gICAgY2RrLlRhZ3Mub2YodGhpcykuYWRkKCdQcm9qZWN0JywgJ0Zsb3dGdWxmaWxsJyk7XG4gICAgY2RrLlRhZ3Mub2YodGhpcykuYWRkKCdTdGFnZScsIHN0YWdlKTtcblxuICAgIHRoaXMub3JkZXJzVGFibGUgPSBuZXcgZHluYW1vZGIuVGFibGUodGhpcywgJ09yZGVyc1RhYmxlJywge1xuICAgICAgdGFibGVOYW1lOiBgJHtuYW1lUHJlZml4fS1PcmRlcnNgLFxuICAgICAgcGFydGl0aW9uS2V5OiB7XG4gICAgICAgIG5hbWU6ICdvcmRlcklkJyxcbiAgICAgICAgdHlwZTogZHluYW1vZGIuQXR0cmlidXRlVHlwZS5TVFJJTkcsXG4gICAgICB9LFxuICAgICAgYmlsbGluZ01vZGU6IGR5bmFtb2RiLkJpbGxpbmdNb2RlLlBBWV9QRVJfUkVRVUVTVCxcbiAgICAgIHN0cmVhbTogZHluYW1vZGIuU3RyZWFtVmlld1R5cGUuTkVXX0FORF9PTERfSU1BR0VTLFxuICAgICAgcG9pbnRJblRpbWVSZWNvdmVyeVNwZWNpZmljYXRpb246IHtcbiAgICAgICAgcG9pbnRJblRpbWVSZWNvdmVyeUVuYWJsZWQ6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHJlbW92YWxQb2xpY3k6IGNkay5SZW1vdmFsUG9saWN5LkRFU1RST1ksXG4gICAgfSk7XG5cbiAgICB0aGlzLmF1dG9tYXRpb25Mb2dUYWJsZSA9IG5ldyBkeW5hbW9kYi5UYWJsZSh0aGlzLCAnQXV0b21hdGlvbkxvZ1RhYmxlJywge1xuICAgICAgdGFibGVOYW1lOiBgJHtuYW1lUHJlZml4fS1BdXRvbWF0aW9uTG9nYCxcbiAgICAgIHBhcnRpdGlvbktleToge1xuICAgICAgICBuYW1lOiAnb3JkZXJJZCcsXG4gICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxuICAgICAgfSxcbiAgICAgIHNvcnRLZXk6IHtcbiAgICAgICAgbmFtZTogJ3RpbWVzdGFtcCcsXG4gICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxuICAgICAgfSxcbiAgICAgIGJpbGxpbmdNb2RlOiBkeW5hbW9kYi5CaWxsaW5nTW9kZS5QQVlfUEVSX1JFUVVFU1QsXG4gICAgICBwb2ludEluVGltZVJlY292ZXJ5U3BlY2lmaWNhdGlvbjoge1xuICAgICAgICBwb2ludEluVGltZVJlY292ZXJ5RW5hYmxlZDogZmFsc2UsXG4gICAgICB9LFxuICAgICAgcmVtb3ZhbFBvbGljeTogY2RrLlJlbW92YWxQb2xpY3kuREVTVFJPWSxcbiAgICB9KTtcblxuICAgIGNvbnN0IGxhbWJkYURlZmF1bHRzID0ge1xuICAgICAgcnVudGltZTogbGFtYmRhLlJ1bnRpbWUuTk9ERUpTXzIwX1gsXG4gICAgICB0aW1lb3V0OiBjZGsuRHVyYXRpb24uc2Vjb25kcygzMCksXG4gICAgICBtZW1vcnlTaXplOiAyNTYsXG4gICAgICBidW5kbGluZzoge1xuICAgICAgICBtaW5pZnk6IHRydWUsXG4gICAgICAgIHNvdXJjZU1hcDogdHJ1ZSxcbiAgICAgICAgdGFyZ2V0OiAnbm9kZTIwJyxcbiAgICAgIH0sXG4gICAgfTtcblxuICAgIHRoaXMuYWN0aW9uSGFuZGxlciA9IG5ldyBOb2RlanNGdW5jdGlvbih0aGlzLCAnQWN0aW9uSGFuZGxlcicsIHtcbiAgICAgIC4uLmxhbWJkYURlZmF1bHRzLFxuICAgICAgZnVuY3Rpb25OYW1lOiBgJHtuYW1lUHJlZml4fS1BY3Rpb25IYW5kbGVyYCxcbiAgICAgIGVudHJ5OiBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4vbGFtYmRhL2FjdGlvbnMvaW5kZXgudHMnKSxcbiAgICAgIGhhbmRsZXI6ICdoYW5kbGVyJyxcbiAgICAgIGRlc2NyaXB0aW9uOiAnUnVucyBhIHNpbmdsZSBhdXRvbWF0aW9uIGFjdGlvbiBhbmQgd3JpdGVzIEF1dG9tYXRpb25Mb2cnLFxuICAgICAgZW52aXJvbm1lbnQ6IHtcbiAgICAgICAgQVVUT01BVElPTl9MT0dfVEFCTEVfTkFNRTogdGhpcy5hdXRvbWF0aW9uTG9nVGFibGUudGFibGVOYW1lLFxuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMuYXV0b21hdGlvbkxvZ1RhYmxlLmdyYW50V3JpdGVEYXRhKHRoaXMuYWN0aW9uSGFuZGxlcik7XG5cbiAgICBjb25zdCBhY3Rpb25QYXlsb2FkID0gKGFjdGlvblR5cGU6IHN0cmluZykgPT4gKHtcbiAgICAgIGFjdGlvblR5cGUsXG4gICAgICBvcmRlcjogc2ZuLkpzb25QYXRoLm9iamVjdEF0KCckLm9yZGVyJyksXG4gICAgICBwcmV2aW91c1N0YXR1czogc2ZuLkpzb25QYXRoLm9iamVjdEF0KCckLnByZXZpb3VzU3RhdHVzJyksXG4gICAgICBuZXdTdGF0dXM6IHNmbi5Kc29uUGF0aC5zdHJpbmdBdCgnJC5uZXdTdGF0dXMnKSxcbiAgICAgIHRyaWdnZXJFdmVudDogc2ZuLkpzb25QYXRoLnN0cmluZ0F0KCckLnRyaWdnZXJFdmVudCcpLFxuICAgIH0pO1xuXG4gICAgY29uc3Qgbm90aWZ5Q3VzdG9tZXIgPSBuZXcgdGFza3MuTGFtYmRhSW52b2tlKHRoaXMsICdOb3RpZnlDdXN0b21lcicsIHtcbiAgICAgIGxhbWJkYUZ1bmN0aW9uOiB0aGlzLmFjdGlvbkhhbmRsZXIsXG4gICAgICBwYXlsb2FkOiBzZm4uVGFza0lucHV0LmZyb21PYmplY3QoYWN0aW9uUGF5bG9hZCgnTm90aWZ5Q3VzdG9tZXInKSksXG4gICAgICByZXN1bHRQYXRoOiAnJC5ub3RpZnlDdXN0b21lcicsXG4gICAgfSk7XG4gICAgbm90aWZ5Q3VzdG9tZXIuYWRkUmV0cnkoQUNUSU9OX1JFVFJZKTtcblxuICAgIGNvbnN0IHVwZGF0ZUludmVudG9yeSA9IG5ldyB0YXNrcy5MYW1iZGFJbnZva2UodGhpcywgJ1VwZGF0ZUludmVudG9yeScsIHtcbiAgICAgIGxhbWJkYUZ1bmN0aW9uOiB0aGlzLmFjdGlvbkhhbmRsZXIsXG4gICAgICBwYXlsb2FkOiBzZm4uVGFza0lucHV0LmZyb21PYmplY3QoYWN0aW9uUGF5bG9hZCgnVXBkYXRlSW52ZW50b3J5JykpLFxuICAgICAgcmVzdWx0UGF0aDogJyQudXBkYXRlSW52ZW50b3J5JyxcbiAgICB9KTtcbiAgICB1cGRhdGVJbnZlbnRvcnkuYWRkUmV0cnkoQUNUSU9OX1JFVFJZKTtcblxuICAgIGNvbnN0IGxvZ0F1dG9tYXRpb24gPSBuZXcgdGFza3MuTGFtYmRhSW52b2tlKHRoaXMsICdMb2dBdXRvbWF0aW9uJywge1xuICAgICAgbGFtYmRhRnVuY3Rpb246IHRoaXMuYWN0aW9uSGFuZGxlcixcbiAgICAgIHBheWxvYWQ6IHNmbi5UYXNrSW5wdXQuZnJvbU9iamVjdChhY3Rpb25QYXlsb2FkKCdMb2dBdXRvbWF0aW9uJykpLFxuICAgICAgcmVzdWx0UGF0aDogJyQubG9nQXV0b21hdGlvbicsXG4gICAgfSk7XG4gICAgbG9nQXV0b21hdGlvbi5hZGRSZXRyeShBQ1RJT05fUkVUUlkpO1xuXG4gICAgY29uc3QgZnVsZmlsbG1lbnRIYW5kb2ZmID0gbmV3IHRhc2tzLkxhbWJkYUludm9rZSh0aGlzLCAnRnVsZmlsbG1lbnRIYW5kb2ZmJywge1xuICAgICAgbGFtYmRhRnVuY3Rpb246IHRoaXMuYWN0aW9uSGFuZGxlcixcbiAgICAgIHBheWxvYWQ6IHNmbi5UYXNrSW5wdXQuZnJvbU9iamVjdChhY3Rpb25QYXlsb2FkKCdGdWxmaWxsbWVudEhhbmRvZmYnKSksXG4gICAgICByZXN1bHRQYXRoOiAnJC5mdWxmaWxsbWVudEhhbmRvZmYnLFxuICAgIH0pO1xuICAgIGZ1bGZpbGxtZW50SGFuZG9mZi5hZGRSZXRyeShBQ1RJT05fUkVUUlkpO1xuXG4gICAgY29uc3QgZGVmaW5pdGlvbiA9IG5vdGlmeUN1c3RvbWVyXG4gICAgICAubmV4dCh1cGRhdGVJbnZlbnRvcnkpXG4gICAgICAubmV4dChsb2dBdXRvbWF0aW9uKVxuICAgICAgLm5leHQoZnVsZmlsbG1lbnRIYW5kb2ZmKTtcblxuICAgIHRoaXMuc3RhdGVNYWNoaW5lID0gbmV3IHNmbi5TdGF0ZU1hY2hpbmUodGhpcywgJ09yZGVyQXV0b21hdGlvblN0YXRlTWFjaGluZScsIHtcbiAgICAgIHN0YXRlTWFjaGluZU5hbWU6IGAke25hbWVQcmVmaXh9LU9yZGVyQXV0b21hdGlvbmAsXG4gICAgICBkZWZpbml0aW9uQm9keTogc2ZuLkRlZmluaXRpb25Cb2R5LmZyb21DaGFpbmFibGUoZGVmaW5pdGlvbiksXG4gICAgICB0aW1lb3V0OiBjZGsuRHVyYXRpb24ubWludXRlcyg1KSxcbiAgICAgIHRyYWNpbmdFbmFibGVkOiB0cnVlLFxuICAgIH0pO1xuXG4gICAgdGhpcy5zdHJlYW1IYW5kbGVyID0gbmV3IE5vZGVqc0Z1bmN0aW9uKHRoaXMsICdTdHJlYW1IYW5kbGVyJywge1xuICAgICAgLi4ubGFtYmRhRGVmYXVsdHMsXG4gICAgICBmdW5jdGlvbk5hbWU6IGAke25hbWVQcmVmaXh9LVN0cmVhbUhhbmRsZXJgLFxuICAgICAgZW50cnk6IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLi9sYW1iZGEvc3RyZWFtLWhhbmRsZXIvaW5kZXgudHMnKSxcbiAgICAgIGhhbmRsZXI6ICdoYW5kbGVyJyxcbiAgICAgIGRlc2NyaXB0aW9uOiAnRGV0ZWN0cyBvcmRlciBzdGF0dXMgdHJhbnNpdGlvbnMgYW5kIHN0YXJ0cyBTdGVwIEZ1bmN0aW9ucycsXG4gICAgICBlbnZpcm9ubWVudDoge1xuICAgICAgICBTVEFURV9NQUNISU5FX0FSTjogdGhpcy5zdGF0ZU1hY2hpbmUuc3RhdGVNYWNoaW5lQXJuLFxuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMuc3RhdGVNYWNoaW5lLmdyYW50U3RhcnRFeGVjdXRpb24odGhpcy5zdHJlYW1IYW5kbGVyKTtcblxuICAgIHRoaXMuc3RyZWFtSGFuZGxlci5hZGRFdmVudFNvdXJjZShcbiAgICAgIG5ldyBEeW5hbW9FdmVudFNvdXJjZSh0aGlzLm9yZGVyc1RhYmxlLCB7XG4gICAgICAgIHN0YXJ0aW5nUG9zaXRpb246IGxhbWJkYS5TdGFydGluZ1Bvc2l0aW9uLkxBVEVTVCxcbiAgICAgICAgYmF0Y2hTaXplOiAxMCxcbiAgICAgICAgYmlzZWN0QmF0Y2hPbkVycm9yOiB0cnVlLFxuICAgICAgICByZXRyeUF0dGVtcHRzOiAzLFxuICAgICAgICBmaWx0ZXJzOiBbXG4gICAgICAgICAgbGFtYmRhLkZpbHRlckNyaXRlcmlhLmZpbHRlcih7XG4gICAgICAgICAgICBldmVudE5hbWU6IGxhbWJkYS5GaWx0ZXJSdWxlLm9yKCdJTlNFUlQnLCAnTU9ESUZZJyksXG4gICAgICAgICAgfSksXG4gICAgICAgIF0sXG4gICAgICB9KSxcbiAgICApO1xuXG4gICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgJ09yZGVyc1RhYmxlTmFtZScsIHtcbiAgICAgIHZhbHVlOiB0aGlzLm9yZGVyc1RhYmxlLnRhYmxlTmFtZSxcbiAgICAgIGRlc2NyaXB0aW9uOiAnRHluYW1vREIgT3JkZXJzIHRhYmxlIG5hbWUnLFxuICAgICAgZXhwb3J0TmFtZTogYCR7bmFtZVByZWZpeH0tT3JkZXJzVGFibGVOYW1lYCxcbiAgICB9KTtcblxuICAgIG5ldyBjZGsuQ2ZuT3V0cHV0KHRoaXMsICdPcmRlcnNUYWJsZUFybicsIHtcbiAgICAgIHZhbHVlOiB0aGlzLm9yZGVyc1RhYmxlLnRhYmxlQXJuLFxuICAgICAgZGVzY3JpcHRpb246ICdEeW5hbW9EQiBPcmRlcnMgdGFibGUgQVJOJyxcbiAgICAgIGV4cG9ydE5hbWU6IGAke25hbWVQcmVmaXh9LU9yZGVyc1RhYmxlQXJuYCxcbiAgICB9KTtcblxuICAgIG5ldyBjZGsuQ2ZuT3V0cHV0KHRoaXMsICdPcmRlcnNUYWJsZVN0cmVhbUFybicsIHtcbiAgICAgIHZhbHVlOiB0aGlzLm9yZGVyc1RhYmxlLnRhYmxlU3RyZWFtQXJuID8/ICdTVFJFQU1fTk9UX0VOQUJMRUQnLFxuICAgICAgZGVzY3JpcHRpb246ICdEeW5hbW9EQiBTdHJlYW0gQVJOIG9uIE9yZGVycycsXG4gICAgICBleHBvcnROYW1lOiBgJHtuYW1lUHJlZml4fS1PcmRlcnNUYWJsZVN0cmVhbUFybmAsXG4gICAgfSk7XG5cbiAgICBuZXcgY2RrLkNmbk91dHB1dCh0aGlzLCAnQXV0b21hdGlvbkxvZ1RhYmxlTmFtZScsIHtcbiAgICAgIHZhbHVlOiB0aGlzLmF1dG9tYXRpb25Mb2dUYWJsZS50YWJsZU5hbWUsXG4gICAgICBkZXNjcmlwdGlvbjogJ0R5bmFtb0RCIEF1dG9tYXRpb25Mb2cgdGFibGUgbmFtZScsXG4gICAgICBleHBvcnROYW1lOiBgJHtuYW1lUHJlZml4fS1BdXRvbWF0aW9uTG9nVGFibGVOYW1lYCxcbiAgICB9KTtcblxuICAgIG5ldyBjZGsuQ2ZuT3V0cHV0KHRoaXMsICdBdXRvbWF0aW9uTG9nVGFibGVBcm4nLCB7XG4gICAgICB2YWx1ZTogdGhpcy5hdXRvbWF0aW9uTG9nVGFibGUudGFibGVBcm4sXG4gICAgICBkZXNjcmlwdGlvbjogJ0R5bmFtb0RCIEF1dG9tYXRpb25Mb2cgdGFibGUgQVJOJyxcbiAgICAgIGV4cG9ydE5hbWU6IGAke25hbWVQcmVmaXh9LUF1dG9tYXRpb25Mb2dUYWJsZUFybmAsXG4gICAgfSk7XG5cbiAgICBuZXcgY2RrLkNmbk91dHB1dCh0aGlzLCAnU3RhdGVNYWNoaW5lQXJuJywge1xuICAgICAgdmFsdWU6IHRoaXMuc3RhdGVNYWNoaW5lLnN0YXRlTWFjaGluZUFybixcbiAgICAgIGRlc2NyaXB0aW9uOiAnT3JkZXIgYXV0b21hdGlvbiBTdGVwIEZ1bmN0aW9ucyBzdGF0ZSBtYWNoaW5lIEFSTicsXG4gICAgICBleHBvcnROYW1lOiBgJHtuYW1lUHJlZml4fS1TdGF0ZU1hY2hpbmVBcm5gLFxuICAgIH0pO1xuXG4gICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgJ1N0cmVhbUhhbmRsZXJBcm4nLCB7XG4gICAgICB2YWx1ZTogdGhpcy5zdHJlYW1IYW5kbGVyLmZ1bmN0aW9uQXJuLFxuICAgICAgZGVzY3JpcHRpb246ICdEeW5hbW9EQiBzdHJlYW0gTGFtYmRhIEFSTicsXG4gICAgICBleHBvcnROYW1lOiBgJHtuYW1lUHJlZml4fS1TdHJlYW1IYW5kbGVyQXJuYCxcbiAgICB9KTtcbiAgfVxufVxuIl19