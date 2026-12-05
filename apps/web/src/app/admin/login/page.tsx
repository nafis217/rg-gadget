"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Lock } from "lucide-react";
import { apiFetch, messageOf } from "@/lib/api";
import { isAdmin, type Me } from "@/lib/admin-api";
import { OrbitLogo } from "@/components/orbit/orbit-logo";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

interface LoginResponse {
  userId: string;
  email: string;
  fullName: string;
  roles: string[];
  requiresTwoFactor: boolean;
}

/** Only allow redirects back into the admin area (no open redirects to other sites). */
function safeNext(next: string | null): string {
  return next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<LoginResponse>("/auth/login", {
        body: { email, password, totpCode: needsCode ? totpCode : undefined },
        noRefresh: true,
      });
      if (res.requiresTwoFactor) {
        setNeedsCode(true);
        return;
      }
      const me: Me = { userId: res.userId, email: res.email, fullName: res.fullName, roles: res.roles };
      if (!isAdmin(me)) {
        await apiFetch("/auth/logout", { method: "POST", noRefresh: true });
        setError("This account does not have back-office access.");
        return;
      }
      queryClient.setQueryData(["me"], me);
      router.replace(safeNext(params.get("next")));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="w-full max-w-sm p-7">
      <div className="flex flex-col items-center text-center">
        <OrbitLogo />
        <h1 className="mt-5 flex items-center gap-2 font-heading text-xl font-bold">
          <Lock className="h-4 w-4 text-[var(--accent)]" /> Back Office Sign In
        </h1>
        <p className="mt-1 text-xs text-foreground-muted">Staff accounts only. All actions are audited.</p>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {!needsCode ? (
          <>
            <Field label="Email">
              <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password">
              <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          </>
        ) : (
          <Field label="6-digit code from your authenticator app">
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
        )}

        {error && <p role="alert" className="text-xs font-semibold text-danger">{error}</p>}

        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {needsCode ? "Verify Code" : "Sign In"}
        </Button>
        {needsCode && (
          <button type="button" className="w-full text-xs text-foreground-muted hover:underline" onClick={() => { setNeedsCode(false); setTotpCode(""); }}>
            Use a different account
          </button>
        )}
      </form>
    </Card>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
