import type { Metadata } from 'next';
import MarketplaceDiscovery from '@/components/MarketplaceDiscovery';

export const metadata: Metadata = {
  title: 'Marketplace | Hoziana',
  description: 'Vumbura ibicuruzwa na serivisi by’abacuruzi bemejwe muri Hoziana Marketplace.',
};

export default function MarketplacePage() {
  return <MarketplaceDiscovery />;
}
