export function readConfig(env = process.env) {
  const port = Number(env.PORT ?? 5000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535')
  }

  const clientOrigin = env.CLIENT_ORIGIN ?? 'http://localhost:5173'
  const parsedOrigin = URL.parse(clientOrigin)
  if (!parsedOrigin || !['http:', 'https:'].includes(parsedOrigin.protocol) || parsedOrigin.origin !== clientOrigin) {
    throw new Error('CLIENT_ORIGIN must be an HTTP(S) origin without a trailing slash')
  }

  const mongoUri = env.MONGODB_URI?.trim()
  if (!mongoUri) throw new Error('MONGODB_URI is required')

  const internalSignupCode = env.INTERNAL_SIGNUP_CODE?.trim()
  if (internalSignupCode && internalSignupCode.length < 24) {
    throw new Error('INTERNAL_SIGNUP_CODE must contain at least 24 characters.')
  }
  const trustProxyHops = Number(env.TRUST_PROXY_HOPS ?? 0)
  if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.')
  }
  const secureCookies = env.NODE_ENV === 'production'
  const crossSiteCookies = env.CROSS_SITE_COOKIES === 'true'
  if (crossSiteCookies && !secureCookies) {
    throw new Error('CROSS_SITE_COOKIES requires NODE_ENV=production and HTTPS.')
  }

  return { port, clientOrigin, mongoUri, internalSignupCode, secureCookies, crossSiteCookies, trustProxyHops }
}
