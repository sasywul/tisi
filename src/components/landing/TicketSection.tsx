import { useState } from "react";
import { Crown, Users, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import PurchaseDialog from "./PurchaseDialog";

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
  "Akses ke semua panggung utama",
  "Free welcome drink",
  "Event merchandise kit",
  "Akses food court area",
];

const TicketCard = ({
  category,
  onBuy,
}: {
  category: TicketCategory;
  onBuy: (cat: TicketCategory) => void;
}) => {
  const isVip = category.name.toLowerCase() === "vip";
  const remaining = category.quota - category.sold;
  const percentSold = category.quota > 0 ? (category.sold / category.quota) * 100 : 0;
  const isAlmostSoldOut = remaining <= category.quota * 0.2;
  const features = isVip ? VIP_FEATURES : REGULAR_FEATURES;

  return (
    <motion.div
      className={`glass-card rounded-2xl p-6 sm:p-8 relative overflow-hidden flex flex-col ${
        isVip ? "border-primary/50 ring-1 ring-primary/20" : ""
      }`}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    >
      {isVip && (
        <div className="absolute top-0 right-0 gradient-bg text-primary-foreground text-xs font-bold px-4 py-1 rounded-bl-xl">
          POPULER
        </div>
      )}

      <div className="flex items-center gap-3 mb-4">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isVip ? "gradient-bg" : "bg-muted"}`}>
          {isVip ? <Crown className="w-5 h-5 text-primary-foreground" /> : <Users className="w-5 h-5 text-muted-foreground" />}
        </div>
        <div>
          <h3 className="font-display font-bold text-lg text-foreground">{category.name}</h3>
          <p className="text-xs text-muted-foreground">{category.description}</p>
        </div>
      </div>

      <div className="mb-6">
        <span className="text-3xl sm:text-4xl font-display font-extrabold text-foreground">
          {formatCurrency(category.price)}
        </span>
        <span className="text-muted-foreground text-sm ml-2">/tiket</span>
      </div>

      <ul className="space-y-3 mb-6 flex-1">
        {features.map((feature, index) => (
          <li key={index} className="flex items-center gap-3 text-sm text-muted-foreground">
            <Check className="w-4 h-4 text-success flex-shrink-0" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      {/* Quota bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs text-muted-foreground mb-2">
          <span>{remaining} tiket tersisa</span>
          <span>{Math.round(percentSold)}% terjual</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${isAlmostSoldOut ? "bg-destructive" : "gradient-bg"}`}
            style={{ width: `${percentSold}%` }}
          />
        </div>
      </div>

      <Button
        onClick={() => onBuy(category)}
        disabled={remaining <= 0}
        className={`w-full font-display font-bold rounded-xl py-5 transition-all duration-300 ${
          isVip
            ? "gradient-bg text-primary-foreground hover:shadow-lg hover:shadow-primary/25"
            : "bg-muted text-foreground hover:bg-muted/80"
        }`}
      >
        {remaining <= 0 ? "Sold Out" : `Beli ${category.name}`}
      </Button>
    </motion.div>
  );
};

const TicketSection = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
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

  const handleBuy = (category: TicketCategory) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setSelectedCategory(category);
    setDialogOpen(true);
  };

  return (
    <section id="tickets" className="py-20 sm:py-28 px-4">
      <div className="max-w-5xl mx-auto">
        <motion.div
          className="text-center mb-14"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-foreground mb-4">
            Pilih Tiketmu
          </h2>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Dapatkan akses ke pengalaman terbaik TISI FEST. Tiket terbatas, jangan sampai kehabisan!
          </p>
        </motion.div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6 sm:gap-8">
            {categories?.map((cat) => (
              <TicketCard key={cat.id} category={cat} onBuy={handleBuy} />
            ))}
          </div>
        )}
      </div>

      <PurchaseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        category={selectedCategory}
        isSandbox={(event as any)?.is_sandbox ?? false}
      />
    </section>
  );
};

export default TicketSection;
