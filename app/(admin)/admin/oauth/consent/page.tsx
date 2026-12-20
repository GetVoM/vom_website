import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/path";
import { isTrustedRedirect } from "@/lib/mcp/redirects";
import { decideConnector } from "../../actions";

export const metadata: Metadata = { title: "ربط ڤوم بتطبيق خارجي" };

/**
 * Where Supabase's OAuth server sends an admin to approve a connector (claude.ai
 * managing the site's content). Supabase's dashboard setting "authorization
 * path" points here: /<admin>/oauth/consent?authorization_id=…. Behind the
 * admin sign-in; the answer is the admin's own click, never automatic.
 */
async function Consent({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { authorization_id: id } = await searchParams;
  if (!id) return <p className="adm-error">الرابط ناقص: لا يوجد معرّف طلب</p>;
  const { supabase } = await requireAdmin(adminHref(`oauth/consent/?authorization_id=${encodeURIComponent(id)}`));
  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
  if (error || !data) return <p className="adm-error">تعذّر قراءة الطلب. ربما انتهت صلاحيته، ابدأ الربط من جديد</p>;
  // Already approved earlier: Supabase hands back the address to return to.
  if (!("authorization_id" in data)) redirect(data.redirect_url);

  const trusted = isTrustedRedirect(data.redirect_uri, process.env.CONNECTOR_REDIRECT_HOSTS);
  let host = data.redirect_uri;
  try {
    host = new URL(data.redirect_uri).host;
  } catch {}

  return (
    <form action={decideConnector} className="adm-form">
      <input type="hidden" name="authorization_id" value={data.authorization_id} />
      <p>
        يطلب <strong>{data.client.name || "تطبيق خارجي"}</strong> الدخول إلى موقع ڤوم بحسابك ({data.user.email})
      </p>
      <p dir="ltr">
        Returns to: <strong>{host}</strong>
      </p>
      {trusted ? (
        <>
          <p>سيدير التطبيق المقالات والأخبار والقوالب والتصنيفات والكتّاب والصور، ويقرأ طلبات النماذج</p>
          <p className="adm-muted">يعمل التطبيق بصلاحيات حسابك كاملة، ولا يقيّده إلا الحساب نفسه. وافق فقط على تطبيق تثق به، ويمكنك سحب الصلاحية من حسابك في أي وقت</p>
        </>
      ) : (
        <p className="adm-error" role="alert">
          عنوان العودة هذا غير موثوق، فلا يمكن السماح له. إذا لم تبدأ أنت هذا الربط من claude.ai فاضغط رفض
        </p>
      )}
      <div className="adm-row">
        {trusted && (
          <button type="submit" name="decision" value="approve" className="adm-btn adm-btn-primary">
            سماح
          </button>
        )}
        <button type="submit" name="decision" value="deny" className="adm-btn">
          رفض
        </button>
      </div>
    </form>
  );
}

export default function ConsentPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <main className="adm-login">
      <h1>ربط تطبيق خارجي</h1>
      <Suspense fallback={null}>
        <Consent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
