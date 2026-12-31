/// <reference types="vite/client" />

declare module 'vue' {
  interface ComponentCustomProperties {
    $filters: unknown
  }
}

export {}

declare global {
  interface IntlConstructor {
    supportedValuesOf(key: 'timeZone' | 'calendar' | 'collation' | 'currency' | 'numbering' | 'unit'): string[]
  }
  var Intl: {
    supportedValuesOf(key: 'timeZone' | 'calendar' | 'collation' | 'currency' | 'numbering' | 'unit'): string[]
    [key: string]: unknown
  }
}
