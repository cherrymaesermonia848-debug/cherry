import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";

export default async function MainAdminManagementLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const admin = await getAdminSession();
  if (!admin) redirect("/auth/sign-in");
  if (admin.role !== "MAIN_ADMIN") redirect("/admin");
  return children;
}
