"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";
import { useAuth } from "@/contexts/auth-context";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

type EventItem = {
  id: string;
  title: string;
  description: string;
  date: string;
  venue: string;
  capacity: number;
  registration_count: number;
};

type Ticket = {
  ticket_id: string;
  checked_in: boolean;
  checked_in_at: string | null;
  event: Pick<EventItem, "id" | "title" | "date" | "venue">;
};

export default function DashboardPage() {
  const router = useRouter();
  const { token, user, role, hydrated, logout } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyEvent, setBusyEvent] = useState<string | null>(null);
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    const [eventsResponse, ticketsResponse] = await Promise.all([
      fetch(`${API_URL}/api/events`, { cache: "no-store" }),
      fetch(`${API_URL}/api/my-tickets`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
    ]);
    if (!eventsResponse.ok) throw new Error("Could not load campus events.");
    if (!ticketsResponse.ok) throw new Error("Could not load your tickets. Please sign in again.");
    const eventData = (await eventsResponse.json()) as EventItem[];
    const ticketData = (await ticketsResponse.json()) as Ticket[];
    setEvents(eventData);
    setTickets(ticketData);
  }, [token]);

  useEffect(() => {
    if (!hydrated) return;
    if (!token || role !== "student") {
      router.replace("/login");
      return;
    }
    loadDashboard().catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Unable to load dashboard."));
  }, [hydrated, token, role, router, loadDashboard]);

  async function registerForEvent(event: EventItem) {
    if (!token) return;
    setBusyEvent(event.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/api/events/${event.id}/register`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail ?? "Registration failed.");
      }
      const result = (await response.json()) as { ticket_id: string };
      setMessage(`You're in! Ticket ${result.ticket_id.slice(0, 8)}… is ready below.`);
      await loadDashboard();
      document.getElementById("my-tickets")?.scrollIntoView({ behavior: "smooth" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Registration failed.");
    } finally {
      setBusyEvent(null);
    }
  }

  function downloadTicket(ticketId: string) {
    const canvas = document.getElementById(`ticket-qr-${ticketId}`) as HTMLCanvasElement | null;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `campus-ticket-${ticketId}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  if (!hydrated || !token || role !== "student") {
    return <main className="grid min-h-screen place-items-center bg-[#f5f3ee] text-sm text-slate-500">Loading your campus…</main>;
  }

  const ticketIds = new Set(tickets.map((ticket) => ticket.event.id));
  return (
    <main className="min-h-screen bg-[#f5f3ee] text-[#14251f]">
      <header className="border-b border-[#dfe1d8] bg-[#f5f3ee]/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
          <Link href="/dashboard" className="text-xs font-black tracking-[0.2em] text-[#355b3b]">CAMPUS / LIVE</Link>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-600 sm:inline">Hey, {user?.name.split(" ")[0]}</span>
            <button onClick={() => { logout(); router.replace("/login"); }} className="rounded-full border border-[#cdd1c5] px-4 py-2 text-xs font-semibold hover:bg-white">Sign out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <section className="relative overflow-hidden rounded-[2rem] bg-[#14251f] px-7 py-10 text-white sm:px-12 sm:py-14">
          <div className="relative z-10 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#c6f36b]">Your campus, in motion</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Good things happen<br className="hidden sm:block" /> when you show up.</h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-white/65">Find your next favorite thing, save a seat, and keep your entry pass close.</p>
          </div>
          <div className="absolute -right-20 -top-48 h-[28rem] w-[28rem] rounded-full border border-white/10" />
          <div className="absolute -right-2 -top-32 h-[20rem] w-[20rem] rounded-full border border-white/10" />
          <div className="absolute bottom-0 right-16 h-24 w-24 rounded-t-full bg-[#c6f36b] opacity-90" />
        </section>

        {(error || message) && <div className={`mt-6 rounded-xl px-5 py-4 text-sm ${error ? "bg-red-50 text-red-700" : "bg-[#e8f3d5] text-[#35522d]"}`} role={error ? "alert" : "status"}>{error || message}</div>}

        <section className="mt-14" aria-labelledby="events-heading">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#63834d]">Find your thing</p><h2 id="events-heading" className="mt-2 text-3xl font-semibold tracking-tight">Coming up on campus</h2></div>
            <span className="pb-1 text-sm text-slate-500">{events.length} {events.length === 1 ? "event" : "events"}</span>
          </div>
          {events.length === 0 ? <EmptyState title="A little quiet for now" body="New campus events will show up here soon." /> : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {events.map((event, index) => {
                const remaining = Math.max(event.capacity - event.registration_count, 0);
                const registered = ticketIds.has(event.id);
                return (
                  <article key={event.id} className="flex min-h-[21rem] flex-col rounded-3xl border border-[#e0e1d8] bg-white p-6 shadow-[0_4px_24px_rgba(20,37,31,0.035)]">
                    <div className="flex items-center justify-between">
                      <span className={`grid h-11 w-11 place-items-center rounded-2xl text-lg font-semibold ${index % 3 === 0 ? "bg-[#e8f3d5] text-[#416b37]" : index % 3 === 1 ? "bg-[#fae8d7] text-[#935d32]" : "bg-[#e6eafa] text-[#4f5c91]"}`}>{event.title.slice(0, 1).toUpperCase()}</span>
                      <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${remaining ? "bg-[#eff5e6] text-[#527340]" : "bg-slate-100 text-slate-500"}`}>{remaining ? `${remaining} seats left` : "Full"}</span>
                    </div>
                    <h3 className="mt-5 text-xl font-semibold tracking-tight">{event.title}</h3>
                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">{event.description}</p>
                    <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-500">
                      <p>{formatDate(event.date)}</p><p>{event.venue}</p>
                    </div>
                    <button disabled={registered || remaining === 0 || busyEvent === event.id} onClick={() => registerForEvent(event)} className="mt-5 rounded-xl bg-[#14251f] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#284437] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">
                      {registered ? "You're registered" : remaining === 0 ? "Event full" : busyEvent === event.id ? "Saving your seat…" : "Save my seat"}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section id="my-tickets" className="mt-16 scroll-mt-8" aria-labelledby="tickets-heading">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#63834d]">Ready when you are</p><h2 id="tickets-heading" className="mt-2 text-3xl font-semibold tracking-tight">My tickets</h2></div>
            <span className="pb-1 text-sm text-slate-500">{tickets.length} saved</span>
          </div>
          {tickets.length === 0 ? <EmptyState title="Your passes will live here" body="Save a seat at an event and your QR entry pass will appear here." /> : (
            <div className="grid gap-5 lg:grid-cols-2">
              {tickets.map((ticket) => <TicketPass key={ticket.ticket_id} ticket={ticket} onEnlarge={() => setActiveTicket(ticket)} onDownload={() => downloadTicket(ticket.ticket_id)} />)}
            </div>
          )}
        </section>
      </div>

      {activeTicket && <div className="fixed inset-0 z-50 grid place-items-center bg-[#101a16]/75 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Enlarged event QR ticket" onClick={() => setActiveTicket(null)}>
        <div className="relative w-full max-w-md rounded-[2rem] bg-white p-8 text-center" onClick={(event) => event.stopPropagation()}>
          <button aria-label="Close enlarged ticket" onClick={() => setActiveTicket(null)} className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-lg">×</button>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#63834d]">Gate entry pass</p>
          <h3 className="mt-2 text-2xl font-semibold">{activeTicket.event.title}</h3>
          <p className="mt-1 text-sm text-slate-500">{formatDate(activeTicket.event.date)} · {activeTicket.event.venue}</p>
          <div className="mx-auto mt-7 w-fit rounded-3xl border border-slate-100 bg-white p-4"><QRCodeCanvas value={activeTicket.ticket_id} size={320} includeMargin /></div>
          <p className="mt-5 break-all font-mono text-xs text-slate-400">{activeTicket.ticket_id}</p>
          <button onClick={() => downloadTicket(activeTicket.ticket_id)} className="mt-5 rounded-xl bg-[#14251f] px-5 py-3 text-sm font-semibold text-white">Download QR pass</button>
        </div>
      </div>}
    </main>
  );
}

