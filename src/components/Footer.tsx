import { Mail } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-line/15 bg-canvas px-6 pb-8 pt-16">
      <div className="mx-auto max-w-[1200px]">
        <h2 className="font-geist text-heading font-medium">¿Necesitas ayuda o quieres coordinar una visita?</h2>
        <p className="mt-3 max-w-[60ch] text-fg2">Escríbenos para consultar por el programa y sus actividades.</p>
        <a
          href="mailto:cibereducapucv@gmail.com"
          className="mt-8 inline-flex max-w-full items-center gap-3 rounded-card border border-line/20 bg-surface p-5 transition hover:bg-glass/10"
        >
          <Mail size={22} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
          <span className="break-all">cibereducapucv@gmail.com</span>
        </a>
        <div className="mt-10 max-w-[70ch] text-fg2">
          <h3 className="font-geist text-lg font-medium text-fg">Sobre CiberEduca</h3>
          <p className="mt-3">CiberEduca acerca la ciberseguridad a las comunidades escolares mediante explicaciones, consejos y materiales educativos sobre seguridad digital.</p>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-6 border-t border-line/15 pt-8 sm:flex-row sm:items-center">
          <div className="rounded-card bg-white p-4">
            <img
              src="/logoU.png"
              alt="Escuela de Ingeniería Informática de la Pontificia Universidad Católica de Valparaíso"
              width={1005}
              height={264}
              className="h-auto w-full max-w-[380px]"
            />
          </div>
          <p className="max-w-[30ch] text-caption text-fg2">Prototipo — CiberEduca. Datos de ejemplo, no oficiales.</p>
        </div>
      </div>
    </footer>
  );
}
