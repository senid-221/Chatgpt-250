import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname.toLowerCase() === '/admin' && pathname !== '/admin') {
    const destination = request.nextUrl.clone();
    destination.pathname = '/admin';
    return NextResponse.redirect(destination);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/:path*'],
};
