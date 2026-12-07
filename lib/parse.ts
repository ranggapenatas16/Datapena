// Parser input angka gaya Indonesia. Murni (tanpa dependensi framework) agar bisa diuji.

/** Hapus "Rp", spasi, lalu tentukan pemisah ribuan/desimal. Mengembalikan null bila tidak valid. */
export function parseMoney(input: string | null | undefined): number | null {
  if (input == null) return null;
  let s = String(input).trim().replace(/^rp\.?\s*/i, "").replace(/\s+/g, "");
  if (s === "" || !/^[0-9.,]+$/.test(s)) return null;

  const hasDot = s.includes(".");
  const hasComma = s.includes(",");

  if (hasDot && hasComma) {
    // pemisah desimal = yang muncul terakhir
    const decSep = s.lastIndexOf(",") > s.lastIndexOf(".") ? "," : ".";
    const thouSep = decSep === "," ? "." : ",";
    if (s.split(decSep).length > 2) return null;
    s = s.split(thouSep).join("").replace(decSep, ".");
  } else if (hasDot || hasComma) {
    const sep = hasDot ? "." : ",";
    const parts = s.split(sep);
    const groups3 = parts.length > 1 && parts.slice(1).every((p) => p.length === 3) && parts[0].length >= 1 && parts[0].length <= 3;
    // Konvensi Indonesia: titik = ribuan, koma = desimal.
    //  - "125.000" / "1.250.000"  -> ribuan
    //  - "1,250,000" (koma berulang) -> ribuan gaya internasional
    //  - "100,555" (satu koma + 3 digit) -> DESIMAL (3 desimal), bukan 100555; untuk COGS ini ditolak
    //    supaya tidak pernah salah baca 1000x secara diam-diam.
    const looksThousands = groups3 && (sep === "." || parts.length > 2);
    if (looksThousands) {
      s = parts.join("");
    } else if (parts.length === 2) {
      s = parts[0] + "." + parts[1]; // 12,5 atau 12.5 -> desimal
    } else {
      return null; // 1.2.3 ambigu
    }
  }
  if (s.startsWith(".")) s = "0" + s;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

/** COGS per unit: maksimal 2 desimal (kolom numeric(18,2)). */
export function parseCogs(input: string | null | undefined): number | null {
  const n = parseMoney(input);
  if (n == null) return null;
  if (Math.round(n * 100) / 100 !== n) return null;
  if (n >= 1e16) return null;
  return n;
}

/** Bilangan bulat positif (qty). Tolak desimal, nol, negatif, dan nilai terlalu besar untuk integer Postgres. */
export function parseQty(input: string | null | undefined): number | null {
  if (input == null) return null;
  const s = String(input).trim();
  if (!/^[0-9]+$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n <= 0 || n > 2_147_483_647) return null;
  return n;
}

export type FieldErrors = Record<string, string>;

export type ProductInput = {
  sku: string;
  itemName: string;
  variation: string;
  uom: string;
  cogs: number;
};

export function validateProduct(raw: {
  sku?: string | null;
  item_name?: string | null;
  variation?: string | null;
  uom?: string | null;
  cogs?: string | null;
}): { ok: true; value: ProductInput } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const sku = (raw.sku ?? "").trim();
  const itemName = (raw.item_name ?? "").trim();
  if (!sku) errors.sku = "SKU wajib diisi";
  else if (sku.length > 64) errors.sku = "SKU terlalu panjang (maks 64)";
  if (!itemName) errors.item_name = "Nama item wajib diisi";
  const cogs = parseCogs(raw.cogs);
  if (cogs == null) errors.cogs = "COGS per unit tidak valid (angka, maks 2 desimal)";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      sku,
      itemName,
      variation: (raw.variation ?? "").trim(),
      uom: (raw.uom ?? "").trim() || "PCS",
      cogs: cogs as number,
    },
  };
}

export function validateStockMove(raw: {
  sku?: string | null;
  qty?: string | null;
  uom?: string | null;
  note?: string | null;
}): { ok: true; value: { sku: string; qty: number; uom: string; note: string } } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const sku = (raw.sku ?? "").trim();
  if (!sku) errors.sku = "SKU wajib dipilih";
  const qty = parseQty(raw.qty);
  if (qty == null) errors.qty = "Jumlah harus bilangan bulat lebih dari 0";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { sku, qty: qty as number, uom: (raw.uom ?? "").trim(), note: (raw.note ?? "").trim() },
  };
}
