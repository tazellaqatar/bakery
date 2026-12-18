export function Marquee({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const items = Array.from({ length: 8 });
  return (
    <div className={`overflow-hidden whitespace-nowrap ${className}`}>
      <div className="flex w-max animate-marquee">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0" aria-hidden={copy === 1}>
            {items.map((_, index) => (
              <span
                key={index}
                className="flex items-center gap-6 pr-6 text-[10px] font-semibold uppercase tracking-[0.32em]"
              >
                {text}
                <span className="text-xs">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
