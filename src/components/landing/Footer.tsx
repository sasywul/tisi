import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Instagram, Mail, Heart, MessageCircle } from "lucide-react";

// TikTok icon component
const TikTokIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const Footer = () => {
  const { data: event } = useQuery({
    queryKey: ["footer-event"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("name, footer_description, contact_email, instagram_url, twitter_url, tiktok_url, whatsapp_url, show_email, show_instagram, show_twitter, show_tiktok, show_whatsapp")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 60000,
  });

  const e = event as any;
  const footerDesc = e?.footer_description || "Event terbesar tahun ini. Musik, seni, dan komunitas dalam satu panggung megah.";
  
  // Contact info with visibility flags
  const contactEmail = e?.contact_email || "info@tisifest.com";
  const instagramUrl = e?.instagram_url || "#";
  const tiktokUrl = e?.tiktok_url || "";
  const whatsappUrl = e?.whatsapp_url || "";
  
  const showEmail = e?.show_email ?? true;
  const showInstagram = e?.show_instagram ?? true;
  const showTiktok = e?.show_tiktok ?? true;
  const showWhatsapp = e?.show_whatsapp ?? true;

  const instagramHandle = instagramUrl !== "#" && instagramUrl ? `@${instagramUrl.split("/").filter(Boolean).pop()}` : "@tisifest";
  const tiktokHandle = tiktokUrl ? `@${tiktokUrl.split("/").filter(Boolean).pop()?.replace("@", "")}` : "";
  const whatsappDisplay = whatsappUrl ? whatsappUrl.replace("https://wa.me/", "+").replace(/(\d{2})(\d{3})(\d{4})(\d+)/, "$1 $2-$3-$4") : "";

  // Check if any contact is visible
  const hasVisibleContacts = showEmail || showInstagram || showTiktok || showWhatsapp;

  return (
    <footer className="border-t border-border py-12 px-4">
      <div className="max-w-5xl mx-auto">
        <div className={`grid ${hasVisibleContacts ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-8 mb-10`}>
          {/* Brand */}
          <div>
            <h3 className="font-display font-extrabold text-xl mb-3">
              <span className="gradient-text">TISI</span>{" "}
              <span className="text-foreground">FEST</span>
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {footerDesc}
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-display font-semibold text-foreground mb-3">Navigasi</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <a href="#tickets" className="hover:text-primary transition-colors duration-300">Tiket</a>
              </li>
              <li>
                <a href="#faq" className="hover:text-primary transition-colors duration-300">FAQ</a>
              </li>
            </ul>
          </div>

          {/* Contact - only show if at least one contact is visible */}
          {hasVisibleContacts && (
            <div>
              <h4 className="font-display font-semibold text-foreground mb-3">Hubungi Kami</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {showEmail && contactEmail && (
                  <li className="flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    <a href={`mailto:${contactEmail}`} className="hover:text-primary transition-colors duration-300">
                      {contactEmail}
                    </a>
                  </li>
                )}
                {showInstagram && instagramUrl && instagramUrl !== "#" && (
                  <li className="flex items-center gap-2">
                    <Instagram className="w-4 h-4" />
                    <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors duration-300">
                      {instagramHandle}
                    </a>
                  </li>
                )}
                {showTiktok && tiktokUrl && (
                  <li className="flex items-center gap-2">
                    <TikTokIcon className="w-4 h-4" />
                    <a href={tiktokUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors duration-300">
                      {tiktokHandle}
                    </a>
                  </li>
                )}
                {showWhatsapp && whatsappUrl && (
                  <li className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4" />
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors duration-300">
                      {whatsappDisplay || "WhatsApp"}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="border-t border-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            © 2026 TISI FEST. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            Made with <Heart className="w-3 h-3 text-secondary animate-pulse" /> by{" "}
            <span className="font-semibold gradient-text">HIMMATISI USM</span>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
