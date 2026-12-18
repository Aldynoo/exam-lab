"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Home = {
  student: string;
  professor: string | null;
  subject: string | null;
  test: string | null;
  accessCode: string | null;
};

export default function StudentPage() {
  const router = useRouter();
  const [home, setHome] = useState<Home | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/student/home")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          router.replace("/");
          return;
        }
        setHome(data);
      })
      .catch(() => setError("Podatkov ni bilo mogoče naložiti."));
  }, [router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Pozdravljen, {home?.student || "dijak"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {error && <p className="text-red-600">{error}</p>}
          <Row label="Profesor" value={home?.professor} />
          <Row label="Predmet" value={home?.subject} />
          <Row label="Test" value={home?.test} />
          {home?.accessCode ? (
            <Button asChild className="w-full">
              <Link href={`/exam/${home.accessCode}`}>Odpri test</Link>
            </Button>
          ) : (
            <p className="text-slate-500">Trenutno ni odprtega testa.</p>
          )}
          <Button variant="outline" className="w-full" onClick={() => void logout()}>
            Odjava
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 pb-3">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-900">{value || "—"}</span>
    </div>
  );
}
