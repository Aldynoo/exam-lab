"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
import { generatePassword } from "@/lib/credentials";

type Account = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: "admin" | "professor" | "student";
  professor_id: string | null;
  professor_name: string | null;
};

type TestSummary = {
  id: string;
  title: string;
  subject: string;
  access_code: string;
  task_count: number;
  submitted_count: number;
};

export default function AdminPage() {
  const router = useRouter();
  const [users, setUsers] = useState<Account[]>([]);
  const [tests, setTests] = useState<TestSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"professor" | "student">("professor");
  const [professorId, setProfessorId] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const me = await fetch("/api/auth/me");
    if (!me.ok) {
      router.replace("/");
      return;
    }
    const meData = await me.json();
    if (meData.teacher?.role !== "admin") {
      router.replace("/");
      return;
    }
    const [usersRes, testsRes] = await Promise.all([
      fetch("/api/admin/users"),
      fetch("/api/tests"),
    ]);
    const usersData = await usersRes.json();
    const testsData = await testsRes.json();
    if (!usersRes.ok) {
      setError(usersData.error || "Uporabnikov ni bilo mogoče naložiti.");
      return;
    }
    setUsers(usersData.users);
    if (testsRes.ok) setTests(testsData.tests);
  }

  useEffect(() => {
    void load();
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          email,
          password,
          role,
          professorId: role === "student" ? professorId : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Shranjevanje ni uspelo");
      setName("");
      setUsername("");
      setEmail("");
      setPassword(generatePassword());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Shranjevanje ni uspelo");
    } finally {
      setSaving(false);
    }
  }

  const professors = users.filter((user) => user.role === "professor");

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-excel-700">
            Exam Lab
          </p>
          <h1 className="text-3xl font-semibold text-slate-900">Administrator</h1>
          <p className="mt-1 text-slate-600">
            Vidiš vse teste in dodajaš profesorje ter dijake.
          </p>
        </div>
        <Button variant="outline" onClick={() => void logout()}>
          Odjava
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nov račun</CardTitle>
          <CardDescription>
            Profesor dela teste in ocenjuje. Dijak vidi samo svojega profesorja,
            predmet in trenutni test.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="name">Ime</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="username">Uporabniško ime</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.trim().toLowerCase())}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">E-pošta</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Geslo</Label>
                <button
                  type="button"
                  className="text-xs font-medium text-excel-700 hover:underline"
                  onClick={() => setPassword(generatePassword())}
                >
                  Zgeneriraj
                </button>
              </div>
              <Input
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Vloga</Label>
              <select
                id="role"
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                value={role}
                onChange={(e) => setRole(e.target.value as "professor" | "student")}
              >
                <option value="professor">Profesor</option>
                <option value="student">Dijak</option>
              </select>
            </div>
            {role === "student" && (
              <div className="space-y-2">
                <Label htmlFor="professor">Profesor</Label>
                <select
                  id="professor"
                  className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                  value={professorId}
                  onChange={(e) => setProfessorId(e.target.value)}
                  required
                >
                  <option value="">Izberi profesorja</option>
                  {professors.map((professor) => (
                    <option key={professor.id} value={professor.id}>
                      {professor.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {error && <p className="text-sm text-red-600 md:col-span-2">{error}</p>}
            <Button className="md:col-span-2" disabled={saving}>
              {saving ? "Shranjujem…" : "Dodaj račun"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Računi</h2>
        {users.map((user) => (
          <div
            key={user.id}
            className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm"
          >
            <span className="font-medium text-slate-900">{user.name}</span>
            <span className="text-slate-500">
              {roleLabel(user.role)}
              {user.username ? ` · ${user.username}` : ""}
              {user.professor_name ? ` · ${user.professor_name}` : ""}
            </span>
          </div>
        ))}
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Vsi testi</h2>
        {tests.length === 0 ? (
          <p className="text-sm text-slate-500">Še ni testov.</p>
        ) : (
          tests.map((test) => (
            <div
              key={test.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3"
            >
              <div>
                <div className="font-medium text-slate-900">{test.title}</div>
                <div className="text-sm text-slate-500">
                  {test.subject || "Brez predmeta"} · {test.submitted_count} oddanih
                </div>
              </div>
              <Button asChild variant="outline">
                <Link href={`/teacher/tests/${test.id}`}>Odpri</Link>
              </Button>
            </div>
          ))
        )}
      </section>
    </main>
  );
}

function roleLabel(role: Account["role"]) {
  if (role === "admin") return "Administrator";
  if (role === "professor") return "Profesor";
  return "Dijak";
}
