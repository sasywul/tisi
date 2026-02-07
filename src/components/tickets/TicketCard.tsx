import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { id as localeID } from "date-fns/locale";
import { QrCode, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface TicketCardProps {
  ticket: {
    id: string;
    ticket_code: string;
    is_checked_in: boolean;
    checked_in_at: string | null;
    ticket_categories: {
      name: string;
    } | null;
  };
}

const TicketCard = ({ ticket }: TicketCardProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      {/* Header - always visible, clickable */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <QrCode className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="font-display font-bold text-foreground text-sm">
              {ticket.ticket_categories?.name}
            </p>
            <p className="text-[10px] text-muted-foreground font-mono tracking-wider">
              {ticket.ticket_code.slice(0, 8)}...
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={`text-[10px] ${
              ticket.is_checked_in
                ? "bg-green-500/15 text-green-400 border-green-500/25"
                : "bg-primary/15 text-primary border-primary/25"
            }`}
          >
            {ticket.is_checked_in ? "Checked In" : "Active"}
          </Badge>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {/* QR Code - expandable */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-2 border-t border-border/50">
              <div className="flex flex-col items-center gap-3">
                <div className="bg-white p-3 rounded-xl shadow-sm">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(ticket.ticket_code)}`}
                    alt="QR Code"
                    className="w-44 h-44"
                    loading="lazy"
                  />
                </div>
                <p className="font-mono text-[10px] text-muted-foreground tracking-widest text-center">
                  {ticket.ticket_code}
                </p>

                {ticket.is_checked_in && ticket.checked_in_at && (
                  <p className="text-xs text-green-400 text-center">
                    Check-in: {format(new Date(ticket.checked_in_at), "dd MMM yyyy HH:mm", { locale: localeID })}
                  </p>
                )}

                <p className="text-[10px] text-muted-foreground text-center mt-1">
                  Tunjukkan QR code ini kepada panitia saat check-in
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TicketCard;
