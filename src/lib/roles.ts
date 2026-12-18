export type UserRole = "admin" | "professor" | "student";

export function homeForRole(role: string | undefined): string {
  if (role === "admin") return "/admin";
  if (role === "student") return "/student";
  return "/teacher";
}
