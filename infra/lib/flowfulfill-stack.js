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
class FlowFulfillStack extends cdk.Stack {
    ordersTable;
    automationLogTable;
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
            description: 'DynamoDB Stream ARN on Orders — Lambda event source in Phase 2',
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
exports.FlowFulfillStack = FlowFulfillStack;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZmxvd2Z1bGZpbGwtc3RhY2suanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyJmbG93ZnVsZmlsbC1zdGFjay50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQSxzREFBd0M7QUFDeEMsbUVBQXFEO0FBUXJEOzs7Ozs7Ozs7O0dBVUc7QUFDSCxNQUFhLGdCQUFpQixTQUFRLEdBQUcsQ0FBQyxLQUFLO0lBQzdCLFdBQVcsQ0FBaUI7SUFDNUIsa0JBQWtCLENBQWlCO0lBRW5ELFlBQVksS0FBZ0IsRUFBRSxFQUFVLEVBQUUsS0FBNkI7UUFDckUsS0FBSyxDQUFDLEtBQUssRUFBRSxFQUFFLEVBQUUsS0FBSyxDQUFDLENBQUM7UUFFeEIsTUFBTSxLQUFLLEdBQUcsS0FBSyxFQUFFLEtBQUssSUFBSSxLQUFLLENBQUM7UUFDcEMsTUFBTSxVQUFVLEdBQUcsZUFBZSxLQUFLLEVBQUUsQ0FBQztRQUUxQyxHQUFHLENBQUMsSUFBSSxDQUFDLEVBQUUsQ0FBQyxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsU0FBUyxFQUFFLGFBQWEsQ0FBQyxDQUFDO1FBQ2hELEdBQUcsQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksQ0FBQyxDQUFDLEdBQUcsQ0FBQyxPQUFPLEVBQUUsS0FBSyxDQUFDLENBQUM7UUFFdEMsSUFBSSxDQUFDLFdBQVcsR0FBRyxJQUFJLFFBQVEsQ0FBQyxLQUFLLENBQUMsSUFBSSxFQUFFLGFBQWEsRUFBRTtZQUN6RCxTQUFTLEVBQUUsR0FBRyxVQUFVLFNBQVM7WUFDakMsWUFBWSxFQUFFO2dCQUNaLElBQUksRUFBRSxTQUFTO2dCQUNmLElBQUksRUFBRSxRQUFRLENBQUMsYUFBYSxDQUFDLE1BQU07YUFDcEM7WUFDRCxXQUFXLEVBQUUsUUFBUSxDQUFDLFdBQVcsQ0FBQyxlQUFlO1lBQ2pEOzs7O2VBSUc7WUFDSCxNQUFNLEVBQUUsUUFBUSxDQUFDLGNBQWMsQ0FBQyxrQkFBa0I7WUFDbEQsZ0NBQWdDLEVBQUU7Z0JBQ2hDLDBCQUEwQixFQUFFLEtBQUs7YUFDbEM7WUFDRCxhQUFhLEVBQUUsR0FBRyxDQUFDLGFBQWEsQ0FBQyxPQUFPO1NBQ3pDLENBQUMsQ0FBQztRQUVILElBQUksQ0FBQyxrQkFBa0IsR0FBRyxJQUFJLFFBQVEsQ0FBQyxLQUFLLENBQUMsSUFBSSxFQUFFLG9CQUFvQixFQUFFO1lBQ3ZFLFNBQVMsRUFBRSxHQUFHLFVBQVUsZ0JBQWdCO1lBQ3hDLFlBQVksRUFBRTtnQkFDWixJQUFJLEVBQUUsU0FBUztnQkFDZixJQUFJLEVBQUUsUUFBUSxDQUFDLGFBQWEsQ0FBQyxNQUFNO2FBQ3BDO1lBQ0QsT0FBTyxFQUFFO2dCQUNQLElBQUksRUFBRSxXQUFXO2dCQUNqQixJQUFJLEVBQUUsUUFBUSxDQUFDLGFBQWEsQ0FBQyxNQUFNO2FBQ3BDO1lBQ0QsV0FBVyxFQUFFLFFBQVEsQ0FBQyxXQUFXLENBQUMsZUFBZTtZQUNqRCxnQ0FBZ0MsRUFBRTtnQkFDaEMsMEJBQTBCLEVBQUUsS0FBSzthQUNsQztZQUNELGFBQWEsRUFBRSxHQUFHLENBQUMsYUFBYSxDQUFDLE9BQU87U0FDekMsQ0FBQyxDQUFDO1FBRUgsSUFBSSxHQUFHLENBQUMsU0FBUyxDQUFDLElBQUksRUFBRSxpQkFBaUIsRUFBRTtZQUN6QyxLQUFLLEVBQUUsSUFBSSxDQUFDLFdBQVcsQ0FBQyxTQUFTO1lBQ2pDLFdBQVcsRUFBRSw0QkFBNEI7WUFDekMsVUFBVSxFQUFFLEdBQUcsVUFBVSxrQkFBa0I7U0FDNUMsQ0FBQyxDQUFDO1FBRUgsSUFBSSxHQUFHLENBQUMsU0FBUyxDQUFDLElBQUksRUFBRSxnQkFBZ0IsRUFBRTtZQUN4QyxLQUFLLEVBQUUsSUFBSSxDQUFDLFdBQVcsQ0FBQyxRQUFRO1lBQ2hDLFdBQVcsRUFBRSwyQkFBMkI7WUFDeEMsVUFBVSxFQUFFLEdBQUcsVUFBVSxpQkFBaUI7U0FDM0MsQ0FBQyxDQUFDO1FBRUgsSUFBSSxHQUFHLENBQUMsU0FBUyxDQUFDLElBQUksRUFBRSxzQkFBc0IsRUFBRTtZQUM5QyxLQUFLLEVBQUUsSUFBSSxDQUFDLFdBQVcsQ0FBQyxjQUFjLElBQUksb0JBQW9CO1lBQzlELFdBQVcsRUFDVCxnRUFBZ0U7WUFDbEUsVUFBVSxFQUFFLEdBQUcsVUFBVSx1QkFBdUI7U0FDakQsQ0FBQyxDQUFDO1FBRUgsSUFBSSxHQUFHLENBQUMsU0FBUyxDQUFDLElBQUksRUFBRSx3QkFBd0IsRUFBRTtZQUNoRCxLQUFLLEVBQUUsSUFBSSxDQUFDLGtCQUFrQixDQUFDLFNBQVM7WUFDeEMsV0FBVyxFQUFFLG1DQUFtQztZQUNoRCxVQUFVLEVBQUUsR0FBRyxVQUFVLHlCQUF5QjtTQUNuRCxDQUFDLENBQUM7UUFFSCxJQUFJLEdBQUcsQ0FBQyxTQUFTLENBQUMsSUFBSSxFQUFFLHVCQUF1QixFQUFFO1lBQy9DLEtBQUssRUFBRSxJQUFJLENBQUMsa0JBQWtCLENBQUMsUUFBUTtZQUN2QyxXQUFXLEVBQUUsa0NBQWtDO1lBQy9DLFVBQVUsRUFBRSxHQUFHLFVBQVUsd0JBQXdCO1NBQ2xELENBQUMsQ0FBQztJQUNMLENBQUM7Q0FDRjtBQWhGRCw0Q0FnRkMiLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgKiBhcyBjZGsgZnJvbSAnYXdzLWNkay1saWIvY29yZSc7XG5pbXBvcnQgKiBhcyBkeW5hbW9kYiBmcm9tICdhd3MtY2RrLWxpYi9hd3MtZHluYW1vZGInO1xuaW1wb3J0IHsgQ29uc3RydWN0IH0gZnJvbSAnY29uc3RydWN0cyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgRmxvd0Z1bGZpbGxTdGFja1Byb3BzIGV4dGVuZHMgY2RrLlN0YWNrUHJvcHMge1xuICAvKiogUHJlZml4IGFwcGxpZWQgdG8gcGh5c2ljYWwgdGFibGUgbmFtZXMgKGUuZy4gXCJkZXZcIiwgXCJwcm9kXCIpLiAqL1xuICByZWFkb25seSBzdGFnZT86IHN0cmluZztcbn1cblxuLyoqXG4gKiBQaGFzZSAxIGluZnJhc3RydWN0dXJlOiBEeW5hbW9EQiB0YWJsZXMgb25seS5cbiAqXG4gKiBPcmRlcnNcbiAqICAgUEs6IG9yZGVySWRcbiAqICAgU3RyZWFtOiBORVdfQU5EX09MRF9JTUFHRVMgKHJlcXVpcmVkIGZvciBzdGF0dXMtdHJhbnNpdGlvbiBkZXRlY3Rpb24pXG4gKlxuICogQXV0b21hdGlvbkxvZ1xuICogICBQSzogb3JkZXJJZFxuICogICBTSzogdGltZXN0YW1wXG4gKi9cbmV4cG9ydCBjbGFzcyBGbG93RnVsZmlsbFN0YWNrIGV4dGVuZHMgY2RrLlN0YWNrIHtcbiAgcHVibGljIHJlYWRvbmx5IG9yZGVyc1RhYmxlOiBkeW5hbW9kYi5UYWJsZTtcbiAgcHVibGljIHJlYWRvbmx5IGF1dG9tYXRpb25Mb2dUYWJsZTogZHluYW1vZGIuVGFibGU7XG5cbiAgY29uc3RydWN0b3Ioc2NvcGU6IENvbnN0cnVjdCwgaWQ6IHN0cmluZywgcHJvcHM/OiBGbG93RnVsZmlsbFN0YWNrUHJvcHMpIHtcbiAgICBzdXBlcihzY29wZSwgaWQsIHByb3BzKTtcblxuICAgIGNvbnN0IHN0YWdlID0gcHJvcHM/LnN0YWdlID8/ICdkZXYnO1xuICAgIGNvbnN0IG5hbWVQcmVmaXggPSBgRmxvd0Z1bGZpbGwtJHtzdGFnZX1gO1xuXG4gICAgY2RrLlRhZ3Mub2YodGhpcykuYWRkKCdQcm9qZWN0JywgJ0Zsb3dGdWxmaWxsJyk7XG4gICAgY2RrLlRhZ3Mub2YodGhpcykuYWRkKCdTdGFnZScsIHN0YWdlKTtcblxuICAgIHRoaXMub3JkZXJzVGFibGUgPSBuZXcgZHluYW1vZGIuVGFibGUodGhpcywgJ09yZGVyc1RhYmxlJywge1xuICAgICAgdGFibGVOYW1lOiBgJHtuYW1lUHJlZml4fS1PcmRlcnNgLFxuICAgICAgcGFydGl0aW9uS2V5OiB7XG4gICAgICAgIG5hbWU6ICdvcmRlcklkJyxcbiAgICAgICAgdHlwZTogZHluYW1vZGIuQXR0cmlidXRlVHlwZS5TVFJJTkcsXG4gICAgICB9LFxuICAgICAgYmlsbGluZ01vZGU6IGR5bmFtb2RiLkJpbGxpbmdNb2RlLlBBWV9QRVJfUkVRVUVTVCxcbiAgICAgIC8qKlxuICAgICAgICogTkVXX0FORF9PTERfSU1BR0VTIGlzIHRoZSBjcml0aWNhbCBzZXR0aW5nIGZvciBQaGFzZSAyOlxuICAgICAgICogdGhlIHN0cmVhbSBMYW1iZGEgd2lsbCBjb21wYXJlIE9sZEltYWdlLnN0YXR1cyB2cyBOZXdJbWFnZS5zdGF0dXNcbiAgICAgICAqIGFuZCBvbmx5IHN0YXJ0IFN0ZXAgRnVuY3Rpb25zIHdoZW4gdGhlIHN0YXR1cyBhY3R1YWxseSBjaGFuZ2VkLlxuICAgICAgICovXG4gICAgICBzdHJlYW06IGR5bmFtb2RiLlN0cmVhbVZpZXdUeXBlLk5FV19BTkRfT0xEX0lNQUdFUyxcbiAgICAgIHBvaW50SW5UaW1lUmVjb3ZlcnlTcGVjaWZpY2F0aW9uOiB7XG4gICAgICAgIHBvaW50SW5UaW1lUmVjb3ZlcnlFbmFibGVkOiBmYWxzZSxcbiAgICAgIH0sXG4gICAgICByZW1vdmFsUG9saWN5OiBjZGsuUmVtb3ZhbFBvbGljeS5ERVNUUk9ZLFxuICAgIH0pO1xuXG4gICAgdGhpcy5hdXRvbWF0aW9uTG9nVGFibGUgPSBuZXcgZHluYW1vZGIuVGFibGUodGhpcywgJ0F1dG9tYXRpb25Mb2dUYWJsZScsIHtcbiAgICAgIHRhYmxlTmFtZTogYCR7bmFtZVByZWZpeH0tQXV0b21hdGlvbkxvZ2AsXG4gICAgICBwYXJ0aXRpb25LZXk6IHtcbiAgICAgICAgbmFtZTogJ29yZGVySWQnLFxuICAgICAgICB0eXBlOiBkeW5hbW9kYi5BdHRyaWJ1dGVUeXBlLlNUUklORyxcbiAgICAgIH0sXG4gICAgICBzb3J0S2V5OiB7XG4gICAgICAgIG5hbWU6ICd0aW1lc3RhbXAnLFxuICAgICAgICB0eXBlOiBkeW5hbW9kYi5BdHRyaWJ1dGVUeXBlLlNUUklORyxcbiAgICAgIH0sXG4gICAgICBiaWxsaW5nTW9kZTogZHluYW1vZGIuQmlsbGluZ01vZGUuUEFZX1BFUl9SRVFVRVNULFxuICAgICAgcG9pbnRJblRpbWVSZWNvdmVyeVNwZWNpZmljYXRpb246IHtcbiAgICAgICAgcG9pbnRJblRpbWVSZWNvdmVyeUVuYWJsZWQ6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHJlbW92YWxQb2xpY3k6IGNkay5SZW1vdmFsUG9saWN5LkRFU1RST1ksXG4gICAgfSk7XG5cbiAgICBuZXcgY2RrLkNmbk91dHB1dCh0aGlzLCAnT3JkZXJzVGFibGVOYW1lJywge1xuICAgICAgdmFsdWU6IHRoaXMub3JkZXJzVGFibGUudGFibGVOYW1lLFxuICAgICAgZGVzY3JpcHRpb246ICdEeW5hbW9EQiBPcmRlcnMgdGFibGUgbmFtZScsXG4gICAgICBleHBvcnROYW1lOiBgJHtuYW1lUHJlZml4fS1PcmRlcnNUYWJsZU5hbWVgLFxuICAgIH0pO1xuXG4gICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgJ09yZGVyc1RhYmxlQXJuJywge1xuICAgICAgdmFsdWU6IHRoaXMub3JkZXJzVGFibGUudGFibGVBcm4sXG4gICAgICBkZXNjcmlwdGlvbjogJ0R5bmFtb0RCIE9yZGVycyB0YWJsZSBBUk4nLFxuICAgICAgZXhwb3J0TmFtZTogYCR7bmFtZVByZWZpeH0tT3JkZXJzVGFibGVBcm5gLFxuICAgIH0pO1xuXG4gICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgJ09yZGVyc1RhYmxlU3RyZWFtQXJuJywge1xuICAgICAgdmFsdWU6IHRoaXMub3JkZXJzVGFibGUudGFibGVTdHJlYW1Bcm4gPz8gJ1NUUkVBTV9OT1RfRU5BQkxFRCcsXG4gICAgICBkZXNjcmlwdGlvbjpcbiAgICAgICAgJ0R5bmFtb0RCIFN0cmVhbSBBUk4gb24gT3JkZXJzIOKAlCBMYW1iZGEgZXZlbnQgc291cmNlIGluIFBoYXNlIDInLFxuICAgICAgZXhwb3J0TmFtZTogYCR7bmFtZVByZWZpeH0tT3JkZXJzVGFibGVTdHJlYW1Bcm5gLFxuICAgIH0pO1xuXG4gICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgJ0F1dG9tYXRpb25Mb2dUYWJsZU5hbWUnLCB7XG4gICAgICB2YWx1ZTogdGhpcy5hdXRvbWF0aW9uTG9nVGFibGUudGFibGVOYW1lLFxuICAgICAgZGVzY3JpcHRpb246ICdEeW5hbW9EQiBBdXRvbWF0aW9uTG9nIHRhYmxlIG5hbWUnLFxuICAgICAgZXhwb3J0TmFtZTogYCR7bmFtZVByZWZpeH0tQXV0b21hdGlvbkxvZ1RhYmxlTmFtZWAsXG4gICAgfSk7XG5cbiAgICBuZXcgY2RrLkNmbk91dHB1dCh0aGlzLCAnQXV0b21hdGlvbkxvZ1RhYmxlQXJuJywge1xuICAgICAgdmFsdWU6IHRoaXMuYXV0b21hdGlvbkxvZ1RhYmxlLnRhYmxlQXJuLFxuICAgICAgZGVzY3JpcHRpb246ICdEeW5hbW9EQiBBdXRvbWF0aW9uTG9nIHRhYmxlIEFSTicsXG4gICAgICBleHBvcnROYW1lOiBgJHtuYW1lUHJlZml4fS1BdXRvbWF0aW9uTG9nVGFibGVBcm5gLFxuICAgIH0pO1xuICB9XG59XG4iXX0=