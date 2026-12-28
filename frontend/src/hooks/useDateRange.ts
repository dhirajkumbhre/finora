import { useMemo, useState } from 'react';
import { presetRange, type RangePreset } from '@/utils/date';

export function useDateRange(initial: Exclude<RangePreset, 'custom'> = 'month') {
  const [preset, setPreset] = useState<RangePreset>(initial);
  const [custom, setCustom] = useState(() => presetRange('month'));

  const range = useMemo(() => {
    if (preset !== 'custom') return presetRange(preset);
    // Ignore an inverted custom range instead of sending an invalid request.
    return custom.from && custom.to && custom.from <= custom.to ? custom : presetRange('month');
  }, [preset, custom]);

  const invalidCustom = preset === 'custom' && !(custom.from && custom.to && custom.from <= custom.to);
  return { preset, setPreset, custom, setCustom, range, invalidCustom };
}
