# Panduan Upload Texture ke Roblox Creator Hub

Semua file gambar sudah dipisahkan rapi per folder di dalam `texture/`. Setelah kamu upload gambar-gambar ini ke **Roblox Creator Hub -> Decals / Images**, kamu bisa langsung kirimkan `ID` (`rbxassetid://...`) ke aku atau tempelkan ke `ReplicatedStorage > AsetSkill` di Roblox Studio!

---

## 1. `texture/shop/` (Toko Power & Koin)
| File | Kegunaan | Slot `AsetSkill` |
|---|---|---|
| `shop_frame_9slice.png` | Bingkai utama Toko (gaya batu + emas + permata) | `UI > FrameToko` |
| `shop_panel_bg.png` | Latar dalam Toko kosmik | `UI > LatarToko` |
| `shop_header_banner.png` | Banner header judul Toko | `UI > HeaderToko` |
| `shop_card_frame.png` | Bingkai kartu item Toko & Inventori | `UI > KartuToko` |
| `ikon_toko.png` | Ikon tombol Toko di HUD atas | `UI > IkonToko` |
| `ikon_koin.png` | Ikon Koin emas di HUD & Toko | `UI > IkonKoin` |

## 2. `texture/chest/` (Model 3D Peti Gacha)
| File | Kegunaan | Slot `AsetSkill` |
|---|---|---|
| `chest_body_kosmik.png` | Tekstur badan peti 3D (`BodyPeti`) | `Gacha > TexturePeti` |
| `chest_lid_kosmik.png` | Tekstur tutup atas peti 3D (`TutupPeti`) | `Gacha > TextureTutupPeti` |
| `chest_trim_emas.png` | Tekstur lis/trim emas peti 3D | `Gacha > TextureTrimPeti` |

## 3. `texture/aura/` (Effect Aura Besar & Partikel)
| File | Kegunaan | Slot `AsetSkill` |
|---|---|---|
| `aura_naga_besar.png` | **Effect Besar Aura Naga** (naga emas melingkar di belakang/sekeliling karakter) | `Gacha > AuraNaga` |
| `aura_blackhole_vortex.png` | Pusaran lubang hitam kosmik | `Gacha > PartikelBlackHole` |
| `aura_partikel_kosmik.png` | Partikel energi umum semua aura | `Gacha > PartikelAura` |
| `aura_api_flame.png` | Partikel lidah api untuk `Aura Api` | `Gacha > AuraApi` |
| `aura_listrik_bolt.png` | Partikel kilat untuk `Aura Listrik` | `Gacha > AuraListrik` |
| `aura_es_crystal.png` | Partikel kristal es untuk `Aura Es` | `Gacha > AuraEs` |
| `aura_galaksi_nebula.png` | Partikel bintang untuk `Aura Galaksi` | `Gacha > AuraGalaksi` |

## 4. `texture/skill/` (Tekstur Skill VFX & Ikon Skill)
| File | Kegunaan | Slot `AsetSkill` |
|---|---|---|
| `skill_vfx_impact.png` | Efek ledakan / hantaman energi skill | `VFXUmum > Hantaman` |
| `skill_vfx_slash_4x4.png` | Flipbook 4x4 tebasan skill (Pedang/Katana/Sabit) | `Skill > Skill ... > Tekstur` |
| `skill_vfx_circle_rune.png` | Lingkaran sihir / pusaran skill | `VFXUmum > Swirl` |
| `skill_vfx_meteor_fire.png` | Efek api / meteor / debu ledakan | `VFXUmum > Debu` |
| `ikon_skill_api.png` | Ikon skill elemen Api / Meteor | `Skill > Skill ... > Ikon` |
| `ikon_skill_es.png` | Ikon skill elemen Es | `Skill > Skill ... > Ikon` |
| `ikon_skill_petir.png` | Ikon skill elemen Petir / Kilat | `Skill > Skill ... > Ikon` |
| `ikon_skill_tebasan.png` | Ikon skill Tebasan / Pedang | `Skill > Skill ... > Ikon` |
| `ikon_skill_tinju.png` | Ikon skill Tinju / Bantingan | `Skill > Skill ... > Ikon` |
| `ikon_skill_sihir.png` | Ikon skill Lubang Hitam / Rantai / Sihir | `Skill > Skill ... > Ikon` |

## 5. `texture/ulti/` (Animasi ULTI Bertexture & Cut-In)
| File | Kegunaan | Slot `AsetSkill` |
|---|---|---|
| `ulti_cutin_banner.png` | Banner animasi Cut-In saat mengeluarkan ULTI | `Ulti > CutInBanner` |
| `ulti_beam_core.png` | Tekstur sinar energi ULTI (`Meriam Power` dll.) | `Ulti > BeamCore` |
| `ulti_ledakan_4x4.png` | Flipbook 4x4 ledakan besar ULTI | `Ulti > LedakanUlti` |
| `ulti_tebasan_galaksi.png` | Tekstur tebasan galaksi ULTI (`Tebasan Galaksi`) | `Ulti > TebasanGalaksi` |
| `ulti_rantai_iblis.png` | Tekstur rantai ungu ULTI (`Penjara Rantai Iblis`) | `Ulti > RantaiIblis` |

## 6. `texture/leaderboard/` (Papan Peringkat / Papan Juara)
| File | Kegunaan | Slot `AsetSkill` |
|---|---|---|
| `papan_juara_header.png` | Banner header Papan Juara & Podium Peringkat | `Papan > HeaderPapanJuara` |
| `papan_juara_bg.png` | Latar belakang papan skor Papan Juara | `Papan > LatarPapanJuara` |
| `medali_rank_1.png` | Lencana Juara #1 (Emas) | `Papan > Medali1` |
| `medali_rank_2.png` | Lencana Juara #2 (Perak) | `Papan > Medali2` |
| `medali_rank_3.png` | Lencana Juara #3 (Perunggu) | `Papan > Medali3` |

## 7. `texture/donate/` (Podium & UI Donasi)
| File | Kegunaan | Slot `AsetSkill` |
|---|---|---|
| `papan_donate_banner.png` | Banner header & latar modal Donasi Robux | `Donasi > BannerDonasi` |
| `ikon_robux_gem.png` | Ikon permata tier Donasi Robux | `Donasi > IkonGemRobux` |

## 8. `texture/ui/` (Undang Teman & UI Umum)
| File | Kegunaan | Slot `AsetSkill` |
|---|---|---|
| `ikon_undang_teman.png` | Ikon tombol `👥 UNDANG` di HUD atas | `UI > IkonUndang` |
| `panel_undang_teman.png` | Banner utama modal Undang Teman | `UI > LatarUndang` |
| `ikon_inventori.png` | Ikon tombol `🎒 INVENTORI` | `UI > IkonInventori` |
| `ikon_gacha.png` | Ikon tombol `🎲 GACHA` | `UI > IkonGacha` |
| `tombol_adu_kekuatan.png` | Latar tombol `ADU KEKUATAN!` | `UI > TombolAdu` |
| `logo_game.png` | Logo emblem game saat intro | `UI > LogoGame` |
