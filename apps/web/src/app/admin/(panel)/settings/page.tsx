"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Save, ShieldCheck, UserPlus } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { canAccess, formatDateTime, type StaffMember, type StoreSettings } from "@/lib/admin-api";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { PageHeader, QueryState, useAdminMutation, useMe } from "@/components/admin/admin-kit";

const SETTINGS_KEY = ["admin", "settings", "store"];
const STAFF_KEY = ["admin", "staff"];

export default function AdminSettingsPage() {
  const me = useMe();
  const settings = useQuery({ queryKey: SETTINGS_KEY, queryFn: () => apiFetch<StoreSettings>("/admin/settings/store") });

  return (
    <div className="space-y-6">
      <PageHeader title="Store Settings" description="Business details shown in the footer, receipts and legal pages, plus checkout limits." />
      <QueryState query={settings}>{(s) => <StoreSettingsForm key={JSON.stringify(s)} saved={s} />}</QueryState>
      <TwoFactorCard />
      {canAccess(me.data, "staff") && <StaffSection myId={me.data?.userId} />}
    </div>
  );
}

function StoreSettingsForm({ saved }: { saved: StoreSettings }) {
  const [form, setForm] = useState(saved);
  const set = (patch: Partial<StoreSettings>) => setForm((f) => ({ ...f, ...patch }));
  const save = useAdminMutation(
    () => apiFetch("/admin/settings/store", { method: "PUT", body: form }),
    { invalidate: [SETTINGS_KEY, ["storefront-config"]], success: "Settings saved." }
  );

  return (
    <Card className="p-6">
      <form
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Registered business name">
          <Input value={form.legalName} onChange={(e) => set({ legalName: e.target.value })} required maxLength={200} />
        </Field>
        <Field label="DTI / SEC registration no.">
          <Input value={form.dtiNumber} onChange={(e) => set({ dtiNumber: e.target.value })} maxLength={100} />
        </Field>
        <Field label="Store address" className="sm:col-span-2">
          <Input value={form.storeAddress} onChange={(e) => set({ storeAddress: e.target.value })} maxLength={300} />
        </Field>
        <Field label="Support phone">
          <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={40} />
        </Field>
        <Field label="Support email">
          <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} maxLength={200} />
        </Field>
        <Field label="Cash on Delivery limit (₱)" hint="Orders above this total cannot use COD.">
          <Input type="number" min={0} value={form.codMaxPhp} onChange={(e) => set({ codMaxPhp: Number(e.target.value) })} required />
        </Field>
        <Field label="Free shipping threshold (₱)">
          <Input type="number" min={0} value={form.freeShippingThresholdPhp} onChange={(e) => set({ freeShippingThresholdPhp: Number(e.target.value) })} required />
        </Field>
        <Field label="Bank transfer instructions" hint="Shown at checkout when a customer picks Bank Transfer: bank, account name, account number." className="sm:col-span-2">
          <Textarea rows={3} value={form.bankTransferInstructions} onChange={(e) => set({ bankTransferInstructions: e.target.value })} maxLength={2000} />
        </Field>
        <Field label="Warranty terms" className="sm:col-span-2">
          <Textarea rows={4} value={form.warrantyTerms} onChange={(e) => set({ warrantyTerms: e.target.value })} maxLength={4000} />
        </Field>
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={save.isPending || JSON.stringify(form) === JSON.stringify(saved)}>
            <Save className="h-4 w-4" /> {save.isPending ? "Saving…" : "Save Settings"}
          </Button>
          {save.notice}
        </div>
      </form>
    </Card>
  );
}

