export function getLightReceiptUrl(url: string | null): string | null {
  if (!url) return null;
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }
  return url.replace("/upload/", "/upload/c_limit,w_480,q_auto:eco,f_auto/");
}
