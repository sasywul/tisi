import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { motion } from "framer-motion";

const FAQ_DATA = [
  {
    question: "Bagaimana cara membeli tiket?",
    answer:
      "Klik tombol 'Beli Tiket', login dengan akun Google kamu, pilih kategori tiket dan jumlahnya, lalu selesaikan pembayaran melalui WijayaPay. Tiket akan langsung tersedia di halaman 'Tiket Saya'.",
  },
  {
    question: "Apa perbedaan tiket Reguler dan VIP?",
    answer:
      "Tiket VIP memberikan akses ke VIP Lounge eksklusif, meet & greet dengan artis, free snack & minuman premium, serta photo spot eksklusif. Tiket Reguler tetap mendapatkan akses ke semua panggung utama dan welcome drink.",
  },
  {
    question: "Bagaimana proses check-in di event?",
    answer:
      "Setelah pembelian berhasil, kamu akan mendapatkan QR code di halaman 'Tiket Saya'. Tunjukkan QR code tersebut ke petugas saat memasuki venue untuk di-scan.",
  },
  {
    question: "Apakah tiket bisa di-refund?",
    answer:
      "Tiket yang sudah dibeli tidak dapat di-refund. Pastikan kamu sudah yakin sebelum melakukan pembelian. Kamu bisa mentransfer tiket ke orang lain dengan menghubungi support kami.",
  },
  {
    question: "Berapa lama batas waktu pembayaran?",
    answer:
      "Kamu memiliki waktu 15 menit untuk menyelesaikan pembayaran setelah memilih tiket. Jika melebihi batas waktu, kuota tiket akan dikembalikan dan transaksi otomatis dibatalkan.",
  },
  {
    question: "Apakah ada dress code untuk event?",
    answer:
      "Tidak ada dress code khusus, tapi kami sarankan untuk memakai pakaian dan sepatu yang nyaman karena event berlangsung sepanjang hari. Untuk VIP, smart casual sangat dianjurkan.",
  },
];

const FAQSection = () => {
  return (
    <section id="faq" className="py-20 sm:py-28 px-4">
      <div className="max-w-3xl mx-auto">
        <motion.div
          className="text-center mb-14"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-foreground mb-4">
            Pertanyaan yang Sering Ditanyakan
          </h2>
          <p className="text-muted-foreground">
            Punya pertanyaan? Temukan jawabannya di sini.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
        >
          <Accordion type="single" collapsible className="space-y-3">
            {FAQ_DATA.map((faq, index) => (
              <AccordionItem
                key={index}
                value={`item-${index}`}
                className="glass-card rounded-xl px-6 border-none"
              >
                <AccordionTrigger className="text-left font-display font-semibold text-foreground hover:text-primary transition-colors py-5">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground pb-5 leading-relaxed">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </motion.div>
      </div>
    </section>
  );
};

export default FAQSection;