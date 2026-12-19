import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Backpack, Download, Film, Pause, Play, RotateCcw, Shield, Sparkles, Swords, Video, X } from 'lucide-react';
import { combatAudio } from '../game/audio';
import { NocturneEngine } from '../game/engine';
import { getItemById } from '../game/items';
import { getTrailerShotAt, TRAILER_DURATION_SEC, TRAILER_SHOTS, TrailerShot } from '../game/trailer';
import { ItemArtwork } from './ItemArtwork';

interface TrailerModalProps {
  open: boolean;
  engineRef: React.MutableRefObject<NocturneEngine | null>;
  onClose: () => void;
}

const REC_WIDTH = 1280;
const REC_HEIGHT = 720;

const SHOWCASE_IDS = [
  'drakath_sword',
  'citadel_minigun',
  'drakath_shield',
  'drakath_armor',
  'drakath_bow',
  'drakath_ring',
];

function getShowcaseItems() {
  return SHOWCASE_IDS.map((id) => getItemById(id));
}

function getItemHighlightStat(item: ReturnType<typeof getItemById>): string {
  if (item.tenHitBoss) return '10-Hit Boss Melter';
  if (item.lightDmg) return `${item.lightDmg} Light · ${item.heavyDmg} Heavy`;
  if (item.blockMitigation) return `${Math.round(item.blockMitigation * 100)}% Block`;
  if (item.damageResist) return `${Math.round(item.damageResist * 100)}% Resist · +${item.maxHpBonus ?? 0} HP`;
  if (item.bowDmg) return `${item.bowDmg} Arrow DMG`;
  if (item.riposteBonus) return `+${item.riposteBonus} Riposte`;
  return `${item.weightKg.toFixed(1)} kg`;
}

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawInventoryOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  shotProgress: number,
  alpha: number
): void {
  const items = getShowcaseItems();
  const panelX = 540;
  const panelY = 108;
  const panelW = 682;
  const panelH = 446;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Panel glass card
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 14);
  ctx.fillStyle = 'rgba(10, 14, 24, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px "Cinzel", Georgia, serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('ARMORY & RELIC INVENTORY', panelX + 26, panelY + 34);

  ctx.textAlign = 'right';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillStyle = '#fcd34d';
  ctx.fillText('SOULS 2,480  ·  SILVER 640', panelX + panelW - 24, panelY + 34);

  // Subtle divider
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(panelX + 24, panelY + 56, panelW - 48, 1);

  // Active rotating highlight index across showcase items
  const activeIdx = Math.min(items.length - 1, Math.floor(shotProgress * items.length));

  // 2x3 Grid of real items
  const cols = 2;
  const gap = 14;
  const cardW = (panelW - 48 - gap) / cols;
  const cardH = 92;
  const startX = panelX + 24;
  const startY = panelY + 74;

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    const isActive = idx === activeIdx;

    drawRoundedRect(ctx, x, y, cardW, cardH, 10);
    ctx.fillStyle = isActive ? 'rgba(69, 39, 10, 0.65)' : 'rgba(18, 24, 38, 0.85)';
    ctx.fill();
    ctx.strokeStyle = isActive ? 'rgba(251, 191, 36, 0.9)' : 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = isActive ? 2 : 1;
    ctx.stroke();

    // Rarity / Category badge
    ctx.textAlign = 'left';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = item.rarity === 'Relic' ? '#fbbf24' : '#93c5fd';
    ctx.fillText(
      `${item.rarity.toUpperCase()}  ·  ${item.category.toUpperCase()}`,
      x + 14,
      y + 22
    );

    // Item Name
    ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#f5f5f4';
    ctx.fillText(item.name, x + 14, y + 48);

    // Stat & Weight
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillStyle = isActive ? '#fde68a' : '#a8a29e';
    ctx.fillText(`${getItemHighlightStat(item)}  ·  ${item.weightKg.toFixed(1)} kg`, x + 14, y + 72);
  });

  // Footer knight load summary bar
  const footerY = panelY + panelH - 52;
  drawRoundedRect(ctx, panelX + 24, footerY, panelW - 48, 36, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#d6d3d1';
  ctx.fillText('Every boss drops a full 5-piece set: Sword, Shield, Armor, Bow & Ring', panelX + 38, footerY + 18);
  ctx.textAlign = 'right';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillStyle = '#34d399';
  ctx.fillText('LOAD: MEDIUM · 21.8 KG', panelX + panelW - 38, footerY + 18);

  ctx.restore();
}

