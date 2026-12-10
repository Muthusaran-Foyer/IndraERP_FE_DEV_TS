/**
 * Utilities for formatting notification and approval workflow condition fields and operators
 * into human-readable UI labels instead of exposing internal database/API identifiers.
 */

// Known mapping of internal database / API field names to user-friendly display labels
const KNOWN_FIELD_LABELS: Record<string, string> = {
    // Sales Order / Customer Order fields
    so_product_type: 'Product Type',
    product_type: 'Product Type',
    so_price_type: 'Price Type',
    price_type: 'Price Type',
    so_order_value: 'Order Value',
    order_value: 'Order Value',
    so_grand_total: 'Grand Total',
    grand_total: 'Grand Total',
    so_total_amount: 'Total Amount',
    total_amount: 'Total Amount',
    so_net_amount: 'Net Amount',
    net_amount: 'Net Amount',
    so_tax_applicable: 'Tax Applicable',
    tax_applicable: 'Tax Applicable',
    so_tax_remarks: 'Tax Remarks',
    tax_remarks: 'Tax Remarks',
    so_tax_amount: 'Tax Amount',
    tax_amount: 'Tax Amount',
    so_sales_group: 'Sales Group',
    sales_group: 'Sales Group',
    so_quotation_id: 'Quotation ID',
    quotation_id: 'Quotation ID',
    so_quotation_no: 'Quotation No',
    quotation_no: 'Quotation No',
    so_packing_list_type: 'Packing List Type',
    packing_list_type: 'Packing List Type',
    so_order_no: 'Order No',
    order_no: 'Order No',
    so_order_date: 'Order Date',
    order_date: 'Order Date',
    so_customer_id: 'Customer',
    customer_id: 'Customer',
    so_sales_person_id: 'Sales Person',
    sales_person_id: 'Sales Person',
    sales_person: 'Sales Person',
    so_approval: 'Approval Status',
    so_approver: 'Approver',
    so_status: 'Order Status',

    // Purchase Order fields
    po_order_no: 'PO No',
    po_order_date: 'PO Date',
    po_total_amount: 'PO Total Amount',
    po_supplier_id: 'Supplier',
    supplier_id: 'Supplier',

    // Generic / Common ERP fields
    user_id: 'User',
    created_by: 'Created By',
    created_at: 'Created Date',
    updated_at: 'Updated Date',
    is_active: 'Status',
    status: 'Status',
    priority: 'Priority',
    payment_terms: 'Payment Terms',
    delivery_terms: 'Delivery Terms',
    lead_time: 'Lead Time',
    lead_source: 'Lead Source',
    country_id: 'Country',
    currency_id: 'Currency',
    company_id: 'Company',
    branch_id: 'Branch',
    department_id: 'Department',
    amount: 'Amount',
    quantity: 'Quantity',
    item_code: 'Item Code',
    item_name: 'Item Name',
    category: 'Category',
};

// Known acronyms to preserve or uppercase
const ACRONYMS = new Set(['ID', 'SO', 'PO', 'UOM', 'VAT', 'GST', 'TAX', 'SKU', 'API', 'ERP', 'NO']);

/**
 * Converts a raw database/API field name (e.g. "so_product_type") into a user-friendly display name.
 * 
 * @param fieldName - Raw database or API field name
 * @param fieldsMap - Optional map of field_name -> display_name retrieved from API/metadata
 * @returns Human-readable display label
 */
export function formatConditionField(fieldName?: string | null, fieldsMap?: Record<string, string>): string {
    if (!fieldName) return '';

    const cleanField = String(fieldName).trim();
    if (!cleanField) return '';

    // 1. Check if provided fieldsMap has a human-friendly label
    if (fieldsMap && fieldsMap[cleanField]) {
        const mapLabel = fieldsMap[cleanField].trim();
        // If the map label is itself not identical to raw field name, use it
        if (mapLabel && mapLabel.toLowerCase() !== cleanField.toLowerCase()) {
            return mapLabel;
        }
    }

    // 2. Check exact known mapping dictionary (case-insensitive lookup)
    const lower = cleanField.toLowerCase();
    if (KNOWN_FIELD_LABELS[lower]) {
        return KNOWN_FIELD_LABELS[lower];
    }

    // 3. Smart humanizer:
    // Strip common internal database table/model prefixes like "so_", "co_", "po_", "tbl_", "d_", "q_"
    let formatted = cleanField.replace(/^(?:so_|co_|po_|tbl_|d_|q_)/i, '');

    // Replace underscores and hyphens with spaces
    formatted = formatted.replace(/[_-]+/g, ' ').trim();

    // Convert to Title Case with acronym preservation
    const words = formatted.split(/\s+/).map((word) => {
        const upper = word.toUpperCase();
        if (ACRONYMS.has(upper)) {
            return upper;
        }
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    });

    return words.join(' ') || cleanField;
}

/**
 * Formats a condition operator code into a user-friendly operator symbol or readable text.
 * 
 * @param operator - Raw operator code (e.g. "EQUALS", "GREATER_THAN", "=")
 * @returns Formatted operator symbol
 */
export function formatConditionOperator(operator?: string | null): string {
    if (!operator) return '=';

    const opMap: Record<string, string> = {
        EQUALS: '=',
        NOT_EQUALS: '!=',
        GREATER_THAN: '>',
        LESS_THAN: '<',
        GREATER_THAN_OR_EQUAL: '>=',
        LESS_THAN_OR_EQUAL: '<=',
        CONTAINS: 'contains',
        NOT_CONTAINS: 'does not contain',
        IN: 'in',
        NOT_IN: 'not in',
        STARTS_WITH: 'starts with',
        ENDS_WITH: 'ends with',
    };

    const cleanOp = String(operator).trim().toUpperCase();
    return opMap[cleanOp] || operator.trim();
}

/**
 * Formats an entire condition object into a clean human-readable expression string.
 * e.g. "Product Type = 15000" instead of "so_product_type = 15000"
 */
export function formatConditionExpression(condition?: any | null, fieldsMap?: Record<string, string>): string {
    if (!condition) {
        return 'Unconditional (Always Runs)';
    }

    const fieldLabel = formatConditionField(condition.field_name, fieldsMap);
    const op = formatConditionOperator(condition.operator);
    const value = condition.value !== undefined && condition.value !== null ? String(condition.value).trim() : '';

    if (!fieldLabel && !value) {
        return 'Unconditional (Always Runs)';
    }

    return `${fieldLabel || '-'} ${op} ${value}`.trim();
}
