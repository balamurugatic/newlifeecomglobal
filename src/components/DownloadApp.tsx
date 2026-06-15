import { Smartphone, QrCode } from "lucide-react";
import { Link } from "react-router-dom";

const DownloadApp = () => (
  <section className="relative section-padding bg-background overflow-hidden">
    <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full blur-3xl opacity-40"
      style={{ background: "hsl(46 65% 52% / 0.3)" }} />
    <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full blur-3xl opacity-40"
      style={{ background: "hsl(151 60% 32% / 0.3)" }} />

    <div className="relative max-w-6xl mx-auto">
      <div className="glass-card p-8 md:p-14 grid md:grid-cols-[1fr_auto] gap-10 items-center"
        style={{ background: "linear-gradient(135deg, hsl(var(--card)) 0%, hsl(var(--secondary)) 100%)" }}>
        <div>
          <p className="text-accent font-semibold text-sm tracking-[0.2em] uppercase mb-3">Mobile Experience</p>
          <h2 className="font-display text-3xl md:text-5xl font-bold text-foreground mb-4 leading-tight">
            Install the <span className="text-gradient">NEWLIFE App</span> on your phone
          </h2>
          <p className="text-muted-foreground text-base md:text-lg mb-8 max-w-xl">
            Shop products, track your wallet, view your team and join live trainings — all in one
            premium app, available offline.
          </p>

          <div className="flex flex-wrap gap-4 items-center">
            <Link to="/install"
              className="inline-flex items-center gap-3 px-6 py-3.5 rounded-2xl bg-foreground text-background hover:scale-105 transition-transform shadow-lg">
              <Smartphone className="w-7 h-7" />
              <div className="text-left leading-tight">
                <div className="text-[10px] uppercase tracking-widest opacity-70">Install on</div>
                <div className="font-display font-semibold text-base">Android / iOS</div>
              </div>
            </Link>
            <a href="/install"
              className="inline-flex items-center gap-3 px-6 py-3.5 rounded-2xl border border-border bg-card hover:bg-secondary transition-colors shadow-sm">
              <QrCode className="w-7 h-7 text-primary" />
              <div className="text-left leading-tight">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Scan & Install</div>
                <div className="font-display font-semibold text-base text-foreground">Open Camera</div>
              </div>
            </a>
          </div>
        </div>

        {/* QR placeholder block */}
        <div className="hidden md:flex flex-col items-center gap-3">
          <div className="w-44 h-44 rounded-2xl bg-foreground p-3 shadow-elevated">
            <div className="w-full h-full rounded-xl grid grid-cols-8 grid-rows-8 gap-[2px] bg-background p-2">
              {Array.from({ length: 64 }).map((_, i) => (
                <span key={i}
                  className="rounded-[1px]"
                  style={{ background: (i * 7) % 3 === 0 ? "hsl(151 79% 20%)" : "transparent" }} />
              ))}
            </div>
          </div>
          <div className="text-xs text-muted-foreground tracking-wide uppercase">Scan to Install</div>
        </div>
      </div>
    </div>
  </section>
);

export default DownloadApp;
