import * as React from 'react'

/**
 * Simple hash router for static GitHub Pages hosting.
 * Using `#/...` guarantees browser refreshes never hit a GitHub Pages 404.
 */
export type AppRoute =
  | { page: 'home' }
  | { page: 'editor'; templateId: string }
  | { page: 'designer'; templateId?: string }
  | { page: 'tap'; templateId: string; query?: string }

export function parseHashRoute(hash: string): AppRoute {
  const withoutHash = hash.replace(/^#/, '')
  const queryIdx = withoutHash.indexOf('?')
  const rawPath = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash
  const query = queryIdx >= 0 ? withoutHash.slice(queryIdx + 1) : undefined
  const cleaned = rawPath.replace(/^\/+/, '').replace(/\/+$/, '')

  if (!cleaned) {
    return { page: 'home' }
  }

  if (cleaned === 'designer') {
    return { page: 'designer' }
  }

  if (cleaned.startsWith('designer/')) {
    const templateId = decodeURIComponent(cleaned.slice('designer/'.length))
    return templateId ? { page: 'designer', templateId } : { page: 'designer' }
  }

  if (cleaned.startsWith('editor/')) {
    const templateId = decodeURIComponent(cleaned.slice('editor/'.length))
    if (templateId) {
      return { page: 'editor', templateId }
    }
  }

  if (cleaned.startsWith('tap/')) {
    const templateId = decodeURIComponent(cleaned.slice('tap/'.length))
    if (templateId) {
      return query ? { page: 'tap', templateId, query } : { page: 'tap', templateId }
    }
  }

  return { page: 'home' }
}

export function buildHashPath(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '#/'
    case 'designer':
      return route.templateId
        ? `#/designer/${encodeURIComponent(route.templateId)}`
        : '#/designer'
    case 'editor':
      return `#/editor/${encodeURIComponent(route.templateId)}`
    case 'tap': {
      const base = `#/tap/${encodeURIComponent(route.templateId)}`
      return route.query ? `${base}?${route.query.replace(/^\?/, '')}` : base
    }
  }
}

export function navigateTo(route: AppRoute): void {
  const nextHash = buildHashPath(route)
  if (window.location.hash !== nextHash) {
    window.location.hash = nextHash
  }
}

export function useHashRoute(): AppRoute {
  const [route, setRoute] = React.useState<AppRoute>(() =>
    typeof window === 'undefined' ? { page: 'home' } : parseHashRoute(window.location.hash)
  )

  React.useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute(window.location.hash))
      window.scrollTo({ top: 0, behavior: 'auto' })
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return route
}
