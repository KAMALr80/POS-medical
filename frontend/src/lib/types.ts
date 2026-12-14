export type Role = "admin" | "pharmacist" | "cashier";

export interface User { id: number; name: string; email: string; role: Role; phone?: string | null; is_active: boolean }

export interface Paginated<T> { data: T[]; current_page: number; last_page: number; total: number; per_page: number }

export interface Named { id: number; name: string }

export interface Batch {
  id: number; product_id: number; batch_no: string; expiry_date: string; mfg_date?: string | null;
  mrp: number; selling_price: number; purchase_price?: number; quantity: number;
  is_expired?: boolean; days_to_expiry?: number;
  product?: Pick<Product, "id" | "name" | "generic_name" | "rack_location" | "unit">;
  supplier?: Named | null;
}

export type Schedule = "OTC" | "G" | "H" | "H1" | "X";

export interface Product {
  id: number; name: string; generic_name?: string | null; barcode?: string | null; sku?: string | null;
  hsn_code?: string | null; dosage_form?: string | null; strength?: string | null; pack_size?: string | null;
  unit: string; gst_rate: number; schedule: Schedule; requires_prescription: boolean; rack_location?: string | null;
  reorder_level: number; is_active: boolean; category_id?: number | null; manufacturer_id?: number | null;
  category?: Named | null; manufacturer?: Named | null;
  total_stock?: number | string; expired_stock?: number | string; nearest_expiry?: string | null; current_mrp?: number | string | null;
  sellable_batches?: Batch[]; batches?: Batch[]; movements?: StockMovement[];
  /** set by /pos/lookup when the scanned code identified the exact batch of the pack */
  matched_batch_id?: number | null;
  scan?: { type: "gs1" | "batch_label" | "barcode"; batch_no?: string | null; expiry?: string | null; serial?: string | null };
  scan_notice?: string | null;
}

export interface BatchTrace {
  batch: Batch & { product: Pick<Product, "id" | "name" | "generic_name" | "unit" | "barcode" | "schedule" | "rack_location">; supplier?: (Named & { phone?: string }) | null };
  purchase: { id: number; purchase_no: string; supplier_invoice_no?: string | null; invoice_date: string } | null;
  summary: { purchased: number; sold: number; returned: number; written_off: number; adjusted: number; in_stock: number; customers: number };
  sales: { id: number; sale_id: number; quantity: number; returned_quantity: number; unit_price: number; line_total: number;
    sale: { id: number; invoice_no: string; created_at: string; customer_name?: string | null; customer_phone?: string | null; customer?: { id: number; name: string; phone?: string | null } | null; doctor?: Named | null } }[];
  movements: StockMovement[];
}

export interface StockMovement {
  id: number; type: string; quantity: number; balance_after: number; note?: string | null; created_at: string;
  product?: Named; batch?: { id: number; batch_no: string } | null; user?: Named | null;
}

export interface Customer { id: number; name: string; phone?: string | null; email?: string | null; gstin?: string | null; address?: string | null; credit_balance: number; loyalty_points: number }
export interface Doctor { id: number; name: string; registration_no?: string | null; specialization?: string | null; phone?: string | null; clinic?: string | null }
export interface Supplier { id: number; name: string; contact_person?: string | null; phone?: string | null; email?: string | null; gstin?: string | null; drug_license_no?: string | null; address?: string | null; outstanding: number }

export type PaymentMethod = "cash" | "card" | "upi" | "wallet" | "credit";
export interface Payment { id?: number; method: PaymentMethod; amount: number; reference?: string | null }

export interface SaleItem {
  id: number; product_id: number; batch_id: number; product_name: string; batch_no: string; expiry_date: string; hsn_code?: string | null;
  quantity: number; returned_quantity: number; mrp: number; unit_price: number; discount_percent: number; discount_amount: number;
  gst_rate: number; taxable_amount: number; tax_amount: number; line_total: number;
  product?: { id: number; name: string; generic_name?: string; schedule: Schedule; pack_size?: string; manufacturer?: Named | null };
}

export interface Sale {
  id: number; invoice_no: string; customer_id?: number | null; customer_name?: string | null; customer_phone?: string | null;
  prescription_no?: string | null; gross_amount: number; discount_total: number; taxable_amount: number; cgst_total: number; sgst_total: number;
  tax_total: number; round_off: number; grand_total: number; paid_amount: number; change_amount: number; due_amount: number;
  payment_status: "paid" | "partial" | "unpaid"; status: "completed" | "partially_returned" | "returned"; notes?: string | null; created_at: string;
  items?: SaleItem[]; payments?: Payment[]; customer?: Customer | null; doctor?: Doctor | null; user?: Named | null; items_count?: number;
  returns?: { id: number; return_no: string; refund_amount: number; refund_method: string; reason?: string; created_at: string }[];
}

export interface Purchase {
  id: number; purchase_no: string; supplier_id: number; supplier_invoice_no?: string | null; invoice_date: string;
  subtotal: number; tax_total: number; discount: number; grand_total: number; paid_amount: number; payment_status: string; notes?: string | null;
  supplier?: Supplier; items_count?: number; created_at: string;
  items?: { id: number; batch_id?: number | null; product?: Named & { unit: string }; batch_no: string; expiry_date: string; quantity: number; free_quantity: number; purchase_price: number; mrp: number; gst_rate: number; tax_amount: number; line_total: number }[];
}

export type Settings = Record<string, string | null>;