function TwoFactorCard() {
  const [setup, setSetup] = useState<{ secret: string; otpAuthUri: string } | null>(null);
  const [code, setCode] = useState("");
  const start = useAdminMutation(() => apiFetch<{ secret: string; otpAuthUri: string }>("/auth/2fa/setup", { method: "POST" }));
  const confirm = useAdminMutation(() => apiFetch("/auth/2fa/confirm", { body: { code } }), {
    success: "Two-factor authentication is on. You will need a code from your app at every sign-in.",
  });

  return (
    <Card className="p-6">
      <h2 className="flex items-center gap-2 font-heading text-base font-bold">
        <ShieldCheck className="h-4 w-4 text-success" /> Two-factor authentication (your account)
      </h2>
      <p className="mt-1 text-xs text-foreground-muted">
        Recommended for every staff account. Use Google Authenticator, Microsoft Authenticator, 1Password or similar.
      </p>
      {confirm.isSuccess ? (
        <div className="mt-4">{confirm.notice}</div>
      ) : !setup ? (
        <div className="mt-4 flex items-center gap-3">
          <Button size="sm" onClick={() => start.mutate(undefined, { onSuccess: setSetup })} disabled={start.isPending}>
            Set up 2FA
          </Button>
          {start.notice}
        </div>
      ) : (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            confirm.mutate(undefined);
          }}
        >
          <p className="text-xs">
            Add this key to your authenticator app (or open the link on your phone), then enter the 6-digit code it shows.
          </p>
          <code className="block break-all rounded-input bg-surface-2 p-3 font-mono text-sm tracking-wider">{setup.secret}</code>
          <a href={setup.otpAuthUri} className="text-xs font-semibold text-violet underline">Open in authenticator app</a>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="6-digit code">
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                required
                className="w-32 font-mono"
              />
            </Field>
            <Button type="submit" size="sm" disabled={confirm.isPending || code.length !== 6}>Confirm</Button>
          </div>
          {confirm.notice}
        </form>
      )}
    </Card>
  );
}

function StaffSection({ myId }: { myId: string | undefined }) {
  const staff = useQuery({ queryKey: STAFF_KEY, queryFn: () => apiFetch<{ roles: string[]; staff: StaffMember[] }>("/admin/staff") });
  const blank = { email: "", fullName: "", password: "", role: "Support" };
  const [form, setForm] = useState(blank);
  const set = (patch: Partial<typeof blank>) => setForm((f) => ({ ...f, ...patch }));

  const create = useAdminMutation(() => apiFetch("/admin/staff", { body: form }), {
    invalidate: [STAFF_KEY],
    success: "Staff account created. Share the password privately and ask them to set up 2FA.",
  });
  const update = useAdminMutation(
    ({ id, ...body }: { id: string; isActive?: boolean; role?: string }) => apiFetch(`/admin/staff/${id}`, { method: "PATCH", body }),
    { invalidate: [STAFF_KEY], success: "Staff account updated." }
  );

  return (
    <Card className="p-6">
      <h2 className="font-heading text-base font-bold">Staff accounts</h2>
      <QueryState query={staff}>
        {({ roles, staff: members }) => (
          <>
            <ul className="mt-3 divide-y divide-border text-sm">
              {members.map((m) => {
                const self = m.id === myId;
                return (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-semibold">
                        {m.fullName} {self && <span className="text-xs text-foreground-muted">(you)</span>}
                      </p>
                      <p className="text-xs text-foreground-muted">
                        {m.email} · last sign-in {m.lastLoginAt ? formatDateTime(m.lastLoginAt) : "never"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={m.twoFactorEnabled ? "success" : "amber"}>{m.twoFactorEnabled ? "2FA on" : "No 2FA"}</Badge>
                      <Select
                        aria-label={`Role for ${m.email}`}
                        value={m.roles.find((r) => roles.includes(r)) ?? ""}
                        disabled={self || update.isPending}
                        onChange={(e) => update.mutate({ id: m.id, role: e.target.value })}
                        className="h-8 w-36 text-xs"
                      >
                        {roles.map((r) => <option key={r} value={r}>{r}</option>)}
                      </Select>
                      <label className="flex items-center gap-1.5 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={m.isActive}
                          disabled={self || update.isPending}
                          onChange={(e) => update.mutate({ id: m.id, isActive: e.target.checked })}
                        />
                        Active
                      </label>
                    </div>
                  </li>
                );
              })}
            </ul>
            {update.notice}

            <form
              className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-4"
              onSubmit={(e) => {
                e.preventDefault();
                create.mutate(undefined, { onSuccess: () => setForm(blank) });
              }}
            >
              <Field label="Full name">
                <Input value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} required maxLength={120} />
              </Field>
              <Field label="Email">
                <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} required autoComplete="off" />
              </Field>
              <Field label="Temporary password" hint="8–128 characters">
                <Input type="password" value={form.password} onChange={(e) => set({ password: e.target.value })} required minLength={8} maxLength={128} autoComplete="new-password" />
              </Field>
              <Field label="Role">
                <Select value={form.role} onChange={(e) => set({ role: e.target.value })}>
                  {roles.map((r) => <option key={r} value={r}>{r}</option>)}
                </Select>
              </Field>
              <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
                <Button type="submit" size="sm" disabled={create.isPending}><UserPlus className="h-3.5 w-3.5" /> Add Staff</Button>
                {create.notice}
              </div>
            </form>
          </>
        )}
      </QueryState>
    </Card>
  );
}
