import { AddLine, LinesTable, Totals, type LineBilling, type LineUrls } from '@/components/lines-editor';
import { Button, ButtonLink, Card, CardHeader, Field, Plate, SelectInput, TextInput, buttonClasses } from '@/components/ui-kit';
import AppLayout from '@/layouts/app-layout';
import { formatDate } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { money } from '@/lib/money';
import { cn } from '@/lib/utils';
import { useQuoteStatusLabel, type QuoteStatus } from '@/pages/quotes/index';
import type { JobLine, VehicleView } from '@/types';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { CalendarPlus, Check, CircleCheck, CircleX, FilePlus2, Lock, Pencil, Printer, RotateCcw, Trash2, Wrench } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface Quote {
    id: number;
    number: string;
    title: string;
    notes: string | null;
    status: QuoteStatus;
    issuedOn: string;
    validUntil: string;
    customer: {
        id: number;
        name: string;
        phone: string | null;
        email: string | null;
        company_code: string | null;
        vat_code: string | null;
        address: string | null;
    };
    vehicle: VehicleView | null;
    vehicles: VehicleView[];
    job: { id: number; number: string } | null;
    acceptedAt: string | null;
}
interface Props {
    quote: Quote;
    lines: JobLine[];
    totals: { subtotal: number; vat: number; total: number };
    jobs: { id: number; number: string; date: string; description: string; vehicle: string | null }[];
    billing: LineBilling & { today: string };
}

const opts = { preserveScroll: true, preserveState: true };
const textarea =
    'border-line-strong bg-panel focus:border-p w-full rounded-md border px-3 py-2 text-[14px] outline-none focus:shadow-[0_0_0_3px_var(--p-soft)]';

export default function QuotePage({ quote, lines, totals, jobs, billing }: Props) {
    const t = useT();
    const locale = useLocale();
    const label = useQuoteStatusLabel();
    const errors = usePage().props.errors as Record<string, string>;
    const [editing, setEditing] = useState(false);
    const open = quote.status === 'open';
    const expired = open && quote.validUntil < billing.today;
    const urls: LineUrls = {
        store: route('quote-lines.store', quote.id),
        update: (id) => route('quote-lines.update', id),
        destroy: (id) => route('quote-lines.destroy', id),
    };

    return (
        <AppLayout
            title={t('Quote :n', { n: quote.number })}
            crumbs={[{ label: t('Quotes'), href: route('quotes') }]}
            titleExtra={
                <span
                    className={cn(
                        'rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
                        quote.status === 'accepted'
                            ? 'bg-ok-soft text-ok-ink'
                            : quote.status === 'declined'
                              ? 'bg-subtle text-fg-2'
                              : 'bg-p-soft text-p-ink',
                    )}
                >
                    {label(quote.status)}
                </span>
            }
            subtitle={[quote.customer.name, quote.vehicle?.make].filter(Boolean).join(' · ')}
            actions={
                <>
                    <a href={route('quotes.print', quote.id)} target="_blank" rel="noopener" className={buttonClasses(open ? 'default' : 'primary')}>
                        <Printer className="size-[17px]" strokeWidth={1.8} />
                        {t('Print or PDF')}
                    </a>
                    {open && (
                        <ButtonLink href={route('quotes.book', quote.id)} variant="primary" icon={CalendarPlus}>
                            {t('Accepted: book a job')}
                        </ButtonLink>
                    )}
                </>
            }
        >
            {(errors.quote || errors.lines) && <p className="text-over-ink text-[13px] font-medium">{errors.quote || errors.lines}</p>}

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="flex min-w-0 flex-col gap-5">
                    <Card>
                        <CardHeader title={t('Work and parts')} sub={billing.vatPayer ? t('Prices without VAT') : undefined} />
                        {!open && (
                            <p className="bg-subtle text-fg-2 border-line mx-4 mb-3 flex items-center gap-2 rounded-md border px-3 py-2 text-[13px]">
                                <Lock className="size-4 shrink-0" strokeWidth={1.8} />
                                {quote.status === 'accepted'
                                    ? t('The quote is in a job, so its lines are locked.')
                                    : t('The quote is declined. Open it again to change it.')}
                            </p>
                        )}
                        <LinesTable lines={lines} locked={!open} billing={billing} urls={urls} />
                        {open && <AddLine billing={billing} urls={urls} />}
                        <Totals totals={totals} billing={billing} />
                    </Card>

                    <Card className="p-4">
                        <div className="mb-2 flex items-center justify-between">
                            <h3 className="text-[15px] font-semibold">{t('Work to be done')}</h3>
                            {open && !editing && (
                                <button
                                    type="button"
                                    onClick={() => setEditing(true)}
                                    className="text-p flex items-center gap-1 text-[13px] font-semibold hover:underline"
                                >
                                    <Pencil className="size-3.5" /> {t('Edit')}
                                </button>
                            )}
                        </div>
                        {editing ? (
                            <DetailsForm quote={quote} onDone={() => setEditing(false)} />
                        ) : (
                            <>
                                <p className="text-fg-2 whitespace-pre-line">{quote.title}</p>
                                {quote.notes && (
                                    <p className="text-muted-foreground mt-3 text-[13px] whitespace-pre-line">
                                        <span className="text-fg-2 font-medium">{t('Notes for the customer')}:</span> {quote.notes}
                                    </p>
                                )}
                            </>
                        )}
                    </Card>
                </div>

                <div className="flex min-w-0 flex-col gap-5">
                    <Card className="p-4">
                        <div className="flex items-baseline justify-between gap-3">
                            <span className="text-[18px] font-semibold">{quote.number}</span>
                            <span className="text-[15px] font-semibold">{money(totals.total, locale)}</span>
                        </div>
                        <dl className="mt-2 text-[13px]">
                            <Row term={t('Date')}>{formatDate(quote.issuedOn, locale, false)}</Row>
                            <Row term={t('Valid until')}>
                                <span className={cn(expired && 'text-over-ink font-medium')}>{formatDate(quote.validUntil, locale, false)}</span>
                            </Row>
                        </dl>
                        <p className="text-muted-foreground mt-3 text-[12.5px]">{t('A quote is not an invoice: no invoice number is used.')}</p>
                    </Card>

                    <Answer quote={quote} jobs={jobs} hasLines={lines.length > 0} />

                    <Card className="divide-line flex flex-col divide-y">
                        <Block title={t('Customer')}>
                            <Link href={route('customers', { customer: quote.customer.id })} className="font-semibold hover:underline">
                                {quote.customer.name}
                            </Link>
                            {quote.customer.phone && (
                                <a href={`tel:${quote.customer.phone.replace(/\s+/g, '')}`} className="text-p block text-[13.5px] hover:underline">
                                    {quote.customer.phone}
                                </a>
                            )}
                            {quote.customer.email && <div className="text-fg-2 text-[13.5px]">{quote.customer.email}</div>}
                        </Block>
                        {quote.vehicle && (
                            <Block title={t('Vehicle')}>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">{quote.vehicle.make}</span>
                                    {quote.vehicle.year && <span className="text-muted-foreground">{quote.vehicle.year}</span>}
                                    <Plate value={quote.vehicle.plate} />
                                </div>
                            </Block>
                        )}
                    </Card>

                    {quote.status !== 'accepted' && <DeleteQuote id={quote.id} />}
                </div>
            </div>
        </AppLayout>
    );
}

