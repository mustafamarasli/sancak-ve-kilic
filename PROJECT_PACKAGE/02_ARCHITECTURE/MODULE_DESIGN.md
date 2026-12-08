# MODULE_DESIGN (v1.0.0)

## sim
- `types.ts`: `Entity`, `PlayerState`, `GameState`, `Command`.
- `world.ts`: `createGame(config)`, `step(state, commands)`, `hashState(state)`.
- `map/generate.ts`: `generateMap(seed, type, size, players)` → karolar, kaynaklar, başlangıç konumları.
- `path.ts` (A*), `movement.ts`, `gather.ts`, `build.ts`, `produce.ts`, `combat.ts`, `age.ts`, `vision.ts`, `victory.ts`, `serialize.ts`, `rng.ts`, `fixed.ts`.

## Command tipleri
`move`, `attack`, `gather`, `build`, `repair`, `produce`, `cancelProduce`, `research`, `ageUp`, `setRally`, `stop`, `delete`, `patrol`.

## ai
- `AiController(playerId, level)`: `think(view) → Command[]`, tepki aralığı Kolay 40 / Orta 20 / Zor 10 / Uzman 5 tick.
- Seviye farkı yalnız karar kalitesi ve tepki hızıdır; kaynak/görüş hilesi yok, AI savaş sisine tabidir.
- Bölümler: ekonomi (köylü dağılımı, ev, depo), inşa sırası, çağ atlama, ordu, saldırı dalgası, savunma.

## render
`SceneManager`, `CameraRig`, `TerrainRenderer`, `EntityRenderer` (tip başına instance), `FogRenderer`, `SelectionRenderer`, `procedural/*` modeller.

## input
`TouchController`: tek dokunuş seç/komut; "Kutu" butonu açıkken sürükleme kutu seçimi; iki parmak kaydır/yakınlaştır/döndür. Fare de desteklenir.

## ui
`MainMenu`, `SkirmishSetup`, `Hud`, `CommandPanel`, `Minimap`, `GameMenu` (kaydet / ana menü; süre durmaz), `EndScreen`.
