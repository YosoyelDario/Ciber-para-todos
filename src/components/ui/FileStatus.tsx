import { driveButton } from '@/services/GoogleDriveProvider';

type Props = {
  loading: boolean;
  error: string;
  empty: boolean;
  retry: () => void;
};

export function FileState({ loading, error, empty, retry }: Props) {
  return (
    <div aria-live="polite" className="my-3 text-sm text-fg2">
      {loading && <p role="status">Actualizando archivos…</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button className={`${driveButton} mt-2`} onClick={retry}>
            Reintentar
          </button>
        </div>
      )}
      {!loading && !error && empty && <p>Esta carpeta todavía no tiene archivos publicados.</p>}
    </div>
  );
}
