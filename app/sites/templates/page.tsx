import type { Metadata } from 'next';
import SiteTemplateGallery from '@/components/SiteTemplateGallery';

export const metadata: Metadata = {
  title: 'Website Templates · Hoziana Studio',
  description: 'Choose a website starter, preview it live and continue editing with Hoziana AI.',
};

export default function SiteTemplatesPage() {
  return <SiteTemplateGallery />;
}
