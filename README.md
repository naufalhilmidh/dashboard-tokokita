# Dashboard Informasi TokoKita

Dashboard lokal untuk membaca penjualan dari sheet `Toko` di `Tokokita.xlsx`. Tidak membutuhkan internet saat dashboard berjalan.

## Menjalankan

```powershell
python -m pip install -r requirements.txt
python server.py
```

Buka **http://127.0.0.1:8000**. Jika port sudah dipakai, gunakan `python server.py --port 8001`. Server hanya mendengarkan koneksi lokal. Tekan **Ctrl+C** untuk berhenti. Jalankan ulang server setelah mengganti atau memperbarui Excel.

## Cara membaca

- Pemilih periode berlaku untuk keempat KPI, tren, tiga peringkat, dan diagram sebar.
- Estimasi laba kotor adalah omzet dikurangi nilai pembelian. Margin kotor adalah estimasi laba kotor dibagi omzet dan tidak ditampilkan jika omzet nol.
- Semua peringkat memakai omzet. Identitas produk memakai kombinasi kode dan nama.
- Baris yang hanya berisi lokasi tidak dihitung. Baris penjualan yang nilai penjualan dan pembeliannya tercatat nol tetap dipertahankan sesuai data sumber.