function drawTrailerFrame(
  ctx: CanvasRenderingContext2D,
  webglCanvas: HTMLCanvasElement,
  shot: TrailerShot,
  shotProgress: number,
  fadeAlpha: number,
  elapsedSec: number
): void {
  ctx.save();
  ctx.fillStyle = '#05070e';
  ctx.fillRect(0, 0, REC_WIDTH, REC_HEIGHT);

  // Cover-fit WebGL canvas into 1280x720
  const srcW = webglCanvas.width || REC_WIDTH;
  const srcH = webglCanvas.height || REC_HEIGHT;
  const srcAspect = srcW / srcH;
  const dstAspect = REC_WIDTH / REC_HEIGHT;
  let drawW = REC_WIDTH;
  let drawH = REC_HEIGHT;
  let drawX = 0;
  let drawY = 0;
  if (srcAspect > dstAspect) {
    drawW = REC_HEIGHT * srcAspect;
    drawX = (REC_WIDTH - drawW) / 2;
  } else {
    drawH = REC_WIDTH / srcAspect;
    drawY = (REC_HEIGHT - drawH) / 2;
  }
  try {
    ctx.drawImage(webglCanvas, drawX, drawY, drawW, drawH);
  } catch {
    // ignore transient frame read errors
  }

  // Subtle dark cinematic vignette
  const vig = ctx.createRadialGradient(
    REC_WIDTH * 0.5,
    REC_HEIGHT * 0.48,
    REC_WIDTH * 0.18,
    REC_WIDTH * 0.5,
    REC_HEIGHT * 0.5,
    REC_WIDTH * 0.65
  );
  vig.addColorStop(0, 'rgba(5,7,14,0)');
  vig.addColorStop(1, 'rgba(5,7,14,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, REC_WIDTH, REC_HEIGHT);

  // Widescreen 2.39:1 letterbox bars
  const barH = 74;
  ctx.fillStyle = '#030408';
  ctx.fillRect(0, 0, REC_WIDTH, barH);
  ctx.fillRect(0, REC_HEIGHT - barH, REC_WIDTH, barH);

  // Draw live Armory & Inventory showcase on canvas during inventory shot
  if (shot.shotKind === 'inventory_showcase') {
    drawInventoryOverlayOnCanvas(ctx, shotProgress, fadeAlpha);
    // Compact left-lower caption beside the Knight
    ctx.globalAlpha = Math.max(0, Math.min(1, fadeAlpha));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = shot.accentHex;
    ctx.fillText(shot.eyebrow, 46, REC_HEIGHT - barH - 86);
    ctx.font = '700 34px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#f5f5f4';
    ctx.fillText(shot.headline, 46, REC_HEIGHT - barH - 52);
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#d6d3d1';
    ctx.fillText('Live 3D Armor, Blades & Minigun', 46, REC_HEIGHT - barH - 22);
  } else {
    // Title card text (centered on finale, lower-third on action shots)
    ctx.globalAlpha = Math.max(0, Math.min(1, fadeAlpha));
    const textCenterY = shot.isFinale ? REC_HEIGHT * 0.5 : REC_HEIGHT - barH - 86;

    const scrim = ctx.createLinearGradient(0, textCenterY - 90, 0, textCenterY + 80);
    scrim.addColorStop(0, 'rgba(3,4,8,0)');
    scrim.addColorStop(0.5, shot.isFinale ? 'rgba(3,4,8,0.58)' : 'rgba(3,4,8,0.48)');
    scrim.addColorStop(1, 'rgba(3,4,8,0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, textCenterY - 90, REC_WIDTH, 170);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = shot.accentHex;
    ctx.fillText(shot.eyebrow, REC_WIDTH * 0.5, textCenterY - (shot.isFinale ? 62 : 46));

    ctx.font = `700 ${shot.isFinale ? 72 : 52}px "Cinzel", Georgia, serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.88)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f5f5f4';
    ctx.fillText(shot.headline, REC_WIDTH * 0.5, textCenterY);
    ctx.shadowBlur = 0;

    ctx.font = `${shot.isFinale ? '700 26px' : '500 22px'} "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = shot.isFinale ? '#fbbf24' : '#d6d3d1';
    ctx.fillText(shot.subtitle, REC_WIDTH * 0.5, textCenterY + (shot.isFinale ? 58 : 42));
  }

  // Fade-to-black transition between cuts
  const darkOverlay = Math.max(0, 1 - fadeAlpha);
  if (darkOverlay > 0.01) {
    ctx.globalAlpha = darkOverlay;
    ctx.fillStyle = '#030408';
    ctx.fillRect(0, 0, REC_WIDTH, REC_HEIGHT);
  }

  // Subtle bottom hairline progress bar during playback
  const pct = Math.max(0, Math.min(1, elapsedSec / TRAILER_DURATION_SEC));
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, REC_HEIGHT - 3, REC_WIDTH, 3);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, REC_HEIGHT - 3, REC_WIDTH * pct, 3);

  ctx.restore();
}

