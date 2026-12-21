import { loadVdGate } from '@/lib/vd/access'
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const APP_PREFIXES = ['/map', '/today', '/organize', '/plan', '/review', '/cc', '/search', '/settings', '/admin', '/week', '/setup']

function isAppPath(pathname: string) {
  return APP_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

function isVdPath(pathname: string) {
  return pathname === '/vd' || pathname.startsWith('/vd/')
}

function vdOnlyMayOpen(pathname: string) {
  if (isVdPath(pathname)) return true
  if (pathname === '/login' || pathname === '/signup') return true
  if (pathname.startsWith('/invitations')) return true
  if (pathname.startsWith('/api/vd')) return true
  if (pathname.startsWith('/api/invitations')) return true
  if (pathname.startsWith('/auth')) return true
  return false
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const pathname = request.nextUrl.pathname
  const { data: { user } } = await supabase.auth.getUser()
  const gate = user ? await loadVdGate(supabase, user.id) : null

  function finish(response: NextResponse) {
    supabaseResponse.cookies.getAll().forEach(cookie => {
      response.cookies.set(cookie.name, cookie.value)
    })
    return response
  }

  if (!user && isVdPath(pathname) && !pathname.startsWith('/vd/invitations')) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.searchParams.set('next', `${pathname}${request.nextUrl.search}`)
    return finish(NextResponse.redirect(url))
  }

  if (!user && pathname.startsWith('/map')) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return finish(NextResponse.redirect(url))
  }

  if (user && gate?.restrictToVd && pathname === '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/vd'
    url.search = ''
    return finish(NextResponse.redirect(url))
  }

  if (user && gate?.restrictToVd && !vdOnlyMayOpen(pathname) && (isAppPath(pathname) || pathname.startsWith('/api/'))) {
    if (pathname.startsWith('/api/')) {
      return finish(NextResponse.json(
        { error: 'This account can only open Vote Daily.' },
        { status: 403 },
      ))
    }
    const url = request.nextUrl.clone()
    url.pathname = '/vd'
    url.search = ''
    return finish(NextResponse.redirect(url))
  }

  if (user && (pathname === '/login' || pathname === '/signup')) {
    const next = request.nextUrl.searchParams.get('next')
    const url = request.nextUrl.clone()
    url.search = ''
    if (gate?.restrictToVd) {
      url.pathname = '/vd'
    } else if (next && next.startsWith('/vd') && !next.startsWith('//')) {
      const target = new URL(next, request.url)
      url.pathname = target.pathname
      url.search = target.search
    } else {
      url.pathname = '/map'
    }
    return finish(NextResponse.redirect(url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/',
    '/map',
    '/map/:path*',
    '/login',
    '/signup',
    '/today',
    '/today/:path*',
    '/organize',
    '/organize/:path*',
    '/plan',
    '/plan/:path*',
    '/review',
    '/review/:path*',
    '/cc',
    '/cc/:path*',
    '/search',
    '/search/:path*',
    '/settings',
    '/settings/:path*',
    '/admin',
    '/admin/:path*',
    '/week',
    '/week/:path*',
    '/setup',
    '/vd',
    '/vd/:path*',
    '/api/:path*',
  ],
}
