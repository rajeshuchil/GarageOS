'use client';

import { useMutation } from '@tanstack/react-query';
import { odometerSchema, type OdometerReading } from '@garageos/shared';
import { Gauge, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { z } from 'zod';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { messageOf } from '@/lib/api-client';
import { formatKm } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useGarageApi } from './api';
import { dayOf } from './kit';

const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const SOURCE = { initial: 'At registration', manual: 'Entered', job_card: 'Job card' };

export function OdometerPanel({
  vehicleId,
  readings,
  locked,
}: {
  vehicleId: string;
  readings: OdometerReading[];
  locked: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [voiding, setVoiding] = useState<OdometerReading | null>(null);
  const valid = readings.filter((r) => !r.voidedAt).reverse();

  return (
    <Panel
      title="Odometer history"
      actions={
        !locked && (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus aria-hidden /> Add reading
          </Button>
        )
      }
    >
      {readings.length === 0 ? (
        <EmptyState icon={Gauge} title="No readings yet">
          Note the reading at each visit, to plan the next service.
        </EmptyState>
      ) : (
        <>
          {/* One point is not a trend, so the chart waits for two. */}
          {valid.length >= 2 && <Trend readings={valid} />}
          <ul className="divide-y text-sm">
            {readings.map((reading) => (
              <li key={reading.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'font-semibold tabular-nums',
                      reading.voidedAt && 'text-muted-foreground line-through',
                    )}
                  >
                    {formatKm(reading.readingKm)}
                  </p>
                  <p className="text-muted-foreground text-[13px] break-words">
                    {dayOf(reading.recordedAt)} · {SOURCE[reading.source]}
                    {reading.recordedByName && ` by ${reading.recordedByName}`}
                    {reading.notes && ` · ${reading.notes}`}
                  </p>
                  {reading.voidedAt && (
                    <p className="text-warning text-[13px]">Marked wrong: {reading.voidReason}</p>
                  )}
                </div>
                {!reading.voidedAt && !locked && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Mark ${formatKm(reading.readingKm)} as wrong`}
                    onClick={() => setVoiding(reading)}
                  >
                    Mark wrong
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-sm p-5">
          <AddReading vehicleId={vehicleId} onDone={() => setAdding(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={!!voiding} onOpenChange={(open) => !open && setVoiding(null)}>
        <DialogContent className="max-w-sm p-5">
          {voiding && (
            <VoidReading vehicleId={vehicleId} reading={voiding} onDone={() => setVoiding(null)} />
          )}
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

function Trend({ readings }: { readings: OdometerReading[] }) {
  const data = readings.map((r) => ({ day: dayOf(r.recordedAt), km: r.readingKm }));
  return (
    <div aria-hidden className="h-40 border-b p-3">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="day"
            padding={{ left: 28, right: 28 }}
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            width={48}
            domain={['auto', 'auto']}
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v))}
          />
          <Tooltip
            formatter={(v) => [formatKm(Number(v)), 'Reading']}
            contentStyle={{
              background: 'var(--popover)',
              border: '1px solid var(--border)',
              borderRadius: 6,
              fontSize: 12,
            }}
          />
          <Line
            dataKey="km"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={{ r: 3 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Saves one change to the readings, then reloads them. */
function useReadingChange(path: string, done: string, onDone: () => void) {
  const api = useGarageApi();
  return useMutation({
    mutationFn: (body: object) => api.send('POST', path, z.unknown(), body),
    onSuccess: async () => {
      await api.refresh();
      toast.success(done);
      onDone();
    },
  });
}

function AddReading({ vehicleId, onDone }: { vehicleId: string; onDone: () => void }) {
  const [km, setKm] = useState('');
  const [readOn, setReadOn] = useState(today);
  const [notes, setNotes] = useState('');
  const [invalid, setInvalid] = useState<string>();
  const save = useReadingChange(`/vehicles/${vehicleId}/odometer`, 'Reading saved', onDone);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = { readingKm: km.trim(), readOn, notes };
    const result = odometerSchema.safeParse({ ...input, readingKm: km.trim() || undefined });
    setInvalid(result.error?.issues[0]?.message);
    if (result.success) save.mutate(input);
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <DialogTitle className="font-semibold">Add odometer reading</DialogTitle>
      <DialogDescription className="sr-only">Kilometres shown on the vehicle</DialogDescription>
      <Field id="readingKm" label="Reading in km" error={invalid}>
        <Input
          id="readingKm"
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={!!invalid}
          value={km}
          onChange={(event) => setKm(event.target.value)}
        />
      </Field>
      <Field id="readOn" label="Date">
        <Input
          id="readOn"
          type="date"
          max={today()}
          value={readOn}
          onChange={(event) => setReadOn(event.target.value)}
        />
      </Field>
      <Field id="readingNotes" label="Note (optional)">
        <Input id="readingNotes" value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
      <FormError>{save.error ? messageOf(save.error) : null}</FormError>
      <Button type="submit" disabled={save.isPending}>
        {save.isPending ? 'Saving…' : 'Save reading'}
      </Button>
    </form>
  );
}

function VoidReading({
  vehicleId,
  reading,
  onDone,
}: {
  vehicleId: string;
  reading: OdometerReading;
  onDone: () => void;
}) {
  const [reason, setReason] = useState('');
  const save = useReadingChange(
    `/vehicles/${vehicleId}/odometer/${reading.id}/void`,
    'Reading marked as wrong',
    onDone,
  );
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ reason });
      }}
      className="grid gap-3"
    >
      <DialogTitle className="font-semibold">
        Mark {formatKm(reading.readingKm)} as wrong?
      </DialogTitle>
      <DialogDescription className="text-muted-foreground text-sm">
        It stays in the history, crossed out, and no longer counts. Then add the correct one.
      </DialogDescription>
      <Field id="voidReason" label="What was wrong?">
        <Input id="voidReason" value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <FormError>{save.error ? messageOf(save.error) : null}</FormError>
      <Button type="submit" disabled={save.isPending || reason.trim().length < 3}>
        Mark as wrong
      </Button>
    </form>
  );
}
