import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
export const runtime = 'nodejs';
export async function GET(req: NextRequest) {
  const clientId=process.env.GOOGLE_CLIENT_ID;
  if(!clientId || !process.env.GOOGLE_CLIENT_SECRET) return NextResponse.json({error:'Google sign-in is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'},{status:503});
  const state=randomBytes(32).toString('hex');
  const redirectUri=new URL('/api/auth/google/callback',req.nextUrl.origin).toString();
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id',clientId); url.searchParams.set('redirect_uri',redirectUri);
  url.searchParams.set('response_type','code'); url.searchParams.set('scope','openid email profile');
  url.searchParams.set('state',state); url.searchParams.set('prompt','select_account');
  const response=NextResponse.redirect(url);
  response.cookies.set('hoziana_google_oauth_state',state,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:600});
  return response;
}
