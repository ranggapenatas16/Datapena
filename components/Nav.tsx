"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; ready: boolean; phase?: string };

// Menu sesuai spesifikasi. Yang belum dibangun tampil nonaktif dengan label fase,
// bukan tautan ke halaman kosong.
const ITEMS: Item[] = [
  { href: "/dashboard", label: "Dashboard", ready: true },
  { href: "/orderan-masuk", label: "Orderan Masuk", ready: false, phase: "Fase 5" },
  { href: "/olah-data", label: "Olah Data", ready: false, phase: "Fase 6" },
  { href: "/pesanan-bermasalah", label: "Pesanan Bermasalah", ready: false, phase: "Fase 7" },
  { href: "/stock", label: "Stock", ready: true },
  { href: "/finance", label: "Finance", ready: false, phase: "Fase 8" },
  { href: "/calendar", label: "Calendar", ready: false, phase: "Fase 9" },
];

export default function Nav() {
  const pathname = usePathname();
  return (
    <>
      {ITEMS.map((it) =>
        it.ready ? (
          <Link
            key={it.href}
            href={it.href}
            className={`nav-item${pathname.startsWith(it.href) ? " active" : ""}`}
            aria-current={pathname.startsWith(it.href) ? "page" : undefined}
          >
            {it.label}
          </Link>
        ) : (
          <span key={it.href} className="nav-item disabled" aria-disabled="true" title="Belum dibangun">
            {it.label}
            <span className="badge-soon">{it.phase}</span>
          </span>
        )
      )}
    </>
  );
}
