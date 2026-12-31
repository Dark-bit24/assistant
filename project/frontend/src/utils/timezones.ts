export function getSupportedTimezones(): string[] {
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone
  const intlAny = Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
  if (typeof intlAny.supportedValuesOf === 'function') {
    return intlAny.supportedValuesOf('timeZone')
  }
  return [local]
}
