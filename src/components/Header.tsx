import { useEffect, useState } from "react";
import { Shield, PanelLeftOpen, UserRound, X } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import AccessibilityMenu from "./AccessibilityMenu";
import { useActiveSection } from "@/lib/useActiveSection";
import { useDrive } from "@/lib/drive";

type Props = { dark: boolean; onToggleTheme: () => void; accountPage?: boolean };

function Brand({ big }: { big: boolean }) {
  return (
    <a href="./#top" className="flex shrink-0 items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cta text-cta-fg">
        <Shield aria-hidden="true" size={16} strokeWidth={1.75} />
      </span>
      <span className={`font-medium tracking-tight ${big ? "text-xl sm:text-2xl" : "text-lg sm:text-xl"}`}>
        CiberEduca
      </span>
    </a>
  );
}

function TopNav({ dark, onToggleTheme, accountPage, big, onCollapse }: Props & { big: boolean; onCollapse?: () => void }) {
  const { account } = useDrive();
  const linkClass = "rounded-full px-3 py-2 text-sm text-fg2 transition hover:bg-glass/10 hover:text-fg";

  return (
    <nav aria-label="Principal" className="w-full rounded-nav border border-line/20 bg-surface/95 p-3.5 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-3">
        <Brand big={big} />
        <div className="flex items-center gap-2">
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
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line/15 pt-2">
        <a href="./#temas" className={linkClass}>Temas</a>
        <a href="./#colegios" className={linkClass}>Colegios</a>
        <a
          href="./acceso.html"
          aria-current={accountPage ? "page" : undefined}
          className="ml-auto inline-flex items-center gap-2 rounded-full bg-cta px-3 py-2 text-sm font-medium text-cta-fg transition hover:opacity-90"
        >
          <UserRound size={16} strokeWidth={1.5} aria-hidden="true" />
          {account?.user ? "Mi cuenta" : "Iniciar sesión"}
        </a>
      </div>
    </nav>
  );
}

export default function Header({ dark, onToggleTheme, accountPage = false }: Props) {
  const section = useActiveSection();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (section === "top") setExpanded(false);
  }, [section]);

  const showTop = accountPage || section === "top" || expanded;

  return (
    <header>
      <div className={`fixed inset-x-4 top-4 z-[2000] ${showTop ? "block" : "sm:hidden"}`}>
        <div className="mx-auto flex max-w-[1280px] flex-col items-end gap-3 sm:flex-row sm:items-start sm:gap-5">
          <div className="order-2 w-full min-w-0 sm:order-1 sm:flex-1">
            <TopNav
              dark={dark}
              onToggleTheme={onToggleTheme}
              accountPage={accountPage}
              big={section === "top" || accountPage}
              onCollapse={!accountPage && section !== "top" && expanded ? () => setExpanded(false) : undefined}
            />
          </div>
          <div className="order-1 shrink-0 rounded-nav border border-line/20 bg-white p-3 sm:order-2">
            <img
              src="/logoU.png"
              alt="Escuela de Ingeniería Informática de la Pontificia Universidad Católica de Valparaíso"
              width={1005}
              height={264}
              className="h-auto w-[200px] object-contain sm:w-[240px] lg:w-[300px]"
            />
          </div>
        </div>
      </div>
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
