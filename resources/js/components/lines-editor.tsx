import { Button, Segmented, SelectInput, TextInput } from '@/components/ui-kit';
import { useLocale, useT } from '@/lib/i18n';
import { centsToInput, money, qty } from '@/lib/money';
import { useUnitLabel } from '@/lib/units';
import { cn } from '@/lib/utils';
import type { JobLine, LineKind } from '@/types';
import { router, useForm } from '@inertiajs/react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import { useState } from 'react';

/*
 * Labour and parts lines with prices, shared by the job page and the quote page. `urls` says where a line is added,
 * changed and removed; everything else (look, typing "12,50", hourly rate as the default) is the same in both.
 */
export interface LineBilling {
    vatPayer: boolean;
    vatRate: number;
    hourlyRate: number;
    units: string[];
}
export interface LineUrls {
    store: string;
    update: (id: number) => string;
    destroy: (id: number) => string;
}
export type LineTotals = { subtotal: number; vat: number; total: number };

const opts = { preserveScroll: true, preserveState: true };

const th = 'border-line border-y bg-subtle px-3 py-2 text-left text-[12.5px] font-medium text-muted-foreground whitespace-nowrap';
const td = 'border-line border-b px-3 py-2.5 align-middle';

export function LinesTable({ lines, locked, billing, urls }: { lines: JobLine[]; locked: boolean; billing: LineBilling; urls: LineUrls }) {
    const t = useT();
    const [editing, setEditing] = useState<number | null>(null);

    if (lines.length === 0) {
        return (
            <p className="text-muted-foreground border-line border-t px-4 py-5 text-[13.5px]">
                {t('No lines yet. Add the labour and the parts used.')}
            </p>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13.5px]">
                <thead>
                    <tr>
                        <th className={th + ' pl-4'}>{t('Description')}</th>
                        <th className={th + ' text-right'}>{t('Qty')}</th>
                        <th className={th}>{t('Unit')}</th>
                        <th className={th + ' text-right'}>{t('Price')}</th>
                        <th className={th + ' text-right'}>{t('Sum')}</th>
                        <th className={th + ' w-[84px] pr-4'} aria-label={t('Actions')} />
                    </tr>
                </thead>
                <tbody>
                    {lines.map((l) =>
                        editing === l.id ? (
                            <EditLineRow key={l.id} line={l} billing={billing} urls={urls} onDone={() => setEditing(null)} />
                        ) : (
                            <LineRow key={l.id} line={l} locked={locked} urls={urls} onEdit={() => setEditing(l.id)} />
                        ),
                    )}
                </tbody>
            </table>
        </div>
    );
}

function KindLabel({ kind }: { kind: LineKind }) {
    const t = useT();
    return (
        <span
            className={cn(
                'mr-2 inline-block rounded px-1.5 py-px text-[11px] font-medium',
                kind === 'labour' ? 'bg-p-soft text-p-ink' : 'bg-subtle text-fg-2',
            )}
        >
            {kind === 'labour' ? t('Labour') : t('Part')}
        </span>
    );
}

function LineRow({ line, locked, urls, onEdit }: { line: JobLine; locked: boolean; urls: LineUrls; onEdit: () => void }) {
    const t = useT();
    const locale = useLocale();
    const unit = useUnitLabel();
    return (
        <tr className="group">
            <td className={td + ' pl-4'}>
                <KindLabel kind={line.kind} />
                {line.description}
            </td>
            <td className={td + ' text-right'}>{qty(line.quantity, locale)}</td>
            <td className={td + ' text-muted-foreground'}>{unit(line.unit)}</td>
            <td className={td + ' text-right whitespace-nowrap'}>{money(line.unitPrice, locale)}</td>
            <td className={td + ' text-right font-medium whitespace-nowrap'}>{money(line.total, locale)}</td>
            <td className={td + ' pr-4 text-right whitespace-nowrap'}>
                {!locked && (
                    <span className="inline-flex gap-0.5 opacity-60 group-hover:opacity-100">
                        <button
                            type="button"
                            onClick={onEdit}
                            aria-label={t('Edit')}
                            title={t('Edit')}
                            className="hover:bg-subtle grid size-7 place-items-center rounded-md"
                        >
                            <Pencil className="size-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => router.delete(urls.destroy(line.id), opts)}
                            aria-label={t('Remove')}
                            title={t('Remove')}
                            className="text-over-ink hover:bg-over-bg grid size-7 place-items-center rounded-md"
                        >
                            <X className="size-4" />
                        </button>
                    </span>
                )}
            </td>
        </tr>
    );
}

type LineForm = { kind: LineKind; description: string; quantity: string; unit: string; unit_price: string };

