/**
 * 天九牌正統規則、牌型判別、出牌合法性檢查、電腦 AI 策略與雙計分引擎
 */
(function (global) {
  'use strict';

  const MIXED_PAIR_NAMES = {
    4: '天九',
    3: '地八',
    2: '人七',
    1: '和五'
  };

  const THREE_CIVIL_NAMES = {
    4: '雙天配九',
    3: '雙地配八',
    2: '雙人配七',
    1: '雙和配五'
  };

  const THREE_MILITARY_NAMES = {
    4: '一天配雙九',
    3: '一地配雙八',
    2: '一人配雙七',
    1: '一和配雙五'
  };

  const FOUR_MIXED_NAMES = {
    4: '雙天配雙九',
    3: '雙地配雙八',
    2: '雙人配雙七',
    1: '雙和配雙五'
  };

  const MILITARY_PAIR_RANK = {
    zhizun: 10,
    za9: 9,
    za8: 8,
    za7: 7,
    za5: 5
  };

  const MILITARY_PAIR_NAME = {
    zhizun: '至尊對',
    za9: '雜九對',
    za8: '雜八對',
    za7: '雜七對',
    za5: '雜五對'
  };

  const CATEGORY_LABELS = {
    civil_single: '文單',
    military_single: '武單',
    civil_pair: '文對',
    military_pair: '武對',
    mixed_pair: '文武牌',
    three_civil: '三文',
    three_military: '三武',
    four_mixed: '四文武'
  };

  /**
   * 評估一組牌是否為合法牌型
   * @param {Array} tiles 1~4 張骨牌
   * @param {Object} options { allowThreeFour: boolean } 新手模式可關閉三四張
   * @returns {Object|null} { type, typeLabel, rank, name, count, isZhizun }
   */
  function evaluateCombo(tiles, options = {}) {
    const allowThreeFour = options.allowThreeFour !== false;
    if (!Array.isArray(tiles) || tiles.length === 0 || tiles.length > 4) {
      return null;
    }

    const n = tiles.length;

    // 1 張：文單或武單
    if (n === 1) {
      const t = tiles[0];
      const type = t.category === 'civil' ? 'civil_single' : 'military_single';
      return {
        type,
        typeLabel: CATEGORY_LABELS[type],
        rank: t.rank,
        name: t.fullName,
        speechName: t.fullName,
        count: 1,
        isZhizun: false
      };
    }

    // 2 張：文對、武對（含至尊對）、文武混合牌（天九／地八／人七／和五）
    if (n === 2) {
      const [a, b] = tiles;

      // 文對
      if (a.category === 'civil' && b.category === 'civil' && a.pairGroup === b.pairGroup) {
        return {
          type: 'civil_pair',
          typeLabel: CATEGORY_LABELS.civil_pair,
          rank: a.rank,
          name: `雙${a.name}`,
          speechName: `雙${a.name}`,
          count: 2,
          isZhizun: false
        };
      }

      // 武對（含至尊對）
      if (a.category === 'military' && b.category === 'military' && a.pairGroup === b.pairGroup) {
        const isZhizun = a.pairGroup === 'zhizun';
        return {
          type: 'military_pair',
          typeLabel: CATEGORY_LABELS.military_pair,
          rank: MILITARY_PAIR_RANK[a.pairGroup],
          name: MILITARY_PAIR_NAME[a.pairGroup],
          speechName: MILITARY_PAIR_NAME[a.pairGroup],
          count: 2,
          isZhizun
        };
      }

      // 文武牌（天九、地八、人七、和五）
      if (a.category !== b.category && a.mixGroup > 0 && a.mixGroup === b.mixGroup) {
        return {
          type: 'mixed_pair',
          typeLabel: CATEGORY_LABELS.mixed_pair,
          rank: a.mixGroup,
          name: MIXED_PAIR_NAMES[a.mixGroup],
          speechName: MIXED_PAIR_NAMES[a.mixGroup],
          count: 2,
          isZhizun: false
        };
      }

      return null;
    }

    if (!allowThreeFour) {
      return null;
    }

    const civils = tiles.filter((t) => t.category === 'civil');
    const militaries = tiles.filter((t) => t.category === 'military');

    // 3 張：三文（2 文 + 1 武）或 三武（1 文 + 2 武）
    if (n === 3) {
      if (civils.length === 2 && militaries.length === 1) {
        const g = civils[0].mixGroup;
        if (g > 0 && civils[1].mixGroup === g && militaries[0].mixGroup === g) {
          return {
            type: 'three_civil',
            typeLabel: CATEGORY_LABELS.three_civil,
            rank: g,
            name: THREE_CIVIL_NAMES[g],
            speechName: THREE_CIVIL_NAMES[g],
            count: 3,
            isZhizun: false
          };
        }
      }
      if (civils.length === 1 && militaries.length === 2) {
        const g = civils[0].mixGroup;
        if (g > 0 && militaries[0].mixGroup === g && militaries[1].mixGroup === g) {
          return {
            type: 'three_military',
            typeLabel: CATEGORY_LABELS.three_military,
            rank: g,
            name: THREE_MILITARY_NAMES[g],
            speechName: THREE_MILITARY_NAMES[g],
            count: 3,
            isZhizun: false
          };
        }
      }
      return null;
    }

    // 4 張：四文武（2 文 + 2 武）
    if (n === 4) {
      if (civils.length === 2 && militaries.length === 2) {
        const g = civils[0].mixGroup;
        if (
          g > 0 &&
          civils[1].mixGroup === g &&
          militaries[0].mixGroup === g &&
          militaries[1].mixGroup === g
        ) {
          return {
            type: 'four_mixed',
            typeLabel: CATEGORY_LABELS.four_mixed,
            rank: g,
            name: FOUR_MIXED_NAMES[g],
            speechName: FOUR_MIXED_NAMES[g],
            count: 4,
            isZhizun: false
          };
        }
      }
      return null;
    }

    return null;
  }

  /**
   * 判斷 challenger 是否可壓過（打牌）currentWinningCombo
   */
  function canBeat(challengerCombo, currentWinningCombo) {
    if (!challengerCombo || !currentWinningCombo) return false;
    return (
      challengerCombo.type === currentWinningCombo.type &&
      challengerCombo.count === currentWinningCombo.count &&
      challengerCombo.rank > currentWinningCombo.rank
    );
  }

  /**
   * 枚舉手牌中所有指定張數的合法牌型（1~4 張）
   */
  function getAllValidCombos(hand, options = {}) {
    const allowThreeFour = options.allowThreeFour !== false;
    const maxLen = Math.min(hand.length, allowThreeFour ? 4 : 2);
    const results = [];
    const seenSig = new Set();

    function dfs(start, chosen) {
      if (chosen.length >= 1) {
        const combo = evaluateCombo(chosen, { allowThreeFour });
        if (combo) {
          const sig = chosen.map((t) => t.id).sort().join(',');
          if (!seenSig.has(sig)) {
            seenSig.add(sig);
            results.push({ tiles: chosen.slice(), combo });
          }
        }
      }
      if (chosen.length === maxLen) return;
      for (let i = start; i < hand.length; i++) {
        chosen.push(hand[i]);
        dfs(i + 1, chosen);
        chosen.pop();
      }
    }

    dfs(0, []);
    return results;
  }

  /**
   * 找出手牌中所有可以壓過場上目前最高牌的出法
   */
  function getBeatingPlays(hand, winningCombo, options = {}) {
    if (!winningCombo) return [];
    const allowThreeFour = options.allowThreeFour !== false;
    const targetCount = winningCombo.count;
    if (hand.length < targetCount) return [];

    const results = [];

    function dfs(start, chosen) {
      if (chosen.length === targetCount) {
        const combo = evaluateCombo(chosen, { allowThreeFour });
        if (combo && canBeat(combo, winningCombo)) {
          results.push({ tiles: chosen.slice(), combo });
        }
        return;
      }
      for (let i = start; i < hand.length; i++) {
        chosen.push(hand[i]);
        dfs(i + 1, chosen);
        chosen.pop();
      }
    }

    dfs(0, []);
    // 由弱到強排序（優先省大牌）
    results.sort((a, b) => a.combo.rank - b.combo.rank);
    return results;
  }

  /**
   * 推薦墊牌（優先挑出最不影響高階牌型的最小單張）
   */
  function chooseSluffTiles(hand, count) {
    // 計算每張牌在手牌中的「保留價值」
    const keyCounts = {};
    const groupCounts = {};
    hand.forEach((t) => {
      keyCounts[t.key] = (keyCounts[t.key] || 0) + 1;
      groupCounts[t.pairGroup] = (groupCounts[t.pairGroup] || 0) + 1;
    });

    const scored = hand.map((t) => {
      let keepValue = t.rank;
      // 成對的牌盡量留著
      if (groupCounts[t.pairGroup] >= 2) keepValue += 12;
      // 至尊對的零件若湊齊，極高保留價值
      if (t.pairGroup === 'zhizun' && groupCounts.zhizun >= 2) keepValue += 25;
      // 天、地、人、和、雜九、雜八有配文武牌潛力
      if (t.mixGroup >= 3) keepValue += 5;
      return { tile: t, keepValue };
    });

    scored.sort((a, b) => a.keepValue - b.keepValue);
    return scored.slice(0, count).map((s) => s.tile);
  }

  /**
   * 電腦 AI 決策：領牌（Lead）或 跟牌／墊牌（Follow）
   * @param {Array} hand AI 手牌
   * @param {Object|null} winningCombo 場上目前最大牌型，若為 null 表示 AI 領牌
   * @param {Object} context { allowThreeFour, difficulty: 'easy'|'advanced', isLastTrick, wonTricks, playersLeft }
   */
  function decideAIMove(hand, winningCombo, context = {}) {
    const allowThreeFour = context.allowThreeFour !== false;
    const difficulty = context.difficulty || 'advanced';

    // === 領牌 ===
    if (!winningCombo) {
      const allCombos = getAllValidCombos(hand, { allowThreeFour });
      if (allCombos.length === 0) {
        return {
          action: 'lead',
          tiles: [hand[0]],
          combo: evaluateCombo([hand[0]], { allowThreeFour })
        };
      }

      // 最後只剩可一次出完的牌型（例如剩2張剛好成對／文武）直接打完搶結
      const finishAll = allCombos.find((c) => c.tiles.length === hand.length);
      if (finishAll) {
        return { action: 'lead', tiles: finishAll.tiles, combo: finishAll.combo };
      }

      if (difficulty === 'easy') {
        // 新手模式 AI 較友善：多以單張或普通對子為主，留給玩家反應空間
        const singles = allCombos.filter((c) => c.combo.count === 1);
        const pairs = allCombos.filter((c) => c.combo.count === 2);
        if (pairs.length > 0 && Math.random() < 0.35) {
          const pick = pairs[Math.floor(Math.random() * pairs.length)];
          return { action: 'lead', tiles: pick.tiles, combo: pick.combo };
        }
        // 從中段牌開始打，不刻意刁難
        singles.sort((a, b) => a.combo.rank - b.combo.rank);
        const idx = Math.floor(singles.length * 0.55);
        const pick = singles[Math.min(idx, singles.length - 1)];
        return { action: 'lead', tiles: pick.tiles, combo: pick.combo };
      }

      // 進階模式 AI 策略：
      // 1. 若有三／四張聯軍且勝率高（如天九、地八級別），優先施壓
      const bigMulti = allCombos
        .filter((c) => c.combo.count >= 3 && c.combo.rank >= 3)
        .sort((a, b) => b.combo.count - a.combo.count || b.combo.rank - a.combo.rank);
      if (bigMulti.length > 0 && hand.length >= 4) {
        return { action: 'lead', tiles: bigMulti[0].tiles, combo: bigMulti[0].combo };
      }

      // 2. 若手牌不多（<= 4 張），準備搶尾墩，打出強牌控場
      const strongPairs = allCombos
        .filter((c) => c.combo.count === 2 && (c.combo.isZhizun || c.combo.rank >= 8 || (c.combo.type === 'mixed_pair' && c.combo.rank >= 3)))
        .sort((a, b) => b.combo.rank - a.combo.rank);

      if (hand.length <= 4 && strongPairs.length > 0) {
        return { action: 'lead', tiles: strongPairs[0].tiles, combo: strongPairs[0].combo };
      }

      // 3. 中盤優先保留至尊對搶結，先出中高階單張或普通對子試探
      const normalPairs = allCombos
        .filter((c) => c.combo.count === 2 && !c.combo.isZhizun)
        .sort((a, b) => b.combo.rank - a.combo.rank);
      if (normalPairs.length > 0 && Math.random() < 0.55) {
        return { action: 'lead', tiles: normalPairs[0].tiles, combo: normalPairs[0].combo };
      }

      // 單張出牌：避免拆散至尊對或強對
      const pairGroups = {};
      hand.forEach((t) => {
        pairGroups[t.pairGroup] = (pairGroups[t.pairGroup] || 0) + 1;
      });
      const singleChoices = allCombos
        .filter((c) => c.combo.count === 1)
        .sort((a, b) => {
          const aPaired = pairGroups[a.tiles[0].pairGroup] >= 2 ? 1 : 0;
          const bPaired = pairGroups[b.tiles[0].pairGroup] >= 2 ? 1 : 0;
          if (aPaired !== bPaired) return aPaired - bPaired;
          return b.combo.rank - a.combo.rank;
        });

      const chosen = singleChoices[0] || allCombos[0];
      return { action: 'lead', tiles: chosen.tiles, combo: chosen.combo };
    }

    // === 跟牌或墊牌 ===
    const beatOptions = getBeatingPlays(hand, winningCombo, { allowThreeFour });
    if (beatOptions.length > 0) {
      // 若為最後一輪，出最強壓牌搶結；否則出剛剛好能壓過的最小牌
      const chosen = hand.length === winningCombo.count
        ? beatOptions[beatOptions.length - 1]
        : beatOptions[0];

      // 進階模式：若自己還沒開齋或快結束了必壓；若是中盤小單張且要拆至尊對，可選擇墊牌
      if (difficulty === 'advanced' && winningCombo.count === 1 && hand.length > 3) {
        const t = chosen.tiles[0];
        const hasZhizun = hand.some((x) => x.key === 'daji6') && hand.some((x) => x.key === 'ding3');
        if (hasZhizun && t.pairGroup === 'zhizun') {
          const sluff = chooseSluffTiles(hand, winningCombo.count);
          return { action: 'sluff', tiles: sluff, combo: null };
        }
      }

      return { action: 'beat', tiles: chosen.tiles, combo: chosen.combo };
    }

    // 無法壓過 -> 墊牌
    const sluffTiles = chooseSluffTiles(hand, winningCombo.count);
    return { action: 'sluff', tiles: sluffTiles, combo: null };
  }

  /**
   * 給玩家的出牌建議（提示按鈕用）
   */
  function getPlayerSuggestion(hand, winningCombo, options = {}) {
    const move = decideAIMove(hand, winningCombo, {
      allowThreeFour: options.allowThreeFour !== false,
      difficulty: 'advanced'
    });
    if (move.action === 'lead') {
      return {
        tiles: move.tiles,
        reason: `建議先打出【${move.combo.name}】（${move.combo.typeLabel}）掌握主導權`
      };
    }
    if (move.action === 'beat') {
      return {
        tiles: move.tiles,
        reason: `可用【${move.combo.name}】壓過場上的【${winningCombo.name}】`
      };
    }
    return {
      tiles: move.tiles,
      reason: `目前沒有更大的同類牌型，建議墊掉這 ${move.tiles.length} 張小牌`
    };
  }

  /**
   * 結算單局得分
   * @param {Array} players [{ id, name, wonTricks, isDealer }]
   * @param {Object} finalTrick { winnerIndex, combo }
   * @param {string} scoringMode 'simple' | 'traditional'
   */
  function calculateRoundScores(players, finalTrick, scoringMode) {
    const winnerIdx = finalTrick ? finalTrick.winnerIndex : -1;
    const finishCombo = finalTrick ? finalTrick.combo : null;
    const isTwoPlayer = players.length === 2;

    return players.map((p, idx) => {
      const isFinisher = idx === winnerIdx;
      const tricks = p.wonTricks;
      let basePoints = 0;
      let bonusPoints = 0;
      let finishLabel = '';

      if (scoringMode === 'traditional' && !isTwoPlayer) {
        // 傳統四棟算棟制：4 棟為平手基準；未結且 0 棟為「沒開齋」加罰
        const diff = tricks - 4;
        if (tricks === 0) {
          basePoints = -50; // 沒開齋
          finishLabel = '未開齋';
        } else if (isFinisher) {
          // 成功結尾（搶結）
          basePoints = Math.max(diff, 1) * 10;
          if (finishCombo && finishCombo.isZhizun) {
            bonusPoints = 60;
            finishLabel = '至尊結（賀尊）';
          } else if (finishCombo && finishCombo.count >= 3) {
            bonusPoints = 50;
            finishLabel = `${finishCombo.count} 張大結`;
          } else if (finishCombo && finishCombo.count === 2) {
            bonusPoints = 30;
            finishLabel = '雙牌結尾';
          } else {
            bonusPoints = 15;
            finishLabel = '單牌結尾';
          }
          if (p.isDealer) {
            bonusPoints += 10;
            finishLabel += '・連莊';
          }
        } else {
          basePoints = diff * 10;
          finishLabel = tricks >= 4 ? '保本過關' : '未達四棟';
        }
      } else {
        // 簡明積分制（友善清晰）：每棟 +10 分，結尾額外加分
        basePoints = tricks * 10;
        if (isFinisher) {
          if (finishCombo && finishCombo.isZhizun) {
            bonusPoints = 50;
            finishLabel = '至尊結尾';
          } else if (finishCombo && finishCombo.count >= 3) {
            bonusPoints = 40;
            finishLabel = '多張大牌結尾';
          } else if (finishCombo && finishCombo.count === 2) {
            bonusPoints = 30;
            finishLabel = '對子／組合結尾';
          } else {
            bonusPoints = 20;
            finishLabel = '成功結尾';
          }
        } else if (tricks === 0) {
          finishLabel = '本局待發力';
        } else {
          finishLabel = '穩健收棟';
        }
      }

      return {
        playerIndex: idx,
        name: p.name,
        isHuman: p.isHuman,
        isDealer: p.isDealer,
        tricks,
        isFinisher,
        finishLabel,
        basePoints,
        bonusPoints,
        roundTotal: basePoints + bonusPoints
      };
    });
  }

  global.TienGowRules = {
    CATEGORY_LABELS,
    evaluateCombo,
    canBeat,
    getAllValidCombos,
    getBeatingPlays,
    chooseSluffTiles,
    decideAIMove,
    getPlayerSuggestion,
    calculateRoundScores
  };
})(window);
