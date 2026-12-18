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

export default function TeacherLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);

  useEffect(() => {
    async function check() {
      try {
        const res = await fetch("/api/auth/setup");
        const data = await res.json();
        if (data.setupRequired === true) {
          setSetupRequired(true);
        }
      } catch {
        /* keep login form usable */
      }
    }
    void check();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.setupRequired) {
          router.push("/teacher/setup");
          return;
        }
        throw new Error(data.error || "Login failed");
      }
      router.push("/teacher");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Teacher sign in</CardTitle>
          <CardDescription>
            {setupRequired
              ? "No teacher account exists yet — create one with first-time setup."
              : "Prijavi se z uporabniškim imenom in geslom, ki sta bila poslana na e-pošto."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {setupRequired ? (
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/teacher/setup">Create teacher account</Link>
              </Button>
              <p className="text-center text-sm text-slate-500">
                <Link href="/" className="text-excel-700 hover:underline">
                  Back to home
                </Link>
              </p>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="space-y-2">
                <Label htmlFor="identifier">Uporabniško ime ali e-pošta</Label>
                <Input
                  id="identifier"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Geslo</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button className="w-full" disabled={loading}>
                {loading ? "Prijavljam…" : "Prijava"}
              </Button>
              <p className="text-center text-sm text-slate-500">
                <Link href="/" className="text-excel-700 hover:underline">
                  Back to home
                </Link>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
