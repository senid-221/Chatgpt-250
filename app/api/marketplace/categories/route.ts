import {NextResponse} from 'next/server';
import {getMarketplaceCategories} from '@/lib/neon-marketplace-store';
export const runtime='nodejs';
export async function GET(){
 try{return NextResponse.json({categories:await getMarketplaceCategories()},{headers:{'Cache-Control':'public, max-age=300'}});}
 catch(error){console.error('Marketplace categories failed',error);return NextResponse.json({error:'Ibyiciro ntibibonetse.'},{status:503});}
}