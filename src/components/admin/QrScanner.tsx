import { useState, useEffect, useRef, useCallback } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Camera, CameraOff, CheckCircle2, XCircle, Loader2, KeyboardIcon, Clock } from "lucide-react";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";

interface CheckinResult {
  success: boolean;
  message: string;
  attendee_name?: string;
  category?: string;
  checked_in_at?: string;
}

const SCANNER_CONTAINER_ID = "qr-scanner-container";

const QrScanner = () => {
  const { user } = useAuth();
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState<CheckinResult | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);

  const handleScan = useCallback(async (ticketCode: string) => {
    if (!user || processingRef.current) return;
    processingRef.current = true;
    setProcessing(true);
    setLastResult(null);

    try {
      const { data, error } = await supabase.rpc("checkin_ticket", {
        p_ticket_code: ticketCode,
        p_admin_id: user.id,
      });

      if (error) throw error;

      const result = data as unknown as CheckinResult;
      setLastResult(result);

      if (result.success) {
        toast.success(`✅ ${result.attendee_name} - ${result.category}`);
      } else if (result.message === "Already checked in" && result.checked_in_at) {
        toast.error(`Tiket sudah check-in pada ${format(new Date(result.checked_in_at), "dd MMM yyyy HH:mm", { locale: localeID })}`);
      } else {
        toast.error(result.message);
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal check-in");
      setLastResult({ success: false, message: err?.message || "Error" });
    } finally {
      setProcessing(false);
      // Allow next scan after 3 seconds to prevent duplicate scans
      setTimeout(() => {
        processingRef.current = false;
      }, 3000);
    }
  }, [user]);

  const startScanner = async () => {
    setCameraError(null);

    // Set scanning true FIRST so the container is visible in DOM
    setScanning(true);

    // Wait for next render so the container div is visible
    await new Promise((resolve) => setTimeout(resolve, 100));

    try {
      // Clean up any existing scanner
      if (scannerRef.current) {
        try {
          if (scannerRef.current.isScanning) {
            await scannerRef.current.stop();
          }
          await scannerRef.current.clear();
        } catch {
          // ignore cleanup errors
        }
        scannerRef.current = null;
      }

      // Clear the container element
      const container = document.getElementById(SCANNER_CONTAINER_ID);
      if (container) {
        container.innerHTML = "";
      }

      const scanner = new Html5Qrcode(SCANNER_CONTAINER_ID);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1,
        },
        (decodedText) => {
          if (!processingRef.current) {
            handleScan(decodedText);
          }
        },
        () => {} // ignore scan frame errors
      );

      console.log("[QrScanner] Camera started successfully");
    } catch (err: any) {
      console.error("[QrScanner] Failed to start scanner:", err);
      setScanning(false);
      const errorMsg = err?.message || String(err);

      if (errorMsg.includes("NotAllowedError") || errorMsg.includes("Permission")) {
        setCameraError("Izin kamera ditolak. Buka pengaturan browser dan izinkan akses kamera untuk situs ini.");
      } else if (errorMsg.includes("NotFoundError") || errorMsg.includes("no camera")) {
        setCameraError("Tidak ada kamera yang ditemukan di perangkat ini.");
      } else if (errorMsg.includes("NotReadableError")) {
        setCameraError("Kamera sedang digunakan aplikasi lain. Tutup aplikasi lain dan coba lagi.");
      } else {
        setCameraError(`Gagal mengakses kamera: ${errorMsg}`);
      }

      toast.error("Gagal mengakses kamera. Gunakan input manual sebagai alternatif.");
      setShowManualInput(true);
    }
  };

  const stopScanner = async () => {
    try {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop();
      }
      scannerRef.current?.clear();
    } catch {
      // ignore
    }
    scannerRef.current = null;
    setScanning(false);
  };

  const handleManualSubmit = () => {
    const code = manualCode.trim();
    if (!code) return;
    handleScan(code);
    setManualCode("");
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        try {
          if (scannerRef.current.isScanning) {
            scannerRef.current.stop().catch(() => {});
          }
          scannerRef.current.clear();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return (
    <div className="glass-card rounded-xl p-6 space-y-4">
      <h3 className="font-display font-bold text-foreground mb-2">QR Scanner Check-in</h3>
      <p className="text-sm text-muted-foreground">
        Scan QR code tiket pengunjung untuk melakukan check-in.
      </p>

      {/* Scanner viewport */}
      <div className="relative w-full max-w-sm mx-auto">
        {/* Placeholder - only show when not scanning */}
        {!scanning && (
          <div className="w-full rounded-xl overflow-hidden bg-muted/30 min-h-[280px] flex items-center justify-center">
            <div className="text-center py-12">
              <Camera className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Kamera belum aktif</p>
            </div>
          </div>
        )}

        {/* Scanner container - always in DOM, visibility controlled by scanning state */}
        <div
          id={SCANNER_CONTAINER_ID}
          style={{ display: scanning ? "block" : "none", minHeight: scanning ? "280px" : "0" }}
          className="w-full rounded-xl overflow-hidden"
        />
      </div>

      {/* Camera error */}
      {cameraError && (
        <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/30 text-sm text-amber-300">
          ⚠️ {cameraError}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col items-center gap-3">
        <div className="flex gap-2">
          {!scanning ? (
            <Button
              onClick={startScanner}
              className="gradient-bg text-primary-foreground font-display font-bold py-5 px-8 rounded-xl"
            >
              <Camera className="w-5 h-5 mr-2" />
              Mulai Scan
            </Button>
          ) : (
            <Button
              onClick={stopScanner}
              variant="outline"
              className="border-border text-muted-foreground font-display font-bold py-5 px-8 rounded-xl"
            >
              <CameraOff className="w-5 h-5 mr-2" />
              Stop Scan
            </Button>
          )}

          <Button
            onClick={() => setShowManualInput(!showManualInput)}
            variant="outline"
            className="border-border text-muted-foreground font-display py-5 px-4 rounded-xl"
          >
            <KeyboardIcon className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Manual input */}
      {showManualInput && (
        <div className="flex gap-2 max-w-sm mx-auto">
          <Input
            placeholder="Masukkan kode tiket..."
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleManualSubmit()}
            className="font-mono bg-muted/30 border-border"
          />
          <Button
            onClick={handleManualSubmit}
            disabled={!manualCode.trim() || processing}
            className="gradient-bg text-primary-foreground font-bold rounded-xl shrink-0"
          >
            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Check-in"}
          </Button>
        </div>
      )}

      {/* Processing indicator */}
      {processing && (
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Memproses check-in...</span>
        </div>
      )}

      {/* Last result */}
      {lastResult && (
        <div
          className={`rounded-xl p-4 flex items-start gap-3 ${
            lastResult.success
              ? "bg-green-500/10 border border-green-500/30"
              : "bg-red-500/10 border border-red-500/30"
          }`}
        >
          {lastResult.success ? (
            <CheckCircle2 className="w-6 h-6 text-green-400 mt-0.5 shrink-0" />
          ) : (
            <XCircle className="w-6 h-6 text-red-400 mt-0.5 shrink-0" />
          )}
          <div>
            <p className={`font-medium text-sm ${lastResult.success ? "text-green-400" : "text-red-400"}`}>
              {lastResult.success ? "Check-in Berhasil!" : "Check-in Gagal"}
            </p>
            {lastResult.success && lastResult.attendee_name && (
              <p className="text-sm text-foreground mt-1">
                <span className="font-bold">{lastResult.attendee_name}</span> — {lastResult.category}
              </p>
            )}
            {!lastResult.success && (
              <div>
                <p className="text-sm text-muted-foreground mt-1">{lastResult.message}</p>
                {lastResult.message === "Already checked in" && lastResult.checked_in_at && (
                  <p className="text-sm text-amber-400 mt-1 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Check-in sebelumnya: {format(new Date(lastResult.checked_in_at), "dd MMM yyyy HH:mm:ss", { locale: localeID })}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default QrScanner;
