import { NextRequest, NextResponse } from 'next/server';

/**
 * Redirects requests to `www.walkatha.pro` permanently (308/301) to the
 * canonical apex domain `https://walkatha.pro` so Google Search Console
 * does not flag `https://www.walkatha.pro/` or child pages as
 * "Alternative page with proper canonical tag".
 */
export function middleware(request: NextRequest) {
  const host = (request.headers.get('host') || '').toLowerCase();

  if (host === 'www.walkatha.pro' || host.startsWith('www.walkatha.pro:')) {
    const targetUrl = new URL(
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
      'https://walkatha.pro'
    );
    return NextResponse.redirect(targetUrl, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image).*)',
  ],
};
