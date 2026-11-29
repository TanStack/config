Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const require_paths = require("./nested/paths.cjs");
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
		return require_paths.joinPaths(this.basepath, path);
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
exports.Router = Router;
exports.createMatch = createMatch;

//# sourceMappingURL=index.cjs.map