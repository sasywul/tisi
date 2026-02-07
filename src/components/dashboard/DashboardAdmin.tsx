import { RefreshCw, ScanLine, ClipboardList, FileText, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AdminStats from "@/components/admin/AdminStats";
import TransactionList from "@/components/admin/TransactionList";
import AdminManagement from "@/components/admin/AdminManagement";
import EventManagement from "@/components/admin/EventManagement";
import TicketCategoryManagement from "@/components/admin/TicketCategoryManagement";
import QrScanner from "@/components/admin/QrScanner";
import CheckinList from "@/components/admin/CheckinList";
import FooterManagement from "@/components/admin/FooterManagement";
import SponsorManagement from "@/components/admin/SponsorManagement";

const DashboardAdmin = () => {
  const queryClient = useQueryClient();

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
    queryClient.invalidateQueries({ queryKey: ["admin-list"] });
    queryClient.invalidateQueries({ queryKey: ["admin-event"] });
    queryClient.invalidateQueries({ queryKey: ["admin-ticket-categories"] });
    queryClient.invalidateQueries({ queryKey: ["admin-checkin-list"] });
    queryClient.invalidateQueries({ queryKey: ["admin-sponsors"] });
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-lg text-foreground">Admin Panel</h2>
        <Button variant="outline" size="sm" onClick={handleRefresh} className="border-border text-muted-foreground">
          <RefreshCw className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      <AdminStats />

      <Tabs defaultValue="scanner" className="w-full">
        <TabsList className="glass-card border border-border w-full justify-start overflow-x-auto flex-nowrap no-scrollbar">
          <TabsTrigger value="scanner" className="font-display text-xs sm:text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent shrink-0">
            <ScanLine className="w-4 h-4 sm:mr-1" />
            <span className="hidden sm:inline">Scanner</span>
          </TabsTrigger>
          <TabsTrigger value="checkin" className="font-display text-xs sm:text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent shrink-0">
            <ClipboardList className="w-4 h-4 sm:mr-1" />
            <span className="hidden sm:inline">Check-in</span>
          </TabsTrigger>
          <TabsTrigger value="transactions" className="font-display text-xs sm:text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent shrink-0">
            Transaksi
          </TabsTrigger>
          <TabsTrigger value="event" className="font-display text-xs sm:text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent shrink-0">
            Event
          </TabsTrigger>
          <TabsTrigger value="tickets" className="font-display text-xs sm:text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent shrink-0">
            Tiket
          </TabsTrigger>
          <TabsTrigger value="sponsors" className="font-display text-xs sm:text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent shrink-0">
            <Trophy className="w-4 h-4 sm:mr-1" />
            <span className="hidden sm:inline">Sponsor</span>
          </TabsTrigger>
          <TabsTrigger value="admins" className="font-display text-xs sm:text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent shrink-0">
            Admin
          </TabsTrigger>
          <TabsTrigger value="footer" className="font-display text-xs sm:text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent shrink-0">
            <FileText className="w-4 h-4 sm:mr-1" />
            <span className="hidden sm:inline">Footer</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="scanner" className="mt-4"><QrScanner /></TabsContent>
        <TabsContent value="checkin" className="mt-4"><CheckinList /></TabsContent>
        <TabsContent value="transactions" className="mt-4"><TransactionList /></TabsContent>
        <TabsContent value="event" className="mt-4"><EventManagement /></TabsContent>
        <TabsContent value="tickets" className="mt-4"><TicketCategoryManagement /></TabsContent>
        <TabsContent value="sponsors" className="mt-4"><SponsorManagement /></TabsContent>
        <TabsContent value="admins" className="mt-4"><AdminManagement /></TabsContent>
        <TabsContent value="footer" className="mt-4"><FooterManagement /></TabsContent>
      </Tabs>
    </div>
  );
};

export default DashboardAdmin;
