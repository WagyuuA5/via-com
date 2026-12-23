# Rencana Penggabungan & Rilis (`docs/MERGE_PLAN.md`)

> **PENTING:** Dokumen ini adalah **rencana** yang siap dieksekusi oleh pemilik proyek setelah seluruh keputusan peluncuran disetujui. **Jangan** menjalankan merge ke `develop` atau `main` sebelum pemilik proyek menyatakan proyek siap dirilis.

---

## 1. Inventaris Branch Fase (19 Branch)

Seluruh branch fase dibangun secara berurutan dari `feat/phase-0-foundation` hingga `feat/phase-13-premium-polish`:

1. `feat/phase-0-foundation`
2. `feat/phase-1-database-auth`
3. `feat/phase-2-user-layout`
4. `feat/phase-3-catalog`
5. `feat/phase-4-rfq`
6. `feat/phase-5-cart-checkout`
7. `feat/phase-6-delivery`
8. `feat/phase-7-service-warranty`
9. `feat/phase-8-account-content-seo`
10. `feat/phase-9a-admin-foundation`
11. `feat/phase-9b-admin-transactions`
12. `feat/phase-9c-admin-operations`
13. `feat/phase-10a-quality-security`
14. `feat/phase-10b-email-ops`
15. `feat/phase-10c-release-readiness`
16. `feat/phase-10d-admin-host`
17. `feat/phase-11-motion-whatsapp-content`
18. `feat/phase-12-real-data-free-stack`
19. `feat/phase-13-premium-polish`

Ringkasan perubahan per fase tercatat di [docs/CHANGELOG.md](CHANGELOG.md) dan seluruh item pra-peluncuran di [docs/PRELAUNCH_CHECKLIST.md](PRELAUNCH_CHECKLIST.md).

---

## 2. Opsi Penggabungan ke `develop`

### Opsi A (Direkomendasikan — Riwayat Per Fase via `--no-ff`)

Menggabungkan setiap branch fase ke `develop` secara berurutan menggunakan `--no-ff` agar setiap fase tercatat sebagai satu merge commit yang jelas (atau buka 1 PR per fase ke `develop` dengan merujuk [docs/CHANGELOG.md](CHANGELOG.md)):

```bash
git fetch origin
git checkout develop
git pull origin develop

for br in \
  feat/phase-0-foundation \
  feat/phase-1-database-auth \
  feat/phase-2-user-layout \
  feat/phase-3-catalog \
  feat/phase-4-rfq \
  feat/phase-5-cart-checkout \
  feat/phase-6-delivery \
  feat/phase-7-service-warranty \
  feat/phase-8-account-content-seo \
  feat/phase-9a-admin-foundation \
  feat/phase-9b-admin-transactions \
  feat/phase-9c-admin-operations \
  feat/phase-10a-quality-security \
  feat/phase-10b-email-ops \
  feat/phase-10c-release-readiness \
  feat/phase-10d-admin-host \
  feat/phase-11-motion-whatsapp-content \
  feat/phase-12-real-data-free-stack
do
  git merge --no-ff "$br" -m "merge: integrate $br into develop"
done

git push origin develop
```

### Opsi B (PR Per Fase di GitHub)

1. Buka PR dari `feat/phase-0-foundation` -> `develop` dengan ringkasan dari `docs/CHANGELOG.md`, tunggu CI hijau, lalu merge (Create a merge commit).
2. Ulangi berurutan hingga `feat/phase-13-premium-polish` -> `develop`.

---

## 3. Verifikasi `develop` Sebelum Merge ke `main`

Setelah `develop` selesai digabungkan:
1. Pastikan GitHub Actions CI (`quality`, `build`, `audit`) pada `develop` berstatus **PASS**.
2. Jalankan verifikasi penuh di lingkungan staging/preview Vercel untuk branch `develop`:
   ```bash
   npm run check:deployed -- https://<preview-develop-url>
   E2E_READ_ONLY=1 BASE_URL=https://<preview-develop-url> npm run test:e2e:public
   ```
3. Jalankan suite RLS (`npm run db:test`) dan E2E terautentikasi (`E2E_ALLOW_WRITES=1 npm run test:e2e`) terhadap proyek uji dengan `.env.test.local`.

---

## 4. Merge `develop` -> `main` & Tag Rilis `v1.0.0`

Hanya dijalankan setelah pemilik proyek menyetujui rilis produksi:

```bash
git checkout main
git pull origin main
git merge --no-ff develop -m "release: v1.0.0"
git tag -a v1.0.0 -m "V-com.id v1.0.0 Production Release"
git push origin main --follow-tags
```

---

## 5. Pengaturan Proteksi Branch GitHub & Vercel Production

1. **GitHub Branch Protection (`main` dan `develop`)**:
   - Require a pull request before merging (minimal 1 approval).
   - Require status checks to pass before merging (`Quality & Unit Tests`, `Production Build`).
   - Disallow force pushes and branch deletions.
2. **Vercel Production Branch**:
   - Set **Production Branch** = `main`.
   - Aktifkan Preview Deployments otomatis untuk `develop` dan `feat/*`.
   - Pastikan seluruh Environment Variables produksi terisi (tanpa `SUPABASE_SERVICE_ROLE_KEY`).

---

## 6. Prosedur Rollback Merge / Rilis

- **Rollback cepat di Vercel**: Promote deployment stabil sebelumnya di Vercel Dashboard.
- **Rollback Git pada `main`**: Jangan `git push --force`. Gunakan `git revert -m 1 <merge-commit-sha>` pada branch hotfix lalu merge ke `main` dan `develop`.
- **Database**: Terapkan migration korektif baru atau pulihkan dari cadangan sesuai [docs/OPERATIONS.md](OPERATIONS.md).
