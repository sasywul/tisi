import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

interface Sponsor {
  id: string;
  name: string;
  logo_url: string;
  website_url: string | null;
  tier: "platinum" | "gold" | "silver" | "bronze";
  order_index: number;
}

const tierConfig = {
  platinum: { size: "w-40 h-24", gridCols: "grid-cols-1 sm:grid-cols-2" },
  gold: { size: "w-32 h-20", gridCols: "grid-cols-2 sm:grid-cols-3" },
  silver: { size: "w-24 h-16", gridCols: "grid-cols-2 sm:grid-cols-4" },
  bronze: { size: "w-20 h-12", gridCols: "grid-cols-3 sm:grid-cols-5" },
};

const tierLabels = {
  platinum: "Platinum Sponsor",
  gold: "Gold Sponsor",
  silver: "Silver Sponsor",
  bronze: "Bronze Sponsor",
};

const SponsorLogo = ({ sponsor }: { sponsor: Sponsor }) => {
  const { size } = tierConfig[sponsor.tier];
  
  const content = (
    <motion.div
      className={`${size} glass-card rounded-xl p-3 flex items-center justify-center group cursor-pointer transition-all duration-300 hover:ring-2 hover:ring-primary/50 hover:shadow-lg hover:shadow-primary/20`}
      whileHover={{ scale: 1.05 }}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4 }}
    >
      <img
        src={sponsor.logo_url}
        alt={sponsor.name}
        className="max-w-full max-h-full object-contain transition-all duration-300"
      />
    </motion.div>
  );

  if (sponsor.website_url) {
    return (
      <a 
        href={sponsor.website_url} 
        target="_blank" 
        rel="noopener noreferrer"
        title={sponsor.name}
      >
        {content}
      </a>
    );
  }

  return <div title={sponsor.name}>{content}</div>;
};

const SponsorsSection = () => {
  const { data: sponsors, isLoading } = useQuery({
    queryKey: ["sponsors"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sponsors")
        .select("*")
        .eq("is_active", true)
        .order("tier", { ascending: true })
        .order("order_index", { ascending: true });
      if (error) throw error;
      return data as Sponsor[];
    },
    staleTime: 5 * 60 * 1000, // Cache 5 menit
  });

  // Jangan tampilkan section jika tidak ada sponsor
  if (isLoading || !sponsors || sponsors.length === 0) {
    return null;
  }

  // Group sponsors by tier
  const groupedSponsors = sponsors.reduce((acc, sponsor) => {
    if (!acc[sponsor.tier]) acc[sponsor.tier] = [];
    acc[sponsor.tier].push(sponsor);
    return acc;
  }, {} as Record<string, Sponsor[]>);

  const tierOrder: ("platinum" | "gold" | "silver" | "bronze")[] = ["platinum", "gold", "silver", "bronze"];

  return (
    <section className="py-16 sm:py-20 px-4">
      <div className="max-w-5xl mx-auto">
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <div className="inline-flex items-center gap-2 glass-card rounded-full px-4 py-2 mb-4">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm text-muted-foreground">Dipersembahkan Oleh</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-foreground">
            Partner & Sponsor
          </h2>
        </motion.div>

        <div className="space-y-10">
          {tierOrder.map((tier) => {
            const tierSponsors = groupedSponsors[tier];
            if (!tierSponsors || tierSponsors.length === 0) return null;

            return (
              <div key={tier} className="text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-widest mb-4">
                  {tierLabels[tier]}
                </p>
                <div className={`grid ${tierConfig[tier].gridCols} gap-4 justify-items-center max-w-fit mx-auto`}>
                  {tierSponsors.map((sponsor) => (
                    <SponsorLogo key={sponsor.id} sponsor={sponsor} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default SponsorsSection;
