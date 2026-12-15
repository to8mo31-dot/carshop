/* ============================================================================
   p16 パッチ：
     1. 看板に被っていた常時「西/東/北へ拡張」ピンを廃止し、
        マップ上の空き地・雑木林・既存建物を直接タップすると発光選択＆物件詳細ドロワーを表示
     2. 空き地（砂利更地＋白杭＆ロープ＋売地札）・雑木林（濃い森と木々）・
        既存建物（古民家・古店舗・町工場倉庫・アパート・商業ビル）の見た目と配置を刷新し、
        初期状態から少し見渡すだけで「空き地 → 雑木林 → 既存建物買取」の流れが一目で分かるように
     3. 遠くの未隣接マスでもタップで不動産買取費・撤去費・改築転用内容を確認可能に
     4. ゲーム開始時に、最初の「店舗兼作業ガレージ」の建物イメージを5種類から選べる機能を実装
        （後から店舗メニューでいつでも外観イメージを変更可能）
   ・HTML パッチ適用スタジオ（.js / .json 対応版）の STEP 2 に
     ファイル読み込み または 全文コピペ して適用してください。
   ・p15 適用済みHTML・既存セーブデータ（uct_save_v1）との互換性を完全に維持します。
   ============================================================================ */
(function () {
    /* ------------------------------------------------------------------------
       1. スタイル定義（タップ詳細ドロワー・選択ハイライト・初期店舗スタイル選択UI）
       ------------------------------------------------------------------------ */
    const p16Css = [
        "/* ===== p16：タップ式物件詳細ドロワー・建物デザイン選択UI ===== */",
        "#p15-land-pins .p15-forsale-pin:not(.is-reno) { display: none !important; }",
        "#p16-cell-drawer {",
        "  position: fixed; left: 50%; bottom: max(76px, calc(env(safe-area-inset-bottom, 0px) + 74px));",
        "  transform: translateX(-50%); z-index: 9920; width: min(94vw, 440px);",
        "  pointer-events: auto;",
        "}",
        "@keyframes p16DrawerIn { 0% { opacity: 0; transform: translate(-50%, 18px) scale(0.97); } 100% { opacity: 1; transform: translate(-50%, 0) scale(1); } }",
        "#p16-cell-drawer.is-open { animation: p16DrawerIn 0.2s cubic-bezier(0.2, 0.85, 0.25, 1) forwards; }",
        ".p16-drawer-card {",
        "  background: linear-gradient(180deg, #2b2723 0%, #1c1917 100%);",
        "  border: 2px solid #f59e0b; border-radius: 20px; padding: 12px 13px;",
        "  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.14);",
        "  color: #fafaf9;",
        "}",
        ".p16-drawer-card.is-vacant { border-color: #eab308; }",
        ".p16-drawer-card.is-woods { border-color: #22c55e; }",
        ".p16-drawer-card.is-building { border-color: #f43f5e; }",
        ".p16-drawer-card.is-pending { border-color: #f59e0b; }",
        ".p16-kind-pill {",
        "  display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 9999px;",
        "  font-size: 10px; font-weight: 900; letter-spacing: 0.04em;",
        "}",
        ".p16-kind-pill.is-vacant { background: rgba(234, 179, 8, 0.2); color: #fef08a; border: 1px solid rgba(234, 179, 8, 0.55); }",
        ".p16-kind-pill.is-woods { background: rgba(34, 197, 94, 0.2); color: #bbf7d0; border: 1px solid rgba(34, 197, 94, 0.55); }",
        ".p16-kind-pill.is-building { background: rgba(244, 63, 94, 0.2); color: #fecdd3; border: 1px solid rgba(244, 63, 94, 0.55); }",
        ".p16-kind-pill.is-pending { background: rgba(245, 158, 11, 0.25); color: #fde68a; border: 1px solid #f59e0b; }",
        ".p16-cost-grid {",
        "  background: #141210; border: 1px solid #3f3a36; border-radius: 12px;",
        "  padding: 7px 10px; margin: 7px 0 9px; font-size: 11px;",
        "}",
        ".p16-cost-line { display: flex; justify-content: space-between; align-items: center; padding: 2px 0; gap: 8px; }",
        ".p16-cost-line.is-sum { border-top: 1px solid #44403c; margin-top: 4px; padding-top: 5px; font-weight: 900; color: #fde68a; }",

        "/* 初期店舗イメージ選択モーダル */",
        ".p16-style-preview {",
        "  border-radius: 18px; padding: 12px 10px 8px; margin-bottom: 10px; text-align: center;",
        "  background: radial-gradient(circle at 50% 35%, rgba(251, 191, 36, 0.16), #151814 72%);",
        "  border: 1.5px solid #57534e;",
        "}",
        ".p16-style-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; margin-bottom: 11px; }",
        ".p16-style-opt {",
        "  padding: 7px 8px; border-radius: 14px; background: #141210; border: 1.5px solid #44403c;",
        "  text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 3px;",
        "  transition: border-color 0.14s ease, transform 0.08s ease, background 0.14s ease;",
        "}",
        ".p16-style-opt:active { transform: scale(0.97); }",
        ".p16-style-opt.is-picked {",
        "  border-color: #fbbf24; background: rgba(245, 158, 11, 0.14);",
        "  box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.38);",
        "}",
        ".p16-style-thumb { width: 100%; height: 64px; display: flex; align-items: center; justify-content: center; }",
        "@keyframes p16SelPulse { 0%, 100% { stroke-opacity: 1; } 50% { stroke-opacity: 0.45; } }",
        ".p16-sel-outline { animation: p16SelPulse 1.2s ease-in-out infinite; }",
        "@media (prefers-reduced-motion: reduce) { .p16-sel-outline, #p16-cell-drawer.is-open { animation: none !important; } }"
    ].join("\n");

    /* ------------------------------------------------------------------------
       2. 本体スクリプト（p16Bootstrap）
       ------------------------------------------------------------------------ */
    function p16Bootstrap() {
        if (window._p16Installed) return;
        window._p16Installed = true;

        function p16Esc(s) {
            return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
                return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
            });
        }

        /* ====================================================================
           A. 座標・30×30マスター仕様＆不動産データ（空き地・雑木林・既存建物）
           ==================================================================== */
        function p16RoadGy() {
            if (typeof V16_SIDEWALK_GY === "number" && V16_SIDEWALK_GY >= 6) return Math.round(V16_SIDEWALK_GY);
            return 12;
        }

        function p16WorldSpec() {
            const roadGy = p16RoadGy();
            const maxSpan = 30;
            const coreX0 = roadGy >= 10 ? 3 : 0;
            const coreX1 = coreX0 + 5;         // 8
            const coreY0 = roadGy - 6;         // 6
            const coreY1 = roadGy - 1;         // 11
            const minGx = coreX0 - 12;         // -9
            const maxGx = minGx + maxSpan - 1; // 20
            const maxGy = coreY1;              // 11
            const minGy = maxGy - maxSpan + 1; // -18
            return {
                roadGy: roadGy, maxSpan: maxSpan, maxCells: maxSpan * maxSpan,
                coreX0: coreX0, coreX1: coreX1, coreY0: coreY0, coreY1: coreY1,
                minGx: minGx, maxGx: maxGx, minGy: minGy, maxGy: maxGy
            };
        }

        function p16Key(gx, gy) { return Math.floor(gx) + "," + Math.floor(gy); }
        function p16ParseKey(k) {
            const p = String(k).split(",");
            return { gx: parseInt(p[0], 10), gy: parseInt(p[1], 10) };
        }
        function p16Hash2(gx, gy) {
            let h = (gx * 374761393 + gy * 668265263) ^ 0x5bf03635;
            h = Math.imul(h ^ (h >>> 13), 1274126177);
            return (h ^ (h >>> 16)) >>> 0;
        }

        function p16ScreenToIso(wx, wy) {
            if (typeof isoToScreen !== "function") return { gx: 0, gy: 0 };
            const p0 = isoToScreen(0, 0);
            const px = isoToScreen(1, 0);
            const py = isoToScreen(0, 1);
            const ax = px.x - p0.x, ay = px.y - p0.y;
            const bx = py.x - p0.x, by = py.y - p0.y;
            const det = ax * by - ay * bx;
            if (Math.abs(det) < 1e-6) return { gx: 0, gy: 0 };
            const dx = wx - p0.x, dy = wy - p0.y;
            return { gx: (dx * by - dy * bx) / det, gy: (ax * dy - ay * dx) / det };
        }

        /* 既存建物の種別（不動産買取＋解体撤去／改築転用） */
        const P16_BLD_TYPES = {
            house: {
                id: "house", name: "古民家・木造住宅", shortName: "古民家", icon: "🏠",
                buyBase: 360000, demoCost: 170000, renoCost: 230000,
                renoTileType: "parking", renoName: "舗装済み来客駐車場へ改築",
                renoDesc: "敷地とアプローチを活かして、すぐ使える来客用駐車場へ転用します。",
                beauty: 3, rep: 1,
                roofCol: "#9a4630", roofDark: "#612a1c", wallL: "#f4efe6", wallR: "#d7cfc2"
            },
            shop: {
                id: "shop", name: "ロードサイド古店舗", shortName: "古店舗", icon: "🏪",
                buyBase: 460000, demoCost: 210000, renoCost: 290000,
                renoTileType: "display", renoName: "屋根付き展示ブースへ改築",
                renoDesc: "店舗の土間と看板枠を活かして、美観ボーナス付きの車両展示ブースへ改築します。",
                beauty: 4, rep: 2,
                roofCol: "#365688", roofDark: "#1f3557", wallL: "#f6f2e9", wallR: "#dad1c2"
            },
            warehouse: {
                id: "warehouse", name: "町工場・シャッター倉庫", shortName: "古倉庫", icon: "🏭",
                buyBase: 540000, demoCost: 250000, renoCost: 360000,
                renoTileType: "garage", renoName: "サービスガレージ棟へ改築（超お得！）",
                renoDesc: "既存の鉄骨倉庫をそのまま整備ガレージ棟へリノベ！（新築¥380万より大幅にお得）",
                beauty: 6, rep: 2,
                roofCol: "#525e6d", roofDark: "#313944", wallL: "#cbd5e1", wallR: "#94a3b8"
            },
            apart: {
                id: "apart", name: "古アパート・集合住宅", shortName: "古アパート", icon: "🏘️",
                buyBase: 700000, demoCost: 330000, renoCost: 410000,
                renoTileType: "wash_bay", renoName: "立体洗車・磨き場へ改築（お得！）",
                renoDesc: "給排水設備を活かして屋根付き洗車・磨き場へ転用！（新築¥180万よりお得）",
                beauty: 6, rep: 3,
                roofCol: "#855b40", roofDark: "#523726", wallL: "#efe6d5", wallR: "#d1c4ad"
            },
            office_bld: {
                id: "office_bld", name: "商業ビル・大型物件", shortName: "商業ビル", icon: "🏢",
                buyBase: 960000, demoCost: 450000, renoCost: 560000,
                renoTileType: "garage", renoName: "大型認証ガレージ棟へ改築（名声+4）",
                renoDesc: "頑丈な鉄筋構造を活かし、高級整備ガレージ棟へ大規模リノベーションします。",
                beauty: 8, rep: 4,
                roofCol: "#334155", roofDark: "#1e293b", wallL: "#e2e8f0", wallR: "#94a3b8"
            }
        };

        /* 座標ごとの地形・不動産データ（初期位置から見渡して空き地・雑木林・既存建物すべてが確認できる配置） */
        function p16CellInfo(gx, gy) {
            const sp = p16WorldSpec();
            const fx = Math.floor(gx);
            const fy = Math.floor(gy);
            const inBounds = fx >= sp.minGx && fx <= sp.maxGx && fy >= sp.minGy && fy <= sp.maxGy;
            const dx = fx < sp.coreX0 ? (sp.coreX0 - fx) : (fx > sp.coreX1 ? (fx - sp.coreX1) : 0);
            const dy = fy < sp.coreY0 ? (sp.coreY0 - fy) : (fy > sp.coreY1 ? (fy - sp.coreY1) : 0);
            const ring = Math.max(dx, dy);
            const isRoadside = fy >= sp.coreY1 - 2; // 道路沿い3列
            const h = p16Hash2(fx, fy);

            if (ring === 0) {
                return {
                    gx: fx, gy: fy, inBounds: true, ring: 0, kind: "core",
                    label: "初期敷地", shortLabel: "初期敷地", icon: "🏪",
                    landCost: 0, clearCost: 0, totalBuyCost: 0, demoCost: 0, renoCost: 0, beauty: 0, rep: 0
                };
            }

            // ring 1: すぐ隣は分かりやすい「更地の空き地」
            // ring 2: ロードサイドに少し古店舗/古民家が現れつつ、空き地と雑木林へ移り変わる
            // ring 3〜5: 雑木林＋点在する既存建物（古民家・倉庫・古店舗）
            // ring 6〜: 本格的な既存建物エリア（不動産買取＋解体/改築が必要）
            let kind = "vacant";
            if (ring === 1) {
                kind = "vacant";
            } else if (ring === 2) {
                if (isRoadside && (h % 4 === 0)) kind = "building";
                else if (h % 5 === 0) kind = "vacant";
                else kind = "woods";
            } else if (ring <= 4) {
                if (isRoadside && (h % 3 !== 0)) kind = "building";
                else if (h % 4 === 0) kind = "building";
                else if (h % 7 === 0) kind = "vacant";
                else kind = "woods";
            } else if (ring <= 7) {
                kind = (h % 10 < 6) ? "building" : "woods";
            } else {
                // 外周・最終拡張エリア（ring >= 8）：ほぼ既存建物が並ぶ市街地
                kind = (h % 12 === 0) ? "woods" : "building";
            }

            const roadMult = isRoadside ? 1.16 : 1.0;

            if (kind === "vacant") {
                const landCost = Math.round(((130000 + ring * 20000) * roadMult) / 10000) * 10000;
                const clearCost = 30000;
                return {
                    gx: fx, gy: fy, inBounds: inBounds, ring: ring, kind: "vacant",
                    isRoadside: isRoadside,
                    label: isRoadside ? "ロードサイド空き地（更地）" : "更地の空き地（売地）",
                    shortLabel: "空き地", icon: "🪧",
                    landCost: landCost, clearCost: clearCost, clearLabel: "簡易整地費",
                    totalBuyCost: landCost + clearCost, demoCost: 0, renoCost: 0,
                    beauty: 1, rep: 0,
                    desc: "ロープで囲われた更地の空き地です。土地代と簡易整地費だけですぐに展示場へ編入できます。"
                };
            }

            if (kind === "woods") {
                const landCost = Math.round(((160000 + ring * 22000) * roadMult) / 10000) * 10000;
                const clearCost = Math.round((110000 + Math.min(90000, ring * 10000)) / 10000) * 10000;
                return {
                    gx: fx, gy: fy, inBounds: inBounds, ring: ring, kind: "woods",
                    isRoadside: isRoadside,
                    label: "雑木林・茂みエリア", shortLabel: "雑木林", icon: "🌲",
                    landCost: landCost, clearCost: clearCost, clearLabel: "伐採・抜根整地費",
                    totalBuyCost: landCost + clearCost, demoCost: 0, renoCost: 0,
                    beauty: 2, rep: 0,
                    desc: "木々が生い茂る未整備の雑木林です。土地買収に加え、木の伐採・抜根の整地費用がかかります。"
                };
            }

            let bldKey = "house";
            if (ring >= 10) {
                bldKey = ["office_bld", "apart", "warehouse", "shop", "office_bld"][h % 5];
            } else if (isRoadside) {
                bldKey = ["shop", "warehouse", "house", "apart"][h % 4];
            } else if (ring <= 4) {
                bldKey = ["house", "warehouse", "shop"][h % 3];
            } else {
                bldKey = ["house", "warehouse", "apart", "shop"][h % 4];
            }
            const bld = P16_BLD_TYPES[bldKey] || P16_BLD_TYPES.house;
            const ringAdd = Math.max(0, ring - 4) * 18000;
            const buyCost = Math.round(((bld.buyBase + ringAdd) * roadMult) / 10000) * 10000;

            return {
                gx: fx, gy: fy, inBounds: inBounds, ring: ring, kind: "building",
                isRoadside: isRoadside, bldType: bld.id, bld: bld,
                label: bld.name + "（既存建物）", shortLabel: bld.shortName, icon: bld.icon,
                landCost: buyCost, clearCost: 0, clearLabel: "不動産買取費",
                totalBuyCost: buyCost, demoCost: bld.demoCost, renoCost: bld.renoCost,
                beauty: bld.beauty, rep: bld.rep,
                desc: "既に「" + bld.name + "」が建っている不動産物件です。買収後に「解体・撤去（更地化）」または「改築（" + bld.renoName + "）」が必要です。"
            };
        }
        window.p16CellInfo = p16CellInfo;

        /* ====================================================================
           B. 状態管理（p15データと完全共有 ＋ 初期店舗イメージ保存）
           ==================================================================== */
        function p16EnsureState() {
            if (!gameState) return null;
            if (typeof window.p15EnsureState === "function") {
                window.p15EnsureState();
            } else if (!gameState.p15 || !gameState.p15.owned) {
                const sp = p16WorldSpec();
                const owned = {};
                for (let x = sp.coreX0; x <= sp.coreX1; x++) {
                    for (let y = sp.coreY0; y <= sp.coreY1; y++) owned[p16Key(x, y)] = 1;
                }
                gameState.p15 = { owned: owned, buildings: {}, combinedShop: true, starterApplied: true };
            }
            if (!gameState.p16 || typeof gameState.p16 !== "object") {
                gameState.p16 = {
                    shopStyle: null, // 未選択ならスタート時に選択モーダルを出す
                    styleChosen: false
                };
            }
            return { p15: gameState.p15, p16: gameState.p16 };
        }

        function p16OwnedBounds() {
            const st = p16EnsureState();
            const sp = p16WorldSpec();
            let minX = sp.coreX0, maxX = sp.coreX1 + 1, minY = sp.coreY0, maxY = sp.coreY1 + 1;
            if (st && st.p15 && st.p15.owned) {
                const keys = Object.keys(st.p15.owned);
                if (keys.length > 0) {
                    minX = 999; maxX = -999; minY = 999; maxY = -999;
                    keys.forEach(function (k) {
                        const pt = p16ParseKey(k);
                        minX = Math.min(minX, pt.gx); maxX = Math.max(maxX, pt.gx + 1);
                        minY = Math.min(minY, pt.gy); maxY = Math.max(maxY, pt.gy + 1);
                    });
                }
            }
            return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
        }

        function p16IsAdjacent(gx, gy, ownedMap) {
            const sp = p16WorldSpec();
            if (gx < sp.minGx || gx > sp.maxGx || gy < sp.minGy || gy > sp.maxGy) return false;
            if (ownedMap[p16Key(gx, gy)]) return false;
            return !!(
                ownedMap[p16Key(gx - 1, gy)] ||
                ownedMap[p16Key(gx + 1, gy)] ||
                ownedMap[p16Key(gx, gy - 1)] ||
                ownedMap[p16Key(gx, gy + 1)]
            );
        }

        function p16EnsureTile(gx, gy) {
            if (!gameState || !Array.isArray(gameState.tiles)) return null;
            const fx = Math.floor(gx), fy = Math.floor(gy);
            let t = gameState.tiles.find(function (x) {
                return x && Math.floor(Number(x.gx) + 0.01) === fx && Math.floor(Number(x.gy) + 0.01) === fy;
            });
            if (t) {
                if (Array.isArray(gameState.ownedParcels) && t.parcel && !gameState.ownedParcels.includes(t.parcel)) {
                    t.parcel = "base";
                }
                return t;
            }
            const maxId = gameState.tiles.reduce(function (m, x) { return Math.max(m, (x && typeof x.id === "number") ? x.id : 0); }, 200);
            t = { id: maxId + 1, parcel: "base", gx: fx, gy: fy, type: "empty" };
            gameState.tiles.push(t);
            return t;
        }

        /* ====================================================================
           C. 初期「店舗兼作業ガレージ」の5種類の建物デザイン＆選択システム
           ==================================================================== */
        const P16_SHOP_STYLES = [
            {
                id: "roadside",
                name: "街角ロードサイド型",
                tag: "王道・親しみやすい",
                desc: "清潔なクリーム外壁・ネイビー屋根・赤い庇が目印の王道中古車ショップ＆ガレージ。",
                roofHi: "#526b8a", roofLo: "#31445c", roofTrim: "#253447",
                wallL1: "#f5f0e6", wallL2: "#dfd7c8", wallR1: "#d7dfe8", wallR2: "#b7c4d3",
                awning: "#b91c1c", awningStripe: "#fef2f2",
                signBg: "#1c1917", signBorder: "#f59e0b", signText: "#fde68a",
                liftCol: "#f59e0b", extra: "roadside"
            },
            {
                id: "american",
                name: "アメリカン・ガレージ型",
                tag: "無骨・カスタム専門風",
                desc: "ダークスチール外壁・赤レンガ腰壁・チェッカー＆黄色警告ラインが映える本格ガレージ。",
                roofHi: "#3f4752", roofLo: "#1f242b", roofTrim: "#12151a",
                wallL1: "#646c75", wallL2: "#474e57", wallR1: "#505761", wallR2: "#373c44",
                awning: "#d97706", awningStripe: "#1c1917",
                signBg: "#18181b", signBorder: "#ef4444", signText: "#fef08a",
                liftCol: "#ef4444", extra: "american"
            },
            {
                id: "woodcafe",
                name: "ウッド＆レンガ工房型",
                tag: "温もり・カフェ風",
                desc: "レンガ＆木目外壁と深緑の屋根、鉢植えグリーンでお客さんが入りやすい隠れ家ガレージ。",
                roofHi: "#3c6e47", roofLo: "#22452a", roofTrim: "#19331f",
                wallL1: "#d89c6a", wallL2: "#b37342", wallR1: "#c48454", wallR2: "#9c6236",
                awning: "#166534", awningStripe: "#fef9c3",
                signBg: "#2e1f14", signBorder: "#eab308", signText: "#fef3c7",
                liftCol: "#eab308", extra: "woodcafe"
            },
            {
                id: "modern",
                name: "モダンガラス・ブティック型",
                tag: "都会派・スタイリッシュ",
                desc: "純白×チャコール外壁・大型ガラス＆シアンLEDラインでスポーツカーが映える都会派拠点。",
                roofHi: "#cbd5e1", roofLo: "#64748b", roofTrim: "#334155",
                wallL1: "#f8fafc", wallL2: "#e2e8f0", wallR1: "#334155", wallR2: "#1e293b",
                awning: "#0f172a", awningStripe: "#38bdf8",
                signBg: "#0f172a", signBorder: "#38bdf8", signText: "#e0f2fe",
                liftCol: "#38bdf8", extra: "modern"
            },
            {
                id: "wamachi",
                name: "和モダン町工場ベース型",
                tag: "職人・蔵風スタイル",
                desc: "漆喰白壁×黒焼き杉腰壁・瓦調屋根・藍色の暖簾と提灯が粋な地元密着の職人ガレージ。",
                roofHi: "#3a3f47", roofLo: "#1e2228", roofTrim: "#14161a",
                wallL1: "#faf7f0", wallL2: "#e6dfd2", wallR1: "#423e3a", wallR2: "#292624",
                awning: "#1e3a8a", awningStripe: "#e2e8f0",
                signBg: "#1c1917", signBorder: "#d97706", signText: "#fef9c3",
                liftCol: "#f59e0b", extra: "wamachi"
            }
        ];

        function p16GetShopStyle(styleId) {
            const st = p16EnsureState();
            const id = styleId || (st && st.p16 && st.p16.shopStyle) || "roadside";
            return P16_SHOP_STYLES.find(function (x) { return x.id === id; }) || P16_SHOP_STYLES[0];
        }

        function p16BuildStyledGarageSVG(styleId, uidSuffix) {
            const s = p16GetShopStyle(styleId);
            const uid = "p16g_" + (uidSuffix || s.id);
            const shopTitle = (typeof ucpShopName === "function" ? ucpShopName() : "まちかどガレージ").slice(0, 10);
            const svcCount = (gameState && Array.isArray(gameState.serviceRequests)) ? gameState.serviceRequests.length : 0;

            let styleExtra = "";
            if (s.extra === "american") {
                // 赤レンガ腰壁＋チェッカー帯
                styleExtra =
                    '<polygon points="32,87 120,131 120,143 32,99" fill="#8c3424" opacity="0.9"/>' +
                    '<line x1="34" y1="88" x2="118" y2="130" stroke="#facc15" stroke-width="2" stroke-dasharray="5,5"/>';
            } else if (s.extra === "woodcafe") {
                // 軒先の鉢植えグリーン＋木目ライン
                styleExtra =
                    '<circle cx="40" cy="108" r="6" fill="#22c55e" stroke="#14532d" stroke-width="1"/>' +
                    '<circle cx="48" cy="113" r="5" fill="#4ade80" stroke="#14532d" stroke-width="0.9"/>' +
                    '<line x1="34" y1="78" x2="118" y2="120" stroke="#7c4722" stroke-width="0.9" opacity="0.55"/>';
            } else if (s.extra === "modern") {
                // 屋根稜線のシアンLEDライン
                styleExtra =
                    '<polygon points="24,60 120,108 216,60 120,12" fill="none" stroke="#38bdf8" stroke-width="2" opacity="0.88"/>' +
                    '<line x1="40" y1="76" x2="114" y2="113" stroke="#7dd3fc" stroke-width="2" opacity="0.8"/>';
            } else if (s.extra === "wamachi") {
                // 黒焼き杉腰壁＋藍色暖簾＋赤提灯
                styleExtra =
                    '<polygon points="32,86 120,130 120,143 32,99" fill="#292524" opacity="0.92"/>' +
                    '<polygon points="92,103 112,113 112,124 92,114" fill="#1e3a8a" stroke="#e2e8f0" stroke-width="0.7"/>' +
                    '<ellipse cx="87" cy="106" rx="3.4" ry="5" fill="#dc2626" stroke="#7f1d1d" stroke-width="0.8"/>';
            }

            return [
                '<svg viewBox="0 0 240 170" class="w-full overflow-visible">',
                '  <defs>',
                '    <filter id="' + uid + '_sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>',
                '    <linearGradient id="srRoofGrad" x1="0%" y1="0%" x2="100%" y2="100%">',
                '      <stop offset="0%" stop-color="' + s.roofHi + '"/><stop offset="100%" stop-color="' + s.roofLo + '"/>',
                '    </linearGradient>',
                '    <linearGradient id="' + uid + '_rf" x1="0%" y1="0%" x2="100%" y2="100%">',
                '      <stop offset="0%" stop-color="' + s.roofHi + '"/><stop offset="100%" stop-color="' + s.roofLo + '"/>',
                '    </linearGradient>',
                '    <linearGradient id="' + uid + '_wl" x1="0%" y1="0%" x2="0%" y2="100%">',
                '      <stop offset="0%" stop-color="' + s.wallL1 + '"/><stop offset="100%" stop-color="' + s.wallL2 + '"/>',
                '    </linearGradient>',
                '    <linearGradient id="' + uid + '_wr" x1="0%" y1="0%" x2="0%" y2="100%">',
                '      <stop offset="0%" stop-color="' + s.wallR1 + '"/><stop offset="100%" stop-color="' + s.wallR2 + '"/>',
                '    </linearGradient>',
                '    <linearGradient id="' + uid + '_gl" x1="0%" y1="0%" x2="100%" y2="100%">',
                '      <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.92"/>',
                '      <stop offset="55%" stop-color="#60a5fa" stop-opacity="0.6"/>',
                '      <stop offset="100%" stop-color="#1e3a5f" stop-opacity="0.88"/>',
                '    </linearGradient>',
                '  </defs>',
                '  <ellipse cx="120" cy="122" rx="106" ry="43" fill="#141210" opacity="0.38" filter="url(#' + uid + '_sh)"/>',
                '  <polygon points="22,100 120,149 218,100 120,51" fill="#cbc5bc" stroke="#78716c" stroke-width="1.2"/>',
                '  <line x1="130" y1="138" x2="198" y2="104" stroke="#facc15" stroke-width="3.2" stroke-dasharray="6,4"/>',
                '  <line x1="130" y1="138" x2="198" y2="104" stroke="#1c1917" stroke-width="3.2" stroke-dasharray="4,6" stroke-dashoffset="4"/>',
                '  <polygon points="32,64 120,108 120,143 32,99" fill="url(#' + uid + '_wl)" stroke="#57534e" stroke-width="1.2"/>',
                '  <polygon points="120,108 208,64 208,99 120,143" fill="url(#' + uid + '_wr)" stroke="#475569" stroke-width="1.2"/>',
                '  <!-- 店舗ウィンドウ・商談席・ドア・庇 -->',
                '  <polygon points="40,76 86,99 86,124 40,101" fill="url(#' + uid + '_gl)" stroke="#334155" stroke-width="1.2"/>',
                '  <polygon points="48,96 66,105 66,112 48,103" fill="#92400e" opacity="0.85"/>',
                '  <ellipse class="p15-night-warm" cx="64" cy="102" rx="20" ry="10" fill="#fde68a" opacity="0.55"/>',
                '  <polygon points="92,102 112,112 112,139 92,129" fill="#292524" stroke="#e7e5e4" stroke-width="1.1"/>',
                '  <polygon points="95,105 109,112 109,126 95,119" fill="url(#' + uid + '_gl)"/>',
                '  <polygon points="36,72 116,112 111,119 31,79" fill="' + s.awning + '" stroke="#1c1917" stroke-width="1"/>',
                '  <line x1="56" y1="82" x2="51" y2="89" stroke="' + s.awningStripe + '" stroke-width="2" opacity="0.78"/>',
                '  <line x1="76" y1="92" x2="71" y2="99" stroke="' + s.awningStripe + '" stroke-width="2" opacity="0.78"/>',
                '  <line x1="96" y1="102" x2="91" y2="109" stroke="' + s.awningStripe + '" stroke-width="2" opacity="0.78"/>',
                '  <!-- 一体型作業ガレージベイ -->',
                '  <polygon points="130,106 196,73 196,104 130,137" fill="#1f252d" stroke="#475569" stroke-width="1.3"/>',
                '  <polygon points="130,106 196,73 196,81 130,114" fill="#64748b" stroke="#334155" stroke-width="0.9"/>',
                '  <rect x="148" y="99" width="3.5" height="22" rx="1" fill="' + s.liftCol + '"/>',
                '  <rect x="174" y="86" width="3.5" height="22" rx="1" fill="' + s.liftCol + '"/>',
                '  <line x1="148" y1="108" x2="177" y2="94" stroke="' + s.liftCol + '" stroke-width="2.2"/>',
                '  <polygon points="182,98 192,93 192,102 182,107" fill="#dc2626" stroke="#7f1d1d" stroke-width="0.8"/>',
                '  <line x1="140" y1="106" x2="186" y2="83" stroke="#e0f2fe" stroke-width="2" opacity="0.9"/>',
                '  <ellipse class="p15-night-cool" cx="163" cy="108" rx="22" ry="10" fill="#bae6fd" opacity="0.48"/>',
                styleExtra,
                '  <!-- 屋根 -->',
                '  <polygon points="24,60 120,108 216,60 216,67 120,115 24,67" fill="' + s.roofTrim + '" stroke="#1e293b" stroke-width="1.1"/>',
                '  <polygon points="24,60 120,12 216,60 120,108" fill="url(#' + (uidSuffix ? (uid + '_rf') : 'srRoofGrad') + ')" stroke="' + s.roofTrim + '" stroke-width="1.3"/>',
                '  <line x1="48" y1="48" x2="144" y2="96" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>',
                '  <line x1="72" y1="36" x2="168" y2="84" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>',
                '  <line x1="96" y1="24" x2="192" y2="72" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>',
                '  <!-- 看板プレート -->',
                '  <rect x="44" y="24" width="152" height="27" rx="7" fill="' + s.signBg + '" stroke="' + s.signBorder + '" stroke-width="1.6"/>',
                '  <text x="120" y="36" text-anchor="middle" font-size="9.5" font-weight="900" fill="' + s.signText + '">' + p16Esc(shopTitle) + '</text>',
                '  <text x="120" y="46.5" text-anchor="middle" font-size="7.5" font-weight="800" fill="#d6d3d1">中古車販売・作業ガレージ</text>',
                (!uidSuffix && svcCount > 0)
                    ? '<g transform="translate(178, 56)"><rect x="-26" y="-11" width="52" height="18" rx="9" fill="#ef4444" stroke="#fef08a" stroke-width="1.4"/><text x="0" y="1" text-anchor="middle" font-size="8.5" font-weight="900" fill="#fef9c3">🔧 依頼' + svcCount + '件</text></g>'
                    : '',
                '  <g transform="translate(46, 118)"><polygon points="-6,0 -1,-11 6,-8 1,3" fill="#fef08a" stroke="#a16207" stroke-width="1"/><line x1="-2" y1="-6" x2="3" y2="-4" stroke="#b91c1c" stroke-width="1.4"/></g>',
                '  <g transform="translate(202, 100)"><ellipse cx="0" cy="2" rx="6.5" ry="3.2" fill="#27272a" stroke="#09090b" stroke-width="0.9"/><ellipse cx="0" cy="-2" rx="6.5" ry="3.2" fill="#3f3f46" stroke="#09090b" stroke-width="0.9"/></g>',
                '</svg>'
            ].join("");
        }

        function p16SyncStyledGarageDOM() {
            const st = p16EnsureState();
            const layer = document.getElementById("buildings-layer");
            if (!st || !st.p15.combinedShop || !layer) return;
            const srEl = document.getElementById("showroom-bld") || layer.firstElementChild;
            if (!srEl) return;
            const oldSvg = srEl.querySelector("svg");
            if (oldSvg) {
                const holder = document.createElement("div");
                holder.innerHTML = p16BuildStyledGarageSVG(st.p16.shopStyle, null);
                const newSvg = holder.firstElementChild;
                if (newSvg) oldSvg.replaceWith(newSvg);
            }
        }

        /* 初期店舗イメージ選択モーダル */
        let _p16PickedStyle = "roadside";
        let _p16PickerIsFirst = false;

        window.p16OpenShopStylePicker = function (isFirstLaunch) {
            const st = p16EnsureState();
            _p16PickerIsFirst = !!isFirstLaunch;
            _p16PickedStyle = (st && st.p16 && st.p16.shopStyle) || "roadside";
            if (typeof playSound === "function") playSound("pop");
            p16RenderShopStylePickerModal(true);
        };

        window.p16SelectStyleDraft = function (id) {
            _p16PickedStyle = id;
            if (typeof playSound === "function") playSound("tap");
            p16RenderShopStylePickerModal(false);
        };

        window.p16ConfirmShopStyle = function () {
            const st = p16EnsureState();
            st.p16.shopStyle = _p16PickedStyle;
            st.p16.styleChosen = true;
            const chosen = p16GetShopStyle(_p16PickedStyle);
            if (typeof closeModal === "function") closeModal();
            if (typeof playSound === "function") playSound("fanfare");
            if (typeof renderBuildings === "function") renderBuildings();
            p16SyncStyledGarageDOM();
            if (typeof saveGame === "function") saveGame();
            if (typeof showToast === "function") {
                showToast("🏪 店舗デザインを「" + chosen.name + "」に決定しました！", "good");
            }
        };

        function p16RenderShopStylePickerModal(animate) {
            const cur = p16GetShopStyle(_p16PickedStyle);
            const gridHtml = P16_SHOP_STYLES.map(function (stObj) {
                const picked = stObj.id === _p16PickedStyle;
                return '<button type="button" onclick="p16SelectStyleDraft(\'' + stObj.id + '\')" class="p16-style-opt ' + (picked ? "is-picked" : "") + '">' +
                    '<div class="p16-style-thumb">' + p16BuildStyledGarageSVG(stObj.id, "th_" + stObj.id) + '</div>' +
                    '<div class="text-[11px] font-black leading-tight text-stone-100">' + p16Esc(stObj.name) + '</div>' +
                    '<div class="text-[9.5px] font-bold text-amber-300">' + p16Esc(stObj.tag) + '</div>' +
                '</button>';
            }).join("");

            const html =
                '<div class="flex items-center justify-between mb-2">' +
                    '<span class="price-tag-plate text-xs font-black px-2.5 py-0.5 rounded">🏪 お店の建物イメージを選ぶ</span>' +
                    (!_p16PickerIsFirst
                        ? '<button type="button" onclick="closeModal()" class="ui-btn ui-btn-ghost !min-h-[36px] !min-w-[36px] px-2">' + (typeof svgIcon === "function" ? svgIcon("x", 16) : "✕") + '</button>'
                        : '<span class="text-[10px] font-bold text-amber-300">無料・後から変更可</span>') +
                '</div>' +
                '<div class="p16-style-preview">' +
                    '<div class="w-48 h-32 mx-auto">' + p16BuildStyledGarageSVG(cur.id, "big_" + cur.id) + '</div>' +
                    '<div class="text-sm font-black text-amber-200 mt-1">' + p16Esc(cur.name) + '</div>' +
                    '<p class="text-[11px] mt-0.5 leading-relaxed" style="color:var(--text-secondary);">' + p16Esc(cur.desc) + '</p>' +
                '</div>' +
                '<div class="p16-style-grid">' + gridHtml + '</div>' +
                '<button type="button" onclick="p16ConfirmShopStyle()" class="ui-btn ui-btn-primary w-full text-sm">' +
                    (_p16PickerIsFirst ? "✨ この建物イメージで開店する！" : "✨ この建物イメージに変更する（無料）") +
                '</button>';

            if (typeof openModal === "function") openModal(html, !!animate);
        }

        function p16MaybePromptInitialStyle() {
            const st = p16EnsureState();
            if (!st || !st.p15.combinedShop || st.p16.styleChosen) return;
            // ゲーム画面がアクティブで、他モーダルが開いていなければ自動表示
            if (typeof gameStarted !== "undefined" && !gameStarted) return;
            const ov = document.getElementById("modal-overlay");
            if (ov && !ov.classList.contains("hidden")) return;
            window.p16OpenShopStylePicker(true);
        }

        /* ====================================================================
           D. 2.5Dマップ描画刷新（更地の空き地・雑木林・視界に入る既存建物・選択枠）
           ==================================================================== */
        let _p16FocusedKey = null; // マップ上でタップ選択中のセルキー

        function p16IsoPolyStr(pts) {
            return pts.map(function (pt) {
                const p = isoToScreen(pt[0], pt[1]);
                return p.x + "," + p.y;
            }).join(" ");
        }

        function p16DrawBuildingSVG(cx, cy, bld, isPurchased) {
            const hMap = { house: 22, shop: 24, warehouse: 27, apart: 35, office_bld: 48 };
            const h = hMap[bld.id] || 22;
            const w = 30, d = 15;
            const strokeA = isPurchased ? "#fbbf24" : "#292524";
            const strokeW = isPurchased ? "1.7" : "1.0";

            let extra = "";
            if (bld.id === "shop") {
                extra =
                    '<polygon points="' + (cx - w + 4) + ',' + (cy - 5) + ' ' + (cx - 2) + ',' + (cy + d - 6) + ' ' + (cx - 2) + ',' + (cy + d - 1) + ' ' + (cx - w + 4) + ',' + (cy) + '" fill="#b91c1c"/>' +
                    '<polygon points="' + (cx - w + 7) + ',' + (cy - 15) + ' ' + (cx - 6) + ',' + (cy + d - 16) + ' ' + (cx - 6) + ',' + (cy + d - 8) + ' ' + (cx - w + 7) + ',' + (cy - 7) + '" fill="#7dd3fc" stroke="#1e3a5f" stroke-width="0.6"/>' +
                    '<rect x="' + (cx - 14) + '" y="' + (cy - h - 10) + '" width="28" height="9" rx="2" fill="#1c1917" stroke="#f59e0b" stroke-width="0.8"/>' +
                    '<text x="' + cx + '" y="' + (cy - h - 3.5) + '" text-anchor="middle" font-size="5.5" font-weight="900" fill="#fde68a">SHOP</text>';
            } else if (bld.id === "warehouse") {
                extra =
                    '<polygon points="' + (cx + 4) + ',' + (cy + d - 17) + ' ' + (cx + w - 4) + ',' + (cy - 4) + ' ' + (cx + w - 4) + ',' + (cy + 2) + ' ' + (cx + 4) + ',' + (cy + d - 1) + '" fill="#334155" stroke="#1e293b" stroke-width="0.8"/>' +
                    '<line x1="' + (cx + 5) + '" y1="' + (cy + d - 12) + '" x2="' + (cx + w - 5) + '" y2="' + (cy - 1) + '" stroke="#94a3b8" stroke-width="0.8"/>' +
                    '<line x1="' + (cx + 5) + '" y1="' + (cy + d - 7) + '" x2="' + (cx + w - 5) + '" y2="' + (cy + 4) + '" stroke="#94a3b8" stroke-width="0.8"/>';
            } else if (bld.id === "apart" || bld.id === "office_bld") {
                const floors = bld.id === "office_bld" ? 3 : 2;
                for (let f = 0; f < floors; f++) {
                    const fy = cy - 8 - f * 11;
                    extra += '<polygon points="' + (cx - w + 6) + ',' + (fy - 2) + ' ' + (cx - 5) + ',' + (fy + 9) + ' ' + (cx - 5) + ',' + (fy + 13) + ' ' + (cx - w + 6) + ',' + (fy + 2) + '" fill="#bae6fd" opacity="0.82"/>' +
                        '<polygon points="' + (cx + 5) + ',' + (fy + 9) + ' ' + (cx + w - 6) + ',' + (fy - 2) + ' ' + (cx + w - 6) + ',' + (fy + 2) + ' ' + (cx + 5) + ',' + (fy + 13) + '" fill="#7dd3fc" opacity="0.75"/>';
                }
            } else {
                // 古民家：窓＆切妻屋根風ライン
                extra = '<polygon points="' + (cx - 19) + ',' + (cy - 11) + ' ' + (cx - 8) + ',' + (cy - 6) + ' ' + (cx - 8) + ',' + (cy + 1) + ' ' + (cx - 19) + ',' + (cy - 4) + '" fill="#fef08a" stroke="#78350f" stroke-width="0.6"/>' +
                    '<polygon points="' + (cx + 9) + ',' + (cy - 4) + ' ' + (cx + 18) + ',' + (cy - 9) + ' ' + (cx + 18) + ',' + (cy - 1) + ' ' + (cx + 9) + ',' + (cy + 4) + '" fill="#78350f" opacity="0.85"/>';
            }

            return '<g>' +
                '<ellipse cx="' + cx + '" cy="' + (cy + 7) + '" rx="32" ry="14" fill="#0c0a09" opacity="0.36"/>' +
                '<polygon points="' + (cx - w) + ',' + (cy - h) + ' ' + cx + ',' + (cy + d - h) + ' ' + cx + ',' + (cy + d) + ' ' + (cx - w) + ',' + cy + '" fill="' + bld.wallL + '" stroke="' + strokeA + '" stroke-width="' + strokeW + '"/>' +
                '<polygon points="' + cx + ',' + (cy + d - h) + ' ' + (cx + w) + ',' + (cy - h) + ' ' + (cx + w) + ',' + cy + ' ' + cx + ',' + (cy + d) + '" fill="' + bld.wallR + '" stroke="' + strokeA + '" stroke-width="' + strokeW + '"/>' +
                extra +
                '<polygon points="' + (cx - w - 2) + ',' + (cy - h) + ' ' + cx + ',' + (cy - d - h) + ' ' + (cx + w + 2) + ',' + (cy - h) + ' ' + cx + ',' + (cy + d - h) + '" fill="' + bld.roofCol + '" stroke="' + bld.roofDark + '" stroke-width="1.1"/>' +
                (isPurchased ? '<polygon points="' + (cx - w - 3) + ',' + (cy + 1) + ' ' + cx + ',' + (cy + d + 2) + ' ' + (cx + w + 3) + ',' + (cy + 1) + ' ' + cx + ',' + (cy - d - 1) + '" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-dasharray="4,3"/>' : '') +
            '</g>';
        }

        function p16RenderWorldOverlay() {
            const svg = document.getElementById("ground-svg");
            if (!svg || typeof isoToScreen !== "function") return;
            const st = p16EnsureState();
            if (!st) return;

            const sp = p16WorldSpec();
            const b = p16OwnedBounds();
            const owned = st.p15.owned;
            const buildings = st.p15.buildings || {};
            const isBuild = !!(typeof v16BuildMode !== "undefined" && v16BuildMode && v16BuildMode.on);

            // p15の描画を上書き差し替え
            const oldFg = svg.querySelector("#p15-unowned-ground");
            if (oldFg) oldFg.remove();
            const oldP16 = svg.querySelector("#p16-unowned-ground");
            if (oldP16) oldP16.remove();

            // 所有範囲の周囲 +7 マスまで描画（空き地 → 雑木林 → 既存建物までしっかり視界に入る！）
            const pad = 7;
            const viewMinX = Math.max(sp.minGx, b.minX - pad);
            const viewMaxX = Math.min(sp.maxGx, b.maxX - 1 + pad);
            const viewMinY = Math.max(sp.minGy, b.minY - pad);
            const viewMaxY = Math.min(sp.maxGy, b.maxY - 1 + pad);

            const cells = [];
            for (let gx = viewMinX; gx <= viewMaxX; gx++) {
                for (let gy = viewMinY; gy <= viewMaxY; gy++) {
                    cells.push({ gx: gx, gy: gy, depth: gx + gy });
                }
            }
            cells.sort(function (a, c) { return a.depth - c.depth; });

            let ownedPadSvg = "";
            let terrainSvg = "";
            let propsSvg = "";
            let selectHighlightSvg = "";

            cells.forEach(function (cell) {
                const gx = cell.gx, gy = cell.gy;
                const k = p16Key(gx, gy);
                const isOwned = !!owned[k];
                const isSelected = (_p16FocusedKey === k);
                const poly = p16IsoPolyStr([[gx, gy], [gx + 1, gy], [gx + 1, gy + 1], [gx, gy + 1]]);
                const center = isoToScreen(gx + 0.5, gy + 0.5);

                if (isOwned) {
                    if (gx < 0 || gx >= 12 || gy < 0 || gy >= 12) {
                        ownedPadSvg += '<polygon points="' + poly + '" fill="#7d7772" stroke="#68635e" stroke-width="0.9"/>';
                    }
                    if (buildings[k]) {
                        const bObj = P16_BLD_TYPES[buildings[k]] || P16_BLD_TYPES.house;
                        propsSvg += p16DrawBuildingSVG(center.x, center.y, bObj, true);
                    }
                    // 所有敷地の外周ライン
                    const edges = [
                        { nx: gx, ny: gy - 1, pts: [[gx, gy], [gx + 1, gy]] },
                        { nx: gx, ny: gy + 1, pts: [[gx, gy + 1], [gx + 1, gy + 1]] },
                        { nx: gx - 1, ny: gy, pts: [[gx, gy], [gx, gy + 1]] },
                        { nx: gx + 1, ny: gy, pts: [[gx + 1, gy], [gx + 1, gy + 1]] }
                    ];
                    edges.forEach(function (e) {
                        if (e.ny >= sp.roadGy) return;
                        if (!owned[p16Key(e.nx, e.ny)]) {
                            const pa = isoToScreen(e.pts[0][0], e.pts[0][1]);
                            const pb = isoToScreen(e.pts[1][0], e.pts[1][1]);
                            ownedPadSvg += '<line x1="' + pa.x + '" y1="' + pa.y + '" x2="' + pb.x + '" y2="' + pb.y + '" stroke="' + (isBuild ? "#fbbf24" : "rgba(254,249,195,0.68)") + '" stroke-width="' + (isBuild ? "2.6" : "2.0") + '"/>';
                        }
                    });
                    if (isSelected) {
                        selectHighlightSvg += '<polygon class="p16-sel-outline" points="' + poly + '" fill="rgba(251,191,36,0.22)" stroke="#fef08a" stroke-width="3"/>';
                    }
                    return;
                }

                const info = p16CellInfo(gx, gy);
                const isAdj = p16IsAdjacent(gx, gy, owned);
                const h = p16Hash2(gx, gy);

                if (info.kind === "vacant") {
                    // 空き地（更地）：明るい土・砂利の区画＋白い杭＆点線ロープ＋小さな売地札で「ここは空き地！」と一目で分かる
                    terrainSvg += '<polygon points="' + poly + '" fill="#a69b7e" stroke="' + (isBuild ? "#ef4444" : (isAdj ? "#eab308" : "#807760")) + '" stroke-width="' + (isAdj ? "1.4" : "0.8") + '" stroke-dasharray="' + (isAdj ? "5,4" : "none") + '"/>';
                    const innerPoly = p16IsoPolyStr([[gx + 0.1, gy + 0.1], [gx + 0.9, gy + 0.1], [gx + 0.9, gy + 0.9], [gx + 0.1, gy + 0.9]]);
                    terrainSvg += '<polygon points="' + innerPoly + '" fill="#b7ac8f" opacity="0.72"/>';
                    propsSvg += '<g transform="translate(' + center.x + ',' + center.y + ')">' +
                        '<ellipse cx="' + ((h % 7) - 3) + '" cy="' + (((h >> 3) % 5) - 2) + '" rx="13" ry="5.5" fill="#92876c" opacity="0.52"/>' +
                        '<circle cx="-11" cy="1" r="2.2" fill="#6b8352" opacity="0.85"/>' +
                        '<circle cx="12" cy="-2" r="2.0" fill="#5e7848" opacity="0.8"/>' +
                        // 四隅っぽい木杭と小さな売地プレート
                        '<rect x="-1.2" y="-12" width="2.4" height="12" fill="#78350f"/>' +
                        '<rect x="-9" y="-15" width="18" height="7.5" rx="1.2" fill="#fef9c3" stroke="#b45309" stroke-width="0.8"/>' +
                        '<line x1="-6" y1="-11.3" x2="6" y2="-11.3" stroke="#b91c1c" stroke-width="1.4"/>' +
                    '</g>';
                } else if (info.kind === "woods") {
                    // 雑木林：濃い緑の森ベース＋複数本の木・切り株・茂み
                    terrainSvg += '<polygon points="' + poly + '" fill="#486440" stroke="' + (isBuild ? "#ef4444" : (isAdj ? "rgba(74,222,128,0.65)" : "#374f31")) + '" stroke-width="' + (isAdj ? "1.3" : "0.7") + '"/>';
                    const ox1 = ((h % 7) - 3) * 1.8;
                    const oy1 = (((h >> 4) % 5) - 2);
                    propsSvg += '<g transform="translate(' + center.x + ',' + center.y + ')">' +
                        '<ellipse cx="' + (ox1 - 9) + '" cy="' + (oy1 + 3) + '" rx="10" ry="4.5" fill="#141210" opacity="0.3"/>' +
                        '<rect x="' + (ox1 - 10.5) + '" y="' + (oy1 - 9) + '" width="3" height="11" fill="#5c4033"/>' +
                        '<circle cx="' + (ox1 - 9) + '" cy="' + (oy1 - 15) + '" r="10" fill="#355b33" stroke="#223b21" stroke-width="0.9"/>' +
                        '<ellipse cx="' + (ox1 + 9) + '" cy="' + (oy1 + 5) + '" rx="9.5" ry="4.2" fill="#141210" opacity="0.28"/>' +
                        '<rect x="' + (ox1 + 7.5) + '" y="' + (oy1 - 6) + '" width="3" height="10" fill="#6b4c3b"/>' +
                        '<circle cx="' + (ox1 + 9) + '" cy="' + (oy1 - 12) + '" r="9" fill="#467342" stroke="#2b4a28" stroke-width="0.9"/>' +
                        '<circle cx="' + (ox1 + 6) + '" cy="' + (oy1 - 15) + '" r="4.2" fill="#679960" opacity="0.58"/>' +
                        '<circle cx="-1" cy="5" r="5.5" fill="#2e4f2c" opacity="0.9"/>' +
                    '</g>';
                } else {
                    // 既存建物（不動産エリア）：コンクリート敷地に2.5Dの既存建物を描画
                    terrainSvg += '<polygon points="' + poly + '" fill="#6b6763" stroke="' + (isBuild ? "#ef4444" : (isAdj ? "rgba(251,113,133,0.85)" : "#4c4844")) + '" stroke-width="' + (isAdj ? "1.6" : "0.8") + '"/>';
                    propsSvg += p16DrawBuildingSVG(center.x, center.y, info.bld, false);
                }

                if (isSelected) {
                    selectHighlightSvg += '<polygon class="p16-sel-outline" points="' + poly + '" fill="rgba(254,240,138,0.28)" stroke="#fef08a" stroke-width="3.2"/>';
                }
            });

            const fgG = document.createElementNS("http://www.w3.org/2000/svg", "g");
            fgG.setAttribute("id", "p16-unowned-ground");
            fgG.setAttribute("pointer-events", "none");
            fgG.innerHTML = ownedPadSvg + terrainSvg + propsSvg + selectHighlightSvg;
            svg.appendChild(fgG);

            // 常時表示ピンを掃除し、「買収済み・工事待ち建物ピン」だけ残す
            p16RenderPendingPinsOnly();
        }

        function p16RenderPendingPinsOnly() {
            const world = document.getElementById("iso-world");
            if (!world || typeof isoToScreen !== "function") return;
            let layer = document.getElementById("p15-land-pins");
            if (!layer) {
                layer = document.createElement("div");
                layer.id = "p15-land-pins";
                world.appendChild(layer);
            }
            const st = p16EnsureState();
            const buildings = (st && st.p15 && st.p15.buildings) || {};
            let html = "";
            Object.keys(buildings).forEach(function (k) {
                const pt = p16ParseKey(k);
                const bld = P16_BLD_TYPES[buildings[k]] || P16_BLD_TYPES.house;
                const sc = isoToScreen(pt.gx + 0.5, pt.gy + 0.5);
                html += '<button type="button" onpointerdown="event.stopPropagation()" onclick="p16OpenCellDrawer(\'' + k + '\', event)" ' +
                    'class="p15-forsale-pin is-reno" style="left:' + sc.x + 'px; top:' + (sc.y - 26) + 'px;">' +
                    '<span class="p15-forsale-tag">買収済・工事待ち</span>' +
                    '<span class="p15-forsale-name">' + bld.icon + ' 撤去 / 改築</span>' +
                '</button>';
            });
            layer.innerHTML = html;
        }

        /* ====================================================================
           E. マップ直接タップ → 物件詳細ドロワー（空き地・雑木林・既存建物）
           ==================================================================== */
        window.p16CloseCellDrawer = function () {
            _p16FocusedKey = null;
            const el = document.getElementById("p16-cell-drawer");
            if (el) el.remove();
            p16RenderWorldOverlay();
        };

        window.p16OpenCellDrawer = function (cellKey, ev) {
            if (ev && ev.stopPropagation) ev.stopPropagation();
            const st = p16EnsureState();
            if (!st) return;
            const pt = p16ParseKey(cellKey);
            const sp = p16WorldSpec();
            if (pt.gx < sp.minGx || pt.gx > sp.maxGx || pt.gy < sp.minGy || pt.gy > sp.maxGy) return;

            _p16FocusedKey = cellKey;
            if (typeof playSound === "function") playSound("tap");
            p16RenderWorldOverlay();

            const owned = st.p15.owned;
            const buildings = st.p15.buildings || {};
            const isPending = !!buildings[cellKey];
            const isOwned = !!owned[cellKey];
            if (isOwned && !isPending) {
                window.p16CloseCellDrawer();
                return;
            }

            let box = document.getElementById("p16-cell-drawer");
            if (!box) {
                box = document.createElement("div");
                box.id = "p16-cell-drawer";
                document.body.appendChild(box);
            }

            let cardHtml = "";
            if (isPending) {
                const bld = P16_BLD_TYPES[buildings[cellKey]] || P16_BLD_TYPES.house;
                cardHtml =
                    '<div class="p16-drawer-card is-pending">' +
                        '<div class="flex items-center justify-between gap-2 mb-1.5">' +
                            '<div class="flex items-center gap-1.5 min-w-0">' +
                                '<span class="p16-kind-pill is-pending">🏗️ 買収済み・工事待ち</span>' +
                                '<span class="text-xs font-black truncate">' + bld.icon + ' ' + p16Esc(bld.name) + '</span>' +
                            '</div>' +
                            '<button type="button" onclick="p16CloseCellDrawer()" class="ui-btn ui-btn-ghost !min-h-[32px] !min-w-[32px] px-1 text-xs">✕</button>' +
                        '</div>' +
                        '<p class="text-[11px] leading-snug mb-2" style="color:var(--text-secondary);">既存建物を解体して更地にするか、構造を活かしてお得に改築転用できます。</p>' +
                        '<div class="grid grid-cols-2 gap-1.5">' +
                            '<button type="button" onclick="p16ProcessPendingBuilding(\'' + cellKey + '\', \'demo\')" class="ui-btn ui-btn-secondary !min-h-[42px] text-[11px] num-tabular" ' + (gameState.money < bld.demoCost ? "disabled" : "") + '>🔨 撤去し更地化<br>(' + fmtYen(bld.demoCost) + ')</button>' +
                            '<button type="button" onclick="p16ProcessPendingBuilding(\'' + cellKey + '\', \'reno\')" class="ui-btn ui-btn-primary !min-h-[42px] text-[11px] num-tabular" ' + (gameState.money < bld.renoCost ? "disabled" : "") + '>✨ ' + p16Esc(bld.renoName.slice(0, 9)) + '<br>(' + fmtYen(bld.renoCost) + ')</button>' +
                        '</div>' +
                    '</div>';
            } else {
                const info = p16CellInfo(pt.gx, pt.gy);
                const isAdj = p16IsAdjacent(pt.gx, pt.gy, owned);
                const isBld = info.kind === "building";
                const totalWithDemo = info.totalBuyCost + (isBld ? info.demoCost : 0);
                const totalWithReno = info.totalBuyCost + (isBld ? info.renoCost : 0);
                const pillLabel = info.kind === "vacant" ? "🪧 空き地（更地）" : (info.kind === "woods" ? "🌲 雑木林" : (info.icon + " 既存建物・不動産"));

                let actionArea = "";
                if (!isAdj) {
                    actionArea =
                        '<div class="flex items-center justify-between gap-2 pt-1">' +
                            '<span class="text-[10.5px] font-bold text-amber-300">🔒 自社敷地に隣接するマスから順に買収できます</span>' +
                            '<button type="button" onclick="p16CloseCellDrawer(); p16OpenLandModal(\'' + cellKey + '\');" class="ui-btn ui-btn-secondary !min-h-[36px] px-2.5 text-[10.5px] shrink-0">🗺️ 全体マップ</button>' +
                        '</div>';
                } else if (isBld) {
                    actionArea =
                        '<div class="grid grid-cols-3 gap-1.5">' +
                            '<button type="button" onclick="p16BuySingleCell(\'' + cellKey + '\', \'buy\')" class="ui-btn ui-btn-secondary !min-h-[44px] px-1 text-[10.5px] num-tabular" ' + (gameState.money < info.totalBuyCost ? "disabled" : "") + '>🏢 買取のみ<br>' + fmtYen(info.totalBuyCost) + '</button>' +
                            '<button type="button" onclick="p16BuySingleCell(\'' + cellKey + '\', \'demo\')" class="ui-btn ui-btn-secondary !min-h-[44px] px-1 text-[10.5px] num-tabular" ' + (gameState.money < totalWithDemo ? "disabled" : "") + '>🔨 買取+撤去<br>' + fmtYen(totalWithDemo) + '</button>' +
                            '<button type="button" onclick="p16BuySingleCell(\'' + cellKey + '\', \'reno\')" class="ui-btn ui-btn-primary !min-h-[44px] px-1 text-[10.5px] num-tabular" ' + (gameState.money < totalWithReno ? "disabled" : "") + '>✨ 買取+改築<br>' + fmtYen(totalWithReno) + '</button>' +
                        '</div>';
                } else {
                    actionArea =
                        '<div class="flex items-center gap-1.5">' +
                            '<button type="button" onclick="p16BuySingleCell(\'' + cellKey + '\', \'buy\')" class="ui-btn ui-btn-primary flex-1 !min-h-[44px] text-xs num-tabular" ' + (gameState.money < info.totalBuyCost ? "disabled" : "") + '>' +
                                (info.kind === "woods" ? "🌲 伐採・整地して買収（" : "🪧 買収して敷地を広げる（") + fmtYen(info.totalBuyCost) + '）' +
                            '</button>' +
                            '<button type="button" onclick="p16CloseCellDrawer(); p16OpenLandModal(\'' + cellKey + '\');" class="ui-btn ui-btn-secondary !min-h-[44px] px-2.5 text-[11px] shrink-0">🗺️ 一括</button>' +
                        '</div>';
                }

                cardHtml =
                    '<div class="p16-drawer-card is-' + info.kind + '">' +
                        '<div class="flex items-center justify-between gap-2 mb-1">' +
                            '<div class="flex items-center gap-1.5 min-w-0">' +
                                '<span class="p16-kind-pill is-' + info.kind + '">' + pillLabel + '</span>' +
                                '<span class="text-xs font-black truncate">' + p16Esc(info.label) + '</span>' +
                            '</div>' +
                            '<button type="button" onclick="p16CloseCellDrawer()" class="ui-btn ui-btn-ghost !min-h-[32px] !min-w-[32px] px-1 text-xs">✕</button>' +
                        '</div>' +
                        '<p class="text-[11px] leading-snug" style="color:var(--text-secondary);">' + p16Esc(info.desc) + '</p>' +
                        '<div class="p16-cost-grid num-tabular">' +
                            '<div class="p16-cost-line"><span>' + (isBld ? "不動産買取費（土地＋既存建物）" : "土地買取費") + '</span><span>' + fmtYen(info.landCost) + '</span></div>' +
                            (!isBld ? '<div class="p16-cost-line"><span>' + p16Esc(info.clearLabel) + '</span><span>' + fmtYen(info.clearCost) + '</span></div>' : '') +
                            (isBld ? '<div class="p16-cost-line" style="color:#fca5a5;"><span>解体・撤去費（更地にする場合）</span><span>+' + fmtYen(info.demoCost) + '</span></div>' : '') +
                            (isBld ? '<div class="p16-cost-line" style="color:#86efac;"><span>改築費（' + p16Esc(info.bld.renoName) + '）</span><span>+' + fmtYen(info.renoCost) + '</span></div>' : '') +
                            '<div class="p16-cost-line is-sum"><span>' + (isBld ? "不動産買取額" : "買収・整地 合計") + '</span><span>' + fmtYen(info.totalBuyCost) + '</span></div>' +
                        '</div>' +
                        actionArea +
                    '</div>';
            }

            box.innerHTML = cardHtml;
            box.classList.remove("is-open");
            void box.offsetWidth;
            box.classList.add("is-open");
        };

        window.p16BuySingleCell = function (cellKey, mode) {
            const st = p16EnsureState();
            const pt = p16ParseKey(cellKey);
            if (!st || st.p15.owned[cellKey] || !p16IsAdjacent(pt.gx, pt.gy, st.p15.owned)) return;
            const info = p16CellInfo(pt.gx, pt.gy);
            const isBld = info.kind === "building";
            const extraCost = (isBld && mode === "demo") ? info.demoCost : ((isBld && mode === "reno") ? info.renoCost : 0);
            const totalCost = info.totalBuyCost + extraCost;

            if (gameState.money < totalCost) {
                if (typeof playSound === "function") playSound("error");
                if (typeof showToast === "function") showToast("資金が不足しています", "warn");
                return;
            }

            gameState.money -= totalCost;
            st.p15.owned[cellKey] = 1;
            gameState.beauty = (gameState.beauty || 0) + info.beauty;
            gameState.reputation = (gameState.reputation || 0) + (info.rep || 0);

            if (isBld && mode === "buy") {
                st.p15.buildings[cellKey] = info.bldType;
            } else {
                const tile = p16EnsureTile(pt.gx, pt.gy);
                if (tile) tile.type = (isBld && mode === "reno") ? info.bld.renoTileType : "empty";
            }

            if (Array.isArray(gameState.ownedParcels) && !gameState.ownedParcels.includes("east1")) {
                gameState.ownedParcels.push("east1");
            }

            if (typeof playSound === "function") playSound(mode === "reno" ? "fanfare" : "build");
            if (typeof triggerScreenShake === "function") triggerScreenShake("light");
            if (mode === "reno" && typeof spawnConfettiBurst === "function") spawnConfettiBurst();
            if (typeof spawnSFX === "function") spawnSFX("-" + fmtYen(totalCost), "dec");

            window.p16CloseCellDrawer();
            if (typeof renderGroundAndRoads === "function") renderGroundAndRoads();
            if (typeof renderTilesAndCars === "function") renderTilesAndCars();
            if (typeof updateHUD === "function") updateHUD();
            if (typeof saveGame === "function") saveGame();

            if (typeof showToast === "function") {
                const msg = (isBld && mode === "reno")
                    ? ("✨ 不動産を買収＆改築！「" + info.bld.renoName + "」が完成しました！")
                    : (isBld && mode === "demo")
                        ? ("🔨 既存建物を買収＆撤去して更地にしました！")
                        : (isBld && mode === "buy")
                            ? ("🏢 既存物件を買収しました！タップして撤去または改築できます")
                            : ("🎉 1マスを買収・整地しました！（現在 " + Object.keys(st.p15.owned).length + " / 900 マス）");
                showToast(msg, "good");
            }
        };

        window.p16ProcessPendingBuilding = function (cellKey, action) {
            const st = p16EnsureState();
            if (!st || !st.p15.buildings || !st.p15.buildings[cellKey]) return;
            const bld = P16_BLD_TYPES[st.p15.buildings[cellKey]] || P16_BLD_TYPES.house;
            const cost = action === "reno" ? bld.renoCost : bld.demoCost;
            if (gameState.money < cost) {
                if (typeof playSound === "function") playSound("error");
                if (typeof showToast === "function") showToast("資金が不足しています", "warn");
                return;
            }
            const pt = p16ParseKey(cellKey);
            gameState.money -= cost;
            delete st.p15.buildings[cellKey];
            const tile = p16EnsureTile(pt.gx, pt.gy);
            if (tile) tile.type = action === "reno" ? bld.renoTileType : "empty";
            gameState.beauty = (gameState.beauty || 0) + (action === "reno" ? bld.beauty : 2);
            if (action === "reno") gameState.reputation = (gameState.reputation || 0) + bld.rep;

            if (typeof playSound === "function") playSound(action === "reno" ? "fanfare" : "build");
            if (action === "reno" && typeof spawnConfettiBurst === "function") spawnConfettiBurst();
            window.p16CloseCellDrawer();
            if (typeof renderGroundAndRoads === "function") renderGroundAndRoads();
            if (typeof renderTilesAndCars === "function") renderTilesAndCars();
            if (typeof updateHUD === "function") updateHUD();
            if (typeof saveGame === "function") saveGame();
            if (typeof showToast === "function") {
                showToast(action === "reno" ? ("✨ 改築完了！「" + bld.renoName + "」になりました") : "🔨 撤去完了！自由に使える更地になりました", "good");
            }
        };

        /* ====================================================================
           F. 30×30 全体拡張モーダル（p16CellInfo と完全同期）
           ==================================================================== */
        let _p16Zoom = "focus";
        let _p16Multi = false;
        let _p16Sel = [];

        window.p16OpenLandModal = function (focusKey, ev) {
            if (ev && ev.stopPropagation) ev.stopPropagation();
            window.p16CloseCellDrawer();
            if (typeof playSound === "function") playSound("pop");
            const st = p16EnsureState();
            _p16Sel = [];
            if (focusKey && typeof focusKey === "string" && focusKey.includes(",")) {
                _p16Sel = [focusKey];
            } else {
                const pending = Object.keys(st.p15.buildings || {});
                if (pending.length) _p16Sel = [pending[0]];
            }
            p16RenderLandModal(true);
        };
        window.p15OpenLandModal = window.p16OpenLandModal;

        window.p16ToggleLandZoom = function () { _p16Zoom = _p16Zoom === "focus" ? "full" : "focus"; p16RenderLandModal(false); };
        window.p16ToggleLandMulti = function () {
            _p16Multi = !_p16Multi;
            if (!_p16Multi && _p16Sel.length > 1) _p16Sel = _p16Sel.slice(0, 1);
            p16RenderLandModal(false);
        };

        window.p16ClickLandCell = function (key) {
            const st = p16EnsureState();
            if (st.p15.buildings && st.p15.buildings[key]) {
                _p16Sel = [key];
                p16RenderLandModal(false);
                return;
            }
            if (st.p15.owned[key]) return;
            if (_p16Multi) {
                if (_p16Sel.includes(key)) {
                    _p16Sel = _p16Sel.filter(function (k) { return k !== key; });
                } else {
                    const combined = Object.assign({}, st.p15.owned);
                    _p16Sel.forEach(function (k) { combined[k] = 1; });
                    const pt = p16ParseKey(key);
                    if (!p16IsAdjacent(pt.gx, pt.gy, combined)) {
                        if (typeof showToast === "function") showToast("複数買収は自社敷地に隣接するマスから選んでください", "warn");
                        return;
                    }
                    _p16Sel.push(key);
                }
            } else {
                // 単一選択時は遠くの空き地・雑木林・既存建物でも詳細を確認できる！
                _p16Sel = [key];
            }
            if (typeof playSound === "function") playSound("tap");
            p16RenderLandModal(false);
        };

        window.p16QuickStrip = function (dir) {
            const st = p16EnsureState();
            const sp = p16WorldSpec();
            const b = p16OwnedBounds();
            const picked = [];
            if (dir === "north" && b.minY > sp.minGy) {
                for (let x = b.minX; x < b.maxX; x++) if (p16IsAdjacent(x, b.minY - 1, st.p15.owned)) picked.push(p16Key(x, b.minY - 1));
            } else if (dir === "south" && b.maxY <= sp.maxGy) {
                for (let x = b.minX; x < b.maxX; x++) if (p16IsAdjacent(x, b.maxY, st.p15.owned)) picked.push(p16Key(x, b.maxY));
            } else if (dir === "west" && b.minX > sp.minGx) {
                for (let y = b.minY; y < b.maxY; y++) if (p16IsAdjacent(b.minX - 1, y, st.p15.owned)) picked.push(p16Key(b.minX - 1, y));
            } else if (dir === "east" && b.maxX <= sp.maxGx) {
                for (let y = b.minY; y < b.maxY; y++) if (p16IsAdjacent(b.maxX, y, st.p15.owned)) picked.push(p16Key(b.maxX, y));
            }
            if (!picked.length) return;
            _p16Multi = true;
            _p16Sel = picked;
            if (typeof playSound === "function") playSound("pop");
            p16RenderLandModal(false);
        };

        window.p16BuySelectedBatch = function (mode) {
            const st = p16EnsureState();
            const targets = _p16Sel.filter(function (k) { return !st.p15.owned[k]; }).map(function (k) {
                const pt = p16ParseKey(k);
                return p16CellInfo(pt.gx, pt.gy);
            });
            if (!targets.length) return;

            let total = 0, addB = 0, addR = 0, pend = 0;
            targets.forEach(function (inf) {
                const ex = inf.kind === "building" ? (mode === "demo" ? inf.demoCost : (mode === "reno" ? inf.renoCost : 0)) : 0;
                total += inf.totalBuyCost + ex;
                addB += inf.beauty;
                addR += (inf.rep || 0);
            });
            if (gameState.money < total) {
                if (typeof playSound === "function") playSound("error");
                if (typeof showToast === "function") showToast("資金が不足しています", "warn");
                return;
            }
            gameState.money -= total;
            gameState.beauty = (gameState.beauty || 0) + Math.min(25, addB);
            gameState.reputation = (gameState.reputation || 0) + Math.min(12, addR);

            targets.forEach(function (inf) {
                const k = p16Key(inf.gx, inf.gy);
                st.p15.owned[k] = 1;
                if (inf.kind === "building" && mode === "buy") {
                    st.p15.buildings[k] = inf.bldType;
                    pend++;
                } else {
                    const tile = p16EnsureTile(inf.gx, inf.gy);
                    if (tile) tile.type = (inf.kind === "building" && mode === "reno") ? inf.bld.renoTileType : "empty";
                }
            });
            if (Array.isArray(gameState.ownedParcels) && !gameState.ownedParcels.includes("east1")) {
                gameState.ownedParcels.push("east1");
            }
            _p16Sel = [];
            if (typeof playSound === "function") playSound(targets.length >= 4 || mode === "reno" ? "fanfare" : "build");
            if (typeof renderGroundAndRoads === "function") renderGroundAndRoads();
            if (typeof renderTilesAndCars === "function") renderTilesAndCars();
            if (typeof updateHUD === "function") updateHUD();
            if (typeof saveGame === "function") saveGame();
            if (typeof showToast === "function") {
                showToast(pend > 0 ? ("🏢 " + targets.length + "マスを買収しました（既存建物 " + pend + "件は撤去/改築可能）") : ("🎉 " + targets.length + "マスを拡張しました！"), "good");
            }
            p16RenderLandModal(false);
        };

        function p16RenderLandModal(animate) {
            const st = p16EnsureState();
            const sp = p16WorldSpec();
            const b = p16OwnedBounds();
            const owned = st.p15.owned;
            const buildings = st.p15.buildings || {};
            const ownedCount = Object.keys(owned).length;

            let x0 = sp.minGx, x1 = sp.maxGx, y0 = sp.minGy, y1 = sp.maxGy;
            if (_p16Zoom === "focus") {
                const pad = 5;
                x0 = Math.max(sp.minGx, b.minX - pad); x1 = Math.min(sp.maxGx, b.maxX - 1 + pad);
                y0 = Math.max(sp.minGy, b.minY - pad); y1 = Math.min(sp.maxGy, b.maxY - 1 + pad);
            }
            const cols = x1 - x0 + 1, rows = y1 - y0 + 1;
            const cellPx = Math.max(10, Math.floor(336 / Math.max(cols, rows)));
            const W = cols * cellPx, hasRoad = (y1 >= sp.maxGy), H = rows * cellPx + (hasRoad ? 18 : 0);

            const combined = Object.assign({}, owned);
            if (_p16Multi) _p16Sel.forEach(function (k) { combined[k] = 1; });

            let mapSvg = "";
            for (let gx = x0; gx <= x1; gx++) {
                for (let gy = y0; gy <= y1; gy++) {
                    const k = p16Key(gx, gy);
                    const rx = (gx - x0) * cellPx + 0.6, ry = (gy - y0) * cellPx + 0.6, sz = Math.max(2, cellPx - 1.2);
                    const isOwn = !!owned[k], isPend = !!buildings[k], isSel = _p16Sel.includes(k);
                    const isAdj = !isOwn && p16IsAdjacent(gx, gy, combined);
                    const inf = p16CellInfo(gx, gy);

                    let fill = "#262320", stroke = "#33302c", sw = 0.6;
                    if (isPend) { fill = "#d97706"; stroke = isSel ? "#ffffff" : "#fef08a"; sw = isSel ? 2.2 : 1.2; }
                    else if (isOwn) { fill = inf.kind === "core" ? "#b45309" : "#15803d"; stroke = "#86efac"; }
                    else {
                        if (inf.kind === "vacant") fill = isAdj ? "#a69b7e" : "#786f5a";
                        else if (inf.kind === "woods") fill = isAdj ? "#2f6b3e" : "#214229";
                        else fill = isAdj ? "#be3455" : "#6e293b";
                        if (isSel) { stroke = "#fef08a"; sw = 2.4; }
                        else if (isAdj) { stroke = "rgba(254,240,138,0.75)"; sw = 1.0; }
                    }
                    mapSvg += '<rect class="p15-map-cell" onclick="p16ClickLandCell(\'' + k + '\')" x="' + rx.toFixed(1) + '" y="' + ry.toFixed(1) + '" width="' + sz.toFixed(1) + '" height="' + sz.toFixed(1) + '" rx="' + (cellPx >= 16 ? "2.5" : "1.2") + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"/>';
                    if (cellPx >= 16) {
                        const cx = rx + sz * 0.5, cy = ry + sz * 0.68;
                        if (isPend) mapSvg += '<text x="' + cx + '" y="' + cy + '" text-anchor="middle" font-size="' + Math.round(cellPx * 0.52) + '" pointer-events="none">🏗️</text>';
                        else if (isSel) mapSvg += '<text x="' + cx + '" y="' + cy + '" text-anchor="middle" font-size="' + Math.round(cellPx * 0.52) + '" font-weight="900" fill="#fef08a" pointer-events="none">✓</text>';
                        else if (!isOwn && inf.kind === "building") mapSvg += '<rect x="' + (rx + sz * 0.24).toFixed(1) + '" y="' + (ry + sz * 0.24).toFixed(1) + '" width="' + (sz * 0.52).toFixed(1) + '" height="' + (sz * 0.52).toFixed(1) + '" rx="1" fill="#fda4af" opacity="0.82" pointer-events="none"/>';
                        else if (!isOwn && inf.kind === "woods") mapSvg += '<circle cx="' + cx + '" cy="' + (ry + sz * 0.5) + '" r="' + (cellPx * 0.22).toFixed(1) + '" fill="#14532d" pointer-events="none"/>';
                    }
                }
            }
            if (hasRoad) {
                const ry = rows * cellPx + 2;
                mapSvg += '<rect x="0" y="' + ry + '" width="' + W + '" height="15" rx="3" fill="#363432" stroke="#57534e" stroke-width="1"/>' +
                    '<text x="' + (W * 0.5) + '" y="' + (ry + 10.5) + '" text-anchor="middle" font-size="8" font-weight="900" fill="#fef9c3">🛣️ 表通り（道路側）</text>';
            }

            // 選択マスのインスペクタHTML
            let inspHtml = '<div class="p15-inspect-card text-center text-xs" style="color:var(--text-secondary);">マップのマスをタップすると、空き地・雑木林・既存建物の詳細と買収費を確認できます。</div>';
            if (_p16Sel.length === 1 && buildings[_p16Sel[0]]) {
                const k = _p16Sel[0], bld = P16_BLD_TYPES[buildings[k]] || P16_BLD_TYPES.house;
                inspHtml = '<div class="p15-inspect-card is-pending">' +
                    '<div class="text-xs font-black text-amber-200 mb-1">' + bld.icon + ' ' + p16Esc(bld.name) + '（買収済・工事待ち）</div>' +
                    '<div class="grid grid-cols-2 gap-1.5">' +
                        '<button type="button" onclick="p16ProcessPendingBuilding(\'' + k + '\', \'demo\'); p16RenderLandModal(false);" class="ui-btn ui-btn-secondary !min-h-[40px] text-[11px] num-tabular" ' + (gameState.money < bld.demoCost ? "disabled" : "") + '>🔨 撤去（' + fmtYen(bld.demoCost) + '）</button>' +
                        '<button type="button" onclick="p16ProcessPendingBuilding(\'' + k + '\', \'reno\'); p16RenderLandModal(false);" class="ui-btn ui-btn-primary !min-h-[40px] text-[11px] num-tabular" ' + (gameState.money < bld.renoCost ? "disabled" : "") + '>✨ 改築（' + fmtYen(bld.renoCost) + '）</button>' +
                    '</div></div>';
            } else if (_p16Sel.length === 1 && !owned[_p16Sel[0]]) {
                const pt = p16ParseKey(_p16Sel[0]), inf = p16CellInfo(pt.gx, pt.gy);
                const isAdj = p16IsAdjacent(pt.gx, pt.gy, owned), isBld = inf.kind === "building";
                inspHtml = '<div class="p15-inspect-card is-' + inf.kind + '">' +
                    '<div class="flex items-center justify-between gap-2 mb-1">' +
                        '<span class="text-xs font-black">' + inf.icon + ' ' + p16Esc(inf.label) + '</span>' +
                        '<span class="price-tag-plate text-[11px] font-black px-2 py-0.5 rounded num-tabular">' + fmtYen(inf.totalBuyCost) + '</span>' +
                    '</div>' +
                    '<p class="text-[11px]" style="color:var(--text-secondary);">' + p16Esc(inf.desc) + '</p>' +
                    '<div class="p15-cost-table num-tabular">' +
                        '<div class="p15-cost-row"><span>' + (isBld ? "不動産買取費" : "土地買取費") + '</span><span>' + fmtYen(inf.landCost) + '</span></div>' +
                        (!isBld ? '<div class="p15-cost-row"><span>' + p16Esc(inf.clearLabel) + '</span><span>' + fmtYen(inf.clearCost) + '</span></div>' : '') +
                        (isBld ? '<div class="p15-cost-row" style="color:#fca5a5;"><span>解体・撤去費</span><span>+' + fmtYen(inf.demoCost) + '</span></div>' : '') +
                        (isBld ? '<div class="p15-cost-row" style="color:#86efac;"><span>改築費（' + p16Esc(inf.bld.renoName) + '）</span><span>+' + fmtYen(inf.renoCost) + '</span></div>' : '') +
                    '</div>' +
                    (!isAdj
                        ? '<div class="text-[11px] font-bold text-amber-300 text-center py-1">🔒 自社敷地に隣接するマスから順に買収できます</div>'
                        : (isBld
                            ? '<div class="grid grid-cols-3 gap-1.5">' +
                                  '<button type="button" onclick="p16BuySelectedBatch(\'buy\')" class="ui-btn ui-btn-secondary !min-h-[42px] px-1 text-[10.5px] num-tabular" ' + (gameState.money < inf.totalBuyCost ? "disabled" : "") + '>🏢 買取のみ<br>' + fmtYen(inf.totalBuyCost) + '</button>' +
                                  '<button type="button" onclick="p16BuySelectedBatch(\'demo\')" class="ui-btn ui-btn-secondary !min-h-[42px] px-1 text-[10.5px] num-tabular" ' + (gameState.money < inf.totalBuyCost + inf.demoCost ? "disabled" : "") + '>🔨 買取+撤去<br>' + fmtYen(inf.totalBuyCost + inf.demoCost) + '</button>' +
                                  '<button type="button" onclick="p16BuySelectedBatch(\'reno\')" class="ui-btn ui-btn-primary !min-h-[42px] px-1 text-[10.5px] num-tabular" ' + (gameState.money < inf.totalBuyCost + inf.renoCost ? "disabled" : "") + '>✨ 買取+改築<br>' + fmtYen(inf.totalBuyCost + inf.renoCost) + '</button>' +
                              '</div>'
                            : '<button type="button" onclick="p16BuySelectedBatch(\'buy\')" class="ui-btn ui-btn-primary w-full !min-h-[42px] text-xs num-tabular" ' + (gameState.money < inf.totalBuyCost ? "disabled" : "") + '>この1マスを買収・整地する（' + fmtYen(inf.totalBuyCost) + '）</button>')) +
                '</div>';
            } else if (_p16Sel.length > 1) {
                const list = _p16Sel.filter(function (k) { return !owned[k]; }).map(function (k) { const pt = p16ParseKey(k); return p16CellInfo(pt.gx, pt.gy); });
                let sBuy = 0, sDemo = 0, cV = 0, cW = 0, cB = 0;
                list.forEach(function (inf) { sBuy += inf.totalBuyCost; sDemo += inf.demoCost; if (inf.kind === "vacant") cV++; else if (inf.kind === "woods") cW++; else cB++; });
                inspHtml = '<div class="p15-inspect-card is-vacant">' +
                    '<div class="text-xs font-black text-amber-200 mb-1">📦 まとめて選択中：計 ' + list.length + ' マス（🪧空き地' + cV + ' / 🌲雑木林' + cW + ' / 🏠建物' + cB + '）</div>' +
                    (cB > 0
                        ? '<div class="grid grid-cols-2 gap-1.5">' +
                              '<button type="button" onclick="p16BuySelectedBatch(\'buy\')" class="ui-btn ui-btn-secondary !min-h-[42px] text-[11px] num-tabular" ' + (gameState.money < sBuy ? "disabled" : "") + '>まとめて買収<br>(' + fmtYen(sBuy) + ')</button>' +
                              '<button type="button" onclick="p16BuySelectedBatch(\'demo\')" class="ui-btn ui-btn-primary !min-h-[42px] text-[11px] num-tabular" ' + (gameState.money < sBuy + sDemo ? "disabled" : "") + '>買収＋一括撤去<br>(' + fmtYen(sBuy + sDemo) + ')</button>' +
                          '</div>'
                        : '<button type="button" onclick="p16BuySelectedBatch(\'buy\')" class="ui-btn ui-btn-primary w-full !min-h-[42px] text-xs num-tabular" ' + (gameState.money < sBuy ? "disabled" : "") + '>' + list.length + ' マスをまとめて買収（' + fmtYen(sBuy) + '）</button>') +
                '</div>';
            }

            const html =
                '<div class="flex items-center justify-between mb-2">' +
                    '<span class="price-tag-plate text-xs font-black px-2.5 py-0.5 rounded">🗺️ 敷地拡張・不動産買収（最大30×30）</span>' +
                    '<button type="button" onclick="closeModal()" class="ui-btn ui-btn-ghost !min-h-[36px] !min-w-[36px] px-2">' + (typeof svgIcon === "function" ? svgIcon("x", 16) : "✕") + '</button>' +
                '</div>' +
                '<div class="p15-minimap-wrap">' +
                    '<div class="flex flex-wrap items-center justify-between gap-1 text-[11px] mb-2">' +
                        '<span class="font-black text-amber-300 num-tabular">所有：' + ownedCount + ' / ' + sp.maxCells + ' マス（約 ' + (b.maxX - b.minX) + '×' + (b.maxY - b.minY) + '）</span>' +
                        '<div class="flex items-center gap-1">' +
                            '<button type="button" onclick="p16ToggleLandZoom()" class="ui-btn ui-btn-ghost !min-h-[28px] !min-w-0 px-2 text-[10px]">' + (_p16Zoom === "focus" ? "🔍 全体30×30" : "🔎 周辺拡大") + '</button>' +
                            '<button type="button" onclick="p16ToggleLandMulti()" class="ui-btn ' + (_p16Multi ? "ui-btn-primary" : "ui-btn-ghost") + ' !min-h-[28px] !min-w-0 px-2 text-[10px]">' + (_p16Multi ? "複数選択ON" : "1マス確認") + '</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="p15-map-canvas-box"><svg viewBox="0 0 ' + W + ' ' + H + '" class="w-full h-auto block max-h-[250px] mx-auto">' + mapSvg + '</svg></div>' +
                    '<div class="p15-legend">' +
                        '<span class="p15-legend-item"><i class="p15-legend-dot" style="background:#15803d;"></i>自社敷地</span>' +
                        '<span class="p15-legend-item"><i class="p15-legend-dot" style="background:#a69b7e;"></i>空き地</span>' +
                        '<span class="p15-legend-item"><i class="p15-legend-dot" style="background:#2f6b3e;"></i>雑木林</span>' +
                        '<span class="p15-legend-item"><i class="p15-legend-dot" style="background:#be3455;"></i>既存建物</span>' +
                    '</div>' +
                '</div>' +
                '<div class="p15-dir-bar">' +
                    '<button type="button" onclick="p16QuickStrip(\'north\')" class="p15-dir-btn" ' + (b.minY <= sp.minGy ? "disabled" : "") + '>⬆️ 北へ1列</button>' +
                    '<button type="button" onclick="p16QuickStrip(\'west\')" class="p15-dir-btn" ' + (b.minX <= sp.minGx ? "disabled" : "") + '>⬅️ 西へ1列</button>' +
                    '<button type="button" onclick="p16QuickStrip(\'east\')" class="p15-dir-btn" ' + (b.maxX > sp.maxGx ? "disabled" : "") + '>➡️ 東へ1列</button>' +
                    '<button type="button" onclick="p16QuickStrip(\'south\')" class="p15-dir-btn" ' + (b.maxY > sp.maxGy ? "disabled" : "") + '>⬇️ 南へ1列</button>' +
                '</div>' +
                inspHtml;

            if (typeof openModal === "function") openModal(html, !!animate);
        }
        window.p16RenderLandModal = p16RenderLandModal;

        /* ====================================================================
           G. マップ直接タップ検出（ドラッグと切り分けて未買収マスを選択）
           ==================================================================== */
        const vp = document.getElementById("iso-viewport");
        if (vp && !vp.dataset.p16TapBound) {
            vp.dataset.p16TapBound = "1";
            let downX = 0, downY = 0, downOnInteractive = false;

            vp.addEventListener("pointerdown", function (ev) {
                downX = ev.clientX;
                downY = ev.clientY;
                downOnInteractive = !!(ev.target && ev.target.closest && ev.target.closest("button, #buildings-layer > div, #tiles-layer > div, #visitors-layer > div, #labels-layer > div"));
            }, true);

            vp.addEventListener("pointerup", function (ev) {
                if (downOnInteractive) return;
                if (typeof v16BuildMode !== "undefined" && v16BuildMode && v16BuildMode.on) return;
                if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 8) return;
                const ov = document.getElementById("modal-overlay");
                if (ov && !ov.classList.contains("hidden")) return;

                const world = document.getElementById("iso-world");
                if (!world) return;
                const rect = world.getBoundingClientRect();
                const scale = (typeof camState === "object" && camState && camState.scale)
                    ? camState.scale
                    : (rect.width / (world.offsetWidth || 1280));
                const wx = (ev.clientX - rect.left) / scale;
                const wy = (ev.clientY - rect.top) / scale;
                const iso = p16ScreenToIso(wx, wy);
                const gx = Math.floor(iso.gx);
                const gy = Math.floor(iso.gy);
                const sp = p16WorldSpec();

                if (gx >= sp.minGx && gx <= sp.maxGx && gy >= sp.minGy && gy <= sp.maxGy) {
                    const st = p16EnsureState();
                    const k = p16Key(gx, gy);
                    if (!st.p15.owned[k] || (st.p15.buildings && st.p15.buildings[k])) {
                        window.p16OpenCellDrawer(k, ev);
                        return;
                    }
                }
                if (_p16FocusedKey) window.p16CloseCellDrawer();
            }, false);
        }

        /* ====================================================================
           H. 既存関数フック（描画・店舗メニュー外観変更ボタン・スタート時選択）
           ==================================================================== */
        if (typeof openLandSheet === "function") {
            openLandSheet = function (focusId, ev) { return window.p16OpenLandModal(focusId, ev); };
        }

        if (typeof renderGroundAndRoads === "function") {
            const baseGround = renderGroundAndRoads;
            renderGroundAndRoads = function () {
                const r = baseGround.apply(this, arguments);
                try { p16RenderWorldOverlay(); } catch (e) {}
                return r;
            };
        }

        if (typeof renderBuildings === "function") {
            const baseBld = renderBuildings;
            renderBuildings = function () {
                const r = baseBld.apply(this, arguments);
                try { p16SyncStyledGarageDOM(); } catch (e) {}
                return r;
            };
        }

        /* 店舗兼作業ガレージメニューに「建物イメージ変更」ボタンを自動追加 */
        if (typeof window.p15OpenCombinedGarageModal === "function") {
            const baseGarageModal = window.p15OpenCombinedGarageModal;
            window.p15OpenCombinedGarageModal = function () {
                const r = baseGarageModal.apply(this, arguments);
                try {
                    const card = document.getElementById("modal-card");
                    if (!card) return r;
                    // プレビューSVGも選択中スタイルに差し替え
                    const thumbSvg = card.querySelector(".w-24 svg");
                    if (thumbSvg) {
                        const holder = document.createElement("div");
                        holder.innerHTML = p16BuildStyledGarageSVG(null, "modal_cur");
                        if (holder.firstElementChild) thumbSvg.replaceWith(holder.firstElementChild);
                    }
                    // 外観イメージ変更ボタンを追加
                    if (!card.querySelector("[data-p16-style-btn]")) {
                        const landBtn = card.querySelector('button[onclick*="p15OpenLandModal"]');
                        if (landBtn) {
                            const btn = document.createElement("button");
                            btn.type = "button";
                            btn.dataset.p16StyleBtn = "1";
                            btn.className = "ui-btn ui-btn-secondary w-full text-xs";
                            btn.textContent = "🎨 お店の建物イメージを変更する（5種・無料）";
                            btn.onclick = function () { window.p16OpenShopStylePicker(false); };
                            landBtn.insertAdjacentElement("afterend", btn);
                        }
                    }
                } catch (e) {}
                return r;
            };
        }

        if (typeof switchMainView === "function") {
            const baseSw = switchMainView;
            switchMainView = function () {
                window.p16CloseCellDrawer();
                return baseSw.apply(this, arguments);
            };
        }

        if (typeof startGameSession === "function") {
            const baseStart = startGameSession;
            startGameSession = function () {
                const r = baseStart.apply(this, arguments);
                try {
                    p16EnsureState();
                    p16RenderWorldOverlay();
                    p16SyncStyledGarageDOM();
                    setTimeout(p16MaybePromptInitialStyle, 450);
                } catch (e) {}
                return r;
            };
        }

        const initNow = function () {
            try {
                p16EnsureState();
                p16RenderWorldOverlay();
                p16SyncStyledGarageDOM();
                setTimeout(p16MaybePromptInitialStyle, 650);
            } catch (e) {}
        };
        if (document.readyState === "complete") setTimeout(initNow, 260);
        else window.addEventListener("load", function () { setTimeout(initNow, 260); });
    }

    /* ------------------------------------------------------------------------
       3. パッチオブジェクト定義（HTML パッチ適用スタジオ用）
       ------------------------------------------------------------------------ */
    window.PATCH = {
        name: "p16 パッチ（タップ式物件詳細・空き地＆既存建物の視認性強化・初期店舗デザイン選択）",
        version: "p16",
        description: "常時表示の売地ピンを廃止してマップ上の空き地・雑木林・既存建物を直接タップすると発光選択＆詳細ドロワーが出るよう改善。さらに初期位置から周囲の空き地・雑木林・既存建物がはっきり見える分布＆描画に刷新し、開始時に最初の店舗兼作業ガレージの建物イメージを5種類から選べる機能を追加します。",
        guardAbsent: 'id="p16-script"',
        operations: [
            {
                label: "1A. app-version メタタグを p16 へ更新（p15適用済み時）",
                type: "replace",
                optional: true,
                find: '<meta name="app-version" content="p15">',
                replace: '<meta name="app-version" content="p16">'
            },
            {
                label: "1B. app-version メタタグを p16 へ更新（p14適用済み時）",
                type: "replace",
                optional: true,
                find: '<meta name="app-version" content="p14">',
                replace: '<meta name="app-version" content="p16">'
            },
            {
                label: "2. タップ式物件詳細・空き地＆既存建物視認性強化・初期店舗デザイン選択（p16）を追加",
                type: "insertBefore",
                find: "</body>",
                useLastIndex: true,
                content: "\n<style id=\"p16-style\">\n" + p16Css + "\n</style>\n<script id=\"p16-script\">\n(" + p16Bootstrap.toString() + ")();\n<" + "/script>\n"
            }
        ]
    };
})();