import { RefreshCw, ScanLine, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import QrScanner from "@/components/admin/QrScanner";
import CheckinList from "@/components/admin/CheckinList";

const DashboardPanitia = () => {
  const queryClient = useQueryClient();

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-checkin-list"] });
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-lg text-foreground">Panel Panitia</h2>
        <Button variant="outline" size="sm" onClick={handleRefresh} className="border-border text-muted-foreground">
          <RefreshCw className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      <div className="glass-card rounded-xl p-4 mb-4">
        <p className="text-sm text-muted-foreground text-center">
          👋 Selamat datang, Panitia! Gunakan scanner untuk check-in pengunjung.
        </p>
      </div>

      <Tabs defaultValue="scanner" className="w-full">
        <TabsList className="glass-card border border-border w-full justify-start">
          <TabsTrigger value="scanner" className="font-display text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent flex-1">
            <ScanLine className="w-4 h-4 mr-2" />
            Scanner
          </TabsTrigger>
          <TabsTrigger value="checkin" className="font-display text-sm data-[state=active]:bg-accent/20 data-[state=active]:text-accent flex-1">
            <ClipboardList className="w-4 h-4 mr-2" />
            Daftar Check-in
          </TabsTrigger>
        </TabsList>

        <TabsContent value="scanner" className="mt-4"><QrScanner /></TabsContent>
        <TabsContent value="checkin" className="mt-4"><CheckinList /></TabsContent>
      </Tabs>
    </div>
  );
};

export default DashboardPanitia;
