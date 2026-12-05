"use client";

import React from "react";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { AlertTriangle, Loader2 } from "lucide-react";
import { apiFetch, messageOf } from "@/lib/api";
import type { Me } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";

/** The signed-in staff member (shared cache with the admin layout's session check). */
export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: () => apiFetch<Me>("/auth/me"), staleTime: 5 * 60 * 1000 });
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-xs text-foreground-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Renders loading / error states for a query, and the children once data is available. */
export function QueryState<T>({
  query,
  children,
}: {
  query: { data: T | undefined; isPending: boolean; error: unknown; refetch: () => unknown };
  children: (data: T) => React.ReactNode;
}) {
  if (query.isPending) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-foreground-muted" role="status">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading…
      </div>
    );
  }
  if (query.error || query.data === undefined) {
    return (
      <div role="alert" className="flex items-center justify-between gap-3 rounded-card border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
        <span className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" /> {messageOf(query.error)}
        </span>
        <Button size="sm" variant="secondary" onClick={() => query.refetch()}>Retry</Button>
      </div>
    );
  }
  return <>{children(query.data)}</>;
}

export function Notice({ kind, children }: { kind: "success" | "error"; children: React.ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`text-xs font-semibold ${kind === "error" ? "text-danger" : "text-success"}`}>
      {children}
    </p>
  );
}

/**
 * A mutation that invalidates the given queries on success and exposes a user-facing
 * success/error message, so every admin form reports what happened the same way.
 */
export function useAdminMutation<TVars, TResult = unknown>(
  fn: (vars: TVars) => Promise<TResult>,
  { invalidate = [], success }: { invalidate?: QueryKey[]; success?: string | ((r: TResult) => string) } = {}
) {
  const qc = useQueryClient();
  const [message, setMessage] = React.useState<{ kind: "success" | "error"; text: string } | null>(null);
  const mutation = useMutation({
    mutationFn: fn,
    onMutate: () => setMessage(null),
    onSuccess: async (result) => {
      await Promise.all(invalidate.map((queryKey) => qc.invalidateQueries({ queryKey })));
      if (success) setMessage({ kind: "success", text: typeof success === "function" ? success(result) : success });
    },
    onError: (err) => setMessage({ kind: "error", text: messageOf(err) }),
  });
  const notice = message ? <Notice kind={message.kind}>{message.text}</Notice> : null;
  return { ...mutation, notice, clearMessage: () => setMessage(null) };
}

export const STATUS_BADGE: Record<string, "default" | "violet" | "aqua" | "amber" | "lime" | "success" | "danger"> = {
  Pending: "amber",
  AwaitingVerification: "amber",
  Paid: "success",
  Packing: "aqua",
  Shipped: "violet",
  Delivered: "success",
  Cancelled: "danger",
  Returned: "danger",
  Published: "success",
  Draft: "default",
  Archived: "default",
  Scheduled: "aqua",
};
