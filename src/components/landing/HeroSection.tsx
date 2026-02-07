import { Sparkles, Calendar, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import useCountdown from "@/hooks/useCountdown";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";
import concertBg from "@/assets/concert-bg.jpg";

interface Sponsor {
  id: string;
  name: string;
  logo_url: string;
  website_url: string | null;
}

const CountdownUnit = ({ value, label }: { value: number; label: string }) => (
  <div className="flex flex-col items-center">
    <motion.div 
      className="rounded-xl w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center relative overflow-hidden bg-white/10 backdrop-blur-sm border border-white/20"
      whileHover={{ scale: 1.05 }}
      transition={{ type: "spring", stiffness: 300 }}
    >
      <span className="text-2xl sm:text-3xl font-display font-bold text-foreground">
        {String(value).padStart(2, "0")}
      </span>
    </motion.div>
    <span className="text-xs sm:text-sm text-muted-foreground mt-2 uppercase tracking-wider">
      {label}
    </span>
  </div>
);

const HeroSection = () => {
  const { data: event } = useQuery({
    queryKey: ["landing-event"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: sponsors } = useQuery({
    queryKey: ["hero-sponsors"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sponsors")
        .select("id, name, logo_url, website_url")
        .eq("is_active", true)
        .order("tier", { ascending: true })
        .order("order_index", { ascending: true })
        .limit(6);
      if (error) throw error;
      return data as Sponsor[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const eventDate = event?.event_date ? new Date(event.event_date) : new Date("2026-03-15");
  const timeLeft = useCountdown(eventDate);

  const displayDate = event?.event_date
    ? format(new Date(event.event_date), "d MMMM yyyy", { locale: localeID })
    : "15 Maret 2026";

  const displayLocation = event?.location || "Jakarta Convention Center";
  const displayDescription = event?.description || "Pengalaman yang tidak akan pernah kamu lupakan. Musik, seni, dan komunitas dalam satu panggung megah.";

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden px-4">
      {/* Concert background image */}
      <div className="absolute inset-0">
        <img 
          src={concertBg} 
          alt="Concert background" 
          className="w-full h-full object-cover"
        />
        {/* Dark overlay for better text readability */}
        <div className="absolute inset-0 bg-background/70" />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
      </div>

      {/* Additional glow effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-32 w-96 h-96 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute bottom-1/4 -right-32 w-96 h-96 rounded-full bg-secondary/20 blur-[120px]" />
      </div>

      <div className="relative z-10 text-center max-w-4xl mx-auto">
        <motion.h1
          className="text-5xl sm:text-6xl md:text-8xl font-display font-extrabold mb-6 leading-tight"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
        >
          <motion.span 
            className="gradient-text inline-block"
            animate={{ 
              textShadow: [
                "0 0 20px rgba(139, 92, 246, 0.5)",
                "0 0 40px rgba(236, 72, 153, 0.5)",
                "0 0 20px rgba(139, 92, 246, 0.5)"
              ]
            }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            TISI
          </motion.span>{" "}
          <span className="text-foreground">FEST</span>
        </motion.h1>

        <motion.p
          className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-4"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          {displayDescription}
        </motion.p>

        <motion.div
          className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-sm text-muted-foreground mb-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <motion.div 
            className="flex items-center gap-2 glass-card rounded-full px-4 py-2"
            whileHover={{ scale: 1.05 }}
          >
            <Calendar className="w-4 h-4 text-primary" />
            <span className="font-medium">{displayDate}</span>
          </motion.div>
          <motion.div 
            className="flex items-center gap-2 glass-card rounded-full px-4 py-2"
            whileHover={{ scale: 1.05 }}
          >
            <MapPin className="w-4 h-4 text-secondary" />
            <span className="font-medium">{displayLocation}</span>
          </motion.div>
        </motion.div>

        {/* Countdown */}
        <motion.div
          className="flex items-center justify-center gap-3 sm:gap-6 mb-10"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <CountdownUnit value={timeLeft.days} label="Hari" />
          <span className="text-2xl text-muted-foreground font-bold mt-[-1.5rem]">:</span>
          <CountdownUnit value={timeLeft.hours} label="Jam" />
          <span className="text-2xl text-muted-foreground font-bold mt-[-1.5rem]">:</span>
          <CountdownUnit value={timeLeft.minutes} label="Menit" />
          <span className="text-2xl text-muted-foreground font-bold mt-[-1.5rem]">:</span>
          <CountdownUnit value={timeLeft.seconds} label="Detik" />
        </motion.div>

        <motion.div
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <Button
            size="lg"
            className="gradient-bg text-primary-foreground font-display font-bold text-lg px-10 py-6 rounded-full shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 hover:scale-105"
            onClick={() => {
              document.getElementById("tickets")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <Sparkles className="w-5 h-5 mr-2" />
            Beli Tiket Sekarang
          </Button>
        </motion.div>

        {/* Sponsors section - replaces stats */}
        {sponsors && sponsors.length > 0 && (
          <motion.div
            className="mt-12"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
          >
            <p className="text-xs text-muted-foreground uppercase tracking-widest mb-4">
              Disponsori oleh
            </p>
            <div className="flex items-center justify-center gap-6 flex-wrap">
              {sponsors.map((sponsor) => {
                const logo = (
                  <motion.div
                    key={sponsor.id}
                    className="w-16 h-10 sm:w-20 sm:h-12 flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity duration-300"
                    whileHover={{ scale: 1.1 }}
                  >
                    <img
                      src={sponsor.logo_url}
                      alt={sponsor.name}
                      className="max-w-full max-h-full object-contain"
                    />
                  </motion.div>
                );

                if (sponsor.website_url) {
                  return (
                    <a
                      key={sponsor.id}
                      href={sponsor.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={sponsor.name}
                    >
                      {logo}
                    </a>
                  );
                }
                return logo;
              })}
            </div>
          </motion.div>
        )}

      </div>
    </section>
  );
};

export default HeroSection;
