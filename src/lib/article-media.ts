const articleMediaPath = /^products\/article-media\/(?:[a-f0-9-]{36}|sha256-[a-f0-9]{64})\.jpg$/;
const contentDigest = /\/sha256-([a-f0-9]{64})\.jpg$/;

export const isArticleMediaPath = (path: string) => articleMediaPath.test(path);

export function articleMediaEtag(path: string) {
  const digest = contentDigest.exec(path)?.[1];
  return digest ? `"sha256-${digest}"` : null;
}

export async function articleMediaPathFor(bytes: ArrayBuffer) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `products/article-media/sha256-${hash}.jpg`;
}
