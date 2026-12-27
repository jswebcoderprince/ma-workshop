import { BrandLogo } from '@/components/logo';
import { useT } from '@/lib/i18n';
import type { Party } from '@/types';
import { Head } from '@inertiajs/react';
import { ArrowLeft, Printer } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * An A4 page for printing or "Save as PDF" from the browser. Always black on white, also in dark mode.
 * The toolbar is hidden on paper (see `.no-print` in app.css).
 */
export function PrintSheet({ title, back, children }: { title: string; back: string; children: ReactNode }) {
    const t = useT();
    return (
        <div className="print-root min-h-screen bg-[#e9ebee] text-[#111] print:bg-white">
            <Head title={title} />
            <div className="no-print sticky top-0 z-10 flex items-center gap-3 border-b border-black/10 bg-white/90 px-4 py-2.5 backdrop-blur">
                <a href={back} className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13.5px] text-[#333] hover:bg-black/5">
                    <ArrowLeft className="size-4" /> {t('Back')}
                </a>
                <span className="flex-1 truncate text-center text-[13.5px] font-medium">{title}</span>
                <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex h-9 items-center gap-2 rounded-md bg-[#141618] px-3.5 text-[13.5px] font-semibold text-white hover:bg-black"
                >
                    <Printer className="size-4" /> {t('Print or save as PDF')}
                </button>
            </div>
            {/* On a phone the A4 preview scrolls sideways inside this box; the page itself stays phone-wide. */}
            <div className="overflow-x-auto print:overflow-visible">
                <div className="sheet mx-auto my-6 min-h-[297mm] w-[210mm] bg-white px-[16mm] py-[14mm] text-[12px] leading-[1.45] shadow-[0_2px_16px_rgba(0,0,0,.12)]">
                    {children}
                </div>
            </div>
        </div>
    );
}

/** Top of printed pages: the logo alone (the seller's details are in the invoice's own seller block). */
export function SheetCompany({ company }: { company: Party }) {
    return (
        <div aria-label={company.name}>
            <BrandLogo on="light" height={60} />
        </div>
    );
}

export function SheetLabel({ children }: { children: ReactNode }) {
    return <div className="mb-1 text-[10.5px] font-semibold text-[#666]">{children}</div>;
}

/** Seller or buyer block on printed invoices and quotes. */
export function PartyBlock({ title, party, code }: { title: string; party: Party; code?: string | null }) {
    const t = useT();
    const rows: [string, string | null | undefined][] = [
        [t('Company code'), code],
        [t('VAT code'), party.vat_code],
        [t('Address'), party.address],
        [t('Phone'), party.phone],
        [t('Email'), party.email],
    ];
    return (
        <div>
            <SheetLabel>{title}</SheetLabel>
            <div className="text-[14px] font-semibold">{party.name}</div>
            <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-[11.5px]">
                {rows
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                        <div key={k} className="contents">
                            <dt className="text-[#666]">{k}</dt>
                            <dd>{v}</dd>
                        </div>
                    ))}
            </dl>
        </div>
    );
}
