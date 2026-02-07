import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Minus, Plus, Loader2, ArrowLeft, CreditCard, User, FileText, CheckCircle2, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import TermsDialog from "@/components/legal/TermsDialog";

interface TicketCategory {
  id: string;
  name: string;
  price: number;
  quota: number;
  sold: number;
  description: string | null;
}

interface PurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: TicketCategory | null;
  onPurchaseComplete?: () => void;
  isSandbox?: boolean;
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);

type Step = "quantity" | "data-diri" | "summary" | "result";

interface BuyerData {
  fullName: string;
  email: string;
  phone: string;
}

interface PaymentResult {
  payment_method: string;
  payment_number: string;
  amount: number;
  fee: number;
  total_payment: number;
  expired_at: string;
  order_id: string;
}

const PAYMENT_METHOD = "qris";

const PurchaseDialog = ({ open, onOpenChange, category, onPurchaseComplete, isSandbox = false }: PurchaseDialogProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const [step, setStep] = useState<Step>("quantity");
  const [loading, setLoading] = useState(false);
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [paymentDone, setPaymentDone] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [termsDialogOpen, setTermsDialogOpen] = useState(false);
  const [termsDialogType, setTermsDialogType] = useState<"terms" | "privacy">("terms");
  const [buyerData, setBuyerData] = useState<BuyerData>({
    fullName: "",
    email: user?.email || "",
    phone: "",
  });
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof BuyerData | "terms", string>>>({});

  if (!category) return null;

  const remaining = category.quota - category.sold;
  const maxQty = Math.min(remaining, 5);
  const totalPrice = category.price * quantity;

  const validateBuyerData = (): boolean => {
    const errors: Partial<Record<keyof BuyerData | "terms", string>> = {};

    if (!buyerData.fullName.trim()) errors.fullName = "Nama lengkap wajib diisi";
    else if (buyerData.fullName.trim().length > 100) errors.fullName = "Maksimal 100 karakter";

    if (!buyerData.email.trim()) errors.email = "Email wajib diisi";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerData.email.trim())) errors.email = "Format email tidak valid";

    if (!buyerData.phone.trim()) errors.phone = "No. HP wajib diisi";
    else if (!/^08\d{8,13}$/.test(buyerData.phone.trim().replace(/[\s-]/g, "")))
      errors.phone = "Format: 08xxxxxxxxxx";

    if (!agreedToTerms) errors.terms = "Anda harus menyetujui syarat & ketentuan";

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleDataDiriNext = () => {
    if (validateBuyerData()) {
      setStep("summary");
    }
  };

  const handleReserveAndPay = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setLoading(true);
    try {
      // Save buyer data to profile (upsert to handle Google login users without profile)
      const { error: profileError } = await supabase
        .from("profiles")
        .upsert({
          user_id: user.id,
          phone: buyerData.phone.trim(),
          full_name: buyerData.fullName.trim(),
          email: buyerData.email.trim(),
        }, { 
          onConflict: 'user_id',
          ignoreDuplicates: false 
        });
      
      if (profileError) {
        console.error("Profile upsert error:", profileError);
      }

      // Reserve tickets
      const { data: txnId, error: reserveError } = await supabase.rpc("reserve_tickets" as any, {
        p_user_id: user.id,
        p_ticket_category_id: category.id,
        p_quantity: quantity,
      });
      if (reserveError) throw reserveError;
      setTransactionId(txnId as string);

      // Create payment with QRIS directly
      const { data: result, error: payError } = await supabase.functions.invoke("create-payment", {
        body: {
          transaction_id: txnId,
          payment_method: PAYMENT_METHOD,
        },
      });
      if (payError) throw payError;
      if (!result.success) throw new Error(result.error || "Payment failed");

      setPaymentResult(result.data);
      setStep("result");
      toast.success("Pembayaran QRIS berhasil dibuat!");
    } catch (err: any) {
      const msg = err?.message || "Gagal memesan tiket";
      if (msg.includes("Not enough tickets")) {
        toast.error("Tiket tidak cukup. Silakan kurangi jumlah.");
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    setTimeout(() => {
      setStep("quantity");
      setQuantity(1);
      setTransactionId(null);
      setPaymentResult(null);
      setPaymentDone(false);
      setSimulating(false);
      setAgreedToTerms(false);
      setBuyerData({
        fullName: "",
        email: user?.email || "",
        phone: "",
      });
      setFormErrors({});
    }, 300);
  };

  const handleSimulatePayment = async () => {
    if (!transactionId) return;
    setSimulating(true);
    try {
      const { data: simResult, error: simError } = await supabase.functions.invoke("simulate-payment", {
        body: { transaction_id: transactionId },
      });
      if (simError) throw simError;
      if (!simResult.success) throw new Error(simResult.error || "Simulation failed");

      toast.info("Simulasi pembayaran dikirim, menunggu webhook...");

      await new Promise((resolve) => setTimeout(resolve, 3000));

      const { data: statusResult } = await supabase.functions.invoke("check-status", {
        body: { transaction_id: transactionId },
      });

      if (statusResult?.status === "paid") {
        setPaymentDone(true);
        toast.success("Pembayaran berhasil! Tiket sudah diterbitkan.");
      } else {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const { data: retryResult } = await supabase.functions.invoke("check-status", {
          body: { transaction_id: transactionId },
        });
        if (retryResult?.status === "paid") {
          setPaymentDone(true);
          toast.success("Pembayaran berhasil! Tiket sudah diterbitkan.");
        } else {
          toast.warning("Pembayaran belum terkonfirmasi. Coba cek lagi nanti.");
        }
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal simulasi pembayaran");
    } finally {
      setSimulating(false);
    }
  };

  const handleCheckStatus = async () => {
    if (!transactionId) return;
    setLoading(true);
    try {
      const { data: statusResult, error: statusError } = await supabase.functions.invoke("check-status", {
        body: { transaction_id: transactionId },
      });
      if (statusError) throw statusError;

      if (statusResult.status === "paid") {
        setPaymentDone(true);
        toast.success("Pembayaran berhasil! Tiket sudah diterbitkan.");
      } else {
        toast.info("Pembayaran belum terdeteksi. Silakan coba lagi setelah membayar.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengecek status");
    } finally {
      setLoading(false);
    }
  };

  const handleGoToMyTickets = () => {
    handleClose();
    if (onPurchaseComplete) {
      onPurchaseComplete();
    } else {
      navigate("/dashboard");
    }
  };

  const formatExpiry = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  const stepTitle: Record<Step, string> = {
    quantity: `Beli Tiket ${category.name}`,
    "data-diri": "Data Pemesan",
    summary: "Ringkasan Pesanan",
    result: "Pembayaran QRIS",
  };

  const stepDescription: Record<Step, string> = {
    quantity: category.description || "",
    "data-diri": "Lengkapi data diri untuk pemesanan tiket",
    summary: "Periksa kembali pesanan sebelum melanjutkan",
    result: "Scan QR Code untuk menyelesaikan pembayaran",
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="glass-card border-border sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-foreground">
            {stepTitle[step]}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {stepDescription[step]}
          </DialogDescription>
        </DialogHeader>

        {/* Step 1: Quantity */}
        {step === "quantity" && (
          <div className="space-y-6 pt-4">
            <div className="text-center">
              <span className="text-3xl font-display font-extrabold text-foreground">
                {formatCurrency(category.price)}
              </span>
              <span className="text-muted-foreground text-sm ml-2">/tiket</span>
            </div>

            <div className="flex items-center justify-center gap-4">
              <Button variant="outline" size="icon" className="rounded-full border-border"
                onClick={() => setQuantity(Math.max(1, quantity - 1))} disabled={quantity <= 1}>
                <Minus className="w-4 h-4" />
              </Button>
              <span className="text-2xl font-display font-bold text-foreground w-12 text-center">{quantity}</span>
              <Button variant="outline" size="icon" className="rounded-full border-border"
                onClick={() => setQuantity(Math.min(maxQty, quantity + 1))} disabled={quantity >= maxQty}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              Maks. {maxQty} tiket • {remaining} tersisa
            </p>

            <div className="glass-card rounded-xl p-4 flex justify-between items-center">
              <span className="text-muted-foreground font-medium">Total</span>
              <span className="text-xl font-display font-extrabold text-foreground">
                {formatCurrency(totalPrice)}
              </span>
            </div>

            <Button onClick={() => {
              if (!user) { navigate("/auth"); return; }
              setBuyerData((prev) => ({ ...prev, email: prev.email || user.email || "" }));
              setStep("data-diri");
            }}
              disabled={remaining <= 0}
              className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300">
              <User className="w-5 h-5 mr-2" />
              Lanjut Isi Data
            </Button>

            <p className="text-xs text-muted-foreground text-center">
              Pembayaran via QRIS • harus diselesaikan dalam 15 menit
            </p>
          </div>
        )}

        {/* Step 2: Data Diri */}
        {step === "data-diri" && (
          <div className="space-y-4 pt-4">
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setStep("quantity")}>
              <ArrowLeft className="w-4 h-4 mr-1" /> Kembali
            </Button>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="fullName" className="text-sm text-muted-foreground">Nama Lengkap</Label>
                <Input
                  id="fullName"
                  placeholder="Masukkan nama lengkap"
                  value={buyerData.fullName}
                  onChange={(e) => setBuyerData({ ...buyerData, fullName: e.target.value })}
                  className="bg-muted/30 border-border"
                />
                {formErrors.fullName && <p className="text-xs text-destructive">{formErrors.fullName}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm text-muted-foreground">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="email@contoh.com"
                  value={buyerData.email}
                  onChange={(e) => setBuyerData({ ...buyerData, email: e.target.value })}
                  className="bg-muted/30 border-border"
                />
                {formErrors.email && <p className="text-xs text-destructive">{formErrors.email}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-sm text-muted-foreground">No. WhatsApp</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="08xxxxxxxxxx"
                  value={buyerData.phone}
                  onChange={(e) => setBuyerData({ ...buyerData, phone: e.target.value })}
                  className="bg-muted/30 border-border"
                />
                {formErrors.phone && <p className="text-xs text-destructive">{formErrors.phone}</p>}
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  📱 Tiket & QR Code akan dikirim ke nomor ini via WhatsApp
                </p>
              </div>
            </div>

            {/* Terms and Conditions Checkbox */}
            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="terms"
                  checked={agreedToTerms}
                  onCheckedChange={(checked) => {
                    setAgreedToTerms(checked === true);
                    if (checked) setFormErrors(prev => ({ ...prev, terms: undefined }));
                  }}
                  className="mt-0.5"
                />
                <Label htmlFor="terms" className="text-sm text-muted-foreground leading-relaxed cursor-pointer">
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
              {formErrors.terms && <p className="text-xs text-destructive">{formErrors.terms}</p>}
            </div>

            <Button onClick={handleDataDiriNext}
              className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300">
              <FileText className="w-5 h-5 mr-2" />
              Lihat Ringkasan
            </Button>
          </div>
        )}

        {/* Terms Dialog */}
        <TermsDialog 
          open={termsDialogOpen} 
          onOpenChange={setTermsDialogOpen} 
          type={termsDialogType} 
        />

        {/* Step 3: Summary */}
        {step === "summary" && (
          <div className="space-y-4 pt-4">
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setStep("data-diri")}>
              <ArrowLeft className="w-4 h-4 mr-1" /> Kembali
            </Button>

            <div className="glass-card rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-2xl">🎫</span>
                <div>
                  <p className="font-display font-bold text-foreground">{category.name}</p>
                  <p className="text-sm text-muted-foreground">{quantity} tiket x {formatCurrency(category.price)}</p>
                </div>
              </div>
            </div>

            <div className="glass-card rounded-xl p-4 space-y-2">
              <p className="text-sm font-display font-bold text-foreground mb-3 flex items-center gap-2">
                <User className="w-4 h-4" /> Data Pemesan
              </p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Nama Lengkap</span>
                  <span className="text-foreground font-medium">{buyerData.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email</span>
                  <span className="text-foreground font-medium">{buyerData.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">No. HP</span>
                  <span className="text-foreground font-medium">{buyerData.phone}</span>
                </div>
              </div>
            </div>

            <div className="glass-card rounded-xl p-4 space-y-2">
              <p className="text-sm font-display font-bold text-foreground mb-3">Detail Harga</p>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Harga Tiket ({quantity}x)</span>
                <span className="text-foreground">{formatCurrency(totalPrice)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Metode Bayar</span>
                <span className="text-foreground font-medium">QRIS</span>
              </div>
              <div className="flex justify-between text-sm border-t border-border pt-2 mt-2">
                <span className="text-muted-foreground font-bold">Total</span>
                <span className="text-foreground font-display font-extrabold">{formatCurrency(totalPrice)}</span>
              </div>
            </div>

            <Button onClick={handleReserveAndPay} disabled={loading}
              className="w-full gradient-bg text-primary-foreground font-display font-bold py-6 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all duration-300">
              {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <CreditCard className="w-5 h-5 mr-2" />}
              {loading ? "Memproses Pembayaran..." : "Bayar via QRIS"}
            </Button>
          </div>
        )}

        {/* Step 4: Payment Result */}
        {step === "result" && paymentResult && (
          <div className="space-y-4 pt-4">
            {paymentDone ? (
              <>
                <div className="flex flex-col items-center gap-3 py-6">
                  <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8 text-primary" />
                  </div>
                  <p className="text-lg font-display font-bold text-foreground">Pembayaran Berhasil!</p>
                  <p className="text-sm text-muted-foreground text-center">Tiket kamu sudah diterbitkan. Cek halaman tiket untuk melihat detail.</p>
                </div>
                <Button onClick={handleGoToMyTickets}
                  className="w-full gradient-bg text-primary-foreground font-display font-bold py-5 rounded-xl transition-all duration-300">
                  🎉 Lihat Tiket Saya
                </Button>
              </>
            ) : (
              <>
                {/* QR Code */}
                {paymentResult.payment_number && (
                  <div className="flex flex-col items-center gap-3">
                    <div className="bg-white p-4 rounded-xl">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(paymentResult.payment_number)}`}
                        alt="QR Code Pembayaran"
                        className="w-52 h-52"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground text-center">
                      Buka aplikasi e-wallet atau mobile banking, lalu scan QR di atas
                    </p>
                  </div>
                )}

                {/* Payment details */}
                <div className="glass-card rounded-xl p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="text-foreground">{formatCurrency(paymentResult.amount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Fee QRIS</span>
                    <span className="text-foreground">{formatCurrency(paymentResult.fee)}</span>
                  </div>
                  <div className="flex justify-between text-sm border-t border-border pt-2">
                    <span className="text-muted-foreground font-medium">Total Bayar</span>
                    <span className="text-foreground font-bold">{formatCurrency(paymentResult.total_payment)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Batas Waktu</span>
                    <span className="text-destructive font-medium">{formatExpiry(paymentResult.expired_at)}</span>
                  </div>
                </div>

                {isSandbox ? (
                  <Button
                    onClick={handleSimulatePayment}
                    disabled={simulating}
                    className="w-full bg-amber-500/90 hover:bg-amber-500 text-primary-foreground font-display font-bold py-5 rounded-xl transition-all duration-300"
                  >
                    {simulating ? (
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    ) : (
                      <FlaskConical className="w-5 h-5 mr-2" />
                    )}
                    {simulating ? "Memproses Simulasi..." : "Simulasi Bayar (Sandbox)"}
                  </Button>
                ) : (
                  <Button
                    onClick={handleCheckStatus}
                    disabled={loading}
                    className="w-full gradient-bg text-primary-foreground font-display font-bold py-5 rounded-xl transition-all duration-300"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 mr-2" />
                    )}
                    {loading ? "Mengecek..." : "Sudah Bayar? Cek Status"}
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PurchaseDialog;