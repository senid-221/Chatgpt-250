import { NextRequest, NextResponse } from 'next/server';
import { USER_SESSION_COOKIE_NAME, USER_SESSION_MAX_AGE_SECONDS } from '@/lib/auth-crypto';
import { neonAuthenticateSubscriberByEmail } from '@/lib/neon-admin-store';
export const runtime = 'nodejs';
export async function GET(req: NextRequest) {
  const origin=req.nextUrl.origin;
  const fail=(message:string)=>NextResponse.redirect(new URL('/?authError='+encodeURIComponent(message),origin));
  const code=req.nextUrl.searchParams.get('code'), state=req.nextUrl.searchParams.get('state');
  const saved=req.cookies.get('hoziana_google_oauth_state')?.value;
  if(!code||!state||!saved||state!==saved) return fail('Google sign-in could not be verified. Please try again.');
  const clientId=process.env.GOOGLE_CLIENT_ID, clientSecret=process.env.GOOGLE_CLIENT_SECRET;
  if(!clientId||!clientSecret) return fail('Google sign-in is not configured.');
  const redirectUri=new URL('/api/auth/google/callback',origin).toString();
  try {
    const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:redirectUri,grant_type:'authorization_code'}),cache:'no-store'});
    if(!tokenResponse.ok) return fail('Google authorization failed. Please try again.');
    const tokens=await tokenResponse.json() as {access_token?:string};
    if(!tokens.access_token) return fail('Google did not return a valid access token.');
    const profileResponse=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token},cache:'no-store'});
    if(!profileResponse.ok) return fail('Unable to verify your Google account.');
    const profile=await profileResponse.json() as {email?:string;email_verified?:boolean};
    if(!profile.email||profile.email_verified!==true) return fail('Use a Google account with a verified email address.');
    const result=await neonAuthenticateSubscriberByEmail(profile.email);
    if(!result.ok) return fail(result.error);
    const response=NextResponse.redirect(new URL('/',origin));
    response.cookies.set(USER_SESSION_COOKIE_NAME,result.token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:USER_SESSION_MAX_AGE_SECONDS});
    response.cookies.set('hoziana_google_oauth_state','',{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:0});
    return response;
  } catch(error) { console.error('Google subscriber authentication failed:',error); return fail('Unable to complete Google sign-in. Please try again.'); }
}
