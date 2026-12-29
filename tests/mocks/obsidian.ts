export async function requestUrl(): Promise<never> {
	throw new Error("requestUrl mock should be overridden via injected httpGet in tests");
}
