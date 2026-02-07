import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Calendar, MapPin, FileText, Save, Loader2, Plus, FlaskConical, Globe } from "lucide-react";
import { toast } from "sonner";

const EventManagement = () => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    event_date: "",
    location: "",
    banner_url: "",
  });
  const [isCreating, setIsCreating] = useState(false);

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
      setFormData({
        name: event.name || "",
        description: event.description || "",
        event_date: event.event_date ? new Date(event.event_date).toISOString().slice(0, 16) : "",
        location: event.location || "",
        banner_url: event.banner_url || "",
      });
      setIsCreating(false);
    } else if (!isLoading) {
      setIsCreating(true);
    }
  }, [event, isLoading]);

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const payload = {
        name: data.name,
        description: data.description || null,
        event_date: new Date(data.event_date).toISOString(),
        location: data.location || null,
        banner_url: data.banner_url || null,
      };

      if (event && !isCreating) {
        const { error } = await supabase
          .from("events")
          .update(payload)
          .eq("id", event.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("events")
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(isCreating ? "Event berhasil dibuat!" : "Event berhasil diperbarui!");
      queryClient.invalidateQueries({ queryKey: ["admin-event"] });
      setIsCreating(false);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.event_date) {
      toast.error("Nama event dan tanggal wajib diisi");
      return;
    }
    saveMutation.mutate(formData);
  };

  if (isLoading) {
    return (
      <div className="glass-card rounded-xl p-6">
        <div className="h-48 bg-muted/30 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-primary" />
          <h3 className="font-display font-bold text-foreground">Pengaturan Event</h3>
        </div>
        {!event && !isCreating && (
          <Button size="sm" onClick={() => setIsCreating(true)} className="gradient-bg text-primary-foreground">
            <Plus className="w-4 h-4 mr-1" /> Buat Event
          </Button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label className="text-muted-foreground text-sm">Nama Event</Label>
          <Input
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Nama event..."
            className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-muted-foreground text-sm flex items-center gap-1">
            <FileText className="w-3 h-3" /> Deskripsi
          </Label>
          <Textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Deskripsi event..."
            className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl min-h-[80px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-muted-foreground text-sm flex items-center gap-1">
              <Calendar className="w-3 h-3" /> Tanggal & Waktu
            </Label>
            <Input
              type="datetime-local"
              value={formData.event_date}
              onChange={(e) => setFormData({ ...formData, event_date: e.target.value })}
              className="bg-muted/50 border-border text-foreground rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-muted-foreground text-sm flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Lokasi
            </Label>
            <Input
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              placeholder="Lokasi event..."
              className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-muted-foreground text-sm">Banner URL (opsional)</Label>
          <Input
            value={formData.banner_url}
            onChange={(e) => setFormData({ ...formData, banner_url: e.target.value })}
            placeholder="https://..."
            className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
          />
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
          {isCreating ? "Buat Event" : "Simpan Perubahan"}
        </Button>
      </form>

      {/* Sandbox Toggle */}
      {event && (
        <div className="mt-6 pt-6 border-t border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {(event as any).is_sandbox ? (
                <FlaskConical className="w-5 h-5 text-amber-400" />
              ) : (
                <Globe className="w-5 h-5 text-primary" />
              )}
              <div>
                <p className="text-sm font-display font-bold text-foreground">
                  Mode Pembayaran
                </p>
                <p className="text-xs text-muted-foreground">
                  {(event as any).is_sandbox
                    ? "Sandbox — Tombol simulasi muncul di halaman pembayaran"
                    : "Produksi — User bayar QRIS sungguhan, cek status manual"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {(event as any).is_sandbox ? "Sandbox" : "Produksi"}
              </span>
              <Switch
                checked={(event as any).is_sandbox}
                onCheckedChange={async (checked) => {
                  const { error } = await supabase
                    .from("events")
                    .update({ is_sandbox: checked } as any)
                    .eq("id", event.id);
                  if (error) {
                    toast.error("Gagal mengubah mode");
                  } else {
                    toast.success(checked ? "Mode Sandbox diaktifkan" : "Mode Produksi diaktifkan");
                    queryClient.invalidateQueries({ queryKey: ["admin-event"] });
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventManagement;
