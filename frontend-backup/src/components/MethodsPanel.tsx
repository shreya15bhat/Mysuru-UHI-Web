import { useState } from 'react';

interface MethodsPanelProps {
  title?: string;
  items: { heading: string; detail: string }[];
}

export function MethodsPanel({ title = 'Methods', items }: MethodsPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="w-full border-t border-black bg-white px-6 py-8 md:px-12 lg:px-16">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between border border-black bg-white px-6 py-4 text-left text-[18px] font-bold text-black hover:bg-black hover:text-white"
      >
        <span>{title}</span>
        <span>{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="border-x border-b border-black bg-white p-6 md:p-8">
          <dl className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {items.map((item) => (
              <div key={item.heading} className="border-l-2 border-black pl-4">
                <dt className="text-[18px] font-bold text-black">{item.heading}</dt>
                <dd className="mt-1 text-[16px] font-medium text-black">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
