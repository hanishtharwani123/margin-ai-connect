import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProviderSession } from '@tensorpass/aiconnect';
import { answer, describeFailure, historyLimit, prepare } from './engine.js';
import type { Request, Turn } from './engine.js';

type Progress =
  | { type: 'idle' }
  | { type: 'busy'; text: string }
  | { type: 'failed' | 'stopped'; message: string; request: Request };
const idle = { type: 'idle' } as const;
/** Single-flight, isolated conversation for one selected passage. */
export function useReader(session: ProviderSession | null, timeoutMs = 45000) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [progress, setProgress] = useState<Progress>(idle);
  const active = useRef<{
    controller: AbortController;
    request: Request;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const release = useCallback(() => {
    const job = active.current;
    active.current = null;
    if (job) {
      clearTimeout(job.timer);
      job.controller.abort();
    }
    return job;
  }, []);
  const stop = useCallback(() => {
    const job = release();
    if (job)
      setProgress({
        type: 'stopped',
        message: 'Stopped. No partial answer was saved.',
        request: job.request,
      });
  }, [release]);
  const clear = useCallback(() => {
    release();
    setTurns([]);
    setProgress(idle);
  }, [release]);
  useEffect(
    () => () => {
      release();
    },
    [release],
  );
  const send = useCallback(
    async (request: Request) => {
      if (!session || active.current) return;
      try {
        prepare(request);
      } catch (error) {
        setProgress({ type: 'failed', message: describeFailure(error), request });
        return;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => {
        if (active.current?.controller !== controller) return;
        release();
        setProgress({
          type: 'failed',
          request,
          message: 'The request timed out. Try again when the connection is stable.',
        });
      }, timeoutMs);
      active.current = { controller, request, timer };
      setProgress({ type: 'busy', text: '' });
      let buffer = '';
      try {
        const turn = await answer(session, request, turns, controller.signal, (delta) => {
          if (active.current?.controller !== controller) return;
          buffer += delta;
          setProgress({ type: 'busy', text: buffer });
        });
        if (active.current?.controller !== controller) return;
        setTurns((old) =>
          request.action === 'Ask'
            ? [...old.filter((t) => t.passage === turn.passage), turn].slice(-historyLimit)
            : [turn],
        );
        setProgress(idle);
      } catch (error) {
        if (active.current?.controller === controller)
          setProgress({ type: 'failed', request, message: describeFailure(error) });
      } finally {
        clearTimeout(timer);
        if (active.current?.controller === controller) active.current = null;
      }
    },
    [session, turns, timeoutMs, release],
  );
  return { send, turns, progress, stop, clear };
}
