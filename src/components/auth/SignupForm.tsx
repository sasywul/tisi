import { useState, useCallback } from "react";
import { Phone, Loader2, ArrowLeft, Mail, Lock, User, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { z } from "zod";
import {
  signupFormSchema,
  otpSchema,
  extractEdgeFunctionError,
  formatPhoneDisplay,
} from "@/lib/auth-utils";
import TermsDialog from "@/components/legal/TermsDialog";

interface SignupFormProps {
  onBack: () => void;
}

type SignupStep = "form" | "otp" | "success";

interface FieldErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  otp?: string;
  form?: string;
  terms?: string;
}

const SignupForm = ({ onBack }: SignupFormProps) => {
  const [step, setStep] = useState<SignupStep>("form");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [termsDialogOpen, setTermsDialogOpen] = useState(false);
  const [termsDialogType, setTermsDialogType] = useState<"terms" | "privacy">("terms");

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

  const validateForm = (): boolean => {
    try {
      signupFormSchema.parse({ fullName, email, phone, password });
      // Additional terms validation
      if (!agreedToTerms) {
        setFieldErrors({ terms: "Anda harus menyetujui syarat & ketentuan" });
        return false;
      }
      setFieldErrors({});
      return true;
    } catch (err) {
      if (err instanceof z.ZodError) {
        const errors: FieldErrors = {};
        err.errors.forEach((e) => {
          const field = e.path[0] as keyof FieldErrors;
          if (!errors[field]) errors[field] = e.message;
        });
        if (!agreedToTerms) {
          errors.terms = "Anda harus menyetujui syarat & ketentuan";
        }
        setFieldErrors(errors);
      }
      return false;
    }
  };

  const handleSendOtp = async () => {
    if (!validateForm()) return;

    setLoading(true);
    setFieldErrors((prev) => ({ ...prev, form: undefined }));
    
    try {
      const { data, error } = await supabase.functions.invoke("send-otp", {
        body: { phone: phone.trim(), purpose: "register" },
      });

      if (error) {
        const errMsg = await extractEdgeFunctionError(error);
        setFieldErrors((prev) => ({ ...prev, form: errMsg }));
        return;
      }
      if (data?.error) {
        setFieldErrors((prev) => ({ 
          ...prev, 
          form: [data.error, data.hint].filter(Boolean).join(". ") 
        }));
        return;
      }

      setStep("otp");
      startCountdown();
    } catch (err: any) {
      const errMsg = await extractEdgeFunctionError(err);
      setFieldErrors((prev) => ({ ...prev, form: errMsg }));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndRegister = async () => {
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
    setFieldErrors((prev) => ({ ...prev, form: undefined }));
    
    try {
      // Verify OTP first
      const { data: verifyData, error: verifyError } = await supabase.functions.invoke("verify-otp", {
        body: { phone: phone.trim(), code: otpCode.trim(), purpose: "register" },
      });

      if (verifyError) {
        const errMsg = await extractEdgeFunctionError(verifyError);
        setFieldErrors((prev) => ({ ...prev, form: errMsg }));
        return;
      }
      if (verifyData?.error) {
        setFieldErrors((prev) => ({ 
          ...prev, 
          form: [verifyData.error, verifyData.hint].filter(Boolean).join(". ") 
        }));
        return;
      }

      // OTP verified, now create the account
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
          },
        },
      });

      if (signUpError) {
        if (signUpError.message.includes("already registered")) {
          setFieldErrors((prev) => ({ ...prev, form: "Email sudah terdaftar. Silakan login." }));
        } else {
          setFieldErrors((prev) => ({ ...prev, form: signUpError.message }));
        }
        return;
      }

      setStep("success");
    } catch (err: any) {
      const errMsg = await extractEdgeFunctionError(err);
      setFieldErrors((prev) => ({ ...prev, form: errMsg }));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setLoading(true);
    setFieldErrors((prev) => ({ ...prev, form: undefined }));
    
    try {
      const { data, error } = await supabase.functions.invoke("send-otp", {
        body: { phone: phone.trim(), purpose: "register" },
      });

      if (error) {
        const errMsg = await extractEdgeFunctionError(error);
        setFieldErrors((prev) => ({ ...prev, form: errMsg }));
        return;
      }
      if (data?.error) {
        setFieldErrors((prev) => ({ 
          ...prev, 
          form: [data.error, data.hint].filter(Boolean).join(". ") 
        }));
        return;
      }

      startCountdown();
    } catch (err: any) {
      const errMsg = await extractEdgeFunctionError(err);
      setFieldErrors((prev) => ({ ...prev, form: errMsg }));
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

  const renderFormError = (error?: string) => {
    if (!error) return null;
    return (
      <motion.div
        initial={{ opacity: 0, y: -5 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 flex items-start gap-2"
      >
        <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
        <p className="text-sm text-destructive">{error}</p>
      </motion.div>
    );
  };

  return (
    <div className="space-y-4">
      <AnimatePresence mode="wait">
        {step === "form" && (
          <motion.div
            key="form"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-4"
          >
            {renderFormError(fieldErrors.form)}
            
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Nama Lengkap</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Nama lengkap kamu"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearFieldError("fullName");
                    clearFieldError("form");
                  }}
                  className={`pl-10 py-6 rounded-xl bg-muted/50 border-border text-foreground placeholder:text-muted-foreground transition-all ${
                    fieldErrors.fullName ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                />
              </div>
              {renderFieldError(fieldErrors.fullName)}
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="email"
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError("email");
                    clearFieldError("form");
                  }}
                  className={`pl-10 py-6 rounded-xl bg-muted/50 border-border text-foreground placeholder:text-muted-foreground transition-all ${
                    fieldErrors.email ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                />
              </div>
              {renderFieldError(fieldErrors.email)}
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
                    clearFieldError("form");
                  }}
                  className={`pl-10 py-6 rounded-xl bg-muted/50 border-border text-foreground placeholder:text-muted-foreground transition-all ${
                    fieldErrors.phone ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                />
              </div>
              {renderFieldError(fieldErrors.phone)}
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="password"
                  placeholder="Minimal 6 karakter"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError("password");
                    clearFieldError("form");
                  }}
                  className={`pl-10 py-6 rounded-xl bg-muted/50 border-border text-foreground placeholder:text-muted-foreground transition-all ${
                    fieldErrors.password ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                />
              </div>
              {renderFieldError(fieldErrors.password)}
            </div>

            {/* Terms and Conditions Checkbox */}
            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="signup-terms"
                  checked={agreedToTerms}
                  onCheckedChange={(checked) => {
                    setAgreedToTerms(checked === true);
                    if (checked) clearFieldError("terms");
                  }}
                  className="mt-0.5"
                />
                <Label htmlFor="signup-terms" className="text-sm text-muted-foreground leading-relaxed cursor-pointer">
                  Saya menyetujui{" "}
                  <button 
                    type="button"
                    className="text-primary hover:underline"
                    onClick={(e) => {
                      e.preventDefault();
                      setTermsDialogType("terms");
                      setTermsDialogOpen(true);
                    }}
                  >
                    Syarat & Ketentuan
                  </button>{" "}
                  serta{" "}
                  <button 
                    type="button"
                    className="text-primary hover:underline"
                    onClick={(e) => {
                      e.preventDefault();
                      setTermsDialogType("privacy");
                      setTermsDialogOpen(true);
                    }}
                  >
                    Kebijakan Privasi
                  </button>{" "}
                  yang berlaku
                </Label>
              </div>
              {renderFieldError(fieldErrors.terms)}
            </div>

            <Button
              onClick={handleSendOtp}
              disabled={loading}
              className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300 hover:scale-[1.02]"
            >
              {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : null}
              {loading ? "Mengirim OTP..." : "Daftar dengan WhatsApp"}
            </Button>

            <p className="text-xs text-muted-foreground text-center">
              Kode OTP akan dikirim ke WhatsApp kamu untuk verifikasi
            </p>

            {/* Terms Dialog */}
            <TermsDialog 
              open={termsDialogOpen} 
              onOpenChange={setTermsDialogOpen} 
              type={termsDialogType} 
            />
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
              onClick={() => setStep("form")}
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

            {renderFormError(fieldErrors.form)}

            <div>
              <Input
                type="text"
                inputMode="numeric"
                placeholder="● ● ● ● ● ●"
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  clearFieldError("otp");
                  clearFieldError("form");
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
              onClick={handleVerifyAndRegister}
              disabled={loading || otpCode.length !== 6}
              className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : null}
              {loading ? "Memverifikasi..." : "Verifikasi & Daftar"}
            </Button>

            <div className="text-center">
              <button
                onClick={handleResendOtp}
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
              className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto"
            >
              <CheckCircle2 className="w-10 h-10 text-green-500" />
            </motion.div>

            <div className="space-y-2">
              <h2 className="font-display text-xl font-bold text-foreground">
                Akun Berhasil Dibuat! 🎉
              </h2>
              <p className="text-sm text-muted-foreground">
                Selamat datang di TISI FEST! Kamu sudah bisa login sekarang.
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
export default SignupForm;
