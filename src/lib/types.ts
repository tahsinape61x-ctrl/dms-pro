export interface Product {
  id: number;
  name: string;
  size: string;
  category: string;
  bundle_size: number;
  cost_price: number; // purchase cost per piece
  unit_price: number; // wholesale selling price per piece
  bundle_price: number; // wholesale selling price per bundle
  mrp: number;
  current_stock: number; // in pieces
  min_stock_alert: number; // in pieces
  created_at: string;
}

export interface SalesRep {
  id: number;
  name: string;
  phone: string;
  area_route: string;
  status: "Active" | "Inactive";
  current_balance: number; // accumulated shortage liability
  created_at: string;
}

export interface Retailer {
  id: number;
  shop_name: string;
  owner: string;
  phone: string;
  address: string;
  total_due: number;
  credit_limit: number;
  created_at: string;
}

export interface ChallanItem {
  id: number;
  challan_id: number;
  product_id: number;
  product_name?: string;
  product_size?: string;
  bundle_size?: number;
  bundles: number;
  loose_pcs: number;
  total_pcs: number;
  unit_price: number;
  line_value: number;
}

export interface DailyChallan {
  id: number;
  challan_no: string;
  sr_id: number;
  sr_name?: string;
  sr_route?: string;
  issue_date: string;
  total_bundle_issued: number;
  total_value: number;
  status: "Issued" | "Settled";
  created_at: string;
  items?: ChallanItem[];
}

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  product_id: number;
  product_name?: string;
  product_size?: string;
  bundle_size?: number;
  bundles: number;
  loose_pcs: number;
  total_pcs: number;
  unit_cost?: number;
  unit_price: number;
  line_total: number;
}

export interface Invoice {
  id: number;
  invoice_no: string;
  challan_id: number | null;
  shop_id: number | null;
  shop_name?: string;
  shop_phone?: string;
  shop_address?: string;
  sr_id: number;
  sr_name?: string;
  subtotal: number;
  discount: number;
  total_bill: number;
  cash_received: number;
  due_amount: number;
  date: string;
  items?: InvoiceItem[];
}

export interface DuePayment {
  id: number;
  receipt_no: string;
  shop_id: number;
  shop_name?: string;
  sr_id: number | null;
  sr_name?: string;
  amount: number;
  note: string;
  paid_at: string;
}

export interface SettlementReturn {
  id: number;
  settlement_id: number;
  product_id: number;
  product_name?: string;
  bundle_size?: number;
  bundles: number;
  loose_pcs: number;
  total_pcs: number;
  return_value: number;
}

export interface SrSettlement {
  id: number;
  challan_id: number | null;
  challan_no?: string;
  sr_id: number;
  sr_name?: string;
  date: string;
  total_stock_value: number;
  cash_deposited: number;
  market_due: number;
  return_value: number;
  shortage: number;
  notes: string;
  created_at: string;
  returns?: SettlementReturn[];
}

export interface BusinessSettings {
  company_name: string;
  tagline: string;
  phone: string;
  address: string;
  currency: string;
  sheets_webhook_url?: string;
}

export interface DailyBreakdownRow {
  date: string;
  invoice_count: number;
  gross_sales: number;
  discount: number;
  net_sales: number;
  cash_from_sales: number;
  due_collected: number;
  new_due: number;
  cogs: number;
  gross_profit: number;
  shortage: number;
}
