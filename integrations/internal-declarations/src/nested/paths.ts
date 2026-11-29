export function joinPaths(...paths: Array<string>): string {
  return paths.join('/').replace(/\/{2,}/g, '/')
}
