import { joinPaths } from "./nested/paths.js";
//#region src/index.ts
var Router = class {
	basepath;
	seen = 0;
	/** @internal */
	_pending = /* @__PURE__ */ new Map();
	constructor(basepath) {
		this.basepath = basepath;
	}
	resolve(path) {
		this.seen++;
		return joinPaths(this.basepath, path);
	}
	/** @internal */
	_commit(match) {
		this._pending.set(match.id, match);
	}
};
/** @internal */
function createMatch(id) {
	return {
		id,
		_strictParams: {}
	};
}
//#endregion
export { Router, createMatch };

//# sourceMappingURL=index.js.map