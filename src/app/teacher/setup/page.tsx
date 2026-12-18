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
import {
  generatePassword,
  PROFESSOR_NAME,
  usernameFromName,
} from "@/lib/credentials";

export default function TeacherSetupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState(PROFESSOR_NAME);
  const [username, setUsername] = useState(usernameFromName(PROFESSOR_NAME));
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [emailedTo, setEmailedTo] = useState<string | null>(null);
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

  useEffect(() => {
    const next = generatePassword();
    setPassword(next);
    setConfirm(next);
  }, []);

  function regenerateCredentials() {
    setUsername(usernameFromName(name));
    const next = generatePassword();
    setPassword(next);
    setConfirm(next);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Gesli se ne ujemata.");
      return;
    }
    if (password.length < 10) {
      setError("Geslo mora imeti vsaj 10 znakov.");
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
          username,
          password,
          loadSampleExam: loadSample,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Setup failed");
      setEmailedTo(data.emailedTo || email);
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

  if (emailedTo) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Registracija uspešna</CardTitle>
            <CardDescription>
              Profesorski račun za {name} je ustvarjen. Uporabniško ime in geslo
              sta poslana na {emailedTo}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              className="w-full"
              onClick={() => {
                router.push("/teacher");
                router.refresh();
              }}
            >
              Odpri nadzorno ploščo
            </Button>
          </CardContent>
        </Card>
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
          <CardTitle>Profesorski račun</CardTitle>
          <CardDescription>
            {localMode
              ? `Za ${PROFESSOR_NAME} sta pripravljena uporabniško ime in geslo. Lahko ju spremeniš, preden potrdiš. Na e-pošto, ki jo vpišeš, pošljemo potrditev, da je registracija uspela, skupaj s tema podatkom.`
              : `Cursor-hosted setup for the signed-in user${viewerHint}. A username and password are generated and can be edited. They are emailed to the address entered here. Setup closes after the first account.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="name">Ime</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="username">Uporabniško ime</Label>
                <button
                  type="button"
                  className="text-xs font-medium text-excel-700 hover:underline"
                  onClick={regenerateCredentials}
                >
                  Znova zgeneriraj
                </button>
              </div>
              <Input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.trim().toLowerCase())}
                required
                minLength={3}
                maxLength={32}
                pattern="[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])?"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">E-pošta za potrditev</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="profesor@sola.si"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Geslo (vsaj 10 znakov)</Label>
              <Input
                id="password"
                type="text"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={10}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Ponovi geslo</Label>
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
              Ustvari vzorčni izpit in seznam študentov
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button className="w-full" disabled={loading}>
              {loading ? "Registriram…" : "Registriraj in pošlji na e-pošto"}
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
