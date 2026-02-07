import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Plus, Trash2, Pencil, Loader2, ExternalLink, X, Save, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";

interface Sponsor {
  id: string;
  event_id: string;
  name: string;
  logo_url: string;
  website_url: string | null;
  tier: "platinum" | "gold" | "silver" | "bronze";
  order_index: number;
  is_active: boolean;
}

const tierColors = {
  platinum: "bg-gradient-to-r from-slate-300 to-slate-400 text-slate-900",
  gold: "bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-900",
  silver: "bg-gradient-to-r from-gray-300 to-gray-400 text-gray-800",
  bronze: "bg-gradient-to-r from-orange-400 to-orange-500 text-orange-900",
};

const SponsorManagement = () => {
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    logo_url: "",
    website_url: "",
    tier: "bronze" as Sponsor["tier"],
  });

  const { data: event } = useQuery({
    queryKey: ["admin-event"],
    queryFn: async () => {
      const { data } = await supabase
        .from("events")
        .select("id")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  const { data: sponsors, isLoading } = useQuery({
    queryKey: ["admin-sponsors"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sponsors")
        .select("*")
        .order("tier", { ascending: true })
        .order("order_index", { ascending: true });
      if (error) throw error;
      return data as Sponsor[];
    },
  });

  const addMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!event?.id) throw new Error("Event tidak ditemukan");
      const maxOrder = sponsors?.length ? Math.max(...sponsors.map(s => s.order_index)) + 1 : 0;
      const { error } = await supabase.from("sponsors").insert({
        event_id: event.id,
        name: data.name,
        logo_url: data.logo_url,
        website_url: data.website_url || null,
        tier: data.tier,
        order_index: maxOrder,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sponsor berhasil ditambahkan!");
      queryClient.invalidateQueries({ queryKey: ["admin-sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["sponsors"] });
      resetForm();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const { error } = await supabase
        .from("sponsors")
        .update({
          name: data.name,
          logo_url: data.logo_url,
          website_url: data.website_url || null,
          tier: data.tier,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sponsor berhasil diperbarui!");
      queryClient.invalidateQueries({ queryKey: ["admin-sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["sponsors"] });
      resetForm();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("sponsors").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sponsor berhasil dihapus!");
      queryClient.invalidateQueries({ queryKey: ["admin-sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["sponsors"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("sponsors")
        .update({ is_active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["sponsors"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reorderMutation = useMutation({
    mutationFn: async ({ id, direction }: { id: string; direction: "up" | "down" }) => {
      const sponsor = sponsors?.find(s => s.id === id);
      if (!sponsor) return;
      
      const sameTierSponsors = sponsors?.filter(s => s.tier === sponsor.tier).sort((a, b) => a.order_index - b.order_index) || [];
      const currentIndex = sameTierSponsors.findIndex(s => s.id === id);
      const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
      
      if (targetIndex < 0 || targetIndex >= sameTierSponsors.length) return;
      
      const targetSponsor = sameTierSponsors[targetIndex];
      
      await supabase.from("sponsors").update({ order_index: targetSponsor.order_index }).eq("id", sponsor.id);
      await supabase.from("sponsors").update({ order_index: sponsor.order_index }).eq("id", targetSponsor.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["sponsors"] });
    },
  });

  const resetForm = () => {
    setFormData({ name: "", logo_url: "", website_url: "", tier: "bronze" });
    setIsAdding(false);
    setEditingId(null);
  };

  const handleEdit = (sponsor: Sponsor) => {
    setFormData({
      name: sponsor.name,
      logo_url: sponsor.logo_url,
      website_url: sponsor.website_url || "",
      tier: sponsor.tier,
    });
    setEditingId(sponsor.id);
    setIsAdding(false);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.logo_url) {
      toast.error("Nama dan URL logo wajib diisi");
      return;
    }
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      addMutation.mutate(formData);
    }
  };

  const isPending = addMutation.isPending || updateMutation.isPending;

  return (
    <div className="glass-card rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-primary" />
          <h3 className="font-display font-bold text-foreground">Kelola Sponsor</h3>
        </div>
        {!isAdding && !editingId && (
          <Button size="sm" onClick={() => setIsAdding(true)} className="gradient-bg text-primary-foreground">
            <Plus className="w-4 h-4 mr-1" /> Tambah
          </Button>
        )}
      </div>

      {/* Form */}
      {(isAdding || editingId) && (
        <div className="mb-6 p-4 rounded-xl bg-muted/30 border border-border space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-foreground">
              {editingId ? "Edit Sponsor" : "Tambah Sponsor Baru"}
            </h4>
            <Button variant="ghost" size="icon" onClick={resetForm}>
              <X className="w-4 h-4" />
            </Button>
          </div>
          
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Nama Sponsor *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="PT Example Indonesia"
                className="bg-muted/50 border-border rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Tier *</Label>
              <Select value={formData.tier} onValueChange={(v) => setFormData({ ...formData, tier: v as Sponsor["tier"] })}>
                <SelectTrigger className="bg-muted/50 border-border rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="platinum">Platinum</SelectItem>
                  <SelectItem value="gold">Gold</SelectItem>
                  <SelectItem value="silver">Silver</SelectItem>
                  <SelectItem value="bronze">Bronze</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">URL Logo *</Label>
            <Input
              value={formData.logo_url}
              onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
              placeholder="https://example.com/logo.png"
              className="bg-muted/50 border-border rounded-xl"
            />
            {formData.logo_url && (
              <div className="mt-2 p-3 bg-muted/30 rounded-lg">
                <p className="text-xs text-muted-foreground mb-2">Preview:</p>
                <img src={formData.logo_url} alt="Preview" className="max-h-16 object-contain" />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Website URL (opsional)</Label>
            <Input
              value={formData.website_url}
              onChange={(e) => setFormData({ ...formData, website_url: e.target.value })}
              placeholder="https://example.com"
              className="bg-muted/50 border-border rounded-xl"
            />
          </div>

          <Button onClick={handleSubmit} disabled={isPending} className="w-full gradient-bg text-primary-foreground font-bold rounded-xl">
            {isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            {editingId ? "Simpan Perubahan" : "Tambah Sponsor"}
          </Button>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="h-32 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : !sponsors || sponsors.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          Belum ada sponsor. Klik "Tambah" untuk menambahkan.
        </div>
      ) : (
        <div className="space-y-3">
          {sponsors.map((sponsor, index) => {
            const sameTierSponsors = sponsors.filter(s => s.tier === sponsor.tier);
            const tierIndex = sameTierSponsors.findIndex(s => s.id === sponsor.id);
            const isFirstInTier = tierIndex === 0;
            const isLastInTier = tierIndex === sameTierSponsors.length - 1;

            return (
              <div
                key={sponsor.id}
                className={`flex items-center gap-3 p-3 rounded-xl border border-border bg-muted/20 ${!sponsor.is_active ? "opacity-50" : ""}`}
              >
                <div className="w-12 h-12 rounded-lg bg-muted/50 flex items-center justify-center overflow-hidden shrink-0">
                  <img src={sponsor.logo_url} alt={sponsor.name} className="max-w-full max-h-full object-contain" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-foreground text-sm truncate">{sponsor.name}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${tierColors[sponsor.tier]}`}>
                      {sponsor.tier.charAt(0).toUpperCase() + sponsor.tier.slice(1)}
                    </span>
                  </div>
                  {sponsor.website_url && (
                    <a href={sponsor.website_url} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" /> {sponsor.website_url}
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => reorderMutation.mutate({ id: sponsor.id, direction: "up" })}
                    disabled={isFirstInTier}
                  >
                    <ArrowUp className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => reorderMutation.mutate({ id: sponsor.id, direction: "down" })}
                    disabled={isLastInTier}
                  >
                    <ArrowDown className="w-4 h-4" />
                  </Button>
                  <Switch
                    checked={sponsor.is_active}
                    onCheckedChange={(checked) => toggleMutation.mutate({ id: sponsor.id, is_active: checked })}
                  />
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(sponsor)}>
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => {
                      if (confirm(`Hapus sponsor "${sponsor.name}"?`)) {
                        deleteMutation.mutate(sponsor.id);
                      }
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SponsorManagement;