function LineInputs({ form, billing, compact }: { form: ReturnType<typeof useForm<LineForm>>; billing: LineBilling; compact?: boolean }) {
    const t = useT();
    const unit = useUnitLabel();
    const err = form.errors as Partial<Record<keyof LineForm, string>>;
    return (
        <>
            <TextInput
                aria-label={t('Description')}
                placeholder={form.data.kind === 'labour' ? t('e.g. Engine diagnostics') : t('e.g. Oil filter')}
                value={form.data.description}
                aria-invalid={!!err.description}
                onChange={(e) => form.setData('description', e.target.value)}
                className={compact ? 'h-8' : ''}
            />
            <TextInput
                aria-label={t('Qty')}
                inputMode="decimal"
                value={form.data.quantity}
                aria-invalid={!!err.quantity}
                onChange={(e) => form.setData('quantity', e.target.value)}
                className={cn('text-right', compact && 'h-8')}
            />
            <SelectInput
                aria-label={t('Unit')}
                value={form.data.unit}
                onChange={(e) => form.setData('unit', e.target.value)}
                className={compact ? 'h-8' : ''}
            >
                {billing.units.map((u) => (
                    <option key={u} value={u}>
                        {unit(u)}
                    </option>
                ))}
            </SelectInput>
            <TextInput
                aria-label={t('Price, €')}
                inputMode="decimal"
                value={form.data.unit_price}
                aria-invalid={!!err.unit_price}
                onChange={(e) => form.setData('unit_price', e.target.value)}
                className={cn('text-right', compact && 'h-8')}
            />
        </>
    );
}

function EditLineRow({ line, billing, urls, onDone }: { line: JobLine; billing: LineBilling; urls: LineUrls; onDone: () => void }) {
    const t = useT();
    const form = useForm<LineForm>({
        kind: line.kind,
        description: line.description,
        quantity: String(line.quantity),
        unit: line.unit,
        unit_price: centsToInput(line.unitPrice),
    });
    const save = () => form.patch(urls.update(line.id), { ...opts, onSuccess: onDone });
    return (
        <tr className="bg-hover">
            <td colSpan={6} className={td + ' px-4'}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        save();
                    }}
                    className="grid items-center gap-2 md:grid-cols-[minmax(0,1fr)_80px_90px_100px_auto]"
                >
                    <LineInputs form={form} billing={billing} compact />
                    <span className="flex gap-1">
                        <Button size="sm" variant="primary" type="submit" icon={Check} disabled={form.processing}>
                            {t('Save')}
                        </Button>
                        <Button size="sm" onClick={onDone}>
                            {t('Cancel')}
                        </Button>
                    </span>
                </form>
                <FormErrors errors={form.errors} />
            </td>
        </tr>
    );
}

export function AddLine({ billing, urls }: { billing: LineBilling; urls: LineUrls }) {
    const t = useT();
    const blank = (kind: LineKind): LineForm => ({
        kind,
        description: '',
        quantity: '1',
        unit: kind === 'labour' ? 'h' : 'pcs',
        unit_price: kind === 'labour' && billing.hourlyRate ? centsToInput(billing.hourlyRate) : '',
    });
    const form = useForm<LineForm>(blank('labour'));

    const setKind = (kind: LineKind) => {
        // Switching the kind resets unit and price to what fits, but keeps a typed description.
        const b = blank(kind);
        form.setData({ ...b, description: form.data.description });
    };

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post(urls.store, {
                    ...opts,
                    onSuccess: () => form.setData({ ...blank(form.data.kind) }),
                });
            }}
            className="border-line flex flex-col gap-2.5 border-t px-4 py-3.5"
        >
            <div className="flex items-center gap-3">
                <Segmented<LineKind>
                    value={form.data.kind}
                    onChange={setKind}
                    options={[
                        { value: 'labour', label: t('Labour') },
                        { value: 'part', label: t('Part') },
                    ]}
                />
                <span className="text-muted-foreground hidden text-[12.5px] md:inline">
                    {form.data.kind === 'labour' && billing.hourlyRate ? t('Hourly rate from Settings') : t('Add one line per part')}
                </span>
            </div>
            <div className="grid items-center gap-2 md:grid-cols-[minmax(0,1fr)_80px_90px_100px_auto]">
                <LineInputs form={form} billing={billing} />
                <Button type="submit" icon={Plus} disabled={form.processing || !form.data.description.trim()}>
                    {t('Add')}
                </Button>
            </div>
            <FormErrors errors={form.errors} />
        </form>
    );
}

function FormErrors({ errors }: { errors: Record<string, string | undefined> }) {
    const list = Object.values(errors).filter(Boolean);
    if (list.length === 0) return null;
    return <p className="text-over-ink mt-1.5 text-[12.5px] font-medium">{list.join(' ')}</p>;
}

export function Totals({ totals, billing }: { totals: LineTotals; billing: LineBilling }) {
    const t = useT();
    const locale = useLocale();
    const row = 'flex justify-between gap-8';
    return (
        <div className="border-line flex justify-end border-t px-4 py-3.5">
            <dl className="flex w-full max-w-[280px] flex-col gap-1 text-[13.5px]">
                {billing.vatPayer && (
                    <>
                        <div className={row}>
                            <dt className="text-muted-foreground">{t('Without VAT')}</dt>
                            <dd>{money(totals.subtotal, locale)}</dd>
                        </div>
                        <div className={row}>
                            <dt className="text-muted-foreground">{t('VAT :rate%', { rate: billing.vatRate })}</dt>
                            <dd>{money(totals.vat, locale)}</dd>
                        </div>
                    </>
                )}
                <div className={cn(row, 'border-line mt-1 border-t pt-2 text-[15px] font-semibold')}>
                    <dt>{t('Total')}</dt>
                    <dd>{money(totals.total, locale)}</dd>
                </div>
            </dl>
        </div>
    );
}