/** The customer's answer: book a new job, add to a booked one, or declined. */
function Answer({ quote, jobs, hasLines }: { quote: Quote; jobs: Props['jobs']; hasLines: boolean }) {
    const t = useT();
    const locale = useLocale();
    if (quote.status === 'accepted') {
        return (
            <Card className="p-4">
                <h3 className="text-ok-ink mb-1.5 flex items-center gap-2 text-[15px] font-semibold">
                    <CircleCheck className="size-[18px]" strokeWidth={1.9} /> {t('Accepted')}
                </h3>
                <p className="text-fg-2 text-[13.5px]">
                    {t('Its lines are in job')}{' '}
                    {quote.job ? (
                        <Link href={route('jobs.show', quote.job.id)} className="text-p font-semibold hover:underline">
                            #{quote.job.number}
                        </Link>
                    ) : (
                        '—'
                    )}
                    {quote.acceptedAt && ` · ${formatDate(quote.acceptedAt, locale, false)}`}
                </p>
                <p className="text-muted-foreground mt-2 text-[12.5px]">{t('Issue the invoice from that job page when the work is done.')}</p>
            </Card>
        );
    }
    if (quote.status === 'declined') {
        return (
            <Card className="p-4">
                <h3 className="text-fg-2 mb-2 flex items-center gap-2 text-[15px] font-semibold">
                    <CircleX className="size-[18px]" strokeWidth={1.9} /> {t('Declined')}
                </h3>
                <Button size="sm" icon={RotateCcw} onClick={() => router.post(route('quotes.status', quote.id), { status: 'open' }, opts)}>
                    {t('Open again')}
                </Button>
            </Card>
        );
    }
    return (
        <Card className="p-4">
            <h3 className="mb-1 text-[15px] font-semibold">{t('Customer’s answer')}</h3>
            <p className="text-muted-foreground mb-3 text-[12.5px]">
                {t('When the customer says yes, the lines go into a job. Nothing is typed again.')}
            </p>
            <div className="flex flex-col gap-2">
                <ButtonLink
                    href={route('quotes.book', quote.id)}
                    variant="primary"
                    icon={CalendarPlus}
                    className={cn(!hasLines && 'pointer-events-none opacity-60')}
                >
                    {t('Accepted: book a job')}
                </ButtonLink>
                {jobs.length > 0 && (
                    <details className="border-line rounded-lg border">
                        <summary className="hover:bg-subtle flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-semibold">
                            <FilePlus2 className="size-4" strokeWidth={1.8} /> {t('Add to a job already booked')}
                        </summary>
                        <ul className="divide-line border-line divide-y border-t">
                            {jobs.map((j) => (
                                <li key={j.id} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                                    <Wrench className="text-muted-foreground size-4 shrink-0" strokeWidth={1.8} />
                                    <span className="min-w-0 flex-1">
                                        <span className="font-semibold">#{j.number}</span> · {formatDate(j.date, locale, false)}
                                        <span className="text-muted-foreground block truncate text-[12px]">
                                            {[j.vehicle, j.description].filter(Boolean).join(' · ')}
                                        </span>
                                    </span>
                                    <Button
                                        size="sm"
                                        onClick={() => router.post(route('quotes.attach', [quote.id, j.id]), {}, opts)}
                                        disabled={!hasLines}
                                    >
                                        {t('Add')}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </details>
                )}
                <Button
                    size="sm"
                    variant="ghost"
                    icon={CircleX}
                    onClick={() => router.post(route('quotes.status', quote.id), { status: 'declined' }, opts)}
                >
                    {t('Customer declined')}
                </Button>
            </div>
            {!hasLines && <p className="text-muted-foreground mt-2 text-[12.5px]">{t('Add the work and parts first.')}</p>}
        </Card>
    );
}

function DetailsForm({ quote, onDone }: { quote: Quote; onDone: () => void }) {
    const t = useT();
    const form = useForm({ title: quote.title, notes: quote.notes ?? '', valid_until: quote.validUntil, vehicle_id: quote.vehicle?.id ?? null });
    return (
        <div className="flex flex-col gap-3">
            <Field label={t('Work to be done')} error={form.errors.title}>
                <textarea rows={3} className={textarea} value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} />
            </Field>
            <Field label={t('Notes for the customer')} error={form.errors.notes}>
                <textarea
                    rows={2}
                    className={textarea}
                    placeholder={t('e.g. Parts can be ordered within 2 days.')}
                    value={form.data.notes}
                    onChange={(e) => form.setData('notes', e.target.value)}
                />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('Valid until')} error={form.errors.valid_until}>
                    <TextInput type="date" value={form.data.valid_until} onChange={(e) => form.setData('valid_until', e.target.value)} />
                </Field>
                <Field label={t('Vehicle')} error={form.errors.vehicle_id}>
                    <SelectInput
                        value={form.data.vehicle_id ?? ''}
                        onChange={(e) => form.setData('vehicle_id', e.target.value ? Number(e.target.value) : null)}
                    >
                        <option value="">—</option>
                        {quote.vehicles.map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.make} {v.plate ?? ''}
                            </option>
                        ))}
                    </SelectInput>
                </Field>
            </div>
            <div className="flex gap-2">
                <Button
                    size="sm"
                    variant="primary"
                    icon={Check}
                    disabled={form.processing}
                    onClick={() => form.patch(route('quotes.update', quote.id), { ...opts, onSuccess: onDone })}
                >
                    {t('Save')}
                </Button>
                <Button size="sm" onClick={onDone}>
                    {t('Cancel')}
                </Button>
            </div>
        </div>
    );
}

function DeleteQuote({ id }: { id: number }) {
    const t = useT();
    const [armed, setArmed] = useState(false);
    return armed ? (
        <span className="flex gap-1.5">
            <Button size="sm" variant="danger" icon={Trash2} onClick={() => router.delete(route('quotes.destroy', id))}>
                {t('Delete quote')}
            </Button>
            <Button size="sm" onClick={() => setArmed(false)}>
                {t('Cancel')}
            </Button>
        </span>
    ) : (
        <button
            type="button"
            onClick={() => setArmed(true)}
            className="text-over-ink flex items-center gap-1.5 self-start text-[13px] font-semibold hover:underline"
        >
            <Trash2 className="size-4" /> {t('Delete quote')}
        </button>
    );
}

function Row({ term, children }: { term: string; children: ReactNode }) {
    return (
        <div className="flex justify-between">
            <dt className="text-muted-foreground">{term}</dt>
            <dd>{children}</dd>
        </div>
    );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-1 px-4 py-3.5">
            <h3 className="text-muted-foreground mb-0.5 text-[12.5px] font-medium">{title}</h3>
            {children}
        </section>
    );
}
