import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Shield, UserPlus, Loader2, Trash2, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type RoleType = "admin" | "panitia";

const AdminManagement = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<RoleType>("panitia");

  const { data: allRoles, isLoading } = useQuery({
    queryKey: ["admin-all-roles"],
    queryFn: async () => {
      // Get all admin and panitia roles
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("*")
        .in("role", ["admin", "panitia"]);
      if (error) throw error;

      // Get profiles for each user
      const userIds = (roles || []).map((r) => r.user_id);
      if (userIds.length === 0) return [];

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .in("user_id", userIds);

      return (roles || []).map((role) => {
        const profile = profiles?.find((p) => p.user_id === role.user_id);
        return {
          ...role,
          full_name: profile?.full_name || "—",
          email: profile?.email || "—",
        };
      });
    },
  });

  const addRoleMutation = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: RoleType }) => {
      // Find profile by email
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("email", email.trim().toLowerCase())
        .maybeSingle();

      if (profileError || !profile) {
        throw new Error("User dengan email tersebut tidak ditemukan. Pastikan user sudah terdaftar.");
      }

      // Check if already has this role
      const { data: existingRole } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", profile.user_id)
        .eq("role", role)
        .maybeSingle();

      if (existingRole) {
        throw new Error(`User tersebut sudah menjadi ${role}.`);
      }

      // Add role
      const { error: insertError } = await supabase
        .from("user_roles")
        .insert({ user_id: profile.user_id, role });

      if (insertError) throw insertError;
    },
    onSuccess: () => {
      toast.success(`${newRole === "admin" ? "Admin" : "Panitia"} baru berhasil ditambahkan!`);
      setNewEmail("");
      queryClient.invalidateQueries({ queryKey: ["admin-all-roles"] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const removeRoleMutation = useMutation({
    mutationFn: async (roleId: string) => {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("id", roleId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Role berhasil dihapus.");
      queryClient.invalidateQueries({ queryKey: ["admin-all-roles"] });
    },
    onError: () => {
      toast.error("Gagal menghapus role.");
    },
  });

  const handleAddRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    addRoleMutation.mutate({ email: newEmail, role: newRole });
  };

  const admins = allRoles?.filter((r: any) => r.role === "admin") || [];
  const panitia = allRoles?.filter((r: any) => r.role === "panitia") || [];

  return (
    <div className="space-y-6">
      {/* Add Role Form */}
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="w-5 h-5 text-primary" />
          <h3 className="font-display font-bold text-foreground">Tambah Admin / Panitia</h3>
        </div>

        <form onSubmit={handleAddRole} className="flex flex-col sm:flex-row gap-2">
          <Input
            type="email"
            placeholder="Email user yang sudah terdaftar..."
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="flex-1 bg-muted/50 border-border text-foreground placeholder:text-muted-foreground rounded-xl"
          />
          <Select value={newRole} onValueChange={(v) => setNewRole(v as RoleType)}>
            <SelectTrigger className="w-full sm:w-[140px] bg-muted/50 border-border rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="panitia">Panitia</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
          <Button
            type="submit"
            disabled={addRoleMutation.isPending || !newEmail.trim()}
            className="gradient-bg text-primary-foreground font-bold rounded-xl"
          >
            {addRoleMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserPlus className="w-4 h-4 sm:mr-2" />
            )}
            <span className="hidden sm:inline">Tambah</span>
          </Button>
        </form>
      </div>

      {/* Admin List */}
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-accent" />
          <h3 className="font-display font-bold text-foreground">Daftar Admin</h3>
          <Badge variant="outline" className="ml-auto text-xs border-accent/30 text-accent">
            {admins.length} orang
          </Badge>
        </div>

        <div className="space-y-2">
          {isLoading ? (
            [1, 2].map((i) => (
              <div key={i} className="h-14 bg-muted/30 rounded-lg animate-pulse" />
            ))
          ) : admins.length > 0 ? (
            admins.map((admin: any) => (
              <div
                key={admin.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/50"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full gradient-bg flex items-center justify-center text-primary-foreground font-bold text-sm">
                    {admin.full_name?.[0]?.toUpperCase() || "A"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{admin.full_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{admin.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs border-accent/30 text-accent hidden sm:flex">
                    <Shield className="w-3 h-3 mr-1" /> Admin
                  </Badge>
                  {admin.user_id !== user?.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive/80"
                      onClick={() => removeRoleMutation.mutate(admin.id)}
                      disabled={removeRoleMutation.isPending}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">Belum ada admin</p>
          )}
        </div>
      </div>

      {/* Panitia List */}
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <ScanLine className="w-5 h-5 text-primary" />
          <h3 className="font-display font-bold text-foreground">Daftar Panitia</h3>
          <Badge variant="outline" className="ml-auto text-xs border-primary/30 text-primary">
            {panitia.length} orang
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground mb-4">
          Panitia hanya dapat mengakses fitur QR Scanner dan daftar check-in.
        </p>

        <div className="space-y-2">
          {isLoading ? (
            [1, 2].map((i) => (
              <div key={i} className="h-14 bg-muted/30 rounded-lg animate-pulse" />
            ))
          ) : panitia.length > 0 ? (
            panitia.map((p: any) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/50"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
                    {p.full_name?.[0]?.toUpperCase() || "P"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{p.full_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{p.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs border-primary/30 text-primary hidden sm:flex">
                    <ScanLine className="w-3 h-3 mr-1" /> Panitia
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive/80"
                    onClick={() => removeRoleMutation.mutate(p.id)}
                    disabled={removeRoleMutation.isPending}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">Belum ada panitia</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminManagement;
