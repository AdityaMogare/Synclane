/**
 * FlowFulfill DynamoDB item shapes.
 *
 * DynamoDB is schemaless at the table level; these types document the
 * attributes we write from the API and automation pipeline.
 */
export declare const ORDER_STATUSES: readonly ["created", "paid", "fulfilled", "shipped", "refunded", "cancelled"];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export interface OrderItem {
    sku: string;
    name: string;
    quantity: number;
    unitPrice: number;
}
/** Orders table — PK: orderId */
export interface OrderRecord {
    orderId: string;
    customerId: string;
    status: OrderStatus;
    items: OrderItem[];
    totalAmount: number;
    createdAt: string;
    updatedAt: string;
}
export declare const AUTOMATION_LOG_STATUSES: readonly ["success", "failed", "retrying"];
export type AutomationLogStatus = (typeof AUTOMATION_LOG_STATUSES)[number];
/** AutomationLog table — PK: orderId, SK: timestamp (ISO-8601) */
export interface AutomationLogRecord {
    orderId: string;
    timestamp: string;
    triggerEvent: string;
    actionType: string;
    status: AutomationLogStatus;
    details: string;
    executionTimeMs: number;
}
