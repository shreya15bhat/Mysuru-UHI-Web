export type AppRoute = "/" | "/explore" | "/compare" | "/insights" | "/research";

export function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (
    clean === "/" ||
    clean === "/explore" ||
    clean === "/compare" ||
    clean === "/insights" ||
    clean === "/research"
  ) {
    return clean;
  }
  return "/";
}
