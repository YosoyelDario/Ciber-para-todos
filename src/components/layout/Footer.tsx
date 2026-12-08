import { Mail } from 'lucide-react';
import { appUrl } from '@/services/appUrl';

export default function Footer() {
  return (
    <footer className="border-t border-line/15 bg-canvas px-6 pb-8 pt-16">
      <div className="mx-auto max-w-[1200px]">
        <h2 className="font-geist text-heading font-medium">
          ¿Necesitas ayuda o quieres coordinar una visita?
        </h2>
        <p className="mt-3 max-w-[60ch] text-fg2">
          Escríbenos para consultar por el programa y sus actividades.
        </p>
        <a
          href="mailto:cibereducapucv@gmail.com"
          className="mt-8 inline-flex max-w-full items-center gap-3 rounded-card border border-line/20 bg-surface p-5 transition hover:bg-glass/10"
        >
          <Mail size={22} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 text-[0.9375rem] [overflow-wrap:anywhere] sm:text-base">
            cibereducapucv@gmail.com
          </span>
        </a>
        <div className="mt-8 grid gap-8 text-fg2 sm:grid-cols-2">
          <section>
            <h3 className="font-geist text-lg font-medium text-fg">Contacto docente</h3>
            <ul className="mt-3 space-y-2">
              <li>
                <a className="underline underline-offset-4" href="mailto:sebastian.berrios@pucv.cl">
                  Sebastián Berríos
                </a>
              </li>
              <li>
                <a className="underline underline-offset-4" href="mailto:marcos.rojas@pucv.cl">
                  Marcos Rojas
                </a>
              </li>
            </ul>
          </section>
          <section>
            <h3 className="font-geist text-lg font-medium text-fg">Sitios institucionales</h3>
            <ul className="mt-3 space-y-2">
              <li>
                <a className="underline underline-offset-4" href="https://cyberpucv.cl/">
                  CyberPUCV
                </a>
              </li>
              <li>
                <a className="underline underline-offset-4" href="https://www.inf.ucv.cl/">
                  Escuela de Ingeniería Informática PUCV
                </a>
              </li>
            </ul>
          </section>
        </div>
        <div className="mt-10 max-w-[70ch] text-fg2">
          <h3 className="font-geist text-lg font-medium text-fg">Sobre CiberEduca</h3>
          <p className="mt-3">
            CiberEduca acerca la ciberseguridad a las comunidades escolares mediante explicaciones,
            consejos y materiales educativos sobre seguridad digital.
          </p>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-6 border-t border-line/15 pt-8 sm:flex-row sm:items-center">
          <div>
            <img
              src={appUrl('images/institution/pucv-school-logo-white.png')}
              alt="Escuela de Ingeniería Informática de la Pontificia Universidad Católica de Valparaíso"
              width={2360}
              height={609}
              className="cpt-logo-oscuro h-auto w-full max-w-[380px]"
            />
            <img
              src={appUrl('images/institution/pucv-school-logo.png')}
              alt="Escuela de Ingeniería Informática de la Pontificia Universidad Católica de Valparaíso"
              width={2360}
              height={609}
              className="cpt-logo-claro h-auto w-full max-w-[380px]"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}
