import { useId, type ReactNode } from 'react';
import { toggleSection, useSectionOpen } from '../sectionState.ts';

const titleClass = 'text-xs font-semibold tracking-wider text-sand-200/60 uppercase';

function CollapsibleSection({
  id,
  title,
  children,
  aside,
}: {
  id: string;
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  const open = useSectionOpen(id);
  const contentId = useId();
  return (
    <section className="space-y-2">
      <h3 className="-mx-2">
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-sun-400"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => toggleSection(id)}
        >
          <span className="flex items-center gap-2">
            <span
              className={`inline-block w-3 text-sand-200/60 transition-transform ${open ? 'rotate-90' : ''}`}
              aria-hidden
            >
              ▸
            </span>
            <span className={titleClass}>{title}</span>
          </span>
          {aside}
        </button>
      </h3>
      {open ? (
        <div id={contentId} className="space-y-2">
          {children}
        </div>
      ) : null}
    </section>
  );
}

/**
 * A titled block. With `collapse` (an id such as "island.market") it starts collapsed and opens
 * on a click on its title; the aside stays visible as a short summary.
 */
export function Section({
  title,
  children,
  aside,
  collapse,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
  collapse?: string;
}) {
  if (collapse) {
    return (
      <CollapsibleSection id={collapse} title={title} aside={aside}>
        {children}
      </CollapsibleSection>
    );
  }
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h3 className={titleClass}>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="h-full rounded-full bg-sun-400" style={{ width: `${percent}%` }} />
    </div>
  );
}
