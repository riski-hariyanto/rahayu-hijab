import { openModal } from '../../utils/dom.js';
import { RESERVE_MINUTES } from '../../utils/constants.js';

// REDESIGN — "Pusat Bantuan". Tidak ada sistem tiket/live-chat di backend,
// jadi modal ini sengaja berisi panduan statis tentang alur yang BENAR-BENAR
// berjalan di aplikasi (bukan janji fitur yang belum ada).
export function openHelpModal() {
  openModal(`
    <h3>Pusat Bantuan</h3>
    <div class="field">
      <label>Cara Belanja</label>
      <p class="muted" style="font-size:12.5px;line-height:1.6">Pilih produk di Beranda, pilih varian, lalu tambahkan ke keranjang. Saat checkout, stok akan ditahan (reserved) selama ${RESERVE_MINUTES} menit menunggu pembayaranmu.</p>
    </div>
    <div class="field">
      <label>Pembayaran</label>
      <p class="muted" style="font-size:12.5px;line-height:1.6">Setelah checkout, transfer sesuai rekening yang tertera lalu konfirmasi lewat tombol "Bayar Sekarang" di halaman Pesanan. Tim kami akan memverifikasi bukti transfermu.</p>
    </div>
    <div class="field">
      <label>Status Pesanan</label>
      <p class="muted" style="font-size:12.5px;line-height:1.6">Pantau progres pesananmu di tab Pesanan — mulai dari menunggu bayar sampai selesai diterima. Tandai "Pesanan Selesai" begitu barang sampai.</p>
    </div>
    <div class="field">
      <label>Komisi & Penarikan (Reseller)</label>
      <p class="muted" style="font-size:12.5px;line-height:1.6">Komisi masuk otomatis ke Dompet Komisi setelah pesanan referralmu ditandai selesai. Ajukan penarikan kapan saja — dana ditahan sementara sampai owner menyelesaikan transfer.</p>
    </div>
  `);
}