import {NextRequest,NextResponse} from 'next/server';
import {extractBearerToken,verifyAdminSessionToken} from '@/lib/auth-crypto';
import {listMarketplacePending,moderateMarketplace,moderateMarketplaceCredential} from '@/lib/neon-marketplace-store';
export const runtime='nodejs';
function admin(req:NextRequest){return verifyAdminSessionToken(extractBearerToken(req.headers.get('authorization')));}
export async function GET(req:NextRequest){
 if(!admin(req))return NextResponse.json({error:'Admin authorization required.'},{status:401});
 try{return NextResponse.json(await listMarketplacePending(),{headers:{'Cache-Control':'no-store'}});}
 catch(error){console.error('Marketplace moderation list failed',error);return NextResponse.json({error:'Ntibyashobotse kubona ibyategereje kwemezwa.'},{status:503});}
}
export async function PATCH(req:NextRequest){
 if(!admin(req))return NextResponse.json({error:'Admin authorization required.'},{status:401});
 let b:Record<string,unknown>;try{b=await req.json();}catch{return NextResponse.json({error:'JSON request ntiyemewe.'},{status:400});}
 if(!b || typeof b!=='object' || Array.isArray(b))return NextResponse.json({error:'Amakuru yoherejwe ntiyemewe.'},{status:400});
 if(typeof b.type!=='string'||!['profile','listing','credential'].includes(b.type)||typeof b.action!=='string'||!['approve','reject','suspend'].includes(b.action)||typeof b.id!=='string'||b.id.length>80)return NextResponse.json({error:'Ibisabwa byo kwemeza ntibyuzuye.'},{status:400});
 if(b.type==='credential'&&b.action==='suspend')return NextResponse.json({error:'Icyangombwa cyemezwa cyangwa kikangwa gusa.'},{status:400});
 try{const result=b.type==='credential'?await moderateMarketplaceCredential({id:b.id,action:b.action as 'approve'|'reject'}):await moderateMarketplace({type:b.type as 'profile'|'listing',id:b.id,action:b.action as 'approve'|'reject'|'suspend'});return NextResponse.json(result,result.ok?{status:200}:{status:404});}
 catch(error){console.error('Marketplace moderation action failed',error);return NextResponse.json({error:'Igikorwa cyo kugenzura cyanze.'},{status:503});}
}