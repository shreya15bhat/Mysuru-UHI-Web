import type { AppRoute } from "../router";

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const NAV_ITEMS: { route: AppRoute; label: string }[] = [
  { route: "/", label: "Home" },
  { route: "/explore", label: "Explore Map" },
  { route: "/compare", label: "Compare Areas" },
  { route: "/insights", label: "City Insights" },
];

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const handleClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    route: AppRoute
  ) => {
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-[1000] bg-[#efe5d3] border-b-2 border-[#d8c9ae] shrink-0">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <a
          href="/"
          onClick={(e) => handleClick(e, "/")}
          className="text-lg sm:text-xl font-black tracking-tight text-[#2f2a24] shrink-0"
        >
          Mysuru Urban Heat Explorer
        </a>

        <nav
          aria-label="Primary Navigation"
          className="flex flex-wrap items-center gap-2 sm:gap-3 text-base font-bold"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = currentRoute === item.route;
            return (
              <a
                key={item.route}
                href={item.route}
                onClick={(e) => handleClick(e, item.route)}
                aria-current={isActive ? "page" : undefined}
                className={`px-4 py-2 rounded-[14px] border-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-[#b4451f] text-white border-[#b4451f]"
                    : "bg-transparent text-[#2f2a24] border-transparent hover:border-[#d8c9ae]"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
