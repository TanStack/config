export interface Match {
    id: string;
}
export declare class Router {
    basepath: string;
    private seen;
    constructor(basepath: string);
    resolve(path: string): string;
}
