import { NextResponse } from "next/server";
import { getTeacherSession } from "@/lib/auth";

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ teacher: null }, { status: 401 });
  }
  return NextResponse.json({ teacher });
}
