import { AdminLoginForm } from "@/components/AdminLoginForm";
import { getServerDict } from "@/shared/i18n/server";

export async function generateMetadata() {
  const t = await getServerDict();
  return { title: t.adminAuth.title };
}

export default function AdminLoginPage() {
  return <AdminLoginForm />;
}
