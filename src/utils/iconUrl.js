export function getIconUrl(path) {
  if (!path) return '';
  if (
    typeof window !== 'undefined' &&
    window.__DOTA_ICON_MAP__ &&
    window.__DOTA_ICON_MAP__[path]
  ) {
    return window.__DOTA_ICON_MAP__[path];
  }
  return path;
}
