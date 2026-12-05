import { useState } from 'react';
import { Outlet } from 'react-router-dom';

const NAV_ITEMS = [
  { href: '#map', label: 'Map' },
  { href: '#temperature', label: 'Temperature' },
  { href: '#accuracy', label: 'Accuracy' },
  { href: '#urban-rural', label: 'Urban vs Rural' },
  { href: '#uniform-cells', label: 'Uniform Cells' },
  { href: '#downloads', label: 'Downloads' },
];

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string>('#map');

  return (
    <div className="min-h-screen w-full bg-white text-black">
      <header className="sticky top-0 z-[1500] w-full border-b border-white bg-black text-white">
        <div className="flex w-full items-center justify-between px-6 py-4 md:px-12 lg:px-16">
          <a
            href="#hero"
            onClick={() => setActiveHref('#hero')}
            className="text-[20px] font-bold tracking-tight text-white no-underline md:text-[22px]"
          >
            Mysuru UHI · 2024
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="cursor-pointer border border-white bg-black px-4 py-2 text-[16px] font-bold text-white hover:bg-white hover:text-black md:hidden"
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>

          <nav className="hidden md:flex md:flex-wrap md:items-center md:gap-2" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setActiveHref(item.href)}
                className={`border px-4 py-2 text-[16px] font-bold no-underline transition-colors ${
                  activeHref === item.href
                    ? 'border-white bg-white text-black'
                    : 'border-transparent bg-black text-white hover:border-white'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        {menuOpen && (
          <nav
            className="border-t border-white bg-black px-6 py-4 md:hidden"
            aria-label="Mobile Primary"
          >
            <div className="flex flex-col gap-2">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setActiveHref(item.href);
                    setMenuOpen(false);
                  }}
                  className={`border px-4 py-3 text-[18px] font-bold no-underline ${
                    activeHref === item.href
                      ? 'border-white bg-white text-black'
                      : 'border-white bg-black text-white hover:bg-white hover:text-black'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="w-full">
        <Outlet />
      </main>
    </div>
  );
}
