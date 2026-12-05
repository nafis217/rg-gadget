"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { formatDateTime, type CustomerRequests } from "@/lib/admin-api";
import { formatPhp } from "@/lib/currency";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryState, useAdminMutation } from "@/components/admin/admin-kit";

const REQUESTS_KEY = ["admin", "requests"];
type RequestType = "trade-in" | "warranty" | "privacy";

function useSetStatus() {
  return useAdminMutation(
    ({ type, id, status, estimatedPhp }: { type: RequestType; id: string; status: string; estimatedPhp?: number }) =>
      apiFetch(`/admin/requests/${type}/${id}`, { method: "PATCH", body: { status, estimatedPhp: estimatedPhp ?? null } }),
    { invalidate: [REQUESTS_KEY], success: "Status updated." }
  );
}

export default function AdminRequestsPage() {
  const requests = useQuery({ queryKey: REQUESTS_KEY, queryFn: () => apiFetch<CustomerRequests>("/admin/requests") });
  const setStatus = useSetStatus();

  return (
    <div className="space-y-6">
      <PageHeader title="Customer Requests" description="Trade-ins, warranty claims, data-privacy requests (RA 10173) and back-in-stock sign-ups." />
      {setStatus.notice}
      <QueryState query={requests}>
        {(r) => (
          <>
            <Section title="Trade-in requests" count={r.tradeIns.length}>
              {r.tradeIns.map((t) => (
                <Row key={t.id} createdAt={t.createdAt}
                  main={<><b>{t.deviceModel}</b> — {t.customerName}</>}
                  detail={<>{t.customerEmail} · {t.customerMobile}<br />{t.conditionNotes}{t.estimatedPhp ? <><br />Quoted: {formatPhp(t.estimatedPhp)}</> : null}</>}
                  controls={<TradeInControls id={t.id} status={t.status} statuses={r.statuses["trade-in"]} estimatedPhp={t.estimatedPhp} setStatus={setStatus} />}
                />
              ))}
            </Section>

            <Section title="Warranty claims" count={r.warrantyClaims.length}>
              {r.warrantyClaims.map((w) => (
                <Row key={w.id} createdAt={w.createdAt}
                  main={<><b>{w.orderNumber}</b>{w.serialOrImei && <> · S/N {w.serialOrImei}</>}</>}
                  detail={<>{w.customerEmail} · {w.customerMobile}<br />{w.issueSummary}</>}
                  controls={<StatusSelect value={w.status} statuses={r.statuses.warranty} disabled={setStatus.isPending}
                    onChange={(status) => setStatus.mutate({ type: "warranty", id: w.id, status })} />}
                />
              ))}
            </Section>

            <Section title="Data privacy requests" count={r.privacyRequests.length}>
              {r.privacyRequests.map((p) => (
                <Row key={p.id} createdAt={p.createdAt}
                  main={<><b>{p.requestType}</b> — {p.email}</>}
                  detail={p.notes}
                  controls={<StatusSelect value={p.status} statuses={r.statuses.privacy} disabled={setStatus.isPending}
                    onChange={(status) => setStatus.mutate({ type: "privacy", id: p.id, status })} />}
                />
              ))}
            </Section>

            <Section title="Back-in-stock sign-ups (not yet notified)" count={r.backInStock.length}>
              {r.backInStock.map((b) => (
                <Row key={b.id} createdAt={b.createdAt} main={<><b>{b.product}</b> <span className="font-mono text-xs">{b.sku}</span></>} detail={b.email} />
              ))}
            </Section>
          </>
        )}
      </QueryState>
    </div>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="font-heading text-base font-bold">{title} <span className="text-sm font-normal text-foreground-muted">({count})</span></h2>
      {count === 0 ? <p className="mt-2 text-xs text-foreground-muted">Nothing here yet.</p> : <ul className="mt-2 divide-y divide-border text-sm">{children}</ul>}
    </Card>
  );
}

function Row({ main, detail, controls, createdAt }: { main: React.ReactNode; detail?: React.ReactNode; controls?: React.ReactNode; createdAt: string }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p>{main}</p>
        {detail && <p className="mt-0.5 whitespace-pre-line break-words text-xs text-foreground-muted">{detail}</p>}
        <p className="mt-0.5 text-[11px] text-foreground-muted">{formatDateTime(createdAt)}</p>
      </div>
      {controls}
    </li>
  );
}

function StatusSelect({ value, statuses, disabled, onChange }: { value: string; statuses: string[]; disabled: boolean; onChange: (s: string) => void }) {
  return (
    <Select aria-label="Status" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="h-8 w-40 text-xs">
      {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
    </Select>
  );
}

function TradeInControls({ id, status, statuses, estimatedPhp, setStatus }: {
  id: string; status: string; statuses: string[]; estimatedPhp: number | null; setStatus: ReturnType<typeof useSetStatus>;
}) {
  const [quote, setQuote] = useState(estimatedPhp ? String(estimatedPhp) : "");
  return (
    <div className="flex items-center gap-2">
      <Input aria-label="Quote (₱)" type="number" min={1} placeholder="Quote ₱" value={quote} onChange={(e) => setQuote(e.target.value)} className="h-8 w-28 text-xs" />
      <Button size="sm" variant="secondary" disabled={!quote || setStatus.isPending}
        onClick={() => setStatus.mutate({ type: "trade-in", id, status: status === "Submitted" ? "Quoted" : status, estimatedPhp: Number(quote) })}>
        Save quote
      </Button>
      <StatusSelect value={status} statuses={statuses} disabled={setStatus.isPending}
        onChange={(s) => setStatus.mutate({ type: "trade-in", id, status: s, estimatedPhp: quote ? Number(quote) : undefined })} />
    </div>
  );
}
