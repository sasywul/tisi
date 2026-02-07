import { useState, useCallback } from "react";
import { Phone, Loader2, ArrowLeft, Lock, CheckCircle2, AlertCircle, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { z } from "zod";
import {
  phoneSchema,
  otpSchema,
  resetPasswordFormSchema,
  extractEdgeFunctionError,
  formatPhoneDisplay,
} from "@/lib/auth-utils";

interface ResetPasswordFormProps {
  onBack: () => void;
}

type ResetStep = "phone" | "otp" | "new-password" | "success";

interface FieldErrors {
  phone?: string;
  otp?: string;
  newPassword?: string;
  confirmPassword?: string;
}

const ResetPasswordForm = ({ onBack }: ResetPasswordFormProps) => {
  const [step, setStep] = useState<ResetStep>("phone");
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const clearFieldError = useCallback((field: keyof FieldErrors) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }, []);

  const startCountdown = useCallback(() => {
    setCountdown(60);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  const handleSendOtp = async () => {
    try {
      phoneSchema.parse(phone);
      setFieldErrors((prev) => ({ ...prev, phone: undefined }));
    } catch (err) {
      if (err instanceof z.ZodError) {
        setFieldErrors((prev) => ({ ...prev, phone: err.errors[0]?.message }));
      }
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-otp", {
        body: { phone: phone.trim(), purpose: "reset_password" },
      });

      if (error) {
        toast.error(await extractEdgeFunctionError(error));
        return;
      }
      if (data?.error) {
        toast.error([data.error, data.hint].filter(Boolean).join(". "));
        return;
      }

      toast.success("Kode OTP dikirim ke WhatsApp");
      setStep("otp");
      startCountdown();
    } catch (err: any) {
      toast.error(await extractEdgeFunctionError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    try {
      otpSchema.parse(otpCode);
      setFieldErrors((prev) => ({ ...prev, otp: undefined }));
    } catch (err) {
      if (err instanceof z.ZodError) {
        setFieldErrors((prev) => ({ ...prev, otp: err.errors[0]?.message }));
      }
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-otp", {
        body: { phone: phone.trim(), code: otpCode.trim(), purpose: "reset_password" },
      });

      if (error) {
        toast.error(await extractEdgeFunctionError(error));
        return;
      }
      if (data?.error) {
        toast.error([data.error, data.hint].filter(Boolean).join(". "));
        return;
      }

      toast.success("OTP terverifikasi!");
      setStep("new-password");
    } catch (err: any) {
      toast.error(await extractEdgeFunctionError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    try {
      resetPasswordFormSchema.parse({ newPassword, confirmPassword });
      setFieldErrors((prev) => ({ ...prev, newPassword: undefined, confirmPassword: undefined }));
    } catch (err) {
      if (err instanceof z.ZodError) {
        const errors: FieldErrors = {};
        err.errors.forEach((e) => {
          const field = e.path[0] as keyof FieldErrors;
          if (!errors[field]) errors[field] = e.message;
        });
        setFieldErrors((prev) => ({ ...prev, ...errors }));
      }
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("reset-password", {
        body: { phone: phone.trim(), code: otpCode.trim(), new_password: newPassword },
      });

      if (error) {
        toast.error(await extractEdgeFunctionError(error));
        return;
      }
      if (data?.error) {
        toast.error([data.error, data.hint].filter(Boolean).join(". "));
        return;
      }

      setStep("success");
    } catch (err: any) {
      toast.error(await extractEdgeFunctionError(err));
    } finally {
      setLoading(false);
    }
  };

  const renderFieldError = (error?: string) => {
    if (!error) return null;
    return (
      <motion.p
        initial={{ opacity: 0, y: -5 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-xs text-destructive mt-1 flex items-center gap-1"
      >
        <AlertCircle className="w-3 h-3" />
        {error}
      </motion.p>
    );
  };

  const handleGoBack = () => {
    if (step === "phone") {
      onBack();
    } else if (step === "otp") {
      setStep("phone");
    } else if (step === "new-password") {
      setStep("otp");
    }
  };

  return (
    <div className="space-y-4">
      <AnimatePresence mode="wait">
        {step === "phone" && (
          <motion.div
            key="phone"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-4"
          >
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={handleGoBack}
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Kembali
            </Button>

            <div className="text-center space-y-2">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <KeyRound className="w-8 h-8 text-primary" />
              </div>
              <h2 className="font-display text-xl font-bold text-foreground">
                Reset Password
              </h2>
              <p className="text-sm text-muted-foreground">
                Masukkan nomor HP yang terdaftar untuk reset password
              </p>
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Nomor WhatsApp</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="tel"
                  placeholder="08xxxxxxxxxx"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/[^\d]/g, "").slice(0, 15));
                    clearFieldError("phone");
                  }}
                  className={`pl-10 py-6 rounded-xl bg-muted/50 border-border text-foreground placeholder:text-muted-foreground transition-all ${
                    fieldErrors.phone ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                  autoFocus
                />
              </div>
              {renderFieldError(fieldErrors.phone)}
            </div>

            <Button
              onClick={handleSendOtp}
              disabled={loading}
              className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300 hover:scale-[1.02]"
            >
              {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : null}
              {loading ? "Mengirim OTP..." : "Kirim OTP via WhatsApp"}
            </Button>
          </motion.div>
        )}

        {step === "otp" && (
          <motion.div
            key="otp"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={handleGoBack}
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Kembali
            </Button>

            <div className="text-center space-y-2">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Phone className="w-8 h-8 text-primary" />
              </div>
              <h2 className="font-display text-xl font-bold text-foreground">
                Verifikasi OTP
              </h2>
              <p className="text-sm text-muted-foreground">
                Masukkan 6 digit kode yang dikirim ke
              </p>
              <p className="text-sm font-medium text-foreground">
                {formatPhoneDisplay(phone)}
              </p>
            </div>

            <div>
              <Input
                type="text"
                inputMode="numeric"
                placeholder="● ● ● ● ● ●"
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  clearFieldError("otp");
                }}
                className={`py-6 rounded-xl bg-muted/50 border-border text-foreground text-center text-2xl tracking-[0.5em] font-mono placeholder:text-xl placeholder:tracking-[0.5em] transition-all ${
                  fieldErrors.otp ? "border-destructive focus-visible:ring-destructive" : ""
                }`}
                maxLength={6}
                autoFocus
              />
              {renderFieldError(fieldErrors.otp)}
            </div>

            <Button
              onClick={handleVerifyOtp}
              disabled={loading || otpCode.length !== 6}
              className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : null}
              {loading ? "Memverifikasi..." : "Verifikasi OTP"}
            </Button>

            <div className="text-center">
              <button
                onClick={handleSendOtp}
                disabled={countdown > 0 || loading}
                className="text-sm text-muted-foreground hover:text-primary disabled:opacity-50 transition-colors"
              >
                {countdown > 0 ? (
                  <span>Kirim ulang dalam <span className="font-mono font-bold text-primary">{countdown}s</span></span>
                ) : (
                  "Kirim ulang OTP"
                )}
              </button>
            </div>
          </motion.div>
        )}

        {step === "new-password" && (
          <motion.div
            key="new-password"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={handleGoBack}
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Kembali
            </Button>

            <div className="text-center space-y-2">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Lock className="w-8 h-8 text-primary" />
              </div>
              <h2 className="font-display text-xl font-bold text-foreground">
                Password Baru
              </h2>
              <p className="text-sm text-muted-foreground">
                Buat password baru untuk akunmu
              </p>
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Password Baru</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="password"
                  placeholder="Minimal 6 karakter"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    clearFieldError("newPassword");
                  }}
                  className={`pl-10 py-6 rounded-xl bg-muted/50 border-border text-foreground placeholder:text-muted-foreground transition-all ${
                    fieldErrors.newPassword ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                  autoFocus
                />
              </div>
              {renderFieldError(fieldErrors.newPassword)}
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Konfirmasi Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="password"
                  placeholder="Ketik ulang password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearFieldError("confirmPassword");
                  }}
                  className={`pl-10 py-6 rounded-xl bg-muted/50 border-border text-foreground placeholder:text-muted-foreground transition-all ${
                    fieldErrors.confirmPassword ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                />
              </div>
              {renderFieldError(fieldErrors.confirmPassword)}
            </div>

            <Button
              onClick={handleResetPassword}
              disabled={loading}
              className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300 hover:scale-[1.02]"
            >
              {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : null}
              {loading ? "Menyimpan..." : "Ubah Password"}
            </Button>
          </motion.div>
        )}

        {step === "success" && (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-4 py-6"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.2 }}
              className="w-20 h-20 rounded-full bg-accent/20 flex items-center justify-center mx-auto"
            >
              <CheckCircle2 className="w-10 h-10 text-accent" />
            </motion.div>

            <div className="space-y-2">
              <h2 className="font-display text-xl font-bold text-foreground">
                Password Berhasil Diubah! 🔐
              </h2>
              <p className="text-sm text-muted-foreground">
                Silakan login dengan password baru kamu
              </p>
            </div>

            <Button
              onClick={onBack}
              className="gradient-bg text-primary-foreground font-display font-bold py-6 px-8 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300"
            >
              Login Sekarang
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Force rebuild
export default ResetPasswordForm;
