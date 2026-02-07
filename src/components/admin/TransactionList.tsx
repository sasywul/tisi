import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";
import { FlaskConical, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);

const statusColors: Record<string, string> = {
  paid: "bg-green-500/20 text-green-400 border-green-500/30",
  pending: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  expired: "bg-red-500/20 text-red-400 border-red-500/30",
};

const TransactionList = () => {
  const queryClient = useQueryClient();
  const [simulatingId, setSimulatingId] = useState<string | null>(null);

  const { data: transactions, isLoading } = useQuery({
    queryKey: ["admin-transactions"],
    queryFn: async () => {
      // First get transactions
      const { data: txns, error: txnError } = await supabase
        .from("transactions")
        .select("*, ticket_categories(name)")
        .neq("status", "expired")
        .order("created_at", { ascending: false })
        .limit(50);

      if (txnError) throw txnError;
      if (!txns || txns.length === 0) return [];

      // Get unique user IDs
      const userIds = [...new Set(txns.map((t: any) => t.user_id))];
      
      // Fetch profiles separately
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .in("user_id", userIds);

      // Merge data
      const profileMap: Record<string, { full_name: string; email: string }> = {};
      (profiles || []).forEach((p: any) => {
        profileMap[p.user_id] = { full_name: p.full_name, email: p.email };
      });

      return txns.map((txn: any) => ({
        ...txn,
        profiles: profileMap[txn.user_id] || null,
      }));
    },
  });

  const handleSimulate = async (transactionId: string) => {
    setSimulatingId(transactionId);
    try {
      const { data: simResult, error: simError } = await supabase.functions.invoke("simulate-payment", {
        body: { transaction_id: transactionId },
      });
      if (simError) throw simError;
      if (!simResult.success) throw new Error(simResult.error || "Simulation failed");

      toast.info("Simulasi dikirim, menunggu webhook...");

      // Poll status
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const { data: statusResult } = await supabase.functions.invoke("check-status", {
        body: { transaction_id: transactionId },
      });

      if (statusResult?.status === "paid") {
        toast.success("Simulasi berhasil! Transaksi sudah paid.");
      } else {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const { data: retryResult } = await supabase.functions.invoke("check-status", {
          body: { transaction_id: transactionId },
        });
        if (retryResult?.status === "paid") {
          toast.success("Simulasi berhasil! Transaksi sudah paid.");
        } else {
          toast.warning("Belum terkonfirmasi. Coba lagi nanti.");
        }
      }

      queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    } catch (err: any) {
      toast.error(err?.message || "Gagal simulasi pembayaran");
    } finally {
      setSimulatingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="glass-card rounded-xl p-6">
        <h3 className="font-display font-bold text-foreground mb-4">Transaksi Terbaru</h3>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-muted/30 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-6">
      <h3 className="font-display font-bold text-foreground mb-4">Transaksi Terbaru</h3>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs text-muted-foreground border-b border-border">
              <th className="pb-3 pr-4">User</th>
              <th className="pb-3 pr-4">Tiket</th>
              <th className="pb-3 pr-4">Qty</th>
              <th className="pb-3 pr-4">Total</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 pr-4">Tanggal</th>
              <th className="pb-3">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {transactions?.map((txn: any) => {
              const isPending = txn.status === "pending";
              const isSimulating = simulatingId === txn.id;

              return (
                <tr key={txn.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                  <td className="py-3 pr-4">
                    <div>
                      <p className="text-sm text-foreground font-medium truncate max-w-[150px]">
                        {txn.profiles?.full_name || "—"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate max-w-[150px]">
                        {txn.profiles?.email || txn.user_id?.slice(0, 8)}
                      </p>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-sm text-foreground">
                    {txn.ticket_categories?.name || "—"}
                  </td>
                  <td className="py-3 pr-4 text-sm text-foreground">{txn.quantity}</td>
                  <td className="py-3 pr-4 text-sm text-foreground font-medium">
                    {formatCurrency(txn.total_price)}
                  </td>
                  <td className="py-3 pr-4">
                    <Badge variant="outline" className={`text-xs ${statusColors[txn.status] || ""}`}>
                      {txn.status}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 text-xs text-muted-foreground whitespace-nowrap">
                    {format(new Date(txn.created_at), "dd MMM yyyy HH:mm", { locale: localeID })}
                  </td>
                  <td className="py-3">
                    {isPending && txn.payment_reference ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSimulate(txn.id)}
                        disabled={isSimulating}
                        className="text-xs border-amber-500/30 text-amber-400 hover:bg-amber-500/10 whitespace-nowrap"
                      >
                        {isSimulating ? (
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        ) : (
                          <FlaskConical className="w-3 h-3 mr-1" />
                        )}
                        {isSimulating ? "..." : "Simulasi"}
                      </Button>
                    ) : txn.status === "paid" ? (
                      <CheckCircle2 className="w-4 h-4 text-green-400" />
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {(!transactions || transactions.length === 0) && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted-foreground text-sm">
                  Belum ada transaksi
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TransactionList;