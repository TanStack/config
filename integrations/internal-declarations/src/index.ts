import { joinPaths } from './nested/paths'

export interface Match {
  id: string
  /** @internal */
  _strictParams: Record<string, string>
}

export class Router {
  basepath: string
  private seen = 0
  /** @internal */
  _pending = new Map<string, Match>()

  constructor(basepath: string) {
    this.basepath = basepath
  }

  resolve(path: string): string {
    this.seen++
    return joinPaths(this.basepath, path)
  }

  /** @internal */
  _commit(match: Match): void {
    this._pending.set(match.id, match)
  }
}

/** @internal */
export function createMatch(id: string): Match {
  return { id, _strictParams: {} }
}
