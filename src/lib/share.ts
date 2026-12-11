export function shareOnFacebook(path: string) {
  const target = new URL(path, window.location.origin);
  const share = new URL("https://www.facebook.com/sharer/sharer.php");
  share.searchParams.set("u", target.href);
  window.open(share.href, "_blank", "noopener,noreferrer");
}
