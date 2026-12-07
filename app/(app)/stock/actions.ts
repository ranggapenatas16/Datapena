"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validateProduct, validateStockMove } from "@/lib/parse";
import type { ActionResult } from "@/lib/types";

// Semua aturan bisnis (stok tidak boleh negatif, UOM harus sesuai, dst.) ditegakkan
// di database lewat RPC. Validasi di sini hanya untuk pesan cepat yang ramah.

type RpcError = { code?: string; message: string };

function toMessage(error: RpcError): string {
  // P0001 = raise exception dari fungsi kita (pesan sudah berbahasa Indonesia).
  // 42501 = akses ditolak (belum login / akun belum aktif).
  if (error.code === "P0001" || error.code === "42501") return error.message;
  console.error("RPC error", error);
  return "Terjadi kesalahan di server. Coba lagi; jika berulang, hubungi pemilik.";
}

function done() {
  revalidatePath("/stock");
  revalidatePath("/dashboard");
}

export async function saveProduct(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = validateProduct({
    sku: formData.get("sku") as string | null,
    item_name: formData.get("item_name") as string | null,
    variation: formData.get("variation") as string | null,
    uom: formData.get("uom") as string | null,
    cogs: formData.get("cogs") as string | null,
  });
  if (!parsed.ok) return { ok: false, message: "Periksa isian yang bertanda merah.", errors: parsed.errors };

  const supabase = await createClient();
  const { error } = await supabase.rpc("upsert_product", {
    p_sku: parsed.value.sku,
    p_item_name: parsed.value.itemName,
    p_variation: parsed.value.variation,
    p_uom: parsed.value.uom,
    p_cogs: parsed.value.cogs,
  });
  if (error) return { ok: false, message: toMessage(error) };

  done();
  return { ok: true, message: `Produk ${parsed.value.sku} disimpan.` };
}

async function moveStock(
  rpc: "add_stock" | "offline_sale",
  okText: (sku: string, before: number, after: number) => string,
  formData: FormData
): Promise<ActionResult> {
  const parsed = validateStockMove({
    sku: formData.get("sku") as string | null,
    qty: formData.get("qty") as string | null,
    uom: formData.get("uom") as string | null,
    note: formData.get("note") as string | null,
  });
  if (!parsed.ok) return { ok: false, message: "Periksa isian yang bertanda merah.", errors: parsed.errors };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(rpc, {
    p_sku: parsed.value.sku,
    p_qty: parsed.value.qty,
    p_uom: parsed.value.uom,
    p_note: parsed.value.note || null,
  });
  if (error) return { ok: false, message: toMessage(error) };

  done();
  const r = (data ?? {}) as { sku?: string; qty_before?: number; qty_after?: number };
  return { ok: true, message: okText(r.sku ?? parsed.value.sku, r.qty_before ?? 0, r.qty_after ?? 0) };
}

export async function addStock(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return moveStock("add_stock", (sku, b, a) => `Stok ${sku} bertambah: ${b} → ${a}.`, formData);
}

export async function offlineSale(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return moveStock("offline_sale", (sku, b, a) => `Penjualan offline ${sku} dicatat: stok ${b} → ${a}.`, formData);
}
