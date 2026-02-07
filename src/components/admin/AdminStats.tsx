import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, Ticket, Users, TrendingUp } from "lucide-react";

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);

const AdminStats = () => {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [txnRes, ticketRes, categoryRes] = await Promise.all([
        supabase.from("transactions").select("id, status, total_price, quantity"),
        supabase.from("tickets_issued").select("id, is_checked_in"),
        supabase.from("ticket_categories").select("id, quota, sold"),
      ]);

      const transactions = txnRes.data || [];
      const tickets = ticketRes.data || [];
      const categories = categoryRes.data || [];

      const paidTxns = transactions.filter((t) => t.status === "paid");
      const totalRevenue = paidTxns.reduce((sum, t) => sum + t.total_price, 0);
      const totalTicketsSold = paidTxns.reduce((sum, t) => sum + t.quantity, 0);
      const totalCheckedIn = tickets.filter((t) => t.is_checked_in).length;
      const totalQuota = categories.reduce((sum, c) => sum + c.quota, 0);

      return {
        totalRevenue,
        totalTicketsSold,
        totalTransactions: paidTxns.length,
        totalCheckedIn,
        totalQuota,
        pendingTxns: transactions.filter((t) => t.status === "pending").length,
      };
    },
  });

  const statCards = [
    {
      label: "Total Pendapatan",
      value: stats ? formatCurrency(stats.totalRevenue) : "...",
      icon: DollarSign,
      color: "text-green-400",
    },
    {
      label: "Tiket Terjual",
      value: stats ? `${stats.totalTicketsSold} / ${stats.totalQuota}` : "...",
      icon: Ticket,
      color: "text-primary",
    },
    {
      label: "Transaksi Berhasil",
      value: stats ? stats.totalTransactions.toString() : "...",
      icon: TrendingUp,
      color: "text-secondary",
    },
    {
      label: "Sudah Check-in",
      value: stats ? stats.totalCheckedIn.toString() : "...",
      icon: Users,
      color: "text-accent",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {statCards.map((stat) => (
        <div key={stat.label} className="glass-card rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] sm:text-sm text-muted-foreground leading-tight">{stat.label}</span>
            <stat.icon className={`w-4 h-4 sm:w-5 sm:h-5 ${stat.color} flex-shrink-0`} />
          </div>
          <p className={`text-sm sm:text-xl lg:text-2xl font-display font-bold text-foreground truncate ${isLoading ? "animate-pulse" : ""}`}>
            {stat.value}
          </p>
        </div>
      ))}
    </div>
  );
};

export default AdminStats;
