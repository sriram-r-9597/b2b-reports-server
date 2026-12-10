import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const runFile = promisify(execFile)

// Use the same Windows resolver as Resolve-DnsName. Pass only the public DNS
// hostname to the child process, keeping the connection credentials in Node.
const lookupScript = `
  $ErrorActionPreference = 'Stop'
  $hostname = $env:ANYLYTICS_MONGO_DNS_HOST
  $srv = @(Resolve-DnsName -Name ('_mongodb._tcp.' + $hostname) -Type SRV -DnsOnly |
    Where-Object Type -eq SRV | Select-Object NameTarget, Port)
  $txt = @(Resolve-DnsName -Name $hostname -Type TXT -DnsOnly |
    Where-Object Type -eq TXT | ForEach-Object { $_.Strings -join '' })
  @{ srv = $srv; txt = $txt } | ConvertTo-Json -Compress -Depth 3
`

export async function resolveWindowsMongoUri(uri) {
  const url = new URL(uri)
  const hostname = url.hostname.toLowerCase()
  const optionNames = new Set([...url.searchParams.keys()].map((key) => key.toLowerCase()))
  if (!/^(?:[a-z0-9-]+\.){2,}mongodb\.net$/.test(hostname)
    || optionNames.has('srvservicename') || optionNames.has('srvmaxhosts')) {
    throw new Error('Windows DNS fallback requires an Atlas SRV URI with default discovery options.')
  }

  const { stdout } = await runFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', lookupScript], {
    env: { SystemRoot: process.env.SystemRoot, ANYLYTICS_MONGO_DNS_HOST: hostname },
    timeout: 10000,
    windowsHide: true,
  })
  const { srv, txt } = JSON.parse(stdout.replace(/^\uFEFF/, ''))
  if (!srv.length || txt.length > 1) throw new Error('Unexpected Atlas DNS records.')

  const parent = hostname.slice(hostname.indexOf('.'))
  const seeds = srv.map(({ NameTarget, Port }) => {
    const target = NameTarget.toLowerCase().replace(/\.$/, '')
    if (!/^[a-z0-9.-]+$/.test(target) || !target.endsWith(parent)
      || !Number.isInteger(Port) || Port < 1 || Port > 65535) {
      throw new Error('Invalid Atlas DNS seed.')
    }
    return target + ':' + Port
  })

  const options = new URLSearchParams(url.search)
  for (const [key, value] of new URLSearchParams(txt[0])) {
    const lowerKey = key.toLowerCase()
    if (!['authsource', 'replicaset', 'loadbalanced'].includes(lowerKey)) {
      throw new Error('Unexpected Atlas DNS option.')
    }
    if (!optionNames.has(lowerKey)) options.append(key, value)
  }
  if (!optionNames.has('tls') && !optionNames.has('ssl')) options.set('tls', 'true')

  const credentials = url.username ? url.username + ':' + url.password + '@' : ''
  return 'mongodb://' + credentials + seeds.join(',') + (url.pathname || '/') + '?' + options
}
