// One place to resolve media paths. The single-file preview build overrides these.
export const media = (path) => window.__media?.[path] ?? (window.__base ?? '') + path;
