import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Colegio } from '@/features/schools/schoolTypes';
import { api } from '../../services/GoogleDriveProvider';

type Catalog = { schools: Colegio[]; syncedAt: string | null; warning?: string };
const Context = createContext<{
  schools: Colegio[];
  ready: boolean;
  loading: boolean;
  error: string;
  warning: string;
  refresh: () => Promise<void>;
}>({ schools: [], ready: false, loading: true, error: '', warning: '', refresh: async () => {} });

export function SchoolProvider({ children }: { children: ReactNode }) {
  const [schools, setSchools] = useState<Colegio[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const controller = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    try {
      const result = await api<Catalog>('/schools', { signal: request.signal });
      if (request.signal.aborted) return;
      setSchools((previous) =>
        JSON.stringify(previous) === JSON.stringify(result.schools) ? previous : result.schools,
      );
      setReady(true);
      setError('');
      setWarning(result.warning || '');
    } catch (error) {
      if (!request.signal.aborted) setError((error as Error).message);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const update = () => {
      if (!document.hidden) void refresh();
    };
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    window.addEventListener('cpt-schools-changed', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      controller.current?.abort();
      clearInterval(timer);
      window.removeEventListener('focus', update);
      window.removeEventListener('cpt-schools-changed', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [refresh]);
  return (
    <Context.Provider value={{ schools, ready, loading, error, warning, refresh }}>
      {children}
    </Context.Provider>
  );
}
export const useSchools = () => useContext(Context);
export const notifySchoolsChanged = () => {
  window.dispatchEvent(new Event('cpt-schools-changed'));
  window.dispatchEvent(new Event('cpt-files-changed'));
};
