"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, LogOut, ShieldCheck } from "lucide-react";
import { apiFetch, ApiError, messageOf } from "@/lib/api";
import { formatPhp } from "@/lib/currency";
import { isAdmin, type Me } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AccountOrder {
  orderNumber: string;
  status: string;
  totalPhp: number;
  createdAt: string;
  items: { productName: string; variantTitle: string; quantity: number }[];
}

export default function AccountPage() {
  const me = useQuery({
    queryKey: ["account-me"],
    queryFn: async () => {
      try {
        return await apiFetch<Me>("/auth/me");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null; // signed out
        throw err;
      }
    },
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Your Account</h1>
      <p className="mt-1 text-sm text-foreground-muted">Order history and your Data Privacy Act of 2012 rights.</p>

      {me.isPending ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-foreground-muted" role="status"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
      ) : me.error ? (
        <p role="alert" className="mt-6 text-sm text-danger">{messageOf(me.error)}</p>
      ) : me.data ? (
        <SignedIn me={me.data} />
      ) : (
        <AuthForms />
      )}

      <PrivacyRequestCard defaultEmail={me.data?.email ?? ""} />
    </div>
  );
}

function SignedIn({ me }: { me: Me }) {
  const qc = useQueryClient();
  const orders = useQuery({ queryKey: ["account-orders"], queryFn: () => apiFetch<AccountOrder[]>("/account/orders") });
  const logout = useMutation({
    mutationFn: () => apiFetch("/auth/logout", { method: "POST", noRefresh: true }),
    onSettled: () => {
      qc.setQueryData(["account-me"], null);
      qc.removeQueries({ queryKey: ["account-orders"] });
    },
  });

  return (
    <Card className="mt-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-heading text-lg font-bold">Hi, {me.fullName}</p>
          <p className="text-xs text-foreground-muted">{me.email}</p>
        </div>
        <div className="flex gap-2">
          {isAdmin(me) && <Link href="/admin"><Button size="sm" variant="secondary">Back Office</Button></Link>}
          <Button size="sm" variant="secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </Button>
        </div>
      </div>

      <h2 className="mt-6 font-heading text-base font-bold">Your orders</h2>
      {orders.isPending ? (
        <p className="mt-2 text-xs text-foreground-muted">Loading orders…</p>
      ) : orders.error ? (
        <p role="alert" className="mt-2 text-xs text-danger">{messageOf(orders.error)}</p>
      ) : orders.data.length === 0 ? (
        <p className="mt-2 text-xs text-foreground-muted">
          No orders yet. Orders placed as a guest can be found with <Link href="/orders/track" className="underline">order tracking</Link>.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border text-sm">
          {orders.data.map((o) => (
            <li key={o.orderNumber} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <Link href={`/orders/track?order=${encodeURIComponent(o.orderNumber)}`} className="font-mono font-bold hover:underline">{o.orderNumber}</Link>
                <p className="text-xs text-foreground-muted">
                  {new Date(o.createdAt).toLocaleDateString("en-PH", { timeZone: "Asia/Manila" })} · {o.items.map((i) => `${i.productName} × ${i.quantity}`).join(", ")}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="tabular-price font-semibold">{formatPhp(o.totalPhp)}</span>
                <Badge variant={o.status === "Delivered" ? "success" : o.status === "Cancelled" ? "danger" : "violet"}>{o.status}</Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function AuthForms() {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ email: "", password: "", fullName: "", totpCode: "" });
  const [needsTotp, setNeedsTotp] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const submit = useMutation({
    mutationFn: () =>
      mode === "login"
        ? apiFetch<{ requiresTwoFactor: boolean }>("/auth/login", {
            body: { email: form.email, password: form.password, totpCode: needsTotp ? form.totpCode : null },
            noRefresh: true,
          })
        : apiFetch<{ requiresTwoFactor: boolean }>("/auth/register", {
            body: { email: form.email, password: form.password, fullName: form.fullName },
            noRefresh: true,
          }),
    onSuccess: (res) => {
      if (res.requiresTwoFactor) {
        setNeedsTotp(true);
        return;
      }
      qc.invalidateQueries({ queryKey: ["account-me"] });
    },
  });

  return (
    <Card className="mt-6 p-6">
      <div className="flex gap-2" role="tablist">
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => { setMode(m); setNeedsTotp(false); submit.reset(); }}
            className={`rounded-pill px-4 py-1.5 text-sm font-semibold ${mode === m ? "bg-[var(--accent)] text-white" : "text-foreground-muted"}`}
          >
            {m === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <form
        className="mt-4 grid grid-cols-1 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit.mutate();
        }}
      >
        {mode === "register" && (
          <Field label="Full name">
            <Input required autoComplete="name" maxLength={120} value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} />
          </Field>
        )}
        <Field label="Email">
          <Input required type="email" autoComplete="email" value={form.email} onChange={(e) => set({ email: e.target.value })} disabled={needsTotp} />
        </Field>
        <Field label="Password" hint={mode === "register" ? "At least 8 characters." : undefined}>
          <Input
            required
            type="password"
            minLength={mode === "register" ? 8 : undefined}
            maxLength={128}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={form.password}
            onChange={(e) => set({ password: e.target.value })}
            disabled={needsTotp}
          />
        </Field>
        {needsTotp && (
          <Field label="6-digit code from your authenticator app">
            <Input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={form.totpCode} onChange={(e) => set({ totpCode: e.target.value.replace(/\D/g, "") })} autoFocus />
          </Field>
        )}
        {submit.error && <p role="alert" className="text-xs font-semibold text-danger">{messageOf(submit.error)}</p>}
        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "login" ? "Sign in" : "Create account"}
        </Button>
      </form>
    </Card>
  );
}

function PrivacyRequestCard({ defaultEmail }: { defaultEmail: string }) {
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const email = emailInput ?? defaultEmail;
  const [requestType, setRequestType] = useState("Export");
  const [notes, setNotes] = useState("");
  const submit = useMutation({
    mutationFn: () => apiFetch("/privacy/requests", { body: { email: email.trim(), requestType, notes: notes.trim() || null } }),
  });

  return (
    <Card className="mt-6 p-6">
      <div className="flex items-center gap-2 font-heading text-lg font-bold">
        <ShieldCheck className="h-5 w-5 text-[var(--accent)]" />
        Data Privacy Request (RA 10173)
      </div>
      <p className="mt-1 text-xs text-foreground-muted">
        You may request a copy of your personal data, its deletion, or withdraw consent to marketing. We reply by email after verifying it’s you.
      </p>
      {submit.isSuccess ? (
        <p role="status" className="mt-4 text-sm font-semibold text-success">
          Request received. We’ll contact you at {email} to verify your identity.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit.mutate();
          }}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <Field label="Email">
            <Input type="email" required value={email} onChange={(e) => setEmailInput(e.target.value)} />
          </Field>
          <Field label="Request">
            <Select value={requestType} onChange={(e) => setRequestType(e.target.value)}>
              <option value="Export">Send me a copy of my data</option>
              <option value="Deletion">Delete my data</option>
              <option value="ConsentWithdraw">Withdraw marketing consent</option>
            </Select>
          </Field>
          <Field label="Notes (optional)" className="sm:col-span-2">
            <Input maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          {submit.error && <p role="alert" className="text-xs font-semibold text-danger sm:col-span-2">{messageOf(submit.error)}</p>}
          <Button type="submit" disabled={submit.isPending} className="sm:col-span-2">Submit Request</Button>
        </form>
      )}
    </Card>
  );
}
