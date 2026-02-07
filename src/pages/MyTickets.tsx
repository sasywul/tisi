import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Ticket, Clock, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";
import TicketCard from "@/components/tickets/TicketCard";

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

const MyTickets = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth", { replace: true });
    }
  }, [user, loading, navigate]);

  const { data: transactions, isLoading } = useQuery({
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
      .channel("my-tickets-realtime-page")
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="text-muted-foreground -ml-2 w-8 h-8">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-display font-bold text-sm text-foreground">Tiket Saya</h1>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-6">
        {/* Active Tickets */}
        {tickets && tickets.length > 0 && (
          <section>
            <h2 className="text-xs font-display font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5 text-primary" />
              Tiket Aktif
            </h2>
            <div className="space-y-3">
              {tickets.map((ticket: any) => (
                <TicketCard key={ticket.id} ticket={ticket} />
              ))}
            </div>
          </section>
        )}

        {/* Transactions */}
        <section>
          <h2 className="text-xs font-display font-bold text-muted-foreground uppercase tracking-wider mb-3">
            Riwayat Transaksi
          </h2>
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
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
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 rounded-full bg-muted/50 flex items-center justify-center mb-4">
                <Ticket className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground mb-4">Belum ada transaksi</p>
              <Button
                onClick={() => navigate("/")}
                size="sm"
                className="gradient-bg text-primary-foreground font-display font-bold rounded-full px-6"
              >
                Beli Tiket
              </Button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default MyTickets;
