import type { Metadata, Viewport } from "next";
import { AccountingOutreach2027 } from "@/components/campaigns/AccountingOutreach2027";
import { accountingOutreach2027 as page } from "@/lib/content/campaigns/accounting-outreach-2027";
import { site } from "@/lib/seo/site";

export const metadata: Metadata = {
  title: { absolute: page.seoTitle },
  description: page.description,
  alternates: { canonical: page.path },
  openGraph: {
    title: page.seoTitle,
    description: page.description,
    url: page.path,
    siteName: site.name.ar,
    locale: "ar_AR",
    type: "website",
    images: [{ url: page.ogImage, width: 1200, height: 630, alt: page.seoTitle }],
  },
};

export const viewport: Viewport = { themeColor: page.themeColor };

export default function AccountingOutreach2027Page() {
  return <AccountingOutreach2027 />;
}
