import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";

type Profile = { full_name: string | null; role: "owner" | "staff"; active: boolean };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // RLS: pengguna selalu boleh membaca profilnya sendiri, walau belum aktif.
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, active")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  const signOut = (
    <form action="/auth/signout" method="post">
      <button className="btn sm" type="submit">
        Keluar
      </button>
    </form>
  );

  if (!profile?.active) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <div className="card">
            <h1>Akun belum aktif</h1>
            <p className="muted">
              Akun <strong>{user.email}</strong> sudah terdaftar, tetapi belum diaktifkan oleh pemilik. Hubungi pemilik
              untuk mengaktifkannya, lalu masuk kembali.
            </p>
            {signOut}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          IBMS
          <small>Business Management</small>
        </div>
        <Nav />
        <div className="sidebar-foot">
          <div style={{ fontWeight: 600 }}>{profile.full_name ?? user.email}</div>
          <div className="muted" style={{ marginBottom: 8 }}>
            {profile.role === "owner" ? "Pemilik" : "Staf"}
          </div>
          {signOut}
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
