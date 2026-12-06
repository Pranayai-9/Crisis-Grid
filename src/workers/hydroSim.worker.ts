import { computeHydroField, HydroSimParams } from '../spatial/hydroGrid';

self.onmessage = (event: MessageEvent<{ type: 'STEP'; params: HydroSimParams; requestId: number }>) => {
  const { type, params, requestId } = event.data;
  if (type !== 'STEP') return;

  const field = computeHydroField(params);
  (self as unknown as Worker).postMessage(
    {
      type: 'HYDRO_FRAME',
      requestId,
      field
    },
    [field.buffer]
  );
};
