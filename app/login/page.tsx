"use client";

import { startTransition, useActionState } from "react";
import { login } from "./actions";
import type { ActionResult } from "@/lib/types";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(login, null);

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="card">
          <h1>IBMS</h1>
          <p className="muted" style={{ marginTop: 0 }}>
            Integrated Business Management System
          </p>
          <form
            noValidate
            onSubmit={(ev) => {
              // Submit manual agar email tidak terhapus saat login gagal (React 19 mereset form action).
              ev.preventDefault();
              const data = new FormData(ev.currentTarget);
              startTransition(() => formAction(data));
            }}
          >
            {state && !state.ok && (
              <div className="msg bad" role="alert">
                {state.message}
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="password">Kata sandi</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
            <button className="btn primary" type="submit" disabled={pending} style={{ width: "100%" }}>
              {pending ? "Memeriksa…" : "Masuk"}
            </button>
          </form>
          <p className="hint" style={{ marginTop: 14 }}>
            Akun dibuat oleh pemilik di Supabase. Pendaftaran publik dimatikan.
          </p>
        </div>
      </div>
    </div>
  );
}
