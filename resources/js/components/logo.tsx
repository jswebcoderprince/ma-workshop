import { cn } from '@/lib/utils';

/*
 * MA Engine Lab logo (file from the client, 2026-12-22, public/brand/). The original has light grey parts for dark
 * backgrounds; the "on-light" copy has them dark grey so the logo stays readable on white. Teal is the same in both.
 * "mark" is the MA sign alone, for small places such as the collapsed menu.
 */
// The files are cut to the edges of the drawing, so a height here is the logo's real height.
const RATIO = { full: 593 / 238, mark: 588 / 162 } as const;

export function BrandLogo({
    variant = 'full',
    on = 'auto',
    height,
    className,
}: {
    variant?: 'full' | 'mark';
    /** auto: follows light/dark mode. light / dark: the background is always that (print, login side). */
    on?: 'auto' | 'light' | 'dark';
    height: number;
    className?: string;
}) {
    const file = variant === 'full' ? 'ma-logo' : 'ma-mark';
    const size = { height, width: Math.round(height * RATIO[variant]) };
    const img = (tone: 'light' | 'dark', extra?: string) => (
        <img
            src={`/brand/${file}-on-${tone}.svg`}
            alt="MA Engine Lab"
            draggable={false}
            {...size}
            className={cn('block max-w-none shrink-0 select-none', extra, className)}
        />
    );
    if (on !== 'auto') return img(on);
    return (
        <>
            {img('light', 'dark:hidden')}
            {img('dark', 'hidden dark:block')}
        </>
    );
}
