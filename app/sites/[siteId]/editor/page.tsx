import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';
import { neonGetGeneratedSite } from '@/lib/neon-sites-store';
import SiteEditorClient from '@/components/SiteEditorClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ siteId: string }>;
}): Promise<Metadata> {
  const { siteId } = await params;
  const site = await neonGetGeneratedSite(siteId);
  return {
    title: site ? `${site.title} · Editor` : 'Website Editor',
    description: site?.description || 'Edit HTML, CSS, and JavaScript for your AI-built website.',
  };
}

export default async function SiteEditorPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const site = await neonGetGeneratedSite(siteId);
  const cookieStore = await cookies();
  const subscriber = await neonGetSubscriberFromSession(cookieStore.get('hoziana_subscriber_session')?.value);
  const canViewHistory = Boolean(subscriber && site && subscriber.userId === site.ownerUserId);

  if (!site) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#171717] text-[#0D0D0D] dark:text-[#ECECEC] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-7 text-center space-y-4">
          <h1 className="text-lg font-semibold">Website Not Found</h1>
          <p className="text-xs leading-5 text-[#5D5D5D] dark:text-[#A3A3A3]">
            The requested website editor could not be found.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] text-xs font-medium hover:opacity-90"
          >
            Return to Chat
          </Link>
        </div>
      </div>
    );
  }

  return (
    <SiteEditorClient
      siteId={site.siteId}
      initialTitle={site.title}
      initialDescription={site.description}
      initialHtml={site.html}
      initialCss={site.css}
      initialJs={site.js}
      initialFiles={site.files || []}
      initialHistory={canViewHistory ? (site.history || []) : []}
      previewPath={site.previewPath}
      editorPath={site.editorPath}
    />
  );
}
