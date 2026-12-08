# DEVELOPMENT_RULES

- Görevler TASK_QUEUE sırasıyla, bağımlılıklar gözetilerek; bir seferde tek görev.
- Her görev sonunda `npm run typecheck && npm test && npm run build` geçmeli; görev IMPLEMENTATION_STATUS'a yazılır.
- Git: görev başına bir commit (`T-xxx: özet`). Push/deploy yapılmaz (D-032).
- Bağımlılık sürümleri TECHNOLOGY_STACK'teki gibi; yayımlanmamış sürüm çıkarsa en yakın kararlı sürüm seçilir ve DECISION_LOG'a yazılır.
