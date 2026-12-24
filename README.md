# GTA 6 Leonida Companion (PWA)

Companion checklist peribadi *offline-first* untuk **Grand Theft Auto VI** dalam Bahasa Melayu dengan tema **Leonida Vice Dark**, pelindung spoiler automatik (**Spoiler Shield**), susunan penuh 22 misi Chapter 1 (*Just Like Paradise*), penjejak `$5,000` BuckMe Family Savings, dan pautan GPS terus ke **GTABase Map**, **MapGenie**, serta **IGN Map**.

---

## Cara Guna Di Telefon Android (Macam App Native)

### Pilihan 1 (Paling Mudah & Percuma): Host Di GitHub Pages
1. Cipta repositori baru di GitHub dan muat naik semua fail dalam folder `gta6-companion/` ini.
2. Pergi ke **Settings → Pages → Source: Deploy from a branch (`main` / root)**.
3. Buka URL GitHub Pages tersebut dalam **Chrome di telefon Android**.
4. Tekan menu **⋮ → Add to Home screen → Install**.
5. Ikon **Leonida VI** akan muncul di skrin utama dan berfungsi **100% offline**!

### Pilihan 2: Uji Terus Dari PC Ke Telefon (Wi-Fi Sama)
Jalankan pelayan statik ringan di folder ini (PowerShell):
```powershell
npx --yes serve . -l 8080
```
Kemudian buka `http://<IP-PC-KAU>:8080` pada Chrome telefon (atau `http://localhost:8080` di PC).

---

## Cara Kemas Kini Untuk Chapter 2+
Semua data misi, *missables*, senjata unik, dan jadual *carry-over* berada dalam satu fail tersusun:
- `data/chapters.json`

Apabila masuk Chapter 2 (*Paradise Lost*), cuma kemas kini `data/chapters.json` — progres tempatan, tanda selesai, dan nota sendiri dalam peranti tidak akan hilang.

---

## Menjalankan Ujian Automatik
```powershell
node --test tests/data.test.mjs tests/state.test.mjs
```
