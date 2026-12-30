export function destinoDemoValido(conexion: string | undefined, proyecto: string | undefined) {
  if (!conexion || !proyecto || !/^[a-z0-9]+$/.test(proyecto)) return false
  try {
    const url = new URL(conexion)
    const cuenta = decodeURIComponent(url.username).split('.')
    return ['postgres:', 'postgresql:'].includes(url.protocol) &&
      url.hostname.endsWith('.pooler.supabase.com') && url.port === '5432' &&
      cuenta.length === 2 && !!cuenta[0] && cuenta[1] === proyecto &&
      !!url.password && url.pathname === '/postgres' &&
      url.searchParams.get('sslmode') === 'require' &&
      [...url.searchParams.keys()].every(k => k === 'sslmode') &&
      url.searchParams.getAll('sslmode').length === 1
  } catch {
    return false
  }
}
