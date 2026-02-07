import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TermsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: "terms" | "privacy";
}

const TermsDialog = ({ open, onOpenChange, type }: TermsDialogProps) => {
  const isTerms = type === "terms";
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-card border-border sm:max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-foreground">
            {isTerms ? "Syarat & Ketentuan" : "Kebijakan Privasi"}
          </DialogTitle>
        </DialogHeader>
        
        <ScrollArea className="h-[60vh] pr-4">
          {isTerms ? <TermsContent /> : <PrivacyContent />}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

const TermsContent = () => (
  <div className="space-y-6 text-sm text-muted-foreground">
    <section>
      <h3 className="font-display font-bold text-foreground mb-2">1. Ketentuan Umum</h3>
      <p className="leading-relaxed">
        Dengan membeli tiket TISI FEST, Anda menyetujui untuk terikat dengan syarat dan ketentuan yang berlaku. 
        Tiket yang telah dibeli tidak dapat dikembalikan atau ditukar dengan uang tunai dalam keadaan apapun.
      </p>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">2. Pembelian Tiket</h3>
      <ul className="list-disc list-inside space-y-1 leading-relaxed">
        <li>Setiap pengguna hanya dapat membeli maksimal 5 tiket per transaksi</li>
        <li>Pembayaran harus diselesaikan dalam waktu 15 menit setelah pemesanan</li>
        <li>Tiket yang tidak dibayar dalam waktu yang ditentukan akan otomatis dibatalkan</li>
        <li>Harga tiket sudah termasuk pajak yang berlaku</li>
      </ul>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">3. E-Ticket dan Check-in</h3>
      <ul className="list-disc list-inside space-y-1 leading-relaxed">
        <li>E-Ticket akan dikirimkan ke email dan WhatsApp yang terdaftar</li>
        <li>QR Code pada e-ticket hanya dapat digunakan satu kali untuk check-in</li>
        <li>Peserta wajib menunjukkan e-ticket (QR Code) saat memasuki venue</li>
        <li>Panitia berhak menolak tiket yang dicurigai palsu atau diperjualbelikan</li>
      </ul>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">4. Pembatalan Acara</h3>
      <p className="leading-relaxed">
        Apabila acara dibatalkan oleh panitia, pengembalian dana akan dilakukan sesuai dengan kebijakan yang berlaku. 
        Panitia tidak bertanggung jawab atas biaya transportasi, akomodasi, atau kerugian lainnya yang mungkin timbul.
      </p>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">5. Peraturan di Venue</h3>
      <ul className="list-disc list-inside space-y-1 leading-relaxed">
        <li>Peserta wajib mematuhi protokol keamanan dan kesehatan yang berlaku</li>
        <li>Dilarang membawa senjata tajam, bahan peledak, atau barang berbahaya lainnya</li>
        <li>Dilarang membawa minuman beralkohol dan obat-obatan terlarang</li>
        <li>Panitia berhak mengeluarkan peserta yang melanggar peraturan tanpa pengembalian dana</li>
      </ul>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">6. Dokumentasi</h3>
      <p className="leading-relaxed">
        Dengan menghadiri acara ini, Anda menyetujui bahwa foto dan video yang diambil selama acara 
        dapat digunakan untuk keperluan promosi dan dokumentasi tanpa kompensasi tambahan.
      </p>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">7. Batasan Tanggung Jawab</h3>
      <p className="leading-relaxed">
        Panitia tidak bertanggung jawab atas kehilangan atau kerusakan barang pribadi peserta selama acara berlangsung. 
        Peserta bertanggung jawab penuh atas keselamatan diri sendiri dan barang bawaan masing-masing.
      </p>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">8. Perubahan Ketentuan</h3>
      <p className="leading-relaxed">
        Panitia berhak mengubah syarat dan ketentuan ini sewaktu-waktu tanpa pemberitahuan terlebih dahulu. 
        Perubahan akan berlaku efektif sejak dipublikasikan di website resmi.
      </p>
    </section>

    <p className="text-xs text-muted-foreground/70 pt-4 border-t border-border">
      Terakhir diperbarui: Februari 2026
    </p>
  </div>
);

const PrivacyContent = () => (
  <div className="space-y-6 text-sm text-muted-foreground">
    <section>
      <h3 className="font-display font-bold text-foreground mb-2">1. Informasi yang Kami Kumpulkan</h3>
      <p className="leading-relaxed mb-2">Kami mengumpulkan informasi berikut saat Anda mendaftar atau membeli tiket:</p>
      <ul className="list-disc list-inside space-y-1 leading-relaxed">
        <li>Nama lengkap</li>
        <li>Alamat email</li>
        <li>Nomor telepon/WhatsApp</li>
        <li>Informasi pembayaran (diproses oleh payment gateway)</li>
      </ul>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">2. Penggunaan Informasi</h3>
      <p className="leading-relaxed mb-2">Informasi yang kami kumpulkan digunakan untuk:</p>
      <ul className="list-disc list-inside space-y-1 leading-relaxed">
        <li>Memproses pembelian tiket dan transaksi</li>
        <li>Mengirimkan e-ticket dan informasi terkait acara</li>
        <li>Menghubungi Anda jika ada perubahan atau informasi penting</li>
        <li>Meningkatkan layanan dan pengalaman pengguna</li>
      </ul>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">3. Perlindungan Data</h3>
      <p className="leading-relaxed">
        Kami menggunakan enkripsi dan langkah-langkah keamanan standar industri untuk melindungi data pribadi Anda. 
        Data pembayaran diproses oleh payment gateway yang telah tersertifikasi dan tidak disimpan di server kami.
      </p>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">4. Berbagi Informasi</h3>
      <p className="leading-relaxed">
        Kami tidak akan menjual, menyewakan, atau membagikan informasi pribadi Anda kepada pihak ketiga 
        untuk tujuan pemasaran tanpa persetujuan Anda. Informasi hanya dibagikan kepada pihak yang 
        diperlukan untuk memproses transaksi (seperti payment gateway).
      </p>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">5. Cookies</h3>
      <p className="leading-relaxed">
        Website kami menggunakan cookies untuk meningkatkan pengalaman pengguna dan menganalisis traffic. 
        Anda dapat mengatur browser untuk menolak cookies, namun beberapa fitur mungkin tidak berfungsi optimal.
      </p>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">6. Hak Pengguna</h3>
      <p className="leading-relaxed mb-2">Anda memiliki hak untuk:</p>
      <ul className="list-disc list-inside space-y-1 leading-relaxed">
        <li>Mengakses data pribadi yang kami simpan</li>
        <li>Meminta koreksi data yang tidak akurat</li>
        <li>Meminta penghapusan data (dengan batasan tertentu)</li>
        <li>Menarik persetujuan untuk komunikasi pemasaran</li>
      </ul>
    </section>

    <section>
      <h3 className="font-display font-bold text-foreground mb-2">7. Kontak</h3>
      <p className="leading-relaxed">
        Jika Anda memiliki pertanyaan tentang kebijakan privasi ini, silakan hubungi kami melalui 
        email yang tertera di halaman kontak.
      </p>
    </section>

    <p className="text-xs text-muted-foreground/70 pt-4 border-t border-border">
      Terakhir diperbarui: Februari 2026
    </p>
  </div>
);

export default TermsDialog;
