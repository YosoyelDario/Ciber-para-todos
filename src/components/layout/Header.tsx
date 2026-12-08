import { useEffect, useState } from 'react';
import { Shield, PanelLeftOpen, UserRound, X, Menu } from 'lucide-react';
import ThemeToggle from '../ui/ThemeToggle';
import AccessibilityMenu from '../ui/AccessibilityMenu';
import { useActiveSection } from '@/hooks/useActiveSection';
import { useDrive } from '@/services/GoogleDriveProvider';
import { appUrl } from '@/services/appUrl';

type Props = { dark: boolean; onToggleTheme: () => void; accountPage?: boolean };

function Brand() {
  return (
    <a href="./#top" className="flex shrink-0 items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cta text-cta-fg">
        <Shield aria-hidden="true" size={16} strokeWidth={1.75} />
      </span>
      <span className="text-lg font-medium tracking-tight sm:text-xl">CiberEduca</span>
    </a>
  );
}

function TopNav({
  dark,
  onToggleTheme,
  accountPage,
  onCollapse,
}: Props & { onCollapse?: () => void }) {
  const { account } = useDrive();
  const linkClass =
    'rounded-full px-3 py-2 text-sm text-fg2 transition hover:bg-glass/10 hover:text-fg';

  return (
    <nav
      aria-label="Principal"
      className="w-full rounded-nav border border-line/20 bg-surface/95 px-3 py-2 backdrop-blur-sm"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Brand />
        <div className="ml-2 flex items-center gap-1">
          <a href="./#temas" className={linkClass}>
            Temas
          </a>
          <a href="./#colegios" className={linkClass}>
            Colegios
          </a>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle dark={dark} onToggle={onToggleTheme} />
          <AccessibilityMenu />
          {onCollapse && (
            <button
              onClick={onCollapse}
              aria-label="Ocultar el menú y volver a la barra lateral"
              title="Ocultar menú"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line/30 transition hover:bg-glass/10"
            >
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
          <a
            href="./acceso.html"
            aria-current={accountPage ? 'page' : undefined}
            className="inline-flex items-center gap-2 rounded-full bg-cta px-3 py-2 text-sm font-medium text-cta-fg transition hover:opacity-90"
          >
            <UserRound size={16} strokeWidth={1.5} aria-hidden="true" />
            {account?.user ? 'Mi cuenta' : 'Iniciar sesión'}
          </a>
        </div>
      </div>
    </nav>
  );
}

/** Menú móvil: barra compacta arriba del todo; al bajar queda como botón flotante que despliega el menú. */
function MobileNav({ dark, onToggleTheme, accountPage, atTop }: Props & { atTop: boolean }) {
  const { account } = useDrive();
  const [open, setOpen] = useState(false);
  const linkClass =
    'rounded-full px-3 py-2.5 text-base text-fg2 transition hover:bg-glass/10 hover:text-fg';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Al volver arriba o al bajar, se cierra el desplegable para no dejarlo abierto sobre el contenido.
  useEffect(() => setOpen(false), [atTop]);

  const toggle = (
    <button
      onClick={() => setOpen((v) => !v)}
      aria-expanded={open}
      aria-controls="cpt-menu-movil"
      aria-label={open ? 'Cerrar el menú' : 'Abrir el menú'}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line/30 transition hover:bg-glass/10"
    >
      {open ? (
        <X size={18} strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Menu size={18} strokeWidth={1.5} aria-hidden="true" />
      )}
    </button>
  );

  return (
    <div className="sm:hidden">
      {atTop ? (
        <div className="fixed inset-x-4 top-3 z-[2000]">
          <div className="flex items-center justify-between gap-2 rounded-nav border border-line/20 bg-surface/95 px-3 py-2 backdrop-blur-sm">
            <Brand />
            {toggle}
          </div>
        </div>
      ) : (
        <div className="fixed right-4 top-3 z-[2000] rounded-full border border-line/20 bg-surface/95 p-1 backdrop-blur-sm">
          {toggle}
        </div>
      )}
      {open && (
        <div
          id="cpt-menu-movil"
          className={`fixed top-[4.5rem] z-[2000] rounded-card border border-line/20 bg-surface/95 p-3 backdrop-blur-sm ${atTop ? 'inset-x-4' : 'right-4 w-[min(20rem,calc(100vw-2rem))]'}`}
        >
          <nav aria-label="Principal" className="flex flex-col gap-1">
            <a href="./#temas" onClick={() => setOpen(false)} className={linkClass}>
              Temas
            </a>
            <a href="./#colegios" onClick={() => setOpen(false)} className={linkClass}>
              Colegios
            </a>
            <a
              href="./acceso.html"
              aria-current={accountPage ? 'page' : undefined}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-cta px-3 py-2.5 text-base font-medium text-cta-fg transition hover:opacity-90"
            >
              <UserRound size={16} strokeWidth={1.5} aria-hidden="true" />
              {account?.user ? 'Mi cuenta' : 'Iniciar sesión'}
            </a>
          </nav>
          <div className="mt-3 flex items-center gap-2 border-t border-line/15 pt-3">
            <ThemeToggle dark={dark} onToggle={onToggleTheme} />
            <AccessibilityMenu />
          </div>
        </div>
      )}
    </div>
  );
}

export default function Header({ dark, onToggleTheme, accountPage = false }: Props) {
  const section = useActiveSection();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (section === 'top') setExpanded(false);
  }, [section]);

  const showTop = accountPage || section === 'top' || expanded;

  return (
    <header>
      <div className="border-b border-line/20 bg-surface">
        <div className="mx-auto flex max-w-[1440px] justify-end px-4 pb-3 pt-[4.75rem] sm:pt-[5.75rem] lg:py-4">
          <a
            href="https://www.inf.ucv.cl/"
            className="block w-[210px] max-w-full rounded-ui bg-white px-3 py-2 sm:w-[275px] lg:w-[315px]"
          >
            <img
              src={appUrl('images/institution/pucv-school-logo.png')}
              alt="Escuela de Ingeniería Informática de la Pontificia Universidad Católica de Valparaíso"
              width={2360}
              height={609}
              className="h-auto w-full"
            />
          </a>
        </div>
      </div>
      <div
        className={`pointer-events-none fixed inset-x-4 top-4 z-[2000] hidden ${showTop ? 'sm:block' : ''}`}
      >
        <div className="pointer-events-none mx-auto max-w-[1408px] lg:pr-[340px]">
          <div className="pointer-events-auto">
            <TopNav
              dark={dark}
              onToggleTheme={onToggleTheme}
              accountPage={accountPage}
              onCollapse={
                !accountPage && section !== 'top' && expanded ? () => setExpanded(false) : undefined
              }
            />
          </div>
        </div>
      </div>
      <MobileNav
        dark={dark}
        onToggleTheme={onToggleTheme}
        accountPage={accountPage}
        atTop={accountPage || section === 'top'}
      />
      {!showTop && (
        <div className="fixed left-4 top-1/2 z-[2000] hidden -translate-y-1/2 flex-col gap-2 rounded-full border border-line/20 bg-surface/95 p-2 backdrop-blur-sm sm:flex">
          <ThemeToggle dark={dark} onToggle={onToggleTheme} />
          <AccessibilityMenu />
          <button
            onClick={() => setExpanded(true)}
            aria-label="Mostrar el menú principal"
            title="Mostrar menú"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line/30 transition hover:bg-glass/10"
          >
            <PanelLeftOpen size={17} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}
    </header>
  );
}
