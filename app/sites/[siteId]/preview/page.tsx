import type { Metadata } from 'next';
import Link from 'next/link';
import { assemblePreviewDocument, neonGetGeneratedSite } from '@/lib/neon-sites-store';
import SitePreviewClient from '@/components/SitePreviewClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ siteId: string }>;
}): Promise<Metadata> {
  const { siteId } = await params;
  const site = await neonGetGeneratedSite(siteId);
  return {
    title: site ? `${site.title} · Preview` : 'Website Preview',
    description: site?.description || 'Live preview of AI-built website.',
  };
}

export default async function SitePreviewPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const site = await neonGetGeneratedSite(siteId);

  if (!site) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#171717] text-[#0D0D0D] dark:text-[#ECECEC] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-7 text-center space-y-4">
          <h1 className="text-lg font-semibold">Website Not Found</h1>
          <p className="text-xs leading-5 text-[#5D5D5D] dark:text-[#A3A3A3]">
            This preview link does not exist or has been deleted by its owner.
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

  const assembledHtml = assemblePreviewDocument({
    title: site.title,
    html: site.html,
    css: site.css,
    js: site.js,
    files: site.files || [],
  });

  return (
    <SitePreviewClient
      siteId={site.siteId}
      title={site.title}
      description={site.description}
      previewPath={site.previewPath}
      editorPath={site.editorPath}
      assembledHtml={assembledHtml}
    />
  );
}
