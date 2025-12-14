import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

// List of public routes that don't require authentication
const publicRoutes = ['/', '/login', '/register', '/forgot-password'];

// List of static asset paths that should be excluded from authentication checks
const staticPaths = ['/_next', '/favicon.ico', '/public'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Skip authentication checks for static assets
  if (staticPaths.some(path => pathname.startsWith(path))) {
    return NextResponse.next();
  }
  
  // Skip authentication checks for API routes except auth
  if (pathname.startsWith('/api') && !pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }
  
  // Check if the requested path is in the public routes
  const isPublicRoute = publicRoutes.some(route => pathname.startsWith(route));
  
  // Check if user is authenticated by verifying the session token
  const token = await getToken({ 
    req: request, 
    secret: process.env.NEXTAUTH_SECRET 
  });
  
  // If the route is public, allow access regardless of authentication status
  if (isPublicRoute) {
    // If already authenticated and trying to access login page, redirect to home
    if (token && pathname === '/login') {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }
  
  // For protected routes, check if user is authenticated
  if (!token) {
    // Redirect to login page if not authenticated
    const url = new URL('/login', request.url);
    // Save the original URL to redirect back after login
    url.searchParams.set('callbackUrl', encodeURI(request.url));
    return NextResponse.redirect(url);
  }
  
  // Allow access to protected routes if authenticated
  return NextResponse.next();
}

// Configure which routes this middleware applies to - match ALL routes
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)', '/'],
};