import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Download, Copy, X } from "lucide-react";

interface ShareCardProps {
  sentence: string;
  chinese: string;
  mappings: Array<{ en: string; zh: string }>;
  onClose: () => void;
}

export function ShareCard({ sentence, chinese, mappings, onClose }: ShareCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const copyCaption = async () => {
    const text = `I used an AI that learns how I speak and turned this into Chinese:\n"${sentence}" → ${chinese}\n\nPersonaLingua — learn Chinese built from your life`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
  };

  const downloadImage = () => {
    const size = 800;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bg = "#faf9f7";
    const primary = "#c97d2e";
    const dark = "#1a1004";
    const muted = "#888";
    const pill = "#ede9e2";
    const pad = 60;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, size, 6);

    ctx.fillStyle = primary;
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText("PersonaLingua", pad, 72);

    ctx.fillStyle = muted;
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText("Your Personal Lexicon", pad, 96);

    ctx.strokeStyle = "#e5e0d8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, 120);
    ctx.lineTo(size - pad, 120);
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = "11px system-ui, sans-serif";
    ctx.letterSpacing = "2px";
    ctx.fillText("YOU SAID", pad, 165);
    ctx.letterSpacing = "0px";

    ctx.fillStyle = dark;
    ctx.font = "italic 26px Georgia, serif";
    const maxW = size - pad * 2;
    let line = `"`;
    let y = 205;
    const words = (sentence + `"`).split(" ");
    for (let i = 0; i < words.length; i++) {
      const word = i === 0 ? words[i] : " " + words[i];
      const testLine = line + word;
      if (ctx.measureText(testLine).width > maxW && i > 0) {
        ctx.fillText(line, pad, y);
        line = "  " + words[i];
        y += 38;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, pad, y);

    const afterSentenceY = y + 60;

    ctx.fillStyle = muted;
    ctx.font = "11px system-ui, sans-serif";
    ctx.letterSpacing = "2px";
    ctx.fillText("CHINESE", pad, afterSentenceY);
    ctx.letterSpacing = "0px";

    ctx.fillStyle = primary;
    ctx.font = "bold 52px Georgia, serif";
    ctx.fillText(chinese, pad, afterSentenceY + 65);

    const pillY = afterSentenceY + 110;
    ctx.font = "14px system-ui, sans-serif";
    let mx = pad;
    for (const m of mappings.slice(0, 5)) {
      const label = `${m.en} → ${m.zh}`;
      const tw = ctx.measureText(label).width;
      const pillW = tw + 28;
      const pillH = 30;
      if (mx + pillW > size - pad) break;

      ctx.fillStyle = pill;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(mx, pillY - 20, pillW, pillH, 15);
      } else {
        ctx.rect(mx, pillY - 20, pillW, pillH);
      }
      ctx.fill();

      ctx.fillStyle = "#555";
      ctx.fillText(label, mx + 14, pillY - 2);
      mx += pillW + 10;
    }

    ctx.strokeStyle = "#e5e0d8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, size - 70);
    ctx.lineTo(size - pad, size - 70);
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText("PersonaLingua — learn Chinese built from your life", pad, size - 44);

    const link = document.createElement("a");
    link.download = "personalingua-moment.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-background rounded-2xl shadow-2xl border border-border max-w-lg w-full p-6 space-y-5 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">Share your moment</h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div ref={cardRef} className="rounded-xl border border-border/60 bg-[#faf9f7] p-6 space-y-5">
          <div className="pb-3 border-b border-border/40">
            <p className="text-xs font-bold text-primary tracking-wider font-serif">PersonaLingua</p>
            <p className="text-[10px] text-muted-foreground">Your Personal Lexicon</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">You said</p>
            <p className="text-xl font-serif italic text-foreground">"{sentence}"</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Chinese</p>
            <p className="text-4xl font-bold text-primary">{chinese}</p>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {mappings.slice(0, 5).map((m) => (
              <span
                key={m.en}
                className="text-xs px-3 py-1.5 rounded-full bg-secondary/80 text-secondary-foreground"
              >
                {m.en} → {m.zh}
              </span>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1 gap-2" onClick={copyCaption}>
            <Copy className="w-4 h-4" />
            Copy caption
          </Button>
          <Button className="flex-1 gap-2" onClick={downloadImage}>
            <Download className="w-4 h-4" />
            Download PNG
          </Button>
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Share with friends to show what you're learning
        </p>
      </div>
    </div>
  );
}