export const TrailerModal: React.FC<TrailerModalProps> = ({ open, engineRef, onClose }) => {
  const [playing, setPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recording, setRecording] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const playingRef = useRef(playing);
  const elapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const firedEntryRef = useRef<Set<string>>(new Set());
  const firedMidRef = useRef<Set<string>>(new Set());

  const compositorRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingRef = useRef(false);
  const currentShotRef = useRef<TrailerShot>(TRAILER_SHOTS[0]);
  const fadeAlphaRef = useRef(0);

  const showcaseItems = React.useMemo(() => getShowcaseItems(), []);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    recordingRef.current = recording;
  }, [recording]);

  const stopRecording = useCallback((downloadAfter = true) => {
    const rec = recorderRef.current;
    if (!rec || rec.state === 'inactive') {
      setRecording(false);
      return;
    }
    try {
      rec.onstop = () => {
        const mime = rec.mimeType || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        setRecording(false);
        recorderRef.current = null;
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setVideoUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
          setStatusMsg('Trailer video ready! Download started (or click Download below).');
          if (downloadAfter) {
            const a = document.createElement('a');
            a.href = url;
            a.download = 'nocturne-vigil-trailer.webm';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }
        }
      };
      rec.stop();
    } catch {
      setRecording(false);
      recorderRef.current = null;
    }
  }, []);

  const resetTrailer = useCallback(() => {
    elapsedRef.current = 0;
    lastFrameRef.current = null;
    firedEntryRef.current.clear();
    firedMidRef.current.clear();
    setElapsedSec(0);
    setPlaying(true);
    setStatusMsg(null);
  }, []);

  const startRecording = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (typeof MediaRecorder === 'undefined') {
      setStatusMsg('Your browser does not support in-browser video recording.');
      return;
    }
    combatAudio.unlock();
    combatAudio.setMusicEnabled(true);

    if (!compositorRef.current) {
      const c = document.createElement('canvas');
      c.width = REC_WIDTH;
      c.height = REC_HEIGHT;
      compositorRef.current = c;
    }
    const comp = compositorRef.current;
    const videoStream = comp.captureStream(30);
    const audioStream = combatAudio.getAudioStream();
    const combinedTracks = [
      ...videoStream.getVideoTracks(),
      ...(audioStream ? audioStream.getAudioTracks() : []),
    ];
    const combined = new MediaStream(combinedTracks);

    const mimeType = pickMimeType();
    let rec: MediaRecorder;
    try {
      rec = mimeType
        ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 4_500_000 })
        : new MediaRecorder(combined);
    } catch {
      setStatusMsg('Could not start video recorder in this browser.');
      return;
    }

    chunksRef.current = [];
    rec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    rec.start(250);
    recorderRef.current = rec;
    setRecording(true);
    resetTrailer();
    setStatusMsg('Recording full 52s trailer (with Inventory showcase & music)…');
  }, [engineRef, resetTrailer]);

  // Drive trailer timeline independently with rAF so opening via /?trailer=1 never races engine mount
  useEffect(() => {
    if (!open) return;

    resetTrailer();

    let rafId = 0;
    let cancelled = false;
    let attachedEngine: NocturneEngine | null = null;

    const recordFrame = () => {
      const engine = attachedEngine;
      if (!engine || !recordingRef.current || !compositorRef.current) return;
      const ctx = compositorRef.current.getContext('2d');
      if (!ctx) return;
      const { shot, shotProgress, fadeAlpha } = getTrailerShotAt(elapsedRef.current);
      drawTrailerFrame(ctx, engine.getWebGLCanvas(), shot, shotProgress, fadeAlpha, elapsedRef.current);
    };

    const attachIfReady = () => {
      const engine = engineRef.current;
      if (!engine || attachedEngine === engine) return;
      attachedEngine = engine;
      engine.setTrailerMode(true);
      engine.setAfterRenderHook(recordFrame);
    };

    const step = (now: number) => {
      if (cancelled) return;

      attachIfReady();

      const prev = lastFrameRef.current ?? now;
      lastFrameRef.current = now;
      const dt = Math.min(0.06, Math.max(0, (now - prev) / 1000));

      if (playingRef.current) {
        elapsedRef.current += dt;
        if (elapsedRef.current >= TRAILER_DURATION_SEC) {
          elapsedRef.current = TRAILER_DURATION_SEC;
          setPlaying(false);
          if (recordingRef.current) {
            stopRecording(true);
          }
        }
      }

      const { shot, shotProgress, fadeAlpha } = getTrailerShotAt(elapsedRef.current);
      currentShotRef.current = shot;
      fadeAlphaRef.current = fadeAlpha;

      if (attachedEngine) {
        attachedEngine.applyTrailerScene(
          shot.bossId,
          shot.musicMode,
          shot.shotKind,
          shotProgress,
          Boolean(shot.showGuards)
        );

        if (playingRef.current && shot.entryFx && !firedEntryRef.current.has(shot.id)) {
          firedEntryRef.current.add(shot.id);
          attachedEngine.triggerTrailerFx(shot.entryFx);
        }
        if (
          playingRef.current &&
          shot.midFx &&
          shotProgress >= shot.midFx.atProgress &&
          !firedMidRef.current.has(shot.id)
        ) {
          firedMidRef.current.add(shot.id);
          attachedEngine.triggerTrailerFx(shot.midFx.fx);
        }
      }

      setElapsedSec(elapsedRef.current);
      rafId = window.requestAnimationFrame(step);
    };

    // Attempt immediate attach + kick off animation loop
    attachIfReady();
    rafId = window.requestAnimationFrame(step);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        stopRecording(false);
      }
      if (attachedEngine) {
        attachedEngine.setAfterRenderHook(null);
        attachedEngine.setTrailerMode(false);
      }
    };
  }, [engineRef, open, resetTrailer, stopRecording]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  if (!open) return null;

  const { shot, shotProgress, fadeAlpha } = getTrailerShotAt(elapsedSec);
  const progressPct = Math.max(0, Math.min(100, (elapsedSec / TRAILER_DURATION_SEC) * 100));
  const finished = elapsedSec >= TRAILER_DURATION_SEC;
  const activeInvIdx = Math.min(showcaseItems.length - 1, Math.floor(shotProgress * showcaseItems.length));

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-auto"
      onClick={() => combatAudio.unlock()}
    >
      {/* Top Cinema Letterbox Bar & Controls */}
      <div className="relative z-20 bg-[#030408] border-b border-white/10 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Film className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-display text-sm sm:text-base font-semibold text-stone-100 truncate">
            Nocturne Vigil — Official {TRAILER_DURATION_SEC}s Trailer
          </span>
          {recording && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold bg-rose-600/25 border border-rose-500/60 text-rose-200 rounded shrink-0">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span>REC</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Record &amp; Download (.webm)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => stopRecording(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Stop &amp; Save Video</span>
            </button>
          )}
          {videoUrl && !recording && (
            <a
              href={videoUrl}
              download="nocturne-vigil-trailer.webm"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-stone-950 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Video</span>
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-white/8 hover:bg-white/15 text-stone-200 transition-colors cursor-pointer"
            aria-label="Play game"
            title="Play Nocturne Vigil"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live 3D Cinema Stage with Vignette, Cut Fade & Animated Cards */}
      <div className="relative flex-1 overflow-hidden pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(5,7,14,0) 32%, rgba(5,7,14,0.68) 100%)',
          }}
        />

        {/* Cut Fade-to-Black Layer */}
        <div
          className="absolute inset-0 bg-[#030408] transition-opacity duration-75"
          style={{ opacity: Math.max(0, 1 - fadeAlpha) }}
        />

        {shot.shotKind === 'inventory_showcase' ? (
          <div
            className="absolute inset-0 flex items-center justify-end px-4 sm:px-10 md:px-14"
            style={{ opacity: Math.max(0, Math.min(1, fadeAlpha)) }}
          >
            {/* Left-lower caption beside live rotating Knight */}
            <div className="hidden lg:block mr-auto self-end mb-8 max-w-xs">
              <div className="text-xs font-semibold tracking-[0.2em] text-amber-400 mb-1">
                {shot.eyebrow}
              </div>
              <h2 className="font-display text-3xl font-bold text-stone-100 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
                {shot.headline}
              </h2>
              <p className="text-xs text-stone-300 mt-1">
                Live 3D Armor, Blades, Bows &amp; Citadel Minigun
              </p>
            </div>

            {/* Realistic Armory & Inventory Showcase Card */}
            <div className="w-full max-w-xl bg-[#0a0e18]/92 border border-amber-400/40 rounded-xl p-4 sm:p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Backpack className="w-4 h-4 text-amber-400" />
                  <span className="font-display text-base sm:text-lg font-bold text-amber-200 tracking-wide">
                    Armory &amp; Relic Inventory
                  </span>
                </div>
                <span className="font-mono-num text-[11px] text-amber-300">
                  Souls 2,480 · Silver 640
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {showcaseItems.map((item, idx) => {
                  const isActive = idx === activeInvIdx;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-lg p-2.5 border flex items-center gap-3 transition-colors ${
                        isActive
                          ? 'bg-amber-950/60 border-amber-400/90'
                          : 'bg-[#121826]/85 border-white/10'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-md bg-black/45 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                        <ItemArtwork visualKey={item.visualKey} className="w-10 h-10" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                          {item.category === 'shield' ? (
                            <Shield className="w-3 h-3" />
                          ) : item.category === 'talisman' ? (
                            <Sparkles className="w-3 h-3" />
                          ) : (
                            <Swords className="w-3 h-3" />
                          )}
                          <span>
                            {item.rarity} · {item.category}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm font-semibold text-stone-100 truncate">
                          {item.name}
                        </div>
                        <div className="font-mono-num text-[11px] text-stone-300 truncate">
                          {getItemHighlightStat(item)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 px-3 py-2 rounded-md bg-white/5 flex items-center justify-between text-[11px] text-stone-300">
                <span>Every boss drops a 5-piece Relic Set</span>
                <span className="font-mono-num text-emerald-300 font-semibold">LOAD: MEDIUM</span>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`absolute inset-x-0 px-6 text-center transition-opacity duration-75 ${
              shot.isFinale
                ? 'top-1/2 -translate-y-1/2'
                : 'bottom-8 sm:bottom-12'
            }`}
            style={{ opacity: Math.max(0, Math.min(1, fadeAlpha)) }}
          >
            <div className="inline-block max-w-3xl px-6 py-3 rounded-lg bg-[#030408]/45">
              <div
                className="text-[11px] sm:text-xs font-semibold tracking-[0.22em] mb-1.5"
                style={{ color: shot.accentHex }}
              >
                {shot.eyebrow}
              </div>
              <h2
                className={`font-display font-bold tracking-wide text-stone-100 drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] ${
                  shot.isFinale ? 'text-4xl sm:text-6xl' : 'text-2xl sm:text-4xl md:text-5xl'
                }`}
              >
                {shot.headline}
              </h2>
              <p
                className={`mt-1.5 ${
                  shot.isFinale
                    ? 'text-base sm:text-xl font-bold tracking-[0.2em] text-amber-400'
                    : 'text-xs sm:text-base text-stone-200'
                }`}
              >
                {shot.subtitle}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Cinema Letterbox Bar & Transport Controls */}
      <div className="relative z-20 bg-[#030408] border-t border-white/10 px-4 sm:px-6 py-3 flex flex-col gap-2">
        <div className="w-full h-1 bg-white/15 rounded-full overflow-hidden">
          <div
            className="h-full bg-amber-500 transition-[width] duration-75"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (finished) resetTrailer();
                else setPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-stone-100 rounded-md transition-colors cursor-pointer"
            >
              {playing && !finished ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{finished ? 'Replay' : playing ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={resetTrailer}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/5 hover:bg-white/15 text-stone-300 rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
            <span className="font-mono-num text-stone-400 ml-1">
              {elapsedSec.toFixed(1)}s / {TRAILER_DURATION_SEC}s
            </span>
          </div>

          <div className="text-[11px] text-amber-300/90 truncate">
            {statusMsg ?? 'Click "Record & Download (.webm)" to save the full video with music for your channel.'}
          </div>
        </div>
      </div>
    </div>
  );
};
