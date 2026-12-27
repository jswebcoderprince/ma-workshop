import { SheetSection, SideSheet } from '@/components/side-sheet';
import { Button, Field, Plate, TextInput } from '@/components/ui-kit';
import { getJson } from '@/lib/calendar';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useVehicleLabels, VEHICLE_ICON, VEHICLE_TYPES } from '@/lib/vehicles';
import type { VehicleType, VehicleView } from '@/types';
import { useForm } from '@inertiajs/react';
import { FileText, Plus, Search, UserPlus, X } from 'lucide-react';
import { useEffect, useState, type FormEventHandler } from 'react';

type Found = { id: number; name: string; phone: string | null; vehicles: VehicleView[] };

const textarea =
    'border-line-strong bg-panel focus:border-p w-full rounded-md border px-3 py-2 text-[14px] outline-none focus:shadow-[0_0_0_3px_var(--p-soft)]';

/** New quote: who it is for (existing or new customer), which vehicle (optional) and what the work is. Lines come next. */
export function QuoteForm({ open, onClose }: { open: boolean; onClose: () => void }) {
    const t = useT();
    const typeLabel = useVehicleLabels();
    const [customer, setCustomer] = useState<Found | null>(null);
    const [newCustomer, setNewCustomer] = useState(false);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Found[]>([]);
    const [newVehicle, setNewVehicle] = useState(false);
    const form = useForm({
        customer_id: null as number | null,
        customer: { name: '', phone: '' },
        vehicle_id: null as number | null,
        vehicle: { type: 'car' as VehicleType, make_model: '', plate: '' },
        title: '',
    });
    const d = form.data;
    const errors = form.errors as Record<string, string | undefined>;

    useEffect(() => {
        const q = query.trim();
        if (customer || newCustomer || q.length < 2) {
            setResults([]);
            return;
        }
        const ctrl = new AbortController();
        const id = setTimeout(
            () =>
                getJson<Found[]>(route('customers.search', { q }), ctrl.signal)
                    .then(setResults)
                    .catch(() => {}),
            200,
        );
        return () => {
            clearTimeout(id);
            ctrl.abort();
        };
    }, [query, customer, newCustomer]);

    function pick(c: Found) {
        setCustomer(c);
        setNewCustomer(false);
        setResults([]);
        setNewVehicle(false);
        form.setData((x) => ({ ...x, customer_id: c.id, vehicle_id: c.vehicles.length === 1 ? c.vehicles[0].id : null }));
    }

    function startNewCustomer() {
        const q = query.trim();
        const isPhone = q !== '' && !/[a-zA-Z]/.test(q);
        setNewCustomer(true);
        setResults([]);
        form.setData((x) => ({ ...x, customer_id: null, vehicle_id: null, customer: { name: isPhone ? '' : q, phone: isPhone ? q : '' } }));
    }

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        form.transform((x) => ({
            ...x,
            customer: x.customer_id ? null : x.customer,
            vehicle_id: newVehicle ? null : x.vehicle_id,
            vehicle: newVehicle || (!x.customer_id && x.vehicle.make_model.trim()) ? x.vehicle : null,
        }));
        form.post(route('quotes.store'));
    };

    const canSubmit = !form.processing && (customer || (newCustomer && d.customer.name.trim())) && d.title.trim();
    const showNewVehicle = newCustomer || newVehicle;

    return (
        <SideSheet
            open={open}
            onClose={onClose}
            eyebrow={
                <>
                    <FileText className="size-4" /> {t('New quote')}
                </>
            }
            title={t('Prepare a quote')}
            footer={
                <>
                    <Button variant="primary" icon={Plus} disabled={!canSubmit} onClick={submit}>
                        {t('Create quote')}
                    </Button>
                    <Button onClick={onClose}>{t('Cancel')}</Button>
                </>
            }
        >
            <form onSubmit={submit} className="flex flex-col gap-5">
                <SheetSection title={t('Customer')}>
                    {customer ? (
                        <div className="border-line flex items-center gap-3 rounded-lg border px-3 py-2.5">
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold">{customer.name}</span>
                                <span className="text-muted-foreground block text-[12.5px]">{customer.phone}</span>
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    setCustomer(null);
                                    form.setData((x) => ({ ...x, customer_id: null, vehicle_id: null }));
                                }}
                                className="text-muted-foreground hover:text-fg rounded-md p-1"
                                aria-label={t('Change')}
                            >
                                <X className="size-4" />
                            </button>
                        </div>
                    ) : newCustomer ? (
                        <div className="flex flex-col gap-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Field label={t('Name')} error={errors['customer.name']}>
                                    <TextInput
                                        autoFocus
                                        value={d.customer.name}
                                        onChange={(e) => form.setData('customer', { ...d.customer, name: e.target.value })}
                                    />
                                </Field>
                                <Field label={t('Phone')} error={errors['customer.phone']}>
                                    <TextInput
                                        inputMode="tel"
                                        value={d.customer.phone}
                                        onChange={(e) => form.setData('customer', { ...d.customer, phone: e.target.value })}
                                    />
                                </Field>
                            </div>
                            <button
                                type="button"
                                onClick={() => setNewCustomer(false)}
                                className="text-p self-start text-[12.5px] font-semibold hover:underline"
                            >
                                {t('Pick an existing customer instead')}
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            <div className="relative">
                                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                                <TextInput
                                    autoFocus
                                    className="pl-9"
                                    placeholder={t('Name, phone, plate or make')}
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                />
                            </div>
                            {results.length > 0 && (
                                <div className="border-line divide-line divide-y overflow-hidden rounded-lg border">
                                    {results.map((c) => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => pick(c)}
                                            className="hover:bg-subtle flex w-full items-center gap-3 px-3 py-2 text-left"
                                        >
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-[13.5px] font-semibold">{c.name}</span>
                                                <span className="text-muted-foreground block truncate text-[12px]">
                                                    {c.phone} {c.vehicles.length > 0 && `· ${c.vehicles.map((v) => v.make).join(', ')}`}
                                                </span>
                                            </span>
                                            {c.vehicles[0]?.plate && <Plate value={c.vehicles[0].plate} />}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {query.trim().length >= 2 && results.length === 0 && (
                                <p className="text-muted-foreground text-[12.5px]">{t('No customer found.')}</p>
                            )}
                            <Button size="sm" icon={UserPlus} className="self-start" onClick={startNewCustomer}>
                                {t('New customer')}
                            </Button>
                        </div>
                    )}
                </SheetSection>

                {(customer || newCustomer) && (
                    <SheetSection title={t('Vehicle (optional)')}>
                        {customer && customer.vehicles.length > 0 && (
                            <div className="mb-3 flex flex-wrap gap-2">
                                {customer.vehicles.map((v) => {
                                    const Icon = VEHICLE_ICON[v.type];
                                    const on = !newVehicle && d.vehicle_id === v.id;
                                    return (
                                        <button
                                            key={v.id}
                                            type="button"
                                            aria-pressed={on}
                                            onClick={() => {
                                                setNewVehicle(false);
                                                form.setData('vehicle_id', on ? null : v.id);
                                            }}
                                            className={cn(
                                                'flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium',
                                                on ? 'border-p bg-p-soft text-p-ink' : 'border-line-strong hover:bg-subtle',
                                            )}
                                        >
                                            <Icon className="size-4" /> {v.make} {v.plate && <Plate value={v.plate} />}
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    aria-pressed={newVehicle}
                                    onClick={() => setNewVehicle(!newVehicle)}
                                    className={cn(
                                        'flex items-center gap-1.5 rounded-lg border border-dashed px-3 py-2 text-[13px] font-medium',
                                        newVehicle ? 'border-p text-p' : 'border-line-strong text-fg-2 hover:bg-subtle',
                                    )}
                                >
                                    <Plus className="size-4" /> {t('Another vehicle')}
                                </button>
                            </div>
                        )}
                        {(showNewVehicle || (customer && customer.vehicles.length === 0)) && (
                            <div className="flex flex-col gap-3">
                                <div className="flex flex-wrap gap-2">
                                    {VEHICLE_TYPES.map((type) => {
                                        const Icon = VEHICLE_ICON[type];
                                        return (
                                            <button
                                                key={type}
                                                type="button"
                                                aria-pressed={d.vehicle.type === type}
                                                onClick={() => {
                                                    if (customer) setNewVehicle(true);
                                                    form.setData('vehicle', { ...d.vehicle, type });
                                                }}
                                                className={cn(
                                                    'flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[13px] font-medium',
                                                    d.vehicle.type === type ? 'border-p bg-p-soft text-p-ink' : 'border-line-strong',
                                                )}
                                            >
                                                <Icon className="size-4" /> {typeLabel(type)}
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
                                    <Field label={t('Make and model')} error={errors['vehicle.make_model']}>
                                        <TextInput
                                            value={d.vehicle.make_model}
                                            onChange={(e) => {
                                                if (customer) setNewVehicle(true);
                                                form.setData('vehicle', { ...d.vehicle, make_model: e.target.value });
                                            }}
                                        />
                                    </Field>
                                    <Field label={t('Plate')} error={errors['vehicle.plate']}>
                                        <TextInput
                                            value={d.vehicle.plate}
                                            onChange={(e) => form.setData('vehicle', { ...d.vehicle, plate: e.target.value })}
                                        />
                                    </Field>
                                </div>
                            </div>
                        )}
                        {errors.vehicle_id && <p className="text-over-ink mt-2 text-[12px]">{errors.vehicle_id}</p>}
                    </SheetSection>
                )}

                <SheetSection title={t('Work to be done')}>
                    <textarea
                        rows={3}
                        className={textarea}
                        placeholder={t('e.g. Timing belt replacement')}
                        value={d.title}
                        onChange={(e) => form.setData('title', e.target.value)}
                    />
                    {errors.title && <p className="text-over-ink mt-1 text-[12px]">{errors.title}</p>}
                    <p className="text-muted-foreground mt-2 text-[12.5px]">{t('The labour and parts with prices are added on the next page.')}</p>
                </SheetSection>
            </form>
        </SideSheet>
    );
}
