"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

type EventRow = {
  id: string;
  title: string;
  description: string;
  date: string;
  venue: string;
  capacity: number;
  registration_count: number;
  checked_in_count: number;
};

export default function AdminPage() {
  const router = useRouter();
  const { token, role, user, hydrated, logout } = useAuth();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!hydrated) return;
    if (!token || role !== "admin") router.replace("/login");
  }, [hydrated, token, role, router]);

  const refreshEvents = useCallback(async (manual = false) => {
    if (!token) return;
    if (manual) setRefreshing(true);
    try {
      const response = await fetch(`${API_URL}/api/events`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to load events. Please try again.");
      setEvents((await response.json()) as EventRow[]);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load events.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    if (!hydrated || !token || role !== "admin") return;
    void refreshEvents();
    const timer = window.setInterval(() => void refreshEvents(), 5000);
    return () => window.clearInterval(timer);
  }, [hydrated, token, role, refreshEvents]);

  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setSaving(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const dateValue = String(form.get("date") ?? "");
    const body = {
      title: String(form.get("title") ?? "").trim(),
      description: String(form.get("description") ?? "").trim(),
      date: new Date(dateValue).toISOString(),
      venue: String(form.get("venue") ?? "").trim(),
      capacity: Number(form.get("capacity")),
    };
    try {
      const response = await fetch(`${API_URL}/api/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.detail ?? "Could not create the event.");
      }
      setModalOpen(false);
      setNotice("Event created. It’s now on the upcoming events list.");
      await refreshEvents();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the event.");
    } finally {
      setSaving(false);
    }
  }

  async function exportAttendance(item: EventRow) {
    if (!token) return;
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/events/${item.id}/attendance/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("CSV export failed. Please try again.");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `attendance-${item.id}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "CSV export failed.");
    }
  }

  if (!hydrated || !token || role !== "admin") {
    return <main className="grid min-h-screen place-items-center bg-[#f3f5f1] px-6 text-sm text-slate-500">Checking admin access…</main>;
  }

  const totalRegistered = events.reduce((sum, item) => sum + item.registration_count, 0);
  const totalCheckedIn = events.reduce((sum, item) => sum + item.checked_in_count, 0);

  return (
    <main className="min-h-screen bg-[#f3f5f1] text-[#14251f]">
      <header className="border-b border-[#e0e5dc] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/admin" className="text-xs font-black tracking-[0.2em] text-[#355b3b]">CAMPUS / LIVE <span className="ml-2 rounded bg-[#e8f3d5] px-2 py-1 text-[9px] tracking-widest text-[#527340]">ADMIN</span></Link>
          <div className="flex items-center gap-3 sm:gap-5">
            <Link href="/scanner" className="hidden text-sm font-medium text-slate-600 hover:text-[#355b3b] sm:inline">Open scanner</Link>
            <span className="hidden text-sm text-slate-500 md:inline">{user?.name}</span>
            <button onClick={() => { logout(); router.replace("/login"); }} className="rounded-full border border-[#dce1d7] px-4 py-2 text-xs font-semibold hover:bg-[#f5f7f2]">Sign out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12">
        <section className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#63834d]">Event operations</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Good morning, {user?.name.split(" ")[0]}</h1><p className="mt-2 text-sm text-slate-500">A live view of registrations and the door.</p></div>
          <button onClick={() => { setError(""); setModalOpen(true); }} className="rounded-xl bg-[#14251f] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#284437]">＋ Create event</button>
        </section>

        {(error || notice) && <div className={`mt-6 rounded-xl px-4 py-3 text-sm ${error ? "bg-rose-50 text-rose-700" : "bg-[#e8f3d5] text-[#35522d]"}`} role={error ? "alert" : "status"}>{error || notice}</div>}

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <SummaryCard label="Upcoming events" value={events.length.toString()} icon="✳" />
          <SummaryCard label="Total registered" value={totalRegistered.toLocaleString()} icon="◉" />
          <SummaryCard label="Checked in" value={totalCheckedIn.toLocaleString()} icon="✓" accent />
        </section>

        <section className="mt-9 overflow-hidden rounded-3xl border border-[#e0e5dc] bg-white shadow-[0_8px_32px_rgba(20,37,31,0.04)]">
          <div className="flex flex-col gap-3 border-b border-[#edf0eb] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <div><h2 className="text-lg font-semibold">Event overview</h2><p className="mt-1 text-xs text-slate-500">Check-ins refresh automatically every 5 seconds.</p></div>
            <button onClick={() => void refreshEvents(true)} disabled={refreshing} className="self-start rounded-lg border border-[#dce1d7] px-4 py-2 text-xs font-semibold text-[#35463b] hover:bg-[#f5f7f2] disabled:opacity-50 sm:self-auto">{refreshing ? "Refreshing…" : "↻ Refresh"}</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead><tr className="bg-[#fafbf8] text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500"><th className="px-6 py-4">Event title</th><th className="px-5 py-4">Date</th><th className="px-5 py-4">Registered</th><th className="px-5 py-4">Checked in</th><th className="px-5 py-4">Attendance</th><th className="px-5 py-4">Export</th></tr></thead>
              <tbody className="divide-y divide-[#edf0eb]">
                {loading ? <tr><td colSpan={6} className="px-6 py-14 text-center text-sm text-slate-500">Loading event overview…</td></tr> : events.length === 0 ? <tr><td colSpan={6} className="px-6 py-14 text-center"><p className="font-medium">No upcoming events yet</p><p className="mt-1 text-sm text-slate-500">Create your first event to start registration.</p></td></tr> : events.map((item) => {
                  const progress = item.registration_count === 0 ? 0 : Math.round((item.checked_in_count / item.registration_count) * 100);
                  return <tr key={item.id} className="transition hover:bg-[#fbfcf9]">
                    <td className="px-6 py-5"><p className="max-w-[15rem] truncate text-sm font-semibold text-[#203328]">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.venue}</p></td>
                    <td className="whitespace-nowrap px-5 py-5 text-sm text-slate-600">{formatDate(item.date)}</td>
                    <td className="px-5 py-5 text-sm font-medium">{item.registration_count}<span className="text-slate-400"> / {item.capacity}</span></td>
                    <td className="px-5 py-5 text-sm font-semibold">{item.checked_in_count}<span className="text-slate-400"> / {item.registration_count}</span></td>
                    <td className="min-w-44 px-5 py-5"><div className="flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#e9eee5]"><div className="h-full rounded-full bg-[#7eaa54] transition-all duration-500" style={{ width: `${progress}%` }} /></div><span className="w-9 text-right text-xs font-semibold text-slate-600">{progress}%</span></div></td>
                    <td className="px-5 py-5"><button onClick={() => void exportAttendance(item)} className="whitespace-nowrap rounded-lg border border-[#dce1d7] px-3 py-2 text-xs font-semibold text-[#35463b] hover:bg-[#eff5e6]">↓ Export CSV</button></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
          <footer className="flex items-center justify-between border-t border-[#edf0eb] px-5 py-3 text-[11px] text-slate-400 sm:px-7"><span>Showing upcoming events</span><span>Live updates · 5 sec</span></footer>
        </section>
      </div>

      {modalOpen && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#101a16]/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="create-event-heading" className="my-auto w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
          <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#63834d]">Make it happen</p><h2 id="create-event-heading" className="mt-2 text-2xl font-semibold">Create an event</h2><p className="mt-1 text-sm text-slate-500">Add the details and open registration to campus.</p></div><button onClick={() => setModalOpen(false)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xl text-slate-600">×</button></div>
          <form onSubmit={createEvent} className="mt-7 space-y-4">
            <label className="block text-sm font-medium">Event title<input name="title" required maxLength={200} className={inputClass} placeholder="e.g. Spring Courtyard Concert" /></label>
            <label className="block text-sm font-medium">Description<textarea name="description" required rows={3} className={`${inputClass} resize-y`} placeholder="What should students know?" /></label>
            <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Date and time<input name="date" type="datetime-local" required min={toLocalInputValue(new Date())} className={inputClass} /></label><label className="block text-sm font-medium">Venue<input name="venue" required maxLength={200} className={inputClass} placeholder="Student Union Hall" /></label></div>
            <label className="block text-sm font-medium">Capacity<input name="capacity" type="number" required min={1} step={1} className={inputClass} placeholder="150" /></label>
            {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-[#dce1d7] px-5 py-3 text-sm font-semibold hover:bg-[#f5f7f2]">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[#14251f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#284437] disabled:opacity-60">{saving ? "Creating…" : "Create event"}</button></div>
          </form>
        </section>
      </div>}
    </main>
  );
}

function SummaryCard({ label, value, icon, accent = false }: { label: string; value: string; icon: string; accent?: boolean }) {
  return <article className="flex items-center justify-between rounded-2xl border border-[#e0e5dc] bg-white p-5"><div><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p></div><span className={`grid h-11 w-11 place-items-center rounded-xl text-lg ${accent ? "bg-[#e8f3d5] text-[#527340]" : "bg-[#f0f2ec] text-[#49604e]"}`}>{icon}</span></article>;
}

const inputClass = "mt-2 w-full rounded-xl border border-[#dce1d7] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#63834d] focus:ring-4 focus:ring-[#63834d]/10";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function toLocalInputValue(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
