import { useEffect, useRef, useState } from 'react';

export interface DownloadItem {
  label: string;
  href?: string;
  filename?: string;
  onClick?: () => void;
}

interface DownloadMenuProps {
  label?: string;
  items: DownloadItem[];
  variant?: 'light' | 'dark';
}

export function DownloadMenu({ label = 'Download', items, variant = 'light' }: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const btnStyle =
    variant === 'dark'
      ? 'border-white bg-black text-white hover:bg-white hover:text-black'
      : 'border-black bg-white text-black hover:bg-black hover:text-white';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`cursor-pointer border px-6 py-3 text-[18px] font-bold transition-colors ${btnStyle}`}
      >
        {label} {open ? '▲' : '▼'}
      </button>

      {open && (
        <div className="absolute right-0 z-[1200] mt-1 min-w-[260px] border border-black bg-white text-black">
          {items.length === 0 ? (
            <div className="px-5 py-3 text-[16px] font-medium">Data not available</div>
          ) : (
            <ul className="divide-y divide-black">
              {items.map((item) => (
                <li key={item.label}>
                  {item.href ? (
                    <a
                      href={item.href}
                      download={item.filename}
                      onClick={() => setOpen(false)}
                      className="block px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        item.onClick?.();
                        setOpen(false);
                      }}
                      className="block w-full cursor-pointer px-5 py-3 text-left text-[16px] font-bold text-black hover:bg-black hover:text-white"
                    >
                      {item.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
