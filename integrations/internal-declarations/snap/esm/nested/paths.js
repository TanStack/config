//#region src/nested/paths.ts
function joinPaths(...paths) {
	return paths.join("/").replace(/\/{2,}/g, "/");
}
//#endregion
export { joinPaths };

//# sourceMappingURL=paths.js.map