import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Loader2, ArrowRight, AlertCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

import { motion, AnimatePresence } from "framer-motion";
import { z } from "zod";
import SignupForm from "@/components/auth/SignupForm";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { passwordSchema, phoneSchema, extractEdgeFunctionError } from "@/lib/auth-utils";

type AuthView = "login" | "signup" | "reset-password";

interface FieldErrors {
  phone?: string;
  password?: string;
  form?: string;
}

const Auth = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [view, setView] = useState<AuthView>("login");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (!loading && user) {
      // Save phone to profile if available from signup metadata
      const userPhone = user.user_metadata?.phone;
      if (userPhone) {
        supabase
          .from("profiles")
          .update({ phone: userPhone })
          .eq("user_id", user.id)
          .then(() => {});
      }
      navigate("/dashboard", { replace: true });
    }
  }, [user, loading, navigate]);

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleGoogleLogin = async () => {
    const { error } = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (error) {
      setFieldErrors({ form: "Gagal login dengan Google. Silakan coba lagi." });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate
    const errors: FieldErrors = {};
    
    try {
      phoneSchema.parse(phone);
    } catch (err) {
      if (err instanceof z.ZodError) errors.phone = err.errors[0]?.message;
    }
    
    try {
      passwordSchema.parse(password);
    } catch (err) {
      if (err instanceof z.ZodError) errors.password = err.errors[0]?.message;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    setSubmitting(true);
    try {
      // Get email from phone number
      const { data, error } = await supabase.functions.invoke("login-phone", {
        body: { phone, password },
      });
      
      if (error) {
        const errMsg = await extractEdgeFunctionError(error);
        setFieldErrors({ form: errMsg });
        setSubmitting(false);
        return;
      }
      
      if (data?.error) {
        setFieldErrors({ form: [data.error, data.hint].filter(Boolean).join(". ") });
        setSubmitting(false);
        return;
      }
      
      // Now login with email
      const { error: authError } = await supabase.auth.signInWithPassword({ 
        email: data.email, 
        password 
      });
      
      if (authError) {
        if (authError.message.includes("Invalid login")) {
          setFieldErrors({ form: "Nomor HP atau password salah." });
        } else if (authError.message.includes("Email not confirmed")) {
          setFieldErrors({ form: "Akun belum diverifikasi." });
        } else {
          setFieldErrors({ form: authError.message });
        }
      }
    } catch {
      setFieldErrors({ form: "Terjadi kesalahan. Silakan coba lagi." });
    } finally {
      setSubmitting(false);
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

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 -left-32 w-96 h-96 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute bottom-1/4 -right-32 w-96 h-96 rounded-full bg-secondary/20 blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 glass-card rounded-2xl p-8 sm:p-10 w-full max-w-md"
      >
        {/* Logo - Static, outside AnimatePresence */}
        <a href="/" className="block mb-8 w-full text-center">
          <span className="font-display text-3xl font-extrabold">
            <span className="gradient-text">TISI</span>{" "}
            <span className="text-foreground">FEST</span>
          </span>
        </a>

        {/* View-specific header - Static */}
        {view === "login" && (
          <div className="mb-6 text-center">
            <h1 className="font-display text-2xl font-bold text-foreground mb-2">
              Masuk ke Akunmu
            </h1>
            <p className="text-muted-foreground text-sm">
              Login untuk membeli tiket dan mengelola pesananmu
            </p>
          </div>
        )}

        {view === "signup" && (
          <div className="mb-6 text-center">
            <h1 className="font-display text-2xl font-bold text-foreground mb-2">
              Buat Akun Baru
            </h1>
            <p className="text-muted-foreground text-sm">
              Daftar dengan verifikasi WhatsApp OTP
            </p>
          </div>
        )}

        {/* Content with AnimatePresence */}
        <AnimatePresence mode="wait">
          {/* Login View */}
          {view === "login" && (
            <motion.div
              key="login"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {/* Google OAuth */}
              <Button
                onClick={handleGoogleLogin}
                variant="outline"
                className="w-full py-6 rounded-xl border-border bg-muted/50 hover:bg-muted text-foreground font-medium text-base transition-all duration-300 hover:scale-[1.02]"
              >
                <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Masuk dengan Google
              </Button>

              {/* Divider */}
              <div className="flex items-center gap-3 my-6">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground">atau dengan nomor HP</span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Login Form */}
              <form onSubmit={handleLogin} className="space-y-4">
                {renderFormError(fieldErrors.form)}
                
                <div>
                  <Label className="text-xs text-muted-foreground mb-1.5 block">Nomor HP</Label>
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
                      placeholder="••••••••"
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

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300 hover:scale-[1.02]"
                >
                  {submitting ? (
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  ) : (
                    <ArrowRight className="w-5 h-5 mr-2" />
                  )}
                  {submitting ? "Memproses..." : "Masuk"}
                </Button>
              </form>

              {/* Reset Password Link */}
              <p className="text-sm text-muted-foreground mt-4 text-center">
                <button
                  onClick={() => setView("reset-password")}
                  className="text-primary hover:underline font-medium transition-colors"
                >
                  Lupa password?
                </button>
              </p>

              {/* Toggle to Signup */}
              <p className="text-sm text-muted-foreground mt-3 text-center">
                Belum punya akun?{" "}
                <button
                  onClick={() => setView("signup")}
                  className="text-primary hover:underline font-medium transition-colors"
                >
                  Daftar sekarang
                </button>
              </p>

              <p className="text-xs text-muted-foreground mt-6 text-center">
                Dengan masuk, kamu menyetujui syarat dan ketentuan TISI FEST
              </p>
            </motion.div>
          )}

          {/* Signup View */}
          {view === "signup" && (
            <motion.div
              key="signup"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <SignupForm onBack={() => setView("login")} />

              <p className="text-sm text-muted-foreground mt-6 text-center">
                Sudah punya akun?{" "}
                <button
                  onClick={() => setView("login")}
                  className="text-primary hover:underline font-medium transition-colors"
                >
                  Masuk
                </button>
              </p>

              <p className="text-xs text-muted-foreground mt-4 text-center">
                Dengan mendaftar, kamu menyetujui syarat dan ketentuan TISI FEST
              </p>
            </motion.div>
          )}

          {/* Reset Password View */}
          {view === "reset-password" && (
            <motion.div
              key="reset"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <ResetPasswordForm onBack={() => setView("login")} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default Auth;
