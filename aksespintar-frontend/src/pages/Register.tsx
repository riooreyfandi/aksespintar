import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { api, ApiError } from "../api";

export function Register() {
  const { user } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailConfirm, setEmailConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailMismatch, setEmailMismatch] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);

  function handleEmailConfirmBlur() {
    if (emailConfirm && email !== emailConfirm) {
      setEmailMismatch(true);
    } else {
      setEmailMismatch(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (email !== emailConfirm) {
      setEmailMismatch(true);
      return;
    }
    setEmailMismatch(false);
    setSubmitting(true);

    try {
      await api<{ message: string }>("/auth/register", {
        method: "POST",
        body: { name, email, password, website },
      });
      setRegistered(true);
    } catch (err) {
      const details = err instanceof ApiError ? err.details : undefined;
      setError(
        details?.map((d) => d.message).join(" ") ??
          (err instanceof Error ? err.message : "Gagal mendaftar."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (user) {
    return <Navigate to={from} replace />;
  }

  if (registered) {
    return (
      <div className="auth-card">
        <h1>Cek Email Kamu! 📬</h1>
        <p className="auth-subtitle">
          Pendaftaran berhasil! Kami sudah mengirim tautan verifikasi ke{" "}
          <strong>{email}</strong>.
        </p>
        <p className="auth-subtitle">
          Buka kotak masuk emailmu dan klik tautan verifikasi untuk mengaktifkan akun.
          Akun wajib diverifikasi sebelum kamu bisa masuk dan membuka materi. Tautan berlaku selama <strong>24 jam</strong>.
        </p>
        <p style={{ fontSize: "0.875rem", color: "var(--muted)", marginTop: "1rem" }}>
          Tidak menerima email? Cek folder Spam atau{" "}
          <Link to="/kirim-ulang-verifikasi">kirim ulang tautan</Link>.
        </p>
        <Link to="/masuk" className="btn btn-ghost btn-block" style={{ marginTop: "1rem" }}>
          Ke halaman masuk
        </Link>
      </div>
    );
  }

  return (
    <div className="auth-card">
      <h1>Daftar</h1>
      <p className="auth-subtitle">Buat akun gratis dan mulai belajar.</p>

      <form onSubmit={handleSubmit} className="form">
        <label>
          Nama
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            minLength={2}
            required
          />
        </label>

        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setEmailMismatch(false); }}
            autoComplete="email"
            required
          />
        </label>

        <label>
          Konfirmasi email
          <input
            type="email"
            value={emailConfirm}
            onChange={(e) => { setEmailConfirm(e.target.value); setEmailMismatch(false); }}
            onBlur={handleEmailConfirmBlur}
            autoComplete="email"
            required
            style={emailMismatch ? { borderColor: "var(--danger)" } : undefined}
          />
          {emailMismatch && (
            <span style={{ color: "var(--danger)", fontSize: "0.8rem", fontWeight: 400 }}>
              Email tidak cocok. Periksa kembali alamat emailmu.
            </span>
          )}
        </label>

        <label>
          Kata sandi
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={10}
            required
          />
          <span className="field-hint">
            Minimal 10 karakter, mengandung huruf dan angka, dan bukan kata sandi umum.
          </span>
        </label>

        {/* Honeypot — tersembunyi dari user biasa, hanya diisi bot */}
        <div className="hp-field" aria-hidden="true">
          <label>
            Website
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </label>
        </div>

        {error ? <p className="form-error">{error}</p> : null}

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting || emailMismatch}>
          {submitting ? "Memproses..." : "Daftar"}
        </button>
      </form>

      <p className="auth-switch">
        Sudah punya akun?{" "}
        <Link to="/masuk" state={{ from }}>
          Masuk
        </Link>
      </p>
    </div>
  );
}
