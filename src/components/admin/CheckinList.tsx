import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, Clock } from "lucide-react";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";

interface ProfileMap {
  [userId: string]: { full_name: string | null; phone: string | null };
}

const CheckinList = () => {
  const { data: ticketsWithProfiles, isLoading } = useQuery({
    queryKey: ["admin-checkin-list"],
    queryFn: async () => {
      // Step 1: Get checked-in tickets
      const { data: tickets, error } = await supabase
        .from("tickets_issued")
        .select("*, ticket_categories(name)")
        .eq("is_checked_in", true)
        .order("checked_in_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      if (!tickets || tickets.length === 0) return [];

      // Step 2: Get unique user IDs and fetch profiles
      const userIds = [...new Set(tickets.map((t: any) => t.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, phone")
        .in("user_id", userIds);

      // Step 3: Build lookup map
      const profileMap: ProfileMap = {};
      (profiles || []).forEach((p: any) => {
        profileMap[p.user_id] = { full_name: p.full_name, phone: p.phone };
      });

      // Step 4: Merge
      return tickets.map((t: any) => ({
        ...t,
        _profile: profileMap[t.user_id] || { full_name: null, phone: null },
      }));
    },
    refetchInterval: 10000,
  });

  if (isLoading) {
    return (
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <h3 className="font-display font-bold text-foreground mb-4">Daftar Check-in</h3>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 bg-muted/30 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const tickets = ticketsWithProfiles || [];

  return (
    <div className="glass-card rounded-xl p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-bold text-foreground">Daftar Check-in</h3>
        <span className="text-sm text-muted-foreground font-medium">
          {tickets.length} orang
        </span>
      </div>

      {/* Mobile card view */}
      <div className="sm:hidden space-y-3">
        {tickets.map((ticket: any, idx: number) => (
          <div key={ticket.id} className="bg-muted/20 rounded-lg p-3 flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {ticket._profile?.full_name || "—"}
              </p>
              <p className="text-xs text-muted-foreground">
                {ticket._profile?.phone || "—"}
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-muted-foreground">
                  {ticket.ticket_categories?.name || "—"}
                </span>
                <span className="text-xs text-muted-foreground">•</span>
                <span className="text-xs font-mono text-muted-foreground truncate">
                  {ticket.ticket_code?.slice(0, 8)}...
                </span>
              </div>
              <div className="flex items-center gap-1 mt-1">
                <Clock className="w-3 h-3 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  {ticket.checked_in_at
                    ? format(new Date(ticket.checked_in_at), "dd MMM HH:mm", { locale: localeID })
                    : "—"}
                </span>
              </div>
            </div>
            <span className="text-xs text-muted-foreground font-mono shrink-0">#{idx + 1}</span>
          </div>
        ))}
      </div>

      {/* Desktop table view */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs text-muted-foreground border-b border-border">
              <th className="pb-3 pr-4">#</th>
              <th className="pb-3 pr-4">Nama</th>
              <th className="pb-3 pr-4">No. HP</th>
              <th className="pb-3 pr-4">Kategori</th>
              <th className="pb-3 pr-4">Kode Tiket</th>
              <th className="pb-3">Waktu Check-in</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket: any, idx: number) => (
              <tr key={ticket.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                <td className="py-3 pr-4 text-sm text-muted-foreground">{idx + 1}</td>
                <td className="py-3 pr-4">
                  <p className="text-sm text-foreground font-medium truncate max-w-[180px]">
                    {ticket._profile?.full_name || "—"}
                  </p>
                </td>
                <td className="py-3 pr-4 text-sm text-muted-foreground">
                  {ticket._profile?.phone || "—"}
                </td>
                <td className="py-3 pr-4 text-sm text-foreground">
                  {ticket.ticket_categories?.name || "—"}
                </td>
                <td className="py-3 pr-4 text-sm font-mono text-muted-foreground">
                  {ticket.ticket_code?.slice(0, 12)}...
                </td>
                <td className="py-3 text-sm text-muted-foreground">
                  {ticket.checked_in_at
                    ? format(new Date(ticket.checked_in_at), "dd MMM yyyy HH:mm", { locale: localeID })
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {tickets.length === 0 && (
        <div className="py-8 text-center text-muted-foreground text-sm">
          Belum ada yang check-in
        </div>
      )}
    </div>
  );
};

export default CheckinList;
