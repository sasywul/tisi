import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Ticket, Plus, Edit2, Trash2, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

interface TicketCategory {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  price: number;
  quota: number;
  sold: number;
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);

const TicketCategoryManagement = () => {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<TicketCategory | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    quota: "",
  });

  const { data: event } = useQuery({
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

  const { data: categories, isLoading } = useQuery({
    queryKey: ["admin-ticket-categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ticket_categories")
        .select("*")
        .order("price", { ascending: true });
      if (error) throw error;
      return data as TicketCategory[];
    },
  });

  const openCreateDialog = () => {
    setEditingCategory(null);
    setFormData({ name: "", description: "", price: "", quota: "" });
    setDialogOpen(true);
  };

  const openEditDialog = (cat: TicketCategory) => {
    setEditingCategory(cat);
    setFormData({
      name: cat.name,
      description: cat.description || "",
      price: cat.price.toString(),
      quota: cat.quota.toString(),
    });
    setDialogOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const price = parseInt(formData.price);
      const quota = parseInt(formData.quota);

      if (!formData.name || isNaN(price) || isNaN(quota)) {
        throw new Error("Semua field wajib diisi dengan benar");
      }

      if (editingCategory) {
        const { error } = await supabase
          .from("ticket_categories")
          .update({
            name: formData.name,
            description: formData.description || null,
            price,
            quota,
          })
          .eq("id", editingCategory.id);
        if (error) throw error;
      } else {
        if (!event) throw new Error("Event belum dibuat. Buat event terlebih dahulu.");
        const { error } = await supabase
          .from("ticket_categories")
          .insert({
            event_id: event.id,
            name: formData.name,
            description: formData.description || null,
            price,
            quota,
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editingCategory ? "Kategori berhasil diperbarui!" : "Kategori berhasil ditambahkan!");
      setDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-ticket-categories"] });
      queryClient.invalidateQueries({ queryKey: ["ticket-categories"] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ticket_categories")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Kategori berhasil dihapus!");
      queryClient.invalidateQueries({ queryKey: ["admin-ticket-categories"] });
      queryClient.invalidateQueries({ queryKey: ["ticket-categories"] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const handleDelete = (cat: TicketCategory) => {
    if (cat.sold > 0) {
      toast.error("Tidak bisa menghapus kategori yang sudah ada tiket terjual");
      return;
    }
    if (confirm(`Hapus kategori "${cat.name}"?`)) {
      deleteMutation.mutate(cat.id);
    }
  };

  return (
    <div className="glass-card rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Ticket className="w-5 h-5 text-primary" />
          <h3 className="font-display font-bold text-foreground">Kategori Tiket</h3>
        </div>
        <Button size="sm" onClick={openCreateDialog} className="gradient-bg text-primary-foreground font-bold rounded-xl">
          <Plus className="w-4 h-4 mr-1" /> Tambah
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-20 bg-muted/30 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {categories?.map((cat) => {
            const percentSold = cat.quota > 0 ? (cat.sold / cat.quota) * 100 : 0;
            return (
              <div
                key={cat.id}
                className="p-4 rounded-xl bg-muted/20 border border-border/50 space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-display font-bold text-foreground">{cat.name}</h4>
                    <p className="text-xs text-muted-foreground">{cat.description || "—"}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => openEditDialog(cat)}>
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive/80" onClick={() => handleDelete(cat)} disabled={deleteMutation.isPending}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-foreground font-bold">{formatCurrency(cat.price)}</span>
                  <span className="text-muted-foreground">
                    {cat.sold} / {cat.quota} terjual
                  </span>
                </div>

                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full gradient-bg transition-all duration-500"
                    style={{ width: `${percentSold}%` }}
                  />
                </div>
              </div>
            );
          })}

          {(!categories || categories.length === 0) && (
            <p className="text-sm text-muted-foreground text-center py-6">
              Belum ada kategori tiket. Buat event terlebih dahulu, lalu tambahkan kategori.
            </p>
          )}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="glass-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-foreground">
              {editingCategory ? "Edit Kategori Tiket" : "Tambah Kategori Tiket"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {editingCategory ? "Perbarui detail kategori tiket" : "Buat kategori tiket baru"}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4 pt-2"
          >
            <div className="space-y-2">
              <Label className="text-muted-foreground text-sm">Nama Kategori</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Contoh: VIP, Regular"
                className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground text-sm">Deskripsi</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Deskripsi singkat..."
                className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl min-h-[60px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-muted-foreground text-sm">Harga (IDR)</Label>
                <Input
                  type="number"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="50000"
                  min="0"
                  className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground text-sm">Kuota</Label>
                <Input
                  type="number"
                  value={formData.quota}
                  onChange={(e) => setFormData({ ...formData, quota: e.target.value })}
                  placeholder="100"
                  min="1"
                  className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
                />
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
              {editingCategory ? "Simpan Perubahan" : "Tambah Kategori"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TicketCategoryManagement;
