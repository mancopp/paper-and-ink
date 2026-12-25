declare module '*.woff2' {
	const data: Uint8Array<ArrayBuffer>;
	export default data;
}

declare module '*.css?raw' {
	const css: string;
	export default css;
}
