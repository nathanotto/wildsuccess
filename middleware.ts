import { isVdHost, loadVdGate } from '@/lib/vd/access'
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
  if (pathname.startsWith('/api/vd')) return true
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
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  const vdHost = isVdHost(host)
  const { data: { user } } = await supabase.auth.getUser()
  const gate = user ? await loadVdGate(supabase, user.id) : null

  function finish(response: NextResponse) {
    supabaseResponse.cookies.getAll().forEach(cookie => {
      response.cookies.set(cookie.name, cookie.value)
    })
    return response
  }

  function redirectTo(pathnameTo: string, search = '') {
    const url = request.nextUrl.clone()
    url.pathname = pathnameTo
    url.search = search
    return finish(NextResponse.redirect(url))
  }

  if (vdHost) {
    if (pathname === '/login' || pathname === '/signup') {
      return redirectTo('/vd/login', request.nextUrl.search)
    }
    if (pathname === '/' || isAppPath(pathname)) {
      return redirectTo(user ? '/vd' : '/vd/login')
    }
    if (pathname.startsWith('/api/') && !pathname.startsWith('/api/vd')) {
      return finish(NextResponse.json({ error: 'This host only serves Vote Daily.' }, { status: 403 }))
    }
  }

  const previewOpen = process.env.VD_UI_PREVIEW === '1' && pathname === '/vd/preview'
  if (!user && isVdPath(pathname) && !pathname.startsWith('/vd/invitations') && pathname !== '/vd/login' && !previewOpen) {
    return redirectTo('/vd/login', `?next=${encodeURIComponent(`${pathname}${request.nextUrl.search}`)}`)
  }

  if (!user && pathname.startsWith('/map')) {
    return redirectTo('/login')
  }

  if (user && gate?.restrictToVd && pathname === '/') {
    return redirectTo('/vd')
  }

  if (user && gate?.restrictToVd && !vdOnlyMayOpen(pathname) && (isAppPath(pathname) || pathname.startsWith('/api/'))) {
    if (pathname.startsWith('/api/')) {
      return finish(NextResponse.json(
        { error: 'This account can only open Vote Daily.' },
        { status: 403 },
      ))
    }
    return redirectTo('/vd')
  }

  if (user && (pathname === '/login' || pathname === '/signup' || pathname === '/vd/login')) {
    const next = request.nextUrl.searchParams.get('next')
    if (pathname === '/vd/login' || gate?.restrictToVd || vdHost) return redirectTo('/vd')
    if (next && next.startsWith('/vd') && !next.startsWith('//')) {
      const target = new URL(next, request.url)
      return redirectTo(target.pathname, target.search)
    }
    return redirectTo('/map')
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
