interface PageHeaderProps {
  title: string;
  description?: string;
}

export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="mb-12 border-b border-black pb-8">
      <h1 className="text-[48px] font-bold leading-[1.08] tracking-tight text-black md:text-[56px]">
        {title}
      </h1>
      {description && (
        <p className="mt-4 max-w-4xl text-[18px] font-medium leading-relaxed text-black md:text-[20px]">
          {description}
        </p>
      )}
    </header>
  );
}
