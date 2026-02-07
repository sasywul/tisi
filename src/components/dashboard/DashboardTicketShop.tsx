import { useState } from "react";
import { Crown, Users, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import PurchaseDialog from "@/components/landing/PurchaseDialog";

interface TicketCategory {
  id: string;
  name: string;
  price: number;
  quota: number;
  sold: number;
  description: string | null;
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);

const VIP_FEATURES = [
  "Semua benefit Regular",
  "VIP Lounge eksklusif",
  "Meet & Greet artis",
  "Snack & minuman premium",
  "Photo spot eksklusif",
];

const REGULAR_FEATURES = [
  "Akses semua panggung",
  "Free welcome drink",
  "Event merchandise kit",
  "Akses food court area",
];

const DashboardTicketShop = ({ onPurchaseComplete }: { onPurchaseComplete?: () => void }) => {
  const [selectedCategory, setSelectedCategory] = useState<TicketCategory | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: categories, isLoading } = useQuery({
    queryKey: ["ticket-categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ticket_categories")
        .select("*")
        .order("price", { ascending: true });
      if (error) throw error;
      return data as TicketCategory[];
    },
  });

  const { data: event } = useQuery({
    queryKey: ["event-sandbox-mode"],
    queryFn: async () => {
      const { data } = await supabase
        .from("events")
        .select("is_sandbox")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  const handleBuy = (cat: TicketCategory) => {
    setSelectedCategory(cat);
    setDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center mb-2">
        <h2 className="text-lg font-display font-bold text-foreground">Pilih Tiketmu</h2>
        <p className="text-xs text-muted-foreground mt-1">Tiket terbatas, jangan sampai kehabisan!</p>
      </div>

      <div className="space-y-3 sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
        {categories?.map((category) => {
          const isVip = category.name.toLowerCase() === "vip";
          const remaining = category.quota - category.sold;
          const percentSold = category.quota > 0 ? (category.sold / category.quota) * 100 : 0;
          const isAlmostSoldOut = remaining <= category.quota * 0.2;
          const features = isVip ? VIP_FEATURES : REGULAR_FEATURES;

          return (
            <div
              key={category.id}
              className={`rounded-2xl border bg-card p-4 sm:p-5 relative overflow-hidden flex flex-col ${
                isVip ? "border-primary/40 ring-1 ring-primary/10" : "border-border"
              }`}
            >
              {isVip && (
                <div className="absolute top-0 right-0 gradient-bg text-primary-foreground text-[10px] font-bold px-2.5 py-0.5 rounded-bl-lg">
                  POPULER
                </div>
              )}

              <div className="flex items-center gap-2.5 mb-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isVip ? "gradient-bg" : "bg-muted"}`}>
                  {isVip ? <Crown className="w-4 h-4 text-primary-foreground" /> : <Users className="w-4 h-4 text-muted-foreground" />}
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-foreground">{category.name}</h3>
                  <p className="text-[10px] text-muted-foreground leading-tight">{category.description}</p>
                </div>
              </div>

              <div className="mb-3">
                <span className="text-xl sm:text-2xl font-display font-extrabold text-foreground">
                  {formatCurrency(category.price)}
                </span>
                <span className="text-muted-foreground text-xs ml-1">/tiket</span>
              </div>

              <ul className="space-y-1.5 mb-3 flex-1">
                {features.map((feature, index) => (
                  <li key={index} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Check className="w-3 h-3 text-success flex-shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {/* Quota bar */}
              <div className="mb-3">
                <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                  <span>{remaining} tersisa</span>
                  <span>{Math.round(percentSold)}% terjual</span>
                </div>
                <div className="h-1 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${isAlmostSoldOut ? "bg-destructive" : "gradient-bg"}`}
                    style={{ width: `${percentSold}%` }}
                  />
                </div>
              </div>

              <Button
                onClick={() => handleBuy(category)}
                disabled={remaining <= 0}
                size="sm"
                className={`w-full font-display font-bold rounded-xl transition-all ${
                  isVip
                    ? "gradient-bg text-primary-foreground hover:shadow-lg hover:shadow-primary/20"
                    : "bg-muted text-foreground hover:bg-muted/80"
                }`}
              >
                {remaining <= 0 ? "Sold Out" : `Beli ${category.name}`}
              </Button>
            </div>
          );
        })}
      </div>

      <PurchaseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        category={selectedCategory}
        onPurchaseComplete={onPurchaseComplete}
        isSandbox={(event as any)?.is_sandbox ?? false}
      />
    </div>
  );
};

export default DashboardTicketShop;
