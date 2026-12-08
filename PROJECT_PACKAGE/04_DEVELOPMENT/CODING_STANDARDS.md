# CODING_STANDARDS

- TypeScript `strict`; `any` yok (zorunluysa yorumla gerekçe).
- `src/sim` saf ve deterministik: DOM, Babylon, `Math.random`, `Date`, kayan noktalı durum yok.
- Dosya ≤ 400 satır hedefi; modül başına tek sorumluluk.
- Adlar kodda İngilizce, kullanıcıya görünen metin Türkçe ve `src/data/strings.ts` içinde.
- Her sim modülü için Vitest testi.
