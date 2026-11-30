/**
 * Deep copy that also unwraps Vue's reactive proxies (nested ones included),
 * which structuredClone and IndexedDB cannot store.
 */
export function plainCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
