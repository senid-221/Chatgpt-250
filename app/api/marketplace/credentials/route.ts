import {NextRequest,NextResponse} from 'next/server';
import {getGoogleSession} from '@/lib/google-auth';
import {submitMarketplaceCredential} from '@/lib/neon-marketplace-store';
export const runtime='nodejs';
export async function POST(req:NextRequest){
 const user=await getGoogleSession();if(!user)return NextResponse.json({error:'Google sign-in irakenewe.'},{status:401});
 let b:Record<string,unknown>;try{b=await req.json();}catch{return NextResponse.json({error:'JSON request ntiyemewe.'},{status:400});}
 if(!b || typeof b!=='object' || Array.isArray(b))return NextResponse.json({error:'Amakuru yoherejwe ntiyemewe.'},{status:400});
 try{
  const result=await submitMarketplaceCredential({profileId:String(b.profileId||''),type:String(b.type||''),issuer:typeof b.issuer==='string'?b.issuer:undefined,number:typeof b.number==='string'?b.number:undefined,documentUrl:String(b.documentUrl||'')},user.email);
  return NextResponse.json(result,result.ok?{status:201}:{status:400});
 }catch(error){console.error('Marketplace credential submission failed',error);return NextResponse.json({error:'Icyangombwa nticyabashije koherezwa.'},{status:500});}
}