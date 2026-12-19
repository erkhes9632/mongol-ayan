# Кредит ба лиценз (CREDITS)

Сайтад ашигласан гадны бүх материал энд. CC0 нь кредит шаарддаггүй ч эх сурвалжийг тэмдэглэв.

## Текстур (фото-скан PBR) — CC0
Татах: `node tools/fetch-textures.mjs`, KTX2 болгох: `node tools/build-textures.mjs` → `public/tex/`

| Хэрэглээ | Материал | Эх сурвалж | Лиценз |
|---|---|---|---|
| Газар: өвс | sparse_grass | [Poly Haven](https://polyhaven.com/a/sparse_grass) | CC0 |
| Газар: хуурай өвс | withered_grass | [Poly Haven](https://polyhaven.com/a/withered_grass) | CC0 |
| Газар: шороо, зам | dry_ground_01 | [Poly Haven](https://polyhaven.com/a/dry_ground_01) | CC0 |
| Газар: хайрга | gravelly_sand | [Poly Haven](https://polyhaven.com/a/gravelly_sand) | CC0 |
| Газар: цас | snow_01 | [Poly Haven](https://polyhaven.com/a/snow_01) | CC0 |
| Эсгий (гэр) | Fabric034 | [ambientCG](https://ambientcg.com/view?id=Fabric034) | CC0 |
| Мод (тэрэг, тооно, унь) | weathered_planks | [Poly Haven](https://polyhaven.com/a/weathered_planks) | CC0 |
| Будсан мод (хаалга) | wood_peeling_paint_weathered | [Poly Haven](https://polyhaven.com/a/wood_peeling_paint_weathered) | CC0 |
| Олс | Rope001 | [ambientCG](https://ambientcg.com/view?id=Rope001) | CC0 |
| Арьс, богино үс | brown_leather | [Poly Haven](https://polyhaven.com/a/brown_leather) | CC0 |
| Ноос (хонь, ямаа) | wool_boucle | [Poly Haven](https://polyhaven.com/a/wool_boucle) | CC0 |
| Даавуу (дээл) | rough_linen | [Poly Haven](https://polyhaven.com/a/rough_linen) | CC0 |
| Чулуу | rock_boulder_dry | [Poly Haven](https://polyhaven.com/a/rock_boulder_dry) | CC0 |

## 3D загвар — CC0
Татах: `node tools/fetch-models.mjs`, шахах (meshopt + KTX2): `node tools/build-models.mjs` → `public/models/`

| Загвар | Эх сурвалж | Лиценз |
|---|---|---|
| rock_07, rock_09 (тал дахь чулуу) | [Poly Haven](https://polyhaven.com/a/rock_07), [rock_09](https://polyhaven.com/a/rock_09) | CC0 |
| stone_fire_pit (шөнийн түүдэг гал) | [Poly Haven](https://polyhaven.com/a/stone_fire_pit) | CC0 |
| wooden_bucket_01 (сүүний хувин) | [Poly Haven](https://polyhaven.com/a/wooden_bucket_01) | CC0 |
| shrub_03, weed_plant_02, dandelion_01 (хээрийн ургамал) | [Poly Haven](https://polyhaven.com/a/shrub_03), [weed_plant_02](https://polyhaven.com/a/weed_plant_02), [dandelion_01](https://polyhaven.com/a/dandelion_01) | CC0 |

## Програм
- [three.js](https://threejs.org) — MIT. Basis Universal transcoder (`public/basis/`) — Apache-2.0.
- Фонт: Onest, Yeseva One, Noto Sans Mongolian — SIL Open Font License (`@fontsource`).

## Код дээр загварчилсан (гадны материал биш)
Гэр, урц, тэрэг, амьтад, хүн, хөгжим, эд зүйлс — `src/models.js`. Тэдгээрт дээрх CC0 текстурыг `src/matkit.js`-ээр наадаг.
