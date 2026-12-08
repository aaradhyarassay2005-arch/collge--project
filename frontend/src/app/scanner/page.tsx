"use client";

import { Html5Qrcode } from "html5-qrcode";
import type { Html5QrcodeCameraScanConfig } from "html5-qrcode";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/auth-context";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

type ScanResult =
  | { kind: "approved"; studentName: string; eventTitle: string }
  | { kind: "duplicate"; checkedInAt: string }
  | { kind: "invalid" };

type VerifyResponse = {
  student_name?: string;
  event_title?: string;
};

type ApiError = {
  detail?: string | { message?: string; checked_in_at?: string };
};

const scanConfig: Html5QrcodeCameraScanConfig = {
  fps: 10,
  qrbox: { width: 250, height: 250 },
  aspectRatio: 1,
};

export default function ScannerPage() {
  const router = useRouter();
  const { token, role, user, hydrated } = useAuth();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanLock = useRef(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const canScan = hydrated && Boolean(token) && (role === "volunteer" || role === "admin");

  useEffect(() => {
    if (!hydrated) return;
    if (!token || (role !== "volunteer" && role !== "admin")) router.replace("/login");
  }, [hydrated, token, role, router]);

  const verifyTicket = useCallback(async (ticketId: string) => {
    if (!token || scanLock.current) return;
    scanLock.current = true;
    setChecking(true);
    setResult(null);
    setCameraError("");
    try {
      scannerRef.current?.pause(true);
      const response = await fetch(`${API_URL}/api/verify-ticket`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ticket_id: ticketId }),
      });

      if (response.status === 200) {
        const data = (await response.json()) as VerifyResponse;
        setResult({
          kind: "approved",
          studentName: data.student_name ?? "Student",
          eventTitle: data.event_title ?? "Event",
        });
        return;
      }

      if (response.status === 409) {
        const data = (await response.json()) as ApiError;
        const detail = typeof data.detail === "object" ? data.detail : undefined;
        setResult({ kind: "duplicate", checkedInAt: detail?.checked_in_at ?? "Time unavailable" });
        return;
      }

      setResult({ kind: "invalid" });
    } catch {
      setResult({ kind: "invalid" });
    } finally {
      setChecking(false);
    }
  }, [token]);

  useEffect(() => {
    if (!canScan) return;
    let disposed = false;
    const scanner = new Html5Qrcode("volunteer-qr-reader", { verbose: false });
    scannerRef.current = scanner;
    setCameraError("");

    scanner.start(
      { facingMode: "environment" },
      scanConfig,
      (decodedText) => void verifyTicket(decodedText),
      () => undefined,
    ).then(() => {
      if (disposed) {
        void scanner.stop().then(() => scanner.clear()).catch(() => undefined);
        return;
      }
      setCameraReady(true);
    }).catch((error: unknown) => {
      if (!disposed) {
        setCameraError(error instanceof Error ? error.message : "Camera could not be started. Check camera permission and try again.");
      }
    });

    return () => {
      disposed = true;
      setCameraReady(false);
      scannerRef.current = null;
      if (scanner.isScanning) {
        void scanner.stop().then(() => scanner.clear()).catch(() => undefined);
      } else {
        try {
          scanner.clear();
        } catch {
          // The scanner may not have mounted its video element yet.
        }
      }
    };
  }, [canScan, verifyTicket]);

  function scanNext() {
    setResult(null);
    setCameraError("");
    scanLock.current = false;
    try {
      scannerRef.current?.resume();
    } catch {
      // A camera startup or shutdown can race with the button; the scanner effect owns recovery.
    }
  }

  if (!canScan) {
    return <main className="grid min-h-screen place-items-center bg-[#f3f5f1] px-6 text-center text-sm text-slate-500">Checking scanner access…</main>;
  }

  const bannerTone = result?.kind === "approved"
    ? "border-emerald-300 bg-emerald-500 text-white"
    : result?.kind === "duplicate"
      ? "border-amber-300 bg-amber-400 text-[#3b2a08]"
      : "border-rose-300 bg-rose-600 text-white";

  return (
    <main className="min-h-screen bg-[#f3f5f1] text-[#14251f]">
      <header className="border-b border-[#e0e5dc] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-[10px] font-black tracking-[0.2em] text-[#527340]">CAMPUS / LIVE</p>
            <h1 className="mt-1 text-lg font-semibold">Volunteer scanner</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">{user?.name}</span>
            <Link href="/dashboard" className="rounded-full border border-[#dce1d7] px-4 py-2 text-xs font-semibold hover:bg-[#f5f7f2]">Dashboard</Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 pb-12 pt-6 sm:px-6 sm:pt-10">
        <section className="mb-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#63834d]">Gate check-in</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Scan a student pass</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">Hold the QR code inside the frame. The rear camera is selected automatically.</p>
        </section>

        <section className="overflow-hidden rounded-[1.75rem] border border-[#dde2d8] bg-[#14251f] p-3 shadow-[0_16px_48px_rgba(20,37,31,0.12)] sm:p-4" aria-label="QR code camera scanner">
          <div className="relative overflow-hidden rounded-2xl bg-black">
            <div id="volunteer-qr-reader" className="qr-reader min-h-[320px] w-full sm:min-h-[390px]" />
            {!cameraReady && !cameraError && <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/75 px-8 text-center text-sm text-white/80">Opening rear camera…</div>}
            {cameraError && <div className="absolute inset-0 grid place-items-center bg-[#14251f] px-8 text-center"><div><p className="font-semibold text-white">Camera unavailable</p><p className="mt-2 text-sm leading-6 text-white/65">Allow camera access in your browser, then reload this page. Camera scanning requires HTTPS or localhost.</p><p className="mt-3 text-xs text-white/40">{cameraError}</p></div></div>}
          </div>
        </section>

        {checking && <div className="mt-5 rounded-2xl border border-[#dce1d7] bg-white px-5 py-4 text-center text-sm font-medium text-slate-600" role="status">Checking ticket…</div>}

        {result && <section className={`mt-5 w-full rounded-2xl border px-5 py-5 shadow-sm sm:px-6 ${bannerTone}`} aria-live="assertive" role="status">
          {result.kind === "approved" ? (
            <>
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/20 text-xl font-bold">✓</span><h3 className="text-xl font-bold sm:text-2xl">Entry Approved</h3></div>
              <p className="mt-4 text-base font-semibold">{result.studentName}</p>
              <p className="mt-1 text-sm opacity-90">{result.eventTitle}</p>
            </>
          ) : result.kind === "duplicate" ? (
            <>
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/10 text-xl font-bold">!</span><h3 className="text-xl font-bold sm:text-2xl">Duplicate Entry</h3></div>
              <p className="mt-3 text-sm font-medium">First scanned at</p>
              <p className="mt-1 break-all font-mono text-sm">{result.checkedInAt}</p>
            </>
          ) : (
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/20 text-xl font-bold">×</span><h3 className="text-xl font-bold sm:text-2xl">Invalid Ticket</h3></div>
          )}
          <button onClick={scanNext} disabled={!cameraReady} className="mt-5 w-full rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-[#14251f] transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-60">Scan Next</button>
        </section>}

        {!result && cameraReady && !checking && <p className="mt-5 text-center text-xs text-slate-500">Camera active · ready for the next pass</p>}
      </div>
      <style jsx global>{`
        #volunteer-qr-reader { border: 0 !important; }
        #volunteer-qr-reader video { width: 100% !important; min-height: 320px; object-fit: cover; border-radius: 1rem; }
        #volunteer-qr-reader canvas { display: none; }
      `}</style>
    </main>
  );
}
