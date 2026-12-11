import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play, Zap } from "lucide-react";
import {
  activeAnnouncements,
  isAnnouncementDestination,
  type MarqueeSettings,
} from "@/lib/marquee";

export function AnnouncementMarquee({
  settings,
  initialTime,
}: {
  settings: MarqueeSettings;
  initialTime: number;
}) {
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(initialTime);
  const [measure, setMeasure] = useState({ viewport: 0, sequence: 0 });
  const viewport = useRef<HTMLDivElement>(null);
  const sequence = useRef<HTMLDivElement>(null);
  const items = activeAnnouncements(settings, now);
  const visible = items.length > 0;

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const scroller = viewport.current;
    const row = sequence.current;
    if (!scroller || !row) return;
    const resize = () => setMeasure({ viewport: scroller.clientWidth, sequence: row.scrollWidth });
    const observer = new ResizeObserver(resize);
    observer.observe(scroller);
    observer.observe(row);
    resize();
    return () => observer.disconnect();
  }, [visible]);

  if (!visible) return null;
  const copies = Math.max(1, Math.ceil(measure.viewport / Math.max(1, measure.sequence)));
  const repetitions = measure.sequence > 0 ? copies : 1;
  const style = {
    backgroundColor:
      settings.background === "ink" || settings.background === "paper"
        ? `var(--${settings.background})`
        : `var(--brand-${settings.background})`,
    color:
      settings.foreground === "ink" || settings.foreground === "paper"
        ? `var(--${settings.foreground})`
        : `var(--brand-${settings.foreground})`,
    "--marquee-duration": `${Math.max(1, (measure.sequence * repetitions) / settings.speed)}s`,
    "--marquee-direction": settings.direction === "right" ? "reverse" : "normal",
  } as CSSProperties;

  function renderItems(interactive: boolean) {
    return items.map((item) => (
      <span key={item.id} className="inline-flex min-w-0 items-center gap-2 px-4 py-2">
        <Zap className="size-4 shrink-0" fill="currentColor" aria-hidden />
        {item.href && isAnnouncementDestination(item.href) ? (
          <a
            className="underline underline-offset-4"
            href={item.href}
            tabIndex={interactive ? undefined : -1}
          >
            {item.text}
          </a>
        ) : (
          item.text
        )}
      </span>
    ));
  }

  return (
    <aside
      aria-label="Announcements"
      className="announcement-marquee flex border-b-[3px] border-ink font-mono text-xs font-bold uppercase"
      data-paused={paused}
      style={style}
    >
      <div ref={viewport} className="announcement-viewport min-w-0 grow">
        <div className="brutal-marquee-track">
          <div ref={sequence} className="announcement-primary flex shrink-0">
            {renderItems(true)}
          </div>
          {Array.from({ length: repetitions * 2 - 1 }, (_, index) => (
            <div key={index} aria-hidden className="announcement-copy flex shrink-0">
              {renderItems(false)}
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="announcement-pause grid min-h-10 min-w-11 shrink-0 place-items-center border-l-2 border-current focus-visible:outline-2 focus-visible:outline-offset-[-4px]"
        onClick={() => setPaused(!paused)}
        aria-label={paused ? "Resume announcements" : "Pause announcements"}
      >
        {paused ? <Play size={17} aria-hidden /> : <Pause size={17} aria-hidden />}
      </button>
    </aside>
  );
}
