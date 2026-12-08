# DEFINITION_OF_DONE

Bir görev bitti sayılır, ancak:
1. Kabul ölçütündeki testler yazılmış ve geçiyor.
2. `npm run typecheck`, `npm test`, `npm run build` hatasız.
3. Arayüz değiştiyse ilgili Playwright testi (WebKit, iPhone 15 Pro Max emülasyonu, yatay) geçiyor.
4. `src/sim` determinizm testi (AC-10) hâlâ geçiyor.
5. Kullanıcıya görünen yeni metin Türkçe ve `strings.ts` içinde.
6. IMPLEMENTATION_STATUS satırı güncellendi; görev için commit atıldı.
Faz bitti sayılır: fazın tüm görevleri bitti + faz çıkış ölçütleri (DEVELOPMENT_ROADMAP) sağlandı + CHANGELOG girdisi.
