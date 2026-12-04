"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCcw, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const MAX_WIDTH = 640;
const QUALITY = 0.6;

// Front-camera selfie: live preview → capture → review. Captures straight
// from the camera only (no file upload), resized to 640 px JPEG (~60–120 KB).
export function SelfieCaptureDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  busy,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: (photo: Blob) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(window.isSecureContext ? "This browser can't use the camera" : "The camera needs a secure (HTTPS) connection");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setReady(true);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setError(
        name === "NotAllowedError"
          ? "Camera permission is blocked. Allow the camera for this site in your browser settings, then try again."
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "No camera was found on this device."
            : name === "NotReadableError"
              ? "The camera is being used by another app. Close it and try again."
              : "Couldn't start the camera.",
      );
    }
  }, []);

  // Every opening starts clean: the previous photo is dropped when the dialog
  // closes — however it was closed (Cancel, ✕, or the parent after a punch) —
  // so a punch-out never reuses the punch-in selfie.
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => void startCamera(), 0);
    return () => {
      clearTimeout(id);
      stopCamera();
      setPhoto(null);
      setError(null);
    };
  }, [open, startCamera, stopCamera]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Mirror so the saved photo matches what the person saw in the preview.
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setPhoto({ blob, url: URL.createObjectURL(blob) });
        stopCamera();
      },
      "image/jpeg",
      QUALITY,
    );
  }

  function retake() {
    setPhoto(null);
    void startCamera();
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      stopCamera();
      setPhoto(null);
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.url} alt="Your selfie" className="size-full object-cover" />
          ) : (
            <video ref={videoRef} playsInline muted className="size-full -scale-x-100 object-cover" />
          )}
          {!photo && !ready && !error ? (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-white/80">Starting camera…</div>
          ) : null}
          {error ? <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">{error}</div> : null}
          {!photo && ready ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-white/80">Keep your face in the frame</div>
          ) : null}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {photo ? (
            <>
              <Button type="button" variant="outline" onClick={retake} disabled={busy}>
                <RefreshCcw className="size-4" /> Retake
              </Button>
              <Button type="button" onClick={() => onConfirm(photo.blob)} disabled={busy}>
                <Check className="size-4" /> {busy ? "Saving…" : confirmLabel}
              </Button>
            </>
          ) : error ? (
            <Button type="button" variant="outline" onClick={() => void startCamera()} className="w-full">
              <RefreshCcw className="size-4" /> Try again
            </Button>
          ) : (
            <Button type="button" onClick={capture} disabled={!ready} className="w-full">
              <Camera className="size-4" /> Take photo
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
