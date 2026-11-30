import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { temas } from "@/content/temas";
import { MaterialBrowser } from "./DriveMaterials";
import "./HeroMaterials.css";

export default function HeroMaterials() {
  const [materialTitle, setMaterialTitle] = useState<string | null>(null);
  const mosaic = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const element = mosaic.current!;
    const tiles = buttons.current.filter((button): button is HTMLButtonElement => button !== null);
    const motion = window.matchMedia("(min-width: 640px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let centers: { x: number; y: number }[] = [];

    const measure = () => {
      centers = tiles.map(tile => ({
        x: tile.offsetLeft + tile.offsetWidth / 2,
        y: tile.offsetTop + tile.offsetHeight / 2,
      }));
    };

    const update = () => {
      frame = 0;
      const bounds = element.getBoundingClientRect();
      const radius = Math.min(320, Math.max(200, element.clientWidth * 0.4));
      const cursor = motion.matches ? pointer : null;

      tiles.forEach((tile, index) => {
        const dx = centers[index].x - (cursor ? cursor.x - bounds.left : centers[index].x);
        const dy = centers[index].y - (cursor ? cursor.y - bounds.top : centers[index].y);
        const distance = Math.hypot(dx, dy);
        const strength = cursor ? Math.max(0, 1 - distance / radius) ** 2 : 0;
        const shift = strength * 42 / Math.max(distance, 1);

        tile.style.setProperty("--tile-scale", String(1 + strength * 0.32));
        tile.style.setProperty("--tile-x", `${dx * shift}px`);
        tile.style.setProperty("--tile-y", `${dy * shift}px`);
        tile.style.setProperty("--tile-layer", String(1 + Math.round(strength * 100)));
      });
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const reset = () => {
      if (!pointer) return;
      pointer = null;
      schedule();
    };

    const move = (event: PointerEvent) => {
      if (!motion.matches || event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    };

    const observer = new ResizeObserver(() => {
      measure();
      reset();
    });

    measure();
    observer.observe(element);
    element.addEventListener("pointermove", move, { passive: true });
    element.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", reset, { passive: true });
    window.addEventListener("blur", reset);
    motion.addEventListener("change", reset);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", reset);
      window.removeEventListener("scroll", reset);
      window.removeEventListener("blur", reset);
      motion.removeEventListener("change", reset);
      tiles.forEach(tile => {
        tile.style.removeProperty("--tile-scale");
        tile.style.removeProperty("--tile-x");
        tile.style.removeProperty("--tile-y");
        tile.style.removeProperty("--tile-layer");
      });
    };
  }, []);

  return (
    <div className="relative mx-auto mt-14 max-w-[1100px]">
      <h2 id="hero-materials-title" className="mb-6 font-geist text-2xl font-medium sm:text-3xl">Explora los materiales</h2>
      <div className="cpt-materials-panel">
        <div ref={mosaic} role="group" aria-labelledby="hero-materials-title" className="cpt-materials-mosaic">
          {temas.map((tema, index) => {
            const Icon = tema.icon;
            return (
              <button
                key={tema.title}
                ref={element => { buttons.current[index] = element; }}
                type="button"
                aria-label={`Abrir materiales de ${tema.title}`}
                aria-haspopup="dialog"
                className="cpt-material-tile"
                onClick={() => setMaterialTitle(tema.title)}
              >
                {tema.image ? (
                  <img src={tema.image} alt="" loading="lazy" className="cpt-material-tile-image" />
                ) : (
                  <Icon size={48} strokeWidth={1.3} aria-hidden="true" />
                )}
                <span className="cpt-material-tile-shade" />
                <span className="cpt-material-tile-action" aria-hidden="true"><ArrowUpRight size={18} strokeWidth={1.7} /></span>
                <span className="cpt-material-tile-caption">{tema.title}</span>
              </button>
            );
          })}
        </div>
      </div>
      {materialTitle && <MaterialBrowser title={materialTitle} onClose={() => setMaterialTitle(null)} />}
    </div>
  );
}