function TicketPass({ ticket, onEnlarge, onDownload }: { ticket: Ticket; onEnlarge: () => void; onDownload: () => void }) {
  return (
    <article className="relative grid overflow-hidden rounded-3xl border border-[#e0e1d8] bg-white sm:grid-cols-[1fr_auto]">
      <div className="flex flex-col p-6 sm:p-7">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#63834d]"><span className={`h-2 w-2 rounded-full ${ticket.checked_in ? "bg-slate-400" : "bg-[#86b65a]"}`} />{ticket.checked_in ? "Checked in" : "Entry pass"}</div>
        <h3 className="mt-4 text-xl font-semibold">{ticket.event.title}</h3>
        <div className="mt-2 space-y-1 text-sm text-slate-500"><p>{formatDate(ticket.event.date)}</p><p>{ticket.event.venue}</p></div>
        <div className="mt-auto pt-7"><p className="text-[10px] font-bold uppercase tracking-[0.17em] text-slate-400">Ticket ID</p><p className="mt-1 break-all font-mono text-xs text-slate-600">{ticket.ticket_id}</p>
          {ticket.checked_in_at && <p className="mt-2 text-xs text-slate-500">Scanned {formatDate(ticket.checked_in_at)}</p>}
          <div className="mt-4 flex gap-2"><button onClick={onEnlarge} className="rounded-lg bg-[#14251f] px-3 py-2 text-xs font-semibold text-white hover:bg-[#284437]">Enlarge QR</button><button onClick={onDownload} className="rounded-lg border border-[#dfe1d8] px-3 py-2 text-xs font-semibold text-[#26372e] hover:bg-[#f5f3ee]">Download</button></div>
        </div>
      </div>
      <div className="relative grid place-items-center border-t border-dashed border-[#dfe1d8] bg-[#fbfbf8] p-5 sm:border-l sm:border-t-0"><div className="absolute -left-3 top-0 hidden h-6 w-6 -translate-y-1/2 rounded-full border border-[#e0e1d8] bg-[#f5f3ee] sm:block" /><QRCodeCanvas id={`ticket-qr-${ticket.ticket_id}`} value={ticket.ticket_id} size={128} includeMargin /></div>
    </article>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return <div className="rounded-3xl border border-dashed border-[#ccd1c5] bg-white/60 px-6 py-12 text-center"><p className="font-semibold">{title}</p><p className="mt-2 text-sm text-slate-500">{body}</p></div>;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
