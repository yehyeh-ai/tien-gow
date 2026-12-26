/**
 * 天九牌 32 張骨牌資料定義與立體牌面渲染模組
 * 牌面嚴格僅顯示點數，所有文字標籤皆置於骨牌外部
 */
(function (global) {
  'use strict';

  /**
   * 牌組規格定義（21 種圖樣，合計 32 張）：
   * 文子（civil）11 種各 2 張 = 22 張，rank 11（天）至 1（零霖六）
   * 武子（military）10 張（各 1 張）：
   *   雜九 (4-5, 3-6) rank 9
   *   雜八 (3-5, 2-6) rank 8
   *   雜七 (3-4, 2-5) rank 7
   *   二四 / 大雞六 (2-4) rank 6（與丁三合稱至尊對）
   *   雜五 (1-4, 2-3) rank 5
   *   丁三 / 一二 (1-2) rank 3（與二四合稱至尊對）
   */
  const TILE_SPECS = [
    // ===== 文子 11 種（各 2 張，共 22 張）=====
    { key: 'tian',    name: '天',     fullName: '天牌',   category: 'civil',    rank: 11, points: 12, top: 6, bottom: 6, count: 2, pairGroup: 'tian',    mixGroup: 4, hint: '文子第 1 大。上下各六點、紅黑對稱，與雜九可配成「天九」。' },
    { key: 'di',      name: '地',     fullName: '地牌',   category: 'civil',    rank: 10, points: 2,  top: 1, bottom: 1, count: 2, pairGroup: 'di',      mixGroup: 3, hint: '文子第 2 大。上下各一顆醒目紅點，與雜八可配成「地八」。' },
    { key: 'ren',     name: '人',     fullName: '人牌',   category: 'civil',    rank: 9,  points: 8,  top: 4, bottom: 4, count: 2, pairGroup: 'ren',     mixGroup: 2, hint: '文子第 3 大。上下各四顆紅點，紅豔好辨認，與雜七可配成「人七」。' },
    { key: 'he',      name: '和',     fullName: '和牌',   category: 'civil',    rank: 8,  points: 4,  top: 1, bottom: 3, count: 2, pairGroup: 'he',      mixGroup: 1, hint: '文子第 4 大，又稱鵝牌。上一紅點、下三斜點，與雜五可配成「和五」。' },
    { key: 'mei',     name: '梅',     fullName: '梅花',   category: 'civil',    rank: 7,  points: 10, top: 5, bottom: 5, count: 2, pairGroup: 'mei',     mixGroup: 0, hint: '文子第 5 大。上下各五顆深色點，形似梅花五瓣。' },
    { key: 'chang',   name: '長',     fullName: '長三',   category: 'civil',    rank: 6,  points: 6,  top: 3, bottom: 3, count: 2, pairGroup: 'chang',   mixGroup: 0, hint: '文子第 6 大。上下各三點排成斜線，整齊俐落。' },
    { key: 'ban',     name: '板',     fullName: '板凳',   category: 'civil',    rank: 5,  points: 4,  top: 2, bottom: 2, count: 2, pairGroup: 'ban',     mixGroup: 0, hint: '文子第 7 大。上下各兩點對稱排列，形如方正板凳。' },
    { key: 'fu',      name: '斧',     fullName: '斧頭',   category: 'civil',    rank: 4,  points: 11, top: 5, bottom: 6, count: 2, pairGroup: 'fu',      mixGroup: 0, hint: '文子第 8 大。上五點、下六點共十一點，全為深色點。' },
    { key: 'ping',    name: '屏',     fullName: '紅頭十', category: 'civil',    rank: 3,  points: 10, top: 4, bottom: 6, count: 2, pairGroup: 'ping',    mixGroup: 0, hint: '文子第 9 大。上四紅點、下六深色點共十點，因頂部全紅稱紅頭十。' },
    { key: 'gaoqi',   name: '高腳七', fullName: '高腳七', category: 'civil',    rank: 2,  points: 7,  top: 1, bottom: 6, count: 2, pairGroup: 'gaoqi',   mixGroup: 0, hint: '文子第 10 大。上一紅點、下六深色點，共七點。' },
    { key: 'lingliu', name: '零霖六', fullName: '零霖六', category: 'civil',    rank: 1,  points: 6,  top: 1, bottom: 5, count: 2, pairGroup: 'lingliu', mixGroup: 0, hint: '文子第 11 大（文子最小）。上一紅點、下五深色點，共六點。' },

    // ===== 武子 10 張（各 1 張，共 10 張）=====
    { key: 'za9a',    name: '雜九',   fullName: '紅九（雜九）', category: 'military', rank: 9, points: 9, top: 4, bottom: 5, count: 1, pairGroup: 'za9',    mixGroup: 4, hint: '武單第 1 大（九點）。上四紅點、下五深點，與黑九成「雜九對」，與天牌成「天九」。' },
    { key: 'za9b',    name: '雜九',   fullName: '黑九（雜九）', category: 'military', rank: 9, points: 9, top: 3, bottom: 6, count: 1, pairGroup: 'za9',    mixGroup: 4, hint: '武單第 1 大（九點）。上三下六全深色點，與紅九點數同大、可成「雜九對」。' },
    { key: 'za8a',    name: '雜八',   fullName: '平八（雜八）', category: 'military', rank: 8, points: 8, top: 2, bottom: 6, count: 1, pairGroup: 'za8',    mixGroup: 3, hint: '武單第 2 大（八點）。上二橫排、下六雙直列，點位整齊平直故稱平八；與斜八成「雜八對」，與地牌成「地八」。' },
    { key: 'za8b',    name: '雜八',   fullName: '斜八（雜八）', category: 'military', rank: 8, points: 8, top: 3, bottom: 5, count: 1, pairGroup: 'za8',    mixGroup: 3, hint: '武單第 2 大（八點）。上三斜排、下五梅花點，帶斜向排列故稱斜八；與平八點數同大、可成「雜八對」。' },
    { key: 'za7a',    name: '雜七',   fullName: '紅七（雜七）', category: 'military', rank: 7, points: 7, top: 3, bottom: 4, count: 1, pairGroup: 'za7',    mixGroup: 2, hint: '武單第 3 大（七點）。上三深點、下四紅點，與黑七成「雜七對」，與人牌成「人七」。' },
    { key: 'za7b',    name: '雜七',   fullName: '黑七（雜七）', category: 'military', rank: 7, points: 7, top: 2, bottom: 5, count: 1, pairGroup: 'za7',    mixGroup: 2, hint: '武單第 3 大（七點）。上二下五全深色點，與紅七點數同大、可成「雜七對」。' },
    { key: 'daji6',   name: '二四',   fullName: '二四（大雞六）', category: 'military', rank: 6, points: 6, top: 2, bottom: 4, count: 1, pairGroup: 'zhizun', mixGroup: 0, hint: '武單第 4 大（六點）。上二深點、下四紅點；與「丁三」可組成最強武對「至尊對」。' },
    { key: 'za5a',    name: '雜五',   fullName: '紅五（雜五）', category: 'military', rank: 5, points: 5, top: 1, bottom: 4, count: 1, pairGroup: 'za5',    mixGroup: 1, hint: '武單第 5 大（五點）。上一紅點、下四紅點全紅設計，與黑五成「雜五對」，與和牌成「和五」。' },
    { key: 'za5b',    name: '雜五',   fullName: '黑五（雜五）', category: 'military', rank: 5, points: 5, top: 2, bottom: 3, count: 1, pairGroup: 'za5',    mixGroup: 1, hint: '武單第 5 大（五點）。上二下三全深色點，與紅五點數同大、可成「雜五對」。' },
    { key: 'ding3',   name: '丁三',   fullName: '丁三（一二）', category: 'military', rank: 3, points: 3, top: 1, bottom: 2, count: 1, pairGroup: 'zhizun', mixGroup: 0, hint: '武單最小（三點）。上一紅點、下二深點；雖單張最小，但配「二四」即成無敵「至尊對」！' }
  ];

  const PIP_LAYOUTS = {
    1: [4],
    2: [3, 5],        // 傳統骨牌 2 點為左右橫排（如板凳 2-2 四腳方正、平八 2-6 雙列平齊）
    3: [2, 4, 6],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  function createDeck() {
    const deck = [];
    let idCounter = 1;
    TILE_SPECS.forEach((spec) => {
      for (let copy = 0; copy < spec.count; copy++) {
        deck.push({
          id: `t${idCounter++}`,
          copy,
          ...spec
        });
      }
    });
    return deck;
  }

  function shuffleDeck(tiles) {
    const arr = tiles.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function sortHand(tiles) {
    return tiles.slice().sort((a, b) => {
      if (a.category !== b.category) {
        return a.category === 'civil' ? -1 : 1;
      }
      if (b.rank !== a.rank) return b.rank - a.rank;
      if (a.key !== b.key) return a.key.localeCompare(b.key);
      return a.copy - b.copy;
    });
  }

  function getPipColor(tile, halfValue, posIndex) {
    if (tile.key === 'tian' && halfValue === 6) {
      return (posIndex === 0 || posIndex === 3 || posIndex === 6) ? 'red' : 'dark';
    }
    if (halfValue === 1 || halfValue === 4) {
      return 'red';
    }
    return 'dark';
  }

  function createHalfEl(tile, value) {
    const half = document.createElement('div');
    half.className = `tile-half tile-half--v${value}`;
    const positions = PIP_LAYOUTS[value] || [];

    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('span');
      cell.className = 'pip-cell';
      if (positions.includes(i)) {
        const pip = document.createElement('span');
        const color = getPipColor(tile, value, i);
        pip.className = `pip pip--${color}${value === 1 ? ' pip--large' : ''}`;
        cell.appendChild(pip);
      }
      half.appendChild(cell);
    }
    return half;
  }

  /**
   * 建立一張天九骨牌元件：
   * 骨牌本體 (.domino-tile) 僅包含點數，不含任何文字；
   * 若 showLabel=true，文字標籤 (.tile-ext-label) 置於骨牌外部下方。
   */
  function createTileElement(tile, options = {}) {
    const {
      size = 'md',
      faceDown = false,
      showLabel = true,
      interactive = false
    } = options;

    const unit = document.createElement(interactive ? 'button' : 'div');
    if (interactive) {
      unit.type = 'button';
    }
    unit.className = `tile-unit tile-unit--${size}`;
    if (tile) {
      unit.dataset.tileId = tile.id || tile.key;
      unit.dataset.tileKey = tile.key;
      unit.dataset.category = tile.category;
    }

    const body = document.createElement('div');
    body.className = `domino-tile domino-tile--${size}`;

    if (faceDown || !tile) {
      body.classList.add('domino-tile--back');
      body.innerHTML = `<div class="tile-back-pattern"><span class="tile-back-diamond" aria-hidden="true"></span></div>`;
      unit.setAttribute('aria-label', '蓋牌');
      unit.appendChild(body);
      return unit;
    }

    unit.setAttribute(
      'aria-label',
      `${tile.category === 'civil' ? '文子' : '武子'} ${tile.fullName}，${tile.top}與${tile.bottom}`
    );

    const face = document.createElement('div');
    face.className = 'tile-face';
    face.appendChild(createHalfEl(tile, tile.top));

    const divider = document.createElement('div');
    divider.className = 'tile-divider';
    face.appendChild(divider);

    face.appendChild(createHalfEl(tile, tile.bottom));
    body.appendChild(face);
    unit.appendChild(body);

    if (showLabel) {
      const badge = document.createElement('div');
      badge.className = `tile-ext-label tile-ext-label--${tile.category}`;
      const catTag = tile.category === 'civil' ? '文' : '武';
      badge.innerHTML = `<span class="tile-ext-label__cat">${catTag}</span><span class="tile-ext-label__name">${tile.name}</span>`;
      unit.appendChild(badge);
    }

    return unit;
  }

  function getSampleTile(key, customId) {
    const spec = TILE_SPECS.find((s) => s.key === key);
    if (!spec) return null;
    return { id: customId || `sample_${key}`, copy: 0, ...spec };
  }

  global.TienGowTiles = {
    TILE_SPECS,
    createDeck,
    shuffleDeck,
    sortHand,
    createTileElement,
    getSampleTile
  };
})(window);
