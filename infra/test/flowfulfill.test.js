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
const cdk = __importStar(require("aws-cdk-lib/core"));
const assertions_1 = require("aws-cdk-lib/assertions");
const flowfulfill_stack_1 = require("../lib/flowfulfill-stack");
describe('FlowFulfillStack', () => {
    let template;
    beforeAll(() => {
        const app = new cdk.App();
        const stack = new flowfulfill_stack_1.FlowFulfillStack(app, 'TestStack', { stage: 'test' });
        template = assertions_1.Template.fromStack(stack);
    });
    test('creates Orders table with NEW_AND_OLD_IMAGES stream', () => {
        template.hasResourceProperties('AWS::DynamoDB::Table', {
            KeySchema: [{ AttributeName: 'orderId', KeyType: 'HASH' }],
            StreamSpecification: { StreamViewType: 'NEW_AND_OLD_IMAGES' },
            BillingMode: 'PAY_PER_REQUEST',
        });
    });
    test('creates AutomationLog table with composite key', () => {
        template.hasResourceProperties('AWS::DynamoDB::Table', {
            KeySchema: [
                { AttributeName: 'orderId', KeyType: 'HASH' },
                { AttributeName: 'timestamp', KeyType: 'RANGE' },
            ],
            BillingMode: 'PAY_PER_REQUEST',
        });
    });
    test('creates Step Functions state machine with four action states', () => {
        template.resourceCountIs('AWS::StepFunctions::StateMachine', 1);
        const machines = template.findResources('AWS::StepFunctions::StateMachine');
        const definition = Object.values(machines)[0].Properties?.DefinitionString;
        const parsed = typeof definition === 'string' ? JSON.parse(definition) : definition;
        expect(parsed.States).toMatchObject({
            NotifyCustomer: expect.objectContaining({ Type: 'Task' }),
            UpdateInventory: expect.objectContaining({ Type: 'Task' }),
            LogAutomation: expect.objectContaining({ Type: 'Task' }),
            FulfillmentHandoff: expect.objectContaining({ Type: 'Task' }),
        });
    });
    test('wires DynamoDB stream to stream handler Lambda', () => {
        template.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
            BatchSize: 10,
            StartingPosition: 'LATEST',
        });
    });
});
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZmxvd2Z1bGZpbGwudGVzdC5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbImZsb3dmdWxmaWxsLnRlc3QudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6Ijs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQSxzREFBd0M7QUFDeEMsdURBQWtEO0FBQ2xELGdFQUE0RDtBQUU1RCxRQUFRLENBQUMsa0JBQWtCLEVBQUUsR0FBRyxFQUFFO0lBQ2hDLElBQUksUUFBa0IsQ0FBQztJQUV2QixTQUFTLENBQUMsR0FBRyxFQUFFO1FBQ2IsTUFBTSxHQUFHLEdBQUcsSUFBSSxHQUFHLENBQUMsR0FBRyxFQUFFLENBQUM7UUFDMUIsTUFBTSxLQUFLLEdBQUcsSUFBSSxvQ0FBZ0IsQ0FBQyxHQUFHLEVBQUUsV0FBVyxFQUFFLEVBQUUsS0FBSyxFQUFFLE1BQU0sRUFBRSxDQUFDLENBQUM7UUFDeEUsUUFBUSxHQUFHLHFCQUFRLENBQUMsU0FBUyxDQUFDLEtBQUssQ0FBQyxDQUFDO0lBQ3ZDLENBQUMsQ0FBQyxDQUFDO0lBRUgsSUFBSSxDQUFDLHFEQUFxRCxFQUFFLEdBQUcsRUFBRTtRQUMvRCxRQUFRLENBQUMscUJBQXFCLENBQUMsc0JBQXNCLEVBQUU7WUFDckQsU0FBUyxFQUFFLENBQUMsRUFBRSxhQUFhLEVBQUUsU0FBUyxFQUFFLE9BQU8sRUFBRSxNQUFNLEVBQUUsQ0FBQztZQUMxRCxtQkFBbUIsRUFBRSxFQUFFLGNBQWMsRUFBRSxvQkFBb0IsRUFBRTtZQUM3RCxXQUFXLEVBQUUsaUJBQWlCO1NBQy9CLENBQUMsQ0FBQztJQUNMLENBQUMsQ0FBQyxDQUFDO0lBRUgsSUFBSSxDQUFDLGdEQUFnRCxFQUFFLEdBQUcsRUFBRTtRQUMxRCxRQUFRLENBQUMscUJBQXFCLENBQUMsc0JBQXNCLEVBQUU7WUFDckQsU0FBUyxFQUFFO2dCQUNULEVBQUUsYUFBYSxFQUFFLFNBQVMsRUFBRSxPQUFPLEVBQUUsTUFBTSxFQUFFO2dCQUM3QyxFQUFFLGFBQWEsRUFBRSxXQUFXLEVBQUUsT0FBTyxFQUFFLE9BQU8sRUFBRTthQUNqRDtZQUNELFdBQVcsRUFBRSxpQkFBaUI7U0FDL0IsQ0FBQyxDQUFDO0lBQ0wsQ0FBQyxDQUFDLENBQUM7SUFFSCxJQUFJLENBQUMsOERBQThELEVBQUUsR0FBRyxFQUFFO1FBQ3hFLFFBQVEsQ0FBQyxlQUFlLENBQUMsa0NBQWtDLEVBQUUsQ0FBQyxDQUFDLENBQUM7UUFFaEUsTUFBTSxRQUFRLEdBQUcsUUFBUSxDQUFDLGFBQWEsQ0FBQyxrQ0FBa0MsQ0FBQyxDQUFDO1FBQzVFLE1BQU0sVUFBVSxHQUFHLE1BQU0sQ0FBQyxNQUFNLENBQUMsUUFBUSxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUMsVUFBVSxFQUFFLGdCQUFnQixDQUFDO1FBQzNFLE1BQU0sTUFBTSxHQUNWLE9BQU8sVUFBVSxLQUFLLFFBQVEsQ0FBQyxDQUFDLENBQUMsSUFBSSxDQUFDLEtBQUssQ0FBQyxVQUFVLENBQUMsQ0FBQyxDQUFDLENBQUMsVUFBVSxDQUFDO1FBRXZFLE1BQU0sQ0FBQyxNQUFNLENBQUMsTUFBTSxDQUFDLENBQUMsYUFBYSxDQUFDO1lBQ2xDLGNBQWMsRUFBRSxNQUFNLENBQUMsZ0JBQWdCLENBQUMsRUFBRSxJQUFJLEVBQUUsTUFBTSxFQUFFLENBQUM7WUFDekQsZUFBZSxFQUFFLE1BQU0sQ0FBQyxnQkFBZ0IsQ0FBQyxFQUFFLElBQUksRUFBRSxNQUFNLEVBQUUsQ0FBQztZQUMxRCxhQUFhLEVBQUUsTUFBTSxDQUFDLGdCQUFnQixDQUFDLEVBQUUsSUFBSSxFQUFFLE1BQU0sRUFBRSxDQUFDO1lBQ3hELGtCQUFrQixFQUFFLE1BQU0sQ0FBQyxnQkFBZ0IsQ0FBQyxFQUFFLElBQUksRUFBRSxNQUFNLEVBQUUsQ0FBQztTQUM5RCxDQUFDLENBQUM7SUFDTCxDQUFDLENBQUMsQ0FBQztJQUVILElBQUksQ0FBQyxnREFBZ0QsRUFBRSxHQUFHLEVBQUU7UUFDMUQsUUFBUSxDQUFDLHFCQUFxQixDQUFDLGlDQUFpQyxFQUFFO1lBQ2hFLFNBQVMsRUFBRSxFQUFFO1lBQ2IsZ0JBQWdCLEVBQUUsUUFBUTtTQUMzQixDQUFDLENBQUM7SUFDTCxDQUFDLENBQUMsQ0FBQztBQUNMLENBQUMsQ0FBQyxDQUFDIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0ICogYXMgY2RrIGZyb20gJ2F3cy1jZGstbGliL2NvcmUnO1xuaW1wb3J0IHsgVGVtcGxhdGUgfSBmcm9tICdhd3MtY2RrLWxpYi9hc3NlcnRpb25zJztcbmltcG9ydCB7IEZsb3dGdWxmaWxsU3RhY2sgfSBmcm9tICcuLi9saWIvZmxvd2Z1bGZpbGwtc3RhY2snO1xuXG5kZXNjcmliZSgnRmxvd0Z1bGZpbGxTdGFjaycsICgpID0+IHtcbiAgbGV0IHRlbXBsYXRlOiBUZW1wbGF0ZTtcblxuICBiZWZvcmVBbGwoKCkgPT4ge1xuICAgIGNvbnN0IGFwcCA9IG5ldyBjZGsuQXBwKCk7XG4gICAgY29uc3Qgc3RhY2sgPSBuZXcgRmxvd0Z1bGZpbGxTdGFjayhhcHAsICdUZXN0U3RhY2snLCB7IHN0YWdlOiAndGVzdCcgfSk7XG4gICAgdGVtcGxhdGUgPSBUZW1wbGF0ZS5mcm9tU3RhY2soc3RhY2spO1xuICB9KTtcblxuICB0ZXN0KCdjcmVhdGVzIE9yZGVycyB0YWJsZSB3aXRoIE5FV19BTkRfT0xEX0lNQUdFUyBzdHJlYW0nLCAoKSA9PiB7XG4gICAgdGVtcGxhdGUuaGFzUmVzb3VyY2VQcm9wZXJ0aWVzKCdBV1M6OkR5bmFtb0RCOjpUYWJsZScsIHtcbiAgICAgIEtleVNjaGVtYTogW3sgQXR0cmlidXRlTmFtZTogJ29yZGVySWQnLCBLZXlUeXBlOiAnSEFTSCcgfV0sXG4gICAgICBTdHJlYW1TcGVjaWZpY2F0aW9uOiB7IFN0cmVhbVZpZXdUeXBlOiAnTkVXX0FORF9PTERfSU1BR0VTJyB9LFxuICAgICAgQmlsbGluZ01vZGU6ICdQQVlfUEVSX1JFUVVFU1QnLFxuICAgIH0pO1xuICB9KTtcblxuICB0ZXN0KCdjcmVhdGVzIEF1dG9tYXRpb25Mb2cgdGFibGUgd2l0aCBjb21wb3NpdGUga2V5JywgKCkgPT4ge1xuICAgIHRlbXBsYXRlLmhhc1Jlc291cmNlUHJvcGVydGllcygnQVdTOjpEeW5hbW9EQjo6VGFibGUnLCB7XG4gICAgICBLZXlTY2hlbWE6IFtcbiAgICAgICAgeyBBdHRyaWJ1dGVOYW1lOiAnb3JkZXJJZCcsIEtleVR5cGU6ICdIQVNIJyB9LFxuICAgICAgICB7IEF0dHJpYnV0ZU5hbWU6ICd0aW1lc3RhbXAnLCBLZXlUeXBlOiAnUkFOR0UnIH0sXG4gICAgICBdLFxuICAgICAgQmlsbGluZ01vZGU6ICdQQVlfUEVSX1JFUVVFU1QnLFxuICAgIH0pO1xuICB9KTtcblxuICB0ZXN0KCdjcmVhdGVzIFN0ZXAgRnVuY3Rpb25zIHN0YXRlIG1hY2hpbmUgd2l0aCBmb3VyIGFjdGlvbiBzdGF0ZXMnLCAoKSA9PiB7XG4gICAgdGVtcGxhdGUucmVzb3VyY2VDb3VudElzKCdBV1M6OlN0ZXBGdW5jdGlvbnM6OlN0YXRlTWFjaGluZScsIDEpO1xuXG4gICAgY29uc3QgbWFjaGluZXMgPSB0ZW1wbGF0ZS5maW5kUmVzb3VyY2VzKCdBV1M6OlN0ZXBGdW5jdGlvbnM6OlN0YXRlTWFjaGluZScpO1xuICAgIGNvbnN0IGRlZmluaXRpb24gPSBPYmplY3QudmFsdWVzKG1hY2hpbmVzKVswXS5Qcm9wZXJ0aWVzPy5EZWZpbml0aW9uU3RyaW5nO1xuICAgIGNvbnN0IHBhcnNlZCA9XG4gICAgICB0eXBlb2YgZGVmaW5pdGlvbiA9PT0gJ3N0cmluZycgPyBKU09OLnBhcnNlKGRlZmluaXRpb24pIDogZGVmaW5pdGlvbjtcblxuICAgIGV4cGVjdChwYXJzZWQuU3RhdGVzKS50b01hdGNoT2JqZWN0KHtcbiAgICAgIE5vdGlmeUN1c3RvbWVyOiBleHBlY3Qub2JqZWN0Q29udGFpbmluZyh7IFR5cGU6ICdUYXNrJyB9KSxcbiAgICAgIFVwZGF0ZUludmVudG9yeTogZXhwZWN0Lm9iamVjdENvbnRhaW5pbmcoeyBUeXBlOiAnVGFzaycgfSksXG4gICAgICBMb2dBdXRvbWF0aW9uOiBleHBlY3Qub2JqZWN0Q29udGFpbmluZyh7IFR5cGU6ICdUYXNrJyB9KSxcbiAgICAgIEZ1bGZpbGxtZW50SGFuZG9mZjogZXhwZWN0Lm9iamVjdENvbnRhaW5pbmcoeyBUeXBlOiAnVGFzaycgfSksXG4gICAgfSk7XG4gIH0pO1xuXG4gIHRlc3QoJ3dpcmVzIER5bmFtb0RCIHN0cmVhbSB0byBzdHJlYW0gaGFuZGxlciBMYW1iZGEnLCAoKSA9PiB7XG4gICAgdGVtcGxhdGUuaGFzUmVzb3VyY2VQcm9wZXJ0aWVzKCdBV1M6OkxhbWJkYTo6RXZlbnRTb3VyY2VNYXBwaW5nJywge1xuICAgICAgQmF0Y2hTaXplOiAxMCxcbiAgICAgIFN0YXJ0aW5nUG9zaXRpb246ICdMQVRFU1QnLFxuICAgIH0pO1xuICB9KTtcbn0pO1xuIl19