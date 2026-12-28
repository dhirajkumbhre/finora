import { Select } from '@/components/ui/input';
import { Input } from '@/components/ui/input';
import { PRESET_LABELS, type RangePreset } from '@/utils/date';

interface Props {
  preset: RangePreset;
  onPreset: (p: RangePreset) => void;
  custom: { from: string; to: string };
  onCustom: (r: { from: string; to: string }) => void;
  invalid?: boolean;
}

export function DateRangeFilter({ preset, onPreset, custom, onCustom, invalid }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="range-preset" className="sr-only">Date range</label>
      <Select id="range-preset" className="w-44" value={preset} onChange={(e) => onPreset(e.target.value as RangePreset)}>
        {(Object.keys(PRESET_LABELS) as RangePreset[]).map((k) => <option key={k} value={k}>{PRESET_LABELS[k]}</option>)}
      </Select>
      {preset === 'custom' && (
        <>
          <label htmlFor="range-from" className="sr-only">From date</label>
          <Input id="range-from" type="date" className="w-40" value={custom.from} max={custom.to || undefined} onChange={(e) => onCustom({ ...custom, from: e.target.value })} aria-invalid={invalid} />
          <span className="text-sm text-muted-foreground">to</span>
          <label htmlFor="range-to" className="sr-only">To date</label>
          <Input id="range-to" type="date" className="w-40" value={custom.to} min={custom.from || undefined} onChange={(e) => onCustom({ ...custom, to: e.target.value })} aria-invalid={invalid} />
          {invalid && <span role="alert" className="text-xs text-destructive-strong">Pick a valid range</span>}
        </>
      )}
    </div>
  );
}
