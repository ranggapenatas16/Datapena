import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IBMS — Integrated Business Management System",
  description: "Order, stok, dan finance dalam satu aplikasi.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
