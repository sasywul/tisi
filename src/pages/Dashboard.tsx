import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Ticket, Clock, CheckCircle2, XCircle, Loader2, User, LogOut,
  ShoppingBag, LayoutDashboard, Shield, ScanLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";
import DashboardTicketShop from "@/components/dashboard/DashboardTicketShop";
import DashboardAdmin from "@/components/dashboard/DashboardAdmin";
import DashboardPanitia from "@/components/dashboard/DashboardPanitia";

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  paid: { label: "Lunas", color: "bg-green-500/20 text-green-400 border-green-500/30", icon: CheckCircle2 },
  pending: { label: "Menunggu", color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30", icon: Clock },
  expired: { label: "Kadaluarsa", color: "bg-red-500/20 text-red-400 border-red-500/30", icon: XCircle },
};

const Dashboard = () => {
  const { user, loading, isAdmin, isPanitia, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("buy");

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth", { replace: true });
    }
  }, [user, loading, navigate]);

  const { data: profile } = useQuery({
    queryKey: ["my-profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: transactions, isLoading: txnLoading } = useQuery({
    queryKey: ["my-transactions", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*, ticket_categories(name, description)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: tickets } = useQuery({
    queryKey: ["my-tickets-issued", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets_issued")
        .select("*, ticket_categories(name)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Realtime subscription for ticket check-in updates
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("my-tickets-realtime")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "tickets_issued",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["my-tickets-issued", user.id] });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, queryClient]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  const tabs = [
    { id: "buy", label: "Beli", icon: ShoppingBag },
    { id: "tickets", label: "Tiket", icon: Ticket },
    { id: "riwayat", label: "Riwayat", icon: Clock },
    ...(isAdmin ? [{ id: "admin", label: "Admin", icon: LayoutDashboard }] : []),
    ...(!isAdmin && isPanitia ? [{ id: "panitia", label: "Scan", icon: ScanLine }] : []),
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* ── Header ── */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <a href="/" className="font-display font-extrabold text-base">
            <span className="gradient-text">TISI</span>{" "}
            <span className="text-foreground">FEST</span>
          </a>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Badge variant="outline" className="bg-accent/10 text-accent border-accent/20 text-[10px] hidden sm:flex">
                <Shield className="w-3 h-3 mr-1" /> Admin
              </Badge>
            )}
            {!isAdmin && isPanitia && (
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-[10px] hidden sm:flex">
                <ScanLine className="w-3 h-3 mr-1" /> Panitia
              </Badge>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground text-xs transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Main content ── */}
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 pt-5 pb-24 sm:pb-8">
        {/* Profile strip */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
            <User className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display font-bold text-foreground text-sm truncate">
              {profile?.full_name || "Halo!"}
            </p>
            <p className="text-xs text-muted-foreground truncate">{profile?.email || user.email}</p>
          </div>
          {tickets && tickets.length > 0 && (
            <div className="text-right shrink-0">
              <p className="text-xl font-display font-extrabold text-primary leading-none">
                {tickets.length}
              </p>
              <p className="text-[10px] text-muted-foreground">tiket</p>
            </div>
          )}
        </div>

        {/* Desktop tabs */}
        <div className="hidden sm:flex gap-1 mb-6 p-1 rounded-xl bg-muted/40 border border-border">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-display font-semibold transition-all ${
                  isActive
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ── Tab content ── */}
        {activeTab === "buy" && (
          <DashboardTicketShop onPurchaseComplete={() => {
            queryClient.invalidateQueries({ queryKey: ["my-tickets-issued", user.id] });
            queryClient.invalidateQueries({ queryKey: ["my-transactions", user.id] });
            setActiveTab("tickets");
          }} />
        )}

        {activeTab === "tickets" && (
          <div>
            {tickets && tickets.length > 0 ? (
              <div className="space-y-4">
                {tickets.map((ticket: any) => (
                  <div key={ticket.id} className="rounded-2xl border border-border bg-card p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-foreground text-sm">
                        {ticket.ticket_categories?.name}
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          ticket.is_checked_in
                            ? "bg-green-500/15 text-green-400 border-green-500/25"
                            : "bg-primary/15 text-primary border-primary/25"
                        }`}
                      >
                        {ticket.is_checked_in ? "✅ Checked In" : "Active"}
                      </Badge>
                    </div>

                    <div className="flex flex-col items-center gap-2">
                      <div className="bg-white p-3 rounded-xl">
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(ticket.ticket_code)}`}
                          alt="QR Code"
                          className="w-40 h-40"
                          loading="lazy"
                        />
                      </div>
                      <p className="font-mono text-[10px] text-muted-foreground tracking-widest break-all text-center">
                        {ticket.ticket_code}
                      </p>
                    </div>

                    {ticket.is_checked_in && ticket.checked_in_at && (
                      <p className="text-xs text-green-400 text-center">
                        Check-in: {format(new Date(ticket.checked_in_at), "dd MMM yyyy HH:mm", { locale: localeID })}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-14 h-14 rounded-full bg-muted/50 flex items-center justify-center mb-4">
                  <Ticket className="w-6 h-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground mb-4">Belum ada tiket</p>
                <Button
                  onClick={() => setActiveTab("buy")}
                  size="sm"
                  className="gradient-bg text-primary-foreground font-display font-bold rounded-full px-6"
                >
                  Beli Tiket
                </Button>
              </div>
            )}
          </div>
        )}

        {activeTab === "riwayat" && (
          <div>
            {txnLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : transactions && transactions.length > 0 ? (
              <div className="space-y-2">
                {transactions.map((txn: any) => {
                  const config = statusConfig[txn.status] || statusConfig.pending;
                  const StatusIcon = config.icon;
                  return (
                    <div key={txn.id} className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card">
                      <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
                        <StatusIcon className={`w-4 h-4 ${config.color.split(" ")[1]}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">
                          {txn.ticket_categories?.name} × {txn.quantity}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {format(new Date(txn.created_at), "dd MMM yyyy HH:mm", { locale: localeID })}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-display font-bold text-foreground">
                          {formatCurrency(txn.total_price)}
                        </p>
                        <Badge variant="outline" className={`text-[10px] ${config.color}`}>
                          {config.label}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-14 h-14 rounded-full bg-muted/50 flex items-center justify-center mb-4">
                  <Clock className="w-6 h-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">Belum ada transaksi</p>
              </div>
            )}
          </div>
        )}

        {activeTab === "admin" && isAdmin && <DashboardAdmin />}
        {activeTab === "panitia" && !isAdmin && isPanitia && <DashboardPanitia />}
      </main>

      {/* ── Mobile bottom nav ── */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/90 backdrop-blur-md safe-area-bottom">
        <div className="flex">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 transition-colors ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-display font-semibold">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default Dashboard;
