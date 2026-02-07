import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Save, Loader2, Instagram, Mail, FileText, MessageCircle } from "lucide-react";
import { toast } from "sonner";

// TikTok icon component
const TikTokIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

interface FooterFormData {
  footer_description: string;
  contact_email: string;
  instagram_url: string;
  twitter_url: string;
  tiktok_url: string;
  whatsapp_url: string;
  show_email: boolean;
  show_instagram: boolean;
  show_twitter: boolean;
  show_tiktok: boolean;
  show_whatsapp: boolean;
}

const FooterManagement = () => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<FooterFormData>({
    footer_description: "",
    contact_email: "",
    instagram_url: "",
    twitter_url: "",
    tiktok_url: "",
    whatsapp_url: "",
    show_email: true,
    show_instagram: true,
    show_twitter: true,
    show_tiktok: true,
    show_whatsapp: true,
  });

  const { data: event, isLoading } = useQuery({
    queryKey: ["admin-event"],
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

  useEffect(() => {
    if (event) {
      const e = event as any;
      setFormData({
        footer_description: e.footer_description || "",
        contact_email: e.contact_email || "",
        instagram_url: e.instagram_url || "",
        twitter_url: e.twitter_url || "",
        tiktok_url: e.tiktok_url || "",
        whatsapp_url: e.whatsapp_url || "",
        show_email: e.show_email ?? true,
        show_instagram: e.show_instagram ?? true,
        show_twitter: e.show_twitter ?? true,
        show_tiktok: e.show_tiktok ?? true,
        show_whatsapp: e.show_whatsapp ?? true,
      });
    }
  }, [event]);

  const saveMutation = useMutation({
    mutationFn: async (data: FooterFormData) => {
      if (!event) throw new Error("Event belum dibuat");
      const { error } = await supabase
        .from("events")
        .update({
          footer_description: data.footer_description || null,
          contact_email: data.contact_email || null,
          instagram_url: data.instagram_url || null,
          twitter_url: data.twitter_url || null,
          tiktok_url: data.tiktok_url || null,
          whatsapp_url: data.whatsapp_url || null,
          show_email: data.show_email,
          show_instagram: data.show_instagram,
          show_twitter: data.show_twitter,
          show_tiktok: data.show_tiktok,
          show_whatsapp: data.show_whatsapp,
        } as any)
        .eq("id", event.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Footer berhasil diperbarui!");
      queryClient.invalidateQueries({ queryKey: ["admin-event"] });
      queryClient.invalidateQueries({ queryKey: ["footer-event"] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  if (isLoading) {
    return (
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <div className="h-32 bg-muted/30 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="glass-card rounded-xl p-4 sm:p-6 text-center text-muted-foreground">
        Buat event terlebih dahulu sebelum mengedit footer.
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-4 sm:p-6">
      <div className="flex items-center gap-2 mb-4 sm:mb-6">
        <FileText className="w-5 h-5 text-primary" />
        <h3 className="font-display font-bold text-foreground">Pengaturan Footer</h3>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label className="text-muted-foreground text-sm">Deskripsi Footer</Label>
          <Textarea
            value={formData.footer_description}
            onChange={(e) => setFormData({ ...formData, footer_description: e.target.value })}
            placeholder="Deskripsi singkat di footer..."
            className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl min-h-[60px]"
          />
        </div>

        {/* Contact Items Section */}
        <div className="space-y-3 pt-2">
          <Label className="text-muted-foreground text-sm font-semibold">Hubungi Kami</Label>
          
          {/* Email */}
          <div className="p-3 rounded-xl border border-border bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-foreground text-sm flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" /> Email
              </Label>
              <Switch
                checked={formData.show_email}
                onCheckedChange={(checked) => setFormData({ ...formData, show_email: checked })}
              />
            </div>
            {formData.show_email && (
              <Input
                type="email"
                value={formData.contact_email}
                onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                placeholder="info@tisifest.com"
                className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
              />
            )}
          </div>

          {/* Instagram */}
          <div className="p-3 rounded-xl border border-border bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-foreground text-sm flex items-center gap-2">
                <Instagram className="w-4 h-4 text-pink-500" /> Instagram
              </Label>
              <Switch
                checked={formData.show_instagram}
                onCheckedChange={(checked) => setFormData({ ...formData, show_instagram: checked })}
              />
            </div>
            {formData.show_instagram && (
              <Input
                value={formData.instagram_url}
                onChange={(e) => setFormData({ ...formData, instagram_url: e.target.value })}
                placeholder="https://instagram.com/tisifest"
                className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
              />
            )}
          </div>

          {/* TikTok */}
          <div className="p-3 rounded-xl border border-border bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-foreground text-sm flex items-center gap-2">
                <TikTokIcon className="w-4 h-4" /> TikTok
              </Label>
              <Switch
                checked={formData.show_tiktok}
                onCheckedChange={(checked) => setFormData({ ...formData, show_tiktok: checked })}
              />
            </div>
            {formData.show_tiktok && (
              <Input
                value={formData.tiktok_url}
                onChange={(e) => setFormData({ ...formData, tiktok_url: e.target.value })}
                placeholder="https://tiktok.com/@tisifest"
                className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
              />
            )}
          </div>

          {/* WhatsApp */}
          <div className="p-3 rounded-xl border border-border bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-foreground text-sm flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-green-500" /> WhatsApp
              </Label>
              <Switch
                checked={formData.show_whatsapp}
                onCheckedChange={(checked) => setFormData({ ...formData, show_whatsapp: checked })}
              />
            </div>
            {formData.show_whatsapp && (
              <Input
                value={formData.whatsapp_url}
                onChange={(e) => setFormData({ ...formData, whatsapp_url: e.target.value })}
                placeholder="https://wa.me/6281234567890"
                className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
              />
            )}
          </div>
        </div>

        <Button
          type="submit"
          disabled={saveMutation.isPending}
          className="w-full gradient-bg text-primary-foreground font-bold rounded-xl"
        >
          {saveMutation.isPending ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Simpan Footer
        </Button>
      </form>
    </div>
  );
};

export default FooterManagement;
