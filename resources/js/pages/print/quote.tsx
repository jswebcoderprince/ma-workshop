import { PartyBlock, PrintSheet, SheetCompany } from '@/components/print-sheet';
import { useLocale, useT } from '@/lib/i18n';
import { money, qty } from '@/lib/money';
import { useUnitLabel } from '@/lib/units';
import type { JobLine, Party } from '@/types';

interface Quote {
    id: number;
    number: string;
    title: string;
    notes: string | null;
    issuedOn: string;
    validUntil: string;
    seller: Party;
    buyer: Party;
    vehicle: string | null;
    vatPayer: boolean;
    vatRate: number;
    lines: JobLine[];
    subtotal: number;
    vat: number;
    total: number;
}

/** Printable quotation: the invoice layout, titled as a proposal, with its own number and "valid until". Not an invoice. */
export default function QuotePrint({ quote }: { quote: Quote }) {
    const t = useT();
    const locale = useLocale();
    const unit = useUnitLabel();
    const cell = 'border-b border-[#ccc] px-2 py-1.5 align-top';

    return (
        <PrintSheet title={quote.number} back={route('quotes.show', quote.id)}>
            <header className="flex items-start justify-between gap-6 border-b-2 border-[#141618] pb-4">
                <SheetCompany company={quote.seller} />
                <div className="text-right">
                    <div className="text-[18px] font-semibold">{t('Quotation')}</div>
                    <div className="text-[13px]">
                        {t('No.')} <b>{quote.number}</b>
                    </div>
                    <div className="text-[12px]">{quote.issuedOn}</div>
                </div>
            </header>

            <section className="mt-5 grid grid-cols-2 gap-6">
                <PartyBlock title={t('Service provider')} party={quote.seller} code={quote.seller.code} />
                <PartyBlock title={t('Customer')} party={quote.buyer} code={quote.buyer.company_code} />
            </section>

            <div className="mt-4 text-[12px]">
                <span className="text-[#666]">{t('Work')}:</span> <span className="whitespace-pre-line">{quote.title}</span>
                {quote.vehicle && (
                    <>
                        <br />
                        <span className="text-[#666]">{t('Vehicle')}:</span> {quote.vehicle}
                    </>
                )}
            </div>

            <table className="mt-3 w-full border-collapse text-[12px]">
                <thead>
                    <tr className="border-y-2 border-[#141618] text-left text-[11px]">
                        <th className="w-8 px-2 py-1.5">{t('No.')}</th>
                        <th className="px-2 py-1.5">{t('Description')}</th>
                        <th className="w-16 px-2 py-1.5 text-right">{t('Qty')}</th>
                        <th className="w-20 px-2 py-1.5">{t('Unit')}</th>
                        <th className="w-28 px-2 py-1.5 text-right">{quote.vatPayer ? t('Price without VAT') : t('Price')}</th>
                        <th className="w-28 px-2 py-1.5 text-right">{quote.vatPayer ? t('Sum without VAT') : t('Sum')}</th>
                    </tr>
                </thead>
                <tbody>
                    {quote.lines.map((l, i) => (
                        <tr key={l.id}>
                            <td className={cell}>{i + 1}</td>
                            <td className={cell}>
                                {l.description}
                                <span className="ml-1.5 text-[10.5px] text-[#777]">({l.kind === 'labour' ? t('Labour') : t('Part')})</span>
                            </td>
                            <td className={cell + ' text-right'}>{qty(l.quantity, locale)}</td>
                            <td className={cell}>{unit(l.unit)}</td>
                            <td className={cell + ' text-right whitespace-nowrap'}>{money(l.unitPrice, locale)}</td>
                            <td className={cell + ' text-right whitespace-nowrap'}>{money(l.total, locale)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <div className="mt-3 flex justify-end">
                <dl className="w-[260px] text-[12.5px]">
                    {quote.vatPayer && (
                        <>
                            <div className="flex justify-between py-0.5">
                                <dt>{t('Without VAT')}</dt>
                                <dd>{money(quote.subtotal, locale)}</dd>
                            </div>
                            <div className="flex justify-between py-0.5">
                                <dt>{t('VAT :rate%', { rate: quote.vatRate })}</dt>
                                <dd>{money(quote.vat, locale)}</dd>
                            </div>
                        </>
                    )}
                    <div className="mt-1 flex justify-between border-t-2 border-[#141618] pt-1.5 text-[14px] font-semibold">
                        <dt>{t('Total')}</dt>
                        <dd>{money(quote.total, locale)}</dd>
                    </div>
                </dl>
            </div>

            <p className="mt-5 text-[12px]">
                <span className="text-[#666]">{t('Valid until')}:</span> <b>{quote.validUntil}</b>
            </p>
            {quote.notes && <p className="mt-2 text-[12px] whitespace-pre-line">{quote.notes}</p>}
            <p className="mt-4 text-[11px] text-[#555]">
                {t('This is a price proposal, not an invoice. Final prices may change if more work or parts are needed.')}
            </p>
        </PrintSheet>
    );
}
