"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Berlangganan perubahan tabel (Supabase Realtime) lalu menyegarkan data server component.
// Tabel harus ada di publication supabase_realtime (sudah diatur di 0003_views_rls.sql).
// Bila Realtime gagal tersambung, halaman tetap berfungsi; data tersegarkan saat navigasi/aksi.
export default function RealtimeRefresh({ tables }: { tables: string[] }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const key = tables.join(",");

  useEffect(() => {
    const supabase = createClient();
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400); // gabungkan rentetan perubahan
    };

    let channel = supabase.channel(`rt-${key}`);
    for (const table of key.split(",")) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, schedule);
    }
    channel.subscribe();

    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [key, router]);

  return null;
}
