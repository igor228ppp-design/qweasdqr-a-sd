export function getIconUrl(path) {
  if (!path) return '';
  if (
    typeof window !== 'undefined' &&
    window.__DOTA_ICON_MAP__ &&
    window.__DOTA_ICON_MAP__[path]
  ) {
    return window.__DOTA_ICON_MAP__[path];
  }
  // Use relative './...' paths so assets work in any subfolder
  // (Yandex Games S3 path, GitHub Pages, raw.githack, or root '/')
  if (path.startsWith('/') && !path.startsWith('//')) {
    return `.${path}`;
  }
  return path;
}
