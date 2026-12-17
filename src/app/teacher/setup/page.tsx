"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function TeacherSetupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loadSample, setLoadSample] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [closed, setClosed] = useState(false);
  const [viewerHint, setViewerHint] = useState("");
  const [localMode, setLocalMode] = useState(true);

  useEffect(() => {
    async function check() {
      try {
        const res = await fetch("/api/auth/setup");
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          setError(
            data?.error ||
              "Could not check setup status. Refresh the page or try again.",
          );
          setChecking(false);
          return;
        }
        setLocalMode(Boolean(data.localMode ?? !data.cursorHosted));
        if (data.viewerName) {
          setViewerHint(` (${data.viewerName})`);
        }
        if (data.setupRequired === false) {
          setClosed(true);
          setChecking(false);
          return;
        }
        if (data.setupRequired === true) {
          if (data.cursorHosted && data.signedIn === false) {
            setError(
              "Sign in to Cursor first, then open this setup page again.",
            );
          }
          setChecking(false);
          return;
        }
        setError("Unexpected setup response. Refresh and try again.");
        setChecking(false);
      } catch {
        setError("Could not reach the server to check setup status.");
        setChecking(false);
      }
    }
    void check();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name,
          password,
          loadSampleExam: loadSample,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Setup failed");
      router.push("/teacher");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Setup failed");
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <main className="mx-auto flex min-h-screen items-center justify-center text-sm text-slate-500">
        Checking setup…
      </main>
    );
  }

  if (closed) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Setup already completed</CardTitle>
            <CardDescription>
              A teacher account already exists for this app. First-time setup
              can only run once — sign in with that account instead.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button asChild className="w-full">
              <Link href="/teacher/login">Go to teacher sign in</Link>
            </Button>
            <p className="text-center text-sm text-slate-500">
              <Link href="/" className="text-excel-700 hover:underline">
                Back to home
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Create teacher account</CardTitle>
          <CardDescription>
            {localMode
              ? "Local / self-hosted setup — no Cursor subscription required. Choose your teacher email and a strong password. Setup closes after the first account."
              : `Cursor-hosted setup for the signed-in user${viewerHint}. On team apps, only a team admin can do this. Setup closes after the first account.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="name">Display name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password (min 10 characters)</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={10}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Confirm password</Label>
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={10}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={loadSample}
                onChange={(e) => setLoadSample(e.target.checked)}
              />
              Create a sample multi-mode exam and roster
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button className="w-full" disabled={loading}>
              {loading ? "Creating…" : "Create account"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-500">
            <Link href="/" className="text-excel-700 hover:underline">
              Back to home
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
