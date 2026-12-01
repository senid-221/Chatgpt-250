import { NextRequest,NextResponse } from 'next/server';
import { searchMarketplace } from '@/lib/neon-marketplace-store';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams;
 try{
  const results=await searchMarketplace(p.get('q')||'',{district:p.get('district')||undefined,categoryId:p.get('category')||undefined,kind:p.get('kind')||undefined,limit:Number(p.get('limit')||8)});
  return NextResponse.json({results,count:results.length},{headers:{'Cache-Control':'no-store'}});
 }catch(error){console.error('Marketplace search failed',error);return NextResponse.json({error:'Ishakisha ntiryabashije kurangira.'},{status:503});}
}