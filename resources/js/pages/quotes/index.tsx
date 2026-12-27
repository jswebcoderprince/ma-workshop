import { Pager } from '@/components/pager';
import { QuoteForm } from '@/components/quote-form';
import { Button, Card, EmptyState, Segmented, TextInput } from '@/components/ui-kit';
import AppLayout from '@/layouts/app-layout';
import { formatDate } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { money } from '@/lib/money';
import { cn } from '@/lib/utils';
import { visitWith } from '@/lib/visit';
import type { Paged } from '@/types';
import { Link, router } from '@inertiajs/react';
import { FileText, Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type QuoteStatus = 'open' | 'accepted' | 'declined';
type Row = {
    id: number;
    number: string;
    title: string;
    status: QuoteStatus;
    issuedOn: string;
    validUntil: string;
    customer: { id: number; name: string; phone: string | null };
    vehicle: { make: string; plate: string | null } | null;
    total: number;
    job: { id: number; number: string } | null;
};
interface Props {
    filters: { status: QuoteStatus | 'all'; q: string };
    counts: Record<QuoteStatus | 'all', number>;
    today: string;
    quotes: Paged<Row>;
}

const ONLY = ['quotes', 'filters', 'counts'];

export function useQuoteStatusLabel() {
    const t = useT();
    return (s: QuoteStatus) => (s === 'open' ? t('Open quote') : s === 'accepted' ? t('Accepted') : t('Declined'));
}

export default function Quotes({ filters, counts, today, quotes }: Props) {
    const t = useT();
    const locale = useLocale();
    const label = useQuoteStatusLabel();
    const [q, setQ] = useState(filters.q);
    const [creating, setCreating] = useState(false);
    const first = useRef(true);

    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        const id = setTimeout(() => visitWith('q', q.trim(), ONLY), 300);
        return () => clearTimeout(id);
    }, [q]);

    return (
        <AppLayout
            title={t('Quotes')}
            subtitle={t('Price proposals for customers. They use their own numbers, never an invoice number.')}
            actions={
                <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
                    {t('New quote')}
                </Button>
            }
        >
            <Card>
                <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 md:px-5">
                    <label className="relative w-full md:w-[320px]">
                        <Search className="text-muted-foreground absolute top-[11px] left-3 size-4" strokeWidth={1.7} />
                        <TextInput
                            type="search"
                            className="pl-9"
                            placeholder={t('Number, customer or work')}
                            aria-label={t('Search quotes')}
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                        />
                    </label>
                    {/* on a phone the four filters scroll sideways instead of widening the page */}
                    <div className="max-w-full overflow-x-auto">
                        <Segmented
                            value={filters.status}
                            onChange={(v) => visitWith('status', v === 'open' ? null : v, ONLY)}
                            options={(['open', 'accepted', 'declined', 'all'] as const).map((s) => ({
                                value: s,
                                label: (
                                    <>
                                        {s === 'all' ? t('All quotes') : label(s)}
                                        <span className="text-faint text-[12px] tabular-nums">{counts[s]}</span>
                                    </>
                                ),
                            }))}
                        />
                    </div>
                </div>

                {quotes.data.length === 0 ? (
                    <EmptyState icon={FileText} title={filters.q ? t('No quotes match “:q”', { q: filters.q }) : t('No quotes here yet')}>
                        {t('Press “New quote”, add the labour and parts, then print it or save it as a PDF for the customer.')}
                    </EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                            <thead>
                                <tr className="bg-subtle text-muted-foreground text-left text-[13px]">
                                    <th className="border-line border-y py-2.5 pr-3 pl-5 font-medium">{t('Number')}</th>
                                    <th className="border-line border-y px-3 py-2.5 font-medium">{t('Customer')}</th>
                                    <th className="border-line border-y px-3 py-2.5 font-medium">{t('Work')}</th>
                                    <th className="border-line border-y px-3 py-2.5 text-right font-medium">{t('Total')}</th>
                                    <th className="border-line border-y px-3 py-2.5 font-medium">{t('Valid until')}</th>
                                    <th className="border-line border-y py-2.5 pr-5 pl-3 font-medium">{t('Status')}</th>
                                </tr>
                            </thead>
                            <tbody className="rows-in">
                                {quotes.data.map((x) => {
                                    const expired = x.status === 'open' && x.validUntil < today;
                                    return (
                                        <tr
                                            key={x.id}
                                            onClick={() => router.visit(route('quotes.show', x.id))}
                                            className="hover:bg-hover cursor-pointer [&:last-child>td]:border-b-0"
                                        >
                                            <td className="border-line border-b py-3 pr-3 pl-5 whitespace-nowrap">
                                                <Link
                                                    href={route('quotes.show', x.id)}
                                                    className="font-semibold hover:underline"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    {x.number}
                                                </Link>
                                                <div className="text-muted-foreground text-[12px]">{formatDate(x.issuedOn, locale, false)}</div>
                                            </td>
                                            <td className="border-line border-b px-3 py-3">
                                                <div className="font-medium">{x.customer.name}</div>
                                                {x.vehicle && <div className="text-muted-foreground text-[12.5px]">{x.vehicle.make}</div>}
                                            </td>
                                            <td className="border-line text-fg-2 max-w-[340px] truncate border-b px-3 py-3">{x.title}</td>
                                            <td className="border-line border-b px-3 py-3 text-right font-medium whitespace-nowrap">
                                                {money(x.total, locale)}
                                            </td>
                                            <td
                                                className={cn(
                                                    'border-line border-b px-3 py-3 whitespace-nowrap',
                                                    expired && 'text-over-ink font-medium',
                                                )}
                                            >
                                                {formatDate(x.validUntil, locale, false)}
                                            </td>
                                            <td className="border-line border-b py-3 pr-5 pl-3 whitespace-nowrap">
                                                <span
                                                    className={cn(
                                                        'text-[13px] font-medium',
                                                        x.status === 'accepted'
                                                            ? 'text-ok-ink'
                                                            : x.status === 'declined'
                                                              ? 'text-muted-foreground'
                                                              : 'text-p-ink',
                                                    )}
                                                >
                                                    {label(x.status)}
                                                </span>
                                                {x.job && <span className="text-muted-foreground text-[12.5px]"> · #{x.job.number}</span>}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pager page={quotes} />
            </Card>
            <QuoteForm open={creating} onClose={() => setCreating(false)} />
        </AppLayout>
    );
}
