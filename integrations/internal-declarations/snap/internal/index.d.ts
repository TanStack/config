export interface Match {
    id: string;
    /** @internal */
    _strictParams: Record<string, string>;
}
export declare class Router {
    basepath: string;
    private seen;
    /** @internal */
    _pending: Map<string, Match>;
    constructor(basepath: string);
    resolve(path: string): string;
    /** @internal */
    _commit(match: Match): void;
}
/** @internal */
export declare function createMatch(id: string): Match;
