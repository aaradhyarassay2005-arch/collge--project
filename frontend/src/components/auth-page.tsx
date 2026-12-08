"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";

type AuthPageProps = { mode: "login" | "register" };

export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === "register";
  const router = useRouter();
  const { login, register } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [registeredNotice, setRegisteredNotice] = useState(false);

  useEffect(() => {
    setRegisteredNotice(new URLSearchParams(window.location.search).has("registered"));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "");
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    try {
      if (isRegister) {
        await register(name, email, password);
        router.push("/login?registered=1");
      } else {
        const role = await login(email, password);
        router.push(role === "admin" ? "/admin" : role === "volunteer" ? "/scanner" : "/dashboard");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to continue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-[#f5f3ee] lg:grid-cols-[1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#14251f] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="text-sm font-bold tracking-[0.2em] text-[#c6f36b]">CAMPUS / LIVE</Link>
        <div className="relative z-10 max-w-lg pb-12">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-[#c6f36b]">The campus calendar</p>
          <h1 className="text-6xl font-semibold leading-[1.02] tracking-tight">Make room for something good.</h1>
          <p className="mt-6 max-w-sm text-base leading-7 text-white/65">Find your people, save your seat, and walk in with your ticket ready.</p>
        </div>
        <div className="absolute -bottom-36 -right-16 h-[32rem] w-[32rem] rounded-full border border-white/10" />
        <div className="absolute -bottom-24 -right-4 h-[24rem] w-[24rem] rounded-full border border-white/10" />
        <p className="text-xs text-white/45">College events, thoughtfully organized.</p>
      </section>
      <section className="flex items-center justify-center px-6 py-14 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="text-xs font-bold tracking-[0.2em] text-[#426442] lg:hidden">CAMPUS / LIVE</Link>
          <p className="mt-10 text-sm font-semibold text-[#5a7352]">{isRegister ? "YOUR NEXT CHAPTER" : "GOOD TO SEE YOU"}</p>
          <h2 className="mt-3 text-4xl font-semibold tracking-tight text-[#14251f]">{isRegister ? "Create your account" : "Welcome back"}</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {isRegister ? "Sign up to discover events and keep every ticket in one place." : "Sign in to see what’s happening around campus."}
          </p>
          {registeredNotice && !isRegister && (
            <p className="mt-5 rounded-xl bg-[#e8f3d5] px-4 py-3 text-sm text-[#35522d]">Account created. You can sign in now.</p>
          )}
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {isRegister && <Field label="Full name" name="name" autoComplete="name" required />}
            <Field label="Email address" name="email" type="email" autoComplete="email" required />
            <Field label="Password" name="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} minLength={isRegister ? 8 : undefined} required />
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-[#c6f36b] px-5 py-3.5 text-sm font-bold text-[#14251f] transition hover:bg-[#b6e65a] disabled:cursor-wait disabled:opacity-60">
              {busy ? "One moment…" : isRegister ? "Create account" : "Sign in"}
            </button>
          </form>
          <p className="mt-7 text-center text-sm text-slate-600">
            {isRegister ? "Already have an account? " : "New around here? "}
            <Link className="font-semibold text-[#355b3b] underline-offset-4 hover:underline" href={isRegister ? "/login" : "/register"}>
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

function Field({ label, name, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm font-medium text-[#26372e]">
      {label}
      <input name={name} {...props} className="mt-2 w-full rounded-xl border border-[#d7d9cf] bg-white px-4 py-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#63894f] focus:ring-4 focus:ring-[#63894f]/10" />
    </label>
  );
}
