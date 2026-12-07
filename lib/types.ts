// Bentuk baris dari view/fungsi Fase 1 (lihat supabase/migrations/0003_views_rls.sql).

export type StockRow = {
  product_id: number;
  sku: string;
  item_name: string;
  variation: string | null;
  qty: number;
  uom: string;
  cogs_per_unit: number;
  total_value: number;
  active: boolean;
};

export type DashboardRow = {
  total_order: number;
  total_pesanan_dikirim: number;
  total_pesanan_bermasalah: number;
  total_stock: number;
  total_pendapatan: number;
  total_cogs: number;
  total_profit: number;
  total_transaksi: number;
};

export type FinanceSummaryRow = {
  total_dana_diterima: number;
  total_cogs: number;
  total_profit: number;
  persen_profit_keseluruhan: number | null;
  total_order_berhasil: number;
  total_penggantian_dana: number;
};

export type InventoryTxnType = "STOCK_IN" | "OFFLINE_SALE" | "ONLINE_SALE" | "RETURN_IN";

export type InventoryTxnRow = {
  id: number;
  txn_type: InventoryTxnType;
  qty_change: number;
  qty_before: number;
  qty_after: number;
  uom: string | null;
  note: string | null;
  txn_date: string;
  products: { sku: string; item_name: string } | null;
};

export const TXN_LABEL: Record<InventoryTxnType, string> = {
  STOCK_IN: "Tambah Stock",
  OFFLINE_SALE: "Penjualan Offline",
  ONLINE_SALE: "Penjualan Online",
  RETURN_IN: "Retur Masuk",
};

/** Hasil Server Action yang ditampilkan di form. */
export type ActionResult = {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
};

/** Stok dianggap menipis di bawah/sama dengan angka ini (hanya tampilan, bukan aturan bisnis). */
export const LOW_STOCK_THRESHOLD = 5;
