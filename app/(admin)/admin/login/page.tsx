import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/LoginForm";
import { safeNext } from "@/lib/admin/next";

export const metadata: Metadata = { title: "تسجيل الدخول" };

/** Reads where to go afterwards (the connector's consent page sends people here first). */
async function Form({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { next } = await searchParams;
  return <LoginForm next={safeNext(next) ?? ""} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <main className="adm-login">
      <h1>لوحة تحرير ڤوم</h1>
      <Suspense fallback={<LoginForm />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
