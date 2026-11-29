//#region src/nested/paths.ts
function joinPaths(...paths) {
	return paths.join("/").replace(/\/{2,}/g, "/");
}
//#endregion
exports.joinPaths = joinPaths;

//# sourceMappingURL=paths.cjs.map