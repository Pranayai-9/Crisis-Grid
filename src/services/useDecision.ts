import { useEffect, useState } from 'react';
import { apiRequest } from './apiClient';

/** Associate each response with its exact input snapshot, including during rapid scenario changes. */
export function useDecision<T>(path: string, payload: unknown): { data?: T; error?: string } {
  const body = JSON.stringify(payload);
  const [result, setResult] = useState<{body:string; data?:T; error?:string}>();
  useEffect(() => {
    const controller = new AbortController();
    apiRequest<T>(path, {method:'POST', body, signal:controller.signal})
      .then(data => { if (!controller.signal.aborted) setResult({body, data}); })
      .catch(error => { if (!controller.signal.aborted) setResult({body, error:String(error)}); });
    return () => controller.abort();
  }, [path, body]);
  return result?.body === body ? result : {};
}
