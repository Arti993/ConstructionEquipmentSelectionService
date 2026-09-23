"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Copy } from "../../shared/copy.ts";
export function AccountDialog({
  t,
  onClose,
  onDone,
}: {
  t: Copy;
  onClose: () => void;
  onDone: (email: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"login" | "register">("login"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode,
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      onDone(data.email);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="account-dialog"
      aria-labelledby="account-title"
    >
      <div className="section-heading">
        <h2 id="account-title">{mode === "login" ? t.login : t.register}</h2>
        <button className="text-button" onClick={() => ref.current?.close()}>
          {t.close}
        </button>
      </div>
      <form onSubmit={submit}>
        <label>
          {t.email}
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
          />
        </label>
        <label>
          {t.password}
          <input
            name="password"
            type="password"
            required
            minLength={12}
            maxLength={128}
            autoComplete={
              mode === "register" ? "new-password" : "current-password"
            }
          />
        </label>
        {error ? (
          <p role="alert" className="error">
            {error}
          </p>
        ) : null}
        <button className="button primary" disabled={busy}>
          {busy ? t.loading : t.submit}
        </button>
      </form>
      <button
        className="text-button"
        onClick={() => setMode(mode === "login" ? "register" : "login")}
      >
        {mode === "login" ? t.register : t.login}
      </button>
    </dialog>
  );
}
