/**
 * 天九牌主控邏輯：設定開關管理、速查表渲染、全螢幕切換、新手簡易與進階實戰牌局
 */
(function (global) {
  'use strict';

  const Tiles = global.TienGowTiles;
  const Rules = global.TienGowRules;
  const Audio = global.TienGowAudio;
  const Tutorial = global.TienGowTutorial;

  const STORAGE_KEY = 'tiengow_settings_v1';

  const DEFAULT_SETTINGS = {
    sound: true,
    voice: false,
    showLabels: true,
    showHints: true,
    autoSort: true,
    textSize: 'normal',     // 'normal' | 'large'
    speed: 'normal',        // 'slow' | 'normal' | 'fast'
    scoring: 'simple',      // 'simple' | 'traditional'
    easyPlayers: 2          // 2 | 4
  };

  const SPEED_DELAYS = {
    slow: 1200,
    normal: 760,
    fast: 400
  };

  let settings = loadSettings();
  let activeScreen = 'tutorial';
  let activeRefTab = 'civil';
  let pendingTimers = [];

  // 對局狀態
  let match = null;

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch (_) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  function clearAllTimers() {
    pendingTimers.forEach((id) => clearTimeout(id));
    pendingTimers = [];
  }

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      pendingTimers = pendingTimers.filter((t) => t !== id);
      fn();
    }, ms);
    pendingTimers.push(id);
    return id;
  }

  // ==================== 設定同步與套用 ====================
  function applySettingsToUI() {
    Audio.setSoundEnabled(settings.sound);
    Audio.setVoiceEnabled(settings.voice);

    document.body.dataset.textSize = settings.textSize;
    document.body.classList.toggle('hide-tile-labels', !settings.showLabels);

    // 頂部快捷開關同步
    document.querySelectorAll('[data-action="toggle-sound"]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(settings.sound));
      const icon = btn.querySelector('[data-sound-icon]');
      const label = btn.querySelector('[data-sound-label]');
      if (icon) icon.textContent = settings.sound ? '🔊' : '🔇';
      if (label) label.textContent = settings.sound ? '音效開' : '音效關';
    });

    document.querySelectorAll('[data-action="toggle-voice"]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(settings.voice));
      const icon = btn.querySelector('[data-voice-icon]');
      const label = btn.querySelector('[data-voice-label]');
      if (icon) icon.textContent = settings.voice ? '🗣️' : '🔇';
      if (label) label.textContent = settings.voice ? '語音開' : '語音關';
    });

    // 設定彈窗內元件同步
    const setChecked = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(val);
    };
    setChecked('opt-sound', settings.sound);
    setChecked('opt-voice', settings.voice);
    setChecked('opt-labels', settings.showLabels);
    setChecked('opt-hints', settings.showHints);
    setChecked('opt-autosort', settings.autoSort);

    document.querySelectorAll('[data-opt-textsize]').forEach((b) => {
      b.classList.toggle('seg-btn--active', b.dataset.optTextsize === settings.textSize);
    });
    document.querySelectorAll('[data-opt-speed]').forEach((b) => {
      b.classList.toggle('seg-btn--active', b.dataset.optSpeed === settings.speed);
    });
    document.querySelectorAll('[data-opt-scoring]').forEach((b) => {
      b.classList.toggle('seg-btn--active', b.dataset.optScoring === settings.scoring);
    });

    // 首頁模式選項同步
    document.querySelectorAll('[data-easy-players]').forEach((b) => {
      b.classList.toggle('pill-btn--active', Number(b.dataset.easyPlayers) === settings.easyPlayers);
    });
    document.querySelectorAll('[data-adv-scoring]').forEach((b) => {
      b.classList.toggle('pill-btn--active', b.dataset.advScoring === settings.scoring);
    });

    // 若對局中即時刷新牌桌（排序／提示／計分標籤）
    if (match && activeScreen === 'game') {
      if (settings.autoSort && match.players[0]) {
        match.players[0].hand = Tiles.sortHand(match.players[0].hand);
      }
      renderGameTable();
    }
  }

  // ==================== 畫面切換與全螢幕 ====================
  function showScreen(name) {
    clearAllTimers();
    Tutorial.clearMiniTimer();
    activeScreen = name;
    document.querySelectorAll('.screen').forEach((s) => {
      s.classList.toggle('screen--active', s.id === `screen-${name}`);
    });
  }

  function toggleFullscreen() {
    const doc = document;
    const el = doc.documentElement;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) req.call(el).catch(() => {});
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) exit.call(doc).catch(() => {});
    }
  }

  function updateFullscreenLabels() {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    document.querySelectorAll('[data-fs-label]').forEach((el) => {
      el.textContent = isFs ? '退出全螢幕' : '全螢幕';
    });
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  // ==================== 首頁英雄區骨牌展示 ====================
  function renderHeroTiles() {
    const wrap = document.getElementById('hero-tiles');
    if (!wrap) return;
    wrap.innerHTML = '';
    ['tian', 'di', 'ren', 'he'].forEach((k) => {
      const t = Tiles.getSampleTile(k);
      wrap.appendChild(Tiles.createTileElement(t, { size: 'md', showLabel: true }));
    });
  }

  // ==================== 牌型大小速查表 ====================
  function renderReferenceModal(tab) {
    activeRefTab = tab || activeRefTab;
    document.querySelectorAll('[data-ref-tab]').forEach((b) => {
      b.classList.toggle('ref-tab--active', b.dataset.refTab === activeRefTab);
    });

    const body = document.getElementById('reference-content');
    if (!body) return;
    body.innerHTML = '';

    if (activeRefTab === 'civil') {
      const grid = document.createElement('div');
      grid.className = 'ref-grid';
      const civils = Tiles.TILE_SPECS.filter((s) => s.category === 'civil');
      civils.forEach((spec, idx) => {
        const card = document.createElement('div');
        card.className = 'ref-item';
        const rankBadge = document.createElement('span');
        rankBadge.className = 'ref-rank';
        rankBadge.textContent = `第 ${idx + 1} 大`;
        const tileEl = Tiles.createTileElement(Tiles.getSampleTile(spec.key), { size: 'md', showLabel: false });
        const nameEl = document.createElement('span');
        nameEl.className = 'ref-name';
        nameEl.textContent = `${spec.fullName}（${spec.points}點）`;
        card.appendChild(rankBadge);
        card.appendChild(tileEl);
        card.appendChild(nameEl);
        grid.appendChild(card);
      });
      body.appendChild(grid);
      return;
    }

    if (activeRefTab === 'military') {
      const grid = document.createElement('div');
      grid.className = 'ref-grid';
      const milGroups = [
        { rankText: '武單第 1 大', keys: ['za9a', 'za9b'], label: '雜九（9點・兩張同大）' },
        { rankText: '武單第 2 大', keys: ['za8a', 'za8b'], label: '雜八（8點・平八 2-6 與 斜八 3-5）' },
        { rankText: '武單第 3 大', keys: ['za7a', 'za7b'], label: '雜七（7點・兩張同大）' },
        { rankText: '武單第 4 大', keys: ['daji6'], label: '二四 / 大雞六（6點）' },
        { rankText: '武單第 5 大', keys: ['za5a', 'za5b'], label: '雜五（5點・兩張同大）' },
        { rankText: '武單第 6 大', keys: ['ding3'], label: '丁三 / 一二（3點）' }
      ];
      milGroups.forEach((g) => {
        const card = document.createElement('div');
        card.className = 'ref-item';
        const r = document.createElement('span');
        r.className = 'ref-rank';
        r.textContent = g.rankText;
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.gap = '6px';
        g.keys.forEach((k) => {
          row.appendChild(Tiles.createTileElement(Tiles.getSampleTile(k), { size: 'md', showLabel: false }));
        });
        const nm = document.createElement('span');
        nm.className = 'ref-name';
        nm.textContent = g.label;
        card.appendChild(r);
        card.appendChild(row);
        card.appendChild(nm);
        grid.appendChild(card);
      });
      body.appendChild(grid);
      return;
    }

    // 組合牌型
    const list = document.createElement('div');
    list.className = 'ref-combo-list';
    const comboSamples = [
      {
        title: '至尊對（最強武對）',
        desc: '由「二四」＋「丁三」組成。壓倒所有武對（雜九對～雜五對），領牌出擊無人能壓！',
        keys: ['daji6', 'ding3']
      },
      {
        title: '文武牌（天九 > 地八 > 人七 > 和五）',
        desc: '天配雜九、地配雜八、人配雜七、和配雜五，僅能由更高階的文武牌壓過。',
        keys: ['tian', 'za9a']
      },
      {
        title: '文對（雙天最大～雙零霖六最小）',
        desc: '兩張完全相同的文子成對出牌，依文子順序比大小。',
        keys: ['tian', 'tian']
      },
      {
        title: '武對（至尊 > 雜九對 > 雜八對 > 雜七對 > 雜五對）',
        desc: '點數相同的兩張武子成對，如紅九＋黑九組成雜九對。',
        keys: ['za9a', 'za9b']
      },
      {
        title: '三文 / 三武（進階玩法）',
        desc: '2 文配 1 武（如雙天配九）稱三文；1 文配 2 武（如一天配雙九）稱三武。',
        keys: ['tian', 'tian', 'za9a']
      },
      {
        title: '四文武聯軍（進階玩法）',
        desc: '2 文配 2 武（如雙天配雙九、雙地配雙八），一次連吃四棟！',
        keys: ['di', 'di', 'za8a', 'za8b']
      }
    ];

    comboSamples.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'ref-combo-card';
      const desc = document.createElement('div');
      desc.className = 'ref-combo-desc';
      desc.innerHTML = `<h4>${item.title}</h4><p>${item.desc}</p>`;
      const tilesDiv = document.createElement('div');
      tilesDiv.className = 'ref-combo-tiles';
      item.keys.forEach((k) => {
        tilesDiv.appendChild(Tiles.createTileElement(Tiles.getSampleTile(k), { size: 'sm', showLabel: false }));
      });
      card.appendChild(desc);
      card.appendChild(tilesDiv);
      list.appendChild(card);
    });
    body.appendChild(list);
  }

  // ==================== 對局建立與發牌 ====================
  function startNewMatch(mode) {
    const isEasy = mode === 'easy';
    const playerCount = isEasy ? settings.easyPlayers : 4;
    const names = playerCount === 2
      ? ['您', '對家']
      : ['您', '右家（東）', '對家（北）', '左家（西）'];
    const seatSlots = playerCount === 2
      ? ['south', 'north']
      : ['south', 'east', 'north', 'west'];

    match = {
      mode, // 'easy' | 'advanced'
      allowThreeFour: !isEasy,
      playerCount,
      roundNumber: 1,
      dealerIndex: 0,
      players: names.map((name, idx) => ({
        index: idx,
        name,
        slot: seatSlots[idx],
        isHuman: idx === 0,
        hand: [],
        wonTricks: 0,
        totalScore: 0
      })),
      // 當前這一墩狀態
      leaderIndex: 0,
      currentTurn: 0,
      trickPlays: [],       // [{ playerIndex, tiles, combo, isSluff }]
      winningPlay: null,    // { playerIndex, tiles, combo }
      selectedIds: [],
      suggestedIds: [],
      busy: false,
      lastTrickResult: null,
      banner: '洗牌發牌中…'
    };

    showScreen('game');
    dealRound();
  }

  function dealRound() {
    clearAllTimers();
    Audio.playShuffle();

    const deck = Tiles.shuffleDeck(Tiles.createDeck());
    match.players.forEach((p, idx) => {
      const slice = deck.slice(idx * 8, (idx + 1) * 8);
      p.hand = (p.isHuman && !settings.autoSort) ? slice : Tiles.sortHand(slice);
      p.wonTricks = 0;
    });

    match.leaderIndex = match.dealerIndex;
    match.currentTurn = match.dealerIndex;
    match.trickPlays = [];
    match.winningPlay = null;
    match.selectedIds = [];
    match.suggestedIds = [];
    match.lastTrickResult = null;
    match.busy = false;

    const dealer = match.players[match.dealerIndex];
    match.banner = `第 ${match.roundNumber} 局開局！由莊家「${dealer.name}」領牌。`;
    Audio.speak(`第${match.roundNumber}局開始`);

    renderGameTable();

    if (!dealer.isHuman) {
      match.busy = true;
      schedule(() => runAITurn(), getDelay());
    }
  }

  function getDelay() {
    return SPEED_DELAYS[settings.speed] || 760;
  }

  // ==================== 牌桌畫面渲染 ====================
  function renderGameTable() {
    if (!match) return;

    const arena = document.getElementById('table-arena');
    arena.dataset.players = String(match.playerCount);

    // 頂部模式與局數顯示
    const modePill = document.getElementById('game-mode-pill');
    if (match.mode === 'easy') {
      modePill.textContent = match.playerCount === 2 ? '新手簡易・二人' : '新手簡易・四人';
      modePill.className = 'mode-pill mode-pill--gold';
    } else {
      modePill.textContent = '進階實戰・正統四人';
      modePill.className = 'mode-pill mode-pill--crimson';
    }

    document.getElementById('game-round-num').textContent = `第 ${match.roundNumber} 局`;
    const activeScoring = match.mode === 'advanced' ? settings.scoring : 'simple';
    document.getElementById('game-scoring-label').textContent =
      activeScoring === 'traditional' ? '傳統算棟制' : '簡明積分制';

    // 繪製各家座位資訊
    match.players.forEach((p) => {
      if (p.isHuman) {
        const southInfo = document.getElementById('seat-south-info');
        const dealerHtml = p.index === match.dealerIndex ? '<span class="dealer-badge">莊</span>' : '';
        southInfo.innerHTML = `
          <span>您</span>
          ${dealerHtml}
          <span>本局 <strong>${p.wonTricks}</strong> 棟</span>
          <span>總分 <strong>${p.totalScore}</strong></span>
        `;
        return;
      }

      const seatEl = document.getElementById(`seat-${p.slot}`);
      if (!seatEl) return;
      const isActive = match.currentTurn === p.index && match.trickPlays.length < match.playerCount;
      const dealerHtml = p.index === match.dealerIndex ? '<span class="dealer-badge">莊</span>' : '';
      const miniBacks = Array.from({ length: p.hand.length }, () => '<span class="mini-back-dot"></span>').join('');

      seatEl.innerHTML = `
        <div class="seat-card ${isActive ? 'seat-card--active' : ''}">
          <div class="seat-head">
            <span class="seat-name">${p.name}</span>
            ${dealerHtml}
          </div>
          <div class="seat-stats">
            <span><strong>${p.wonTricks}</strong> 棟</span>
            <span>積分 <strong>${p.totalScore}</strong></span>
          </div>
          <div class="mini-hand-backs" aria-label="剩餘 ${p.hand.length} 張牌">${miniBacks}</div>
        </div>
      `;
    });

    // 中央橫幅與領牌要求
    document.getElementById('table-banner').textContent = match.banner;
    const reqEl = document.getElementById('trick-requirement');
    const centerTurnLabel = document.getElementById('trick-turn-label');

    if (match.winningPlay) {
      const wc = match.winningPlay.combo;
      reqEl.classList.remove('hidden');
      reqEl.textContent = `目前最大：【${wc.name}】（${wc.typeLabel}・${wc.count} 張）`;
      centerTurnLabel.textContent = `${wc.typeLabel} ${wc.count} 張`;
    } else {
      reqEl.classList.add('hidden');
      const curP = match.players[match.currentTurn];
      centerTurnLabel.textContent = curP ? `${curP.name}領牌` : '等待領牌';
    }

    // 繪製四方出牌槽
    ['north', 'west', 'east', 'south'].forEach((slot) => {
      const slotEl = document.getElementById(`slot-${slot}`);
      if (slotEl) slotEl.innerHTML = '';
    });

    match.trickPlays.forEach((play) => {
      const p = match.players[play.playerIndex];
      const slotEl = document.getElementById(`slot-${p.slot}`);
      if (!slotEl) return;

      const isCurrentWinner = match.winningPlay && match.winningPlay.playerIndex === play.playerIndex;
      const tilesDiv = document.createElement('div');
      tilesDiv.className = 'trick-slot__tiles';

      play.tiles.forEach((t) => {
        const el = Tiles.createTileElement(t, {
          size: play.tiles.length >= 3 ? 'xs' : 'sm',
          faceDown: Boolean(play.isSluff),
          showLabel: !play.isSluff && play.tiles.length >= 2
        });
        if (isCurrentWinner) el.classList.add('domino-tile--winner');
        tilesDiv.appendChild(el);
      });

      const tag = document.createElement('span');
      if (play.isSluff) {
        tag.className = 'trick-slot__tag trick-slot__tag--sluff';
        tag.textContent = '墊牌';
      } else if (isCurrentWinner) {
        tag.className = 'trick-slot__tag trick-slot__tag--win';
        tag.textContent = `★ ${play.combo.name}`;
      } else {
        tag.className = 'trick-slot__tag';
        tag.textContent = play.combo.name;
      }

      slotEl.appendChild(tilesDiv);
      slotEl.appendChild(tag);
    });

    // 繪製玩家手牌與底部操作列
    renderPlayerHandAndControls();
  }

  function renderPlayerHandAndControls() {
    const human = match.players[0];
    const isMyTurn = !match.busy && match.currentTurn === 0 && match.trickPlays.length < match.playerCount && human.hand.length > 0;
    const isLeading = !match.winningPlay;

    // 計算可壓牌高亮（依據「可壓牌高亮輔助」開關）
    const hintedIds = new Set();
    let hasAnyBeat = false;
    if (isMyTurn && !isLeading) {
      const beats = Rules.getBeatingPlays(human.hand, match.winningPlay.combo, {
        allowThreeFour: match.allowThreeFour
      });
      hasAnyBeat = beats.length > 0;
      if (settings.showHints) {
        beats.forEach((b) => b.tiles.forEach((t) => hintedIds.add(t.id)));
      }
    }

    const handWrap = document.getElementById('player-hand');
    handWrap.innerHTML = '';

    human.hand.forEach((tile) => {
      const el = Tiles.createTileElement(tile, {
        size: 'lg',
        showLabel: true,
        interactive: isMyTurn
      });

      if (match.selectedIds.includes(tile.id)) {
        el.classList.add('domino-tile--selected');
      } else if (match.suggestedIds.includes(tile.id)) {
        el.classList.add('domino-tile--suggested');
      } else if (hintedIds.has(tile.id)) {
        el.classList.add('domino-tile--hinted');
      }

      el.addEventListener('click', () => {
        if (!isMyTurn) return;
        onHumanTileClick(tile);
      });
      handWrap.appendChild(el);
    });

    // 驗證目前所選牌組與按鈕狀態
    const selectedTiles = human.hand.filter((t) => match.selectedIds.includes(t.id));
    const statusEl = document.getElementById('selection-status');
    const btnPlay = document.getElementById('btn-play');
    const btnSluff = document.getElementById('btn-sluff');
    const btnClear = document.getElementById('btn-clear-selection');
    const btnHint = document.getElementById('btn-hint');

    btnHint.disabled = !isMyTurn;
    btnClear.disabled = !isMyTurn || selectedTiles.length === 0;
    btnPlay.disabled = true;
    btnSluff.disabled = true;
    btnSluff.classList.add('hidden');
    btnPlay.classList.remove('hidden');
    statusEl.className = 'selection-status';

    if (!isMyTurn) {
      statusEl.textContent = match.trickPlays.length >= match.playerCount
        ? '本回合結算中…'
        : `等待 ${match.players[match.currentTurn]?.name || '對手'} 出牌…`;
      btnPlay.textContent = '出牌';
      return;
    }

    if (isLeading) {
      if (selectedTiles.length === 0) {
        const maxHint = match.allowThreeFour ? '1～4 張合法牌型' : '1 張單牌或 2 張對子／文武牌';
        statusEl.textContent = `輪到您領牌！請點選 ${maxHint}`;
        btnPlay.textContent = '領牌';
      } else {
        const combo = Rules.evaluateCombo(selectedTiles, { allowThreeFour: match.allowThreeFour });
        if (combo) {
          statusEl.textContent = `已選：【${combo.name}】（${combo.typeLabel}）— 可以領牌！`;
          statusEl.classList.add('selection-status--ready');
          btnPlay.disabled = false;
          btnPlay.textContent = `出牌：${combo.name}`;
        } else {
          statusEl.textContent = '這幾張牌無法組成合法牌型，請調整選擇。';
          statusEl.classList.add('selection-status--warn');
          btnPlay.textContent = '出牌';
        }
      }
    } else {
      const reqCount = match.winningPlay.combo.count;
      const winName = match.winningPlay.combo.name;
      const winType = match.winningPlay.combo.typeLabel;

      if (selectedTiles.length < reqCount) {
        if (settings.showHints && !hasAnyBeat) {
          statusEl.textContent = `場上【${winName}】目前無牌可壓，請選 ${reqCount} 張小牌墊牌（已選 ${selectedTiles.length}/${reqCount}）`;
        } else {
          statusEl.textContent = `場上為【${winName}】（${winType}），請選 ${reqCount} 張壓牌或墊牌（已選 ${selectedTiles.length}/${reqCount}）`;
        }
        btnPlay.textContent = '壓牌';
      } else {
        const combo = Rules.evaluateCombo(selectedTiles, { allowThreeFour: match.allowThreeFour });
        if (combo && Rules.canBeat(combo, match.winningPlay.combo)) {
          statusEl.textContent = `已選：【${combo.name}】可壓過【${winName}】！`;
          statusEl.classList.add('selection-status--ready');
          btnPlay.disabled = false;
          btnPlay.textContent = `壓牌：${combo.name}`;
        } else {
          statusEl.textContent = `已選 ${reqCount} 張牌（無法壓過【${winName}】），可按「墊牌（蓋牌）」捨棄`;
          btnPlay.classList.add('hidden');
          btnSluff.classList.remove('hidden');
          btnSluff.disabled = false;
        }
      }
    }
  }

  function onHumanTileClick(tile) {
    Audio.playSelect();
    match.suggestedIds = [];

    if (match.selectedIds.includes(tile.id)) {
      match.selectedIds = match.selectedIds.filter((id) => id !== tile.id);
    } else {
      const maxSelect = match.winningPlay
        ? match.winningPlay.combo.count
        : (match.allowThreeFour ? 4 : 2);
      if (match.selectedIds.length >= maxSelect) {
        match.selectedIds.shift();
      }
      match.selectedIds.push(tile.id);
    }
    renderPlayerHandAndControls();
  }

  function handleHumanSubmit(isSluff) {
    if (!match || match.busy || match.currentTurn !== 0) return;
    const human = match.players[0];
    const chosen = human.hand.filter((t) => match.selectedIds.includes(t.id));
    if (chosen.length === 0) return;

    const isLeading = !match.winningPlay;
    let combo = null;

    if (isLeading) {
      combo = Rules.evaluateCombo(chosen, { allowThreeFour: match.allowThreeFour });
      if (!combo) {
        Audio.playError();
        return;
      }
    } else {
      if (chosen.length !== match.winningPlay.combo.count) return;
      if (!isSluff) {
        combo = Rules.evaluateCombo(chosen, { allowThreeFour: match.allowThreeFour });
        if (!combo || !Rules.canBeat(combo, match.winningPlay.combo)) {
          Audio.playError();
          return;
        }
      }
    }

    match.selectedIds = [];
    match.suggestedIds = [];
    commitPlay(0, chosen, combo, Boolean(isSluff));
  }

  function handleHintButton() {
    if (!match || match.busy || match.currentTurn !== 0) return;
    const human = match.players[0];
    const suggestion = Rules.getPlayerSuggestion(
      human.hand,
      match.winningPlay ? match.winningPlay.combo : null,
      { allowThreeFour: match.allowThreeFour }
    );
    Audio.playHint();
    match.selectedIds = suggestion.tiles.map((t) => t.id);
    match.suggestedIds = suggestion.tiles.map((t) => t.id);
    match.banner = `💡 提示：${suggestion.reason}`;
    renderGameTable();
  }

  // ==================== 回合推進與 AI 思考 ====================
  function commitPlay(playerIndex, tiles, combo, isSluff) {
    const player = match.players[playerIndex];
    const removeIds = new Set(tiles.map((t) => t.id));
    player.hand = player.hand.filter((t) => !removeIds.has(t.id));

    const playRecord = { playerIndex, tiles, combo, isSluff };
    match.trickPlays.push(playRecord);

    if (isSluff) {
      Audio.playSluff();
      match.banner = `${player.name}選擇墊牌（蓋掉 ${tiles.length} 張）`;
    } else {
      Audio.playPlace();
      Audio.speak(`${player.isHuman ? '' : player.name + '，'}${combo.speechName}`);
      if (!match.winningPlay || Rules.canBeat(combo, match.winningPlay.combo)) {
        match.winningPlay = { playerIndex, tiles, combo };
        match.banner = match.trickPlays.length === 1
          ? `${player.name}領牌打出【${combo.name}】（${combo.typeLabel}）`
          : `${player.name}打出【${combo.name}】壓過全場！`;
      }
    }

    // 判斷本回合是否所有人都已出牌
    if (match.trickPlays.length >= match.playerCount) {
      match.busy = true;
      renderGameTable();
      schedule(() => resolveTrick(), getDelay() + 320);
      return;
    }

    // 換下一位
    match.currentTurn = (playerIndex + 1) % match.playerCount;
    const nextPlayer = match.players[match.currentTurn];
    match.busy = !nextPlayer.isHuman;
    renderGameTable();

    if (!nextPlayer.isHuman) {
      schedule(() => runAITurn(), getDelay());
    }
  }

  function runAITurn() {
    if (!match) return;
    const p = match.players[match.currentTurn];
    if (!p || p.isHuman) return;

    const move = Rules.decideAIMove(
      p.hand,
      match.winningPlay ? match.winningPlay.combo : null,
      {
        allowThreeFour: match.allowThreeFour,
        difficulty: match.mode === 'easy' ? 'easy' : 'advanced'
      }
    );

    commitPlay(p.index, move.tiles, move.combo, move.action === 'sluff');
  }

  function resolveTrick() {
    if (!match || !match.winningPlay) return;
    const winnerIdx = match.winningPlay.playerIndex;
    const winner = match.players[winnerIdx];
    const trickCount = match.winningPlay.combo.count;

    winner.wonTricks += trickCount;
    match.lastTrickResult = {
      winnerIndex: winnerIdx,
      combo: match.winningPlay.combo
    };

    if (winner.isHuman) {
      Audio.playWinTrick();
      Audio.speak(`您收下${trickCount}棟`);
    }

    match.banner = `${winner.name}以【${match.winningPlay.combo.name}】勝出，收下 ${trickCount} 棟！`;

    // 檢查是否全部手牌打完 -> 本局結算
    const handLeft = match.players[0].hand.length;
    if (handLeft === 0) {
      renderGameTable();
      schedule(() => finishRound(), 950);
      return;
    }

    // 清空桌面，由本回合勝者領牌下一墩
    match.trickPlays = [];
    match.winningPlay = null;
    match.leaderIndex = winnerIdx;
    match.currentTurn = winnerIdx;
    match.busy = !winner.isHuman;

    renderGameTable();

    if (!winner.isHuman) {
      schedule(() => runAITurn(), getDelay());
    }
  }

  function finishRound() {
    const activeScoring = match.mode === 'advanced' ? settings.scoring : 'simple';
    const breakdown = Rules.calculateRoundScores(
      match.players.map((p) => ({
        name: p.name,
        isHuman: p.isHuman,
        wonTricks: p.wonTricks,
        isDealer: p.index === match.dealerIndex
      })),
      match.lastTrickResult,
      activeScoring
    );

    breakdown.forEach((row) => {
      match.players[row.playerIndex].totalScore += row.roundTotal;
    });

    const finisherIdx = match.lastTrickResult ? match.lastTrickResult.winnerIndex : 0;
    const finisher = match.players[finisherIdx];
    const humanRow = breakdown[0];

    Audio.playVictory();
    Audio.speak(`本局結束，${finisher.name}成功結尾`);

    // 決定下一局莊家（結尾者做莊，原莊家結尾則連莊）
    const isConsecutive = finisherIdx === match.dealerIndex;
    match.dealerIndex = finisherIdx;

    const resultBody = document.getElementById('result-body');
    const scoringTitle = activeScoring === 'traditional' ? '傳統算棟制' : '簡明積分制';
    const heroHeadline = humanRow.isFinisher
      ? `🎉 漂亮收尾！您獲得 ${humanRow.tricks} 棟（+${humanRow.roundTotal} 分）`
      : `本局結束・由「${finisher.name}」成功結尾`;

    const rowsHtml = breakdown
      .slice()
      .sort((a, b) => b.roundTotal - a.roundTotal)
      .map((r) => {
        const total = match.players[r.playerIndex].totalScore;
        const ptsClass = r.roundTotal >= 0 ? 'score-pos' : 'score-neg';
        const ptsText = r.roundTotal >= 0 ? `+${r.roundTotal}` : `${r.roundTotal}`;
        return `
          <tr class="${r.isHuman ? 'result-row--human' : ''}">
            <td><strong>${r.name}</strong>${r.isFinisher ? ' 👑' : ''}</td>
            <td>${r.tricks} 棟</td>
            <td>${r.finishLabel}</td>
            <td class="${ptsClass}">${ptsText}</td>
            <td><strong>${total}</strong></td>
          </tr>
        `;
      })
      .join('');

    resultBody.innerHTML = `
      <div class="result-summary-hero">
        <h3>${heroHeadline}</h3>
        <p>第 ${match.roundNumber} 局（${scoringTitle}）・下一局由「${finisher.name}」${isConsecutive ? '連莊' : '做莊'}</p>
      </div>
      <table class="result-table">
        <thead>
          <tr>
            <th>玩家</th>
            <th>吃棟數</th>
            <th>結算評語</th>
            <th>本局得分</th>
            <th>累計總分</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    openModal('modal-result');
  }

  // ==================== 事件綁定 ====================
  function bindEvents() {
    // 快捷頂部按鈕
    document.querySelectorAll('[data-action="toggle-sound"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.sound = !settings.sound;
        saveSettings();
        applySettingsToUI();
        if (settings.sound) Audio.playSelect();
      });
    });

    document.querySelectorAll('[data-action="toggle-voice"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.voice = !settings.voice;
        saveSettings();
        applySettingsToUI();
        Audio.playSelect();
        if (settings.voice) Audio.speak('已開啟語音報讀');
      });
    });

    document.querySelectorAll('[data-action="toggle-fullscreen"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        toggleFullscreen();
      });
    });

    document.querySelectorAll('[data-action="open-settings"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        openModal('modal-settings');
      });
    });

    document.querySelectorAll('[data-action="open-reference"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        renderReferenceModal(activeRefTab);
        openModal('modal-reference');
      });
    });

    document.querySelectorAll('[data-action="go-home"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        closeModal('modal-result');
        showScreen('home');
      });
    });

    document.querySelectorAll('[data-action="restart-match"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!match) return;
        Audio.playSelect();
        closeModal('modal-result');
        dealRound();
      });
    });

    // 關閉彈窗按鈕與背景點擊
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        closeModal(btn.dataset.closeModal);
      });
    });

    ['modal-settings', 'modal-reference'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', (e) => {
          if (e.target === el) closeModal(id);
        });
      }
    });

    // 首頁選項與啟動按鈕
    document.querySelectorAll('[data-easy-players]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        settings.easyPlayers = Number(btn.dataset.easyPlayers);
        saveSettings();
        applySettingsToUI();
      });
    });

    document.querySelectorAll('[data-adv-scoring]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        settings.scoring = btn.dataset.advScoring;
        saveSettings();
        applySettingsToUI();
      });
    });

    document.getElementById('btn-start-tutorial').addEventListener('click', () => {
      Audio.playSelect();
      showScreen('tutorial');
      Tutorial.open(0, () => startNewMatch('easy'));
    });

    document.getElementById('btn-start-easy').addEventListener('click', () => {
      Audio.playSelect();
      startNewMatch('easy');
    });

    document.getElementById('btn-start-advanced').addEventListener('click', () => {
      Audio.playSelect();
      startNewMatch('advanced');
    });

    // 牌桌玩家動作按鈕
    document.getElementById('btn-play').addEventListener('click', () => handleHumanSubmit(false));
    document.getElementById('btn-sluff').addEventListener('click', () => handleHumanSubmit(true));
    document.getElementById('btn-clear-selection').addEventListener('click', () => {
      if (!match) return;
      Audio.playSelect();
      match.selectedIds = [];
      match.suggestedIds = [];
      renderPlayerHandAndControls();
    });
    document.getElementById('btn-hint').addEventListener('click', handleHintButton);

    // 結算彈窗按鈕
    document.getElementById('btn-result-home').addEventListener('click', () => {
      Audio.playSelect();
      closeModal('modal-result');
      showScreen('home');
    });
    document.getElementById('btn-result-next').addEventListener('click', () => {
      Audio.playSelect();
      closeModal('modal-result');
      if (match) {
        match.roundNumber++;
        dealRound();
      }
    });

    // 設定彈窗內各項開關
    const bindToggle = (id, key, after) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        settings[key] = el.checked;
        saveSettings();
        applySettingsToUI();
        Audio.playSelect();
        if (after) after(el.checked);
      });
    };

    bindToggle('opt-sound', 'sound');
    bindToggle('opt-voice', 'voice', (on) => { if (on) Audio.speak('語音報讀已開啟'); });
    bindToggle('opt-labels', 'showLabels');
    bindToggle('opt-hints', 'showHints');
    bindToggle('opt-autosort', 'autoSort');

    document.querySelectorAll('[data-opt-textsize]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        settings.textSize = btn.dataset.optTextsize;
        saveSettings();
        applySettingsToUI();
      });
    });

    document.querySelectorAll('[data-opt-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        settings.speed = btn.dataset.optSpeed;
        saveSettings();
        applySettingsToUI();
      });
    });

    document.querySelectorAll('[data-opt-scoring]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        settings.scoring = btn.dataset.optScoring;
        saveSettings();
        applySettingsToUI();
      });
    });

    document.getElementById('btn-reset-settings').addEventListener('click', () => {
      Audio.playSelect();
      settings = { ...DEFAULT_SETTINGS };
      saveSettings();
      applySettingsToUI();
    });

    // 速查表分頁
    document.querySelectorAll('[data-ref-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        renderReferenceModal(btn.dataset.refTab);
      });
    });

    document.addEventListener('fullscreenchange', updateFullscreenLabels);
    document.addEventListener('webkitfullscreenchange', updateFullscreenLabels);

    // 停用長按／右鍵選單與圖片拖曳，避免手機／平板誤觸系統選單
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('dragstart', (e) => e.preventDefault());
  }

  function init() {
    renderHeroTiles();
    Tutorial.bindEvents();
    bindEvents();
    applySettingsToUI();
    updateFullscreenLabels();
    // 遊戲開啟先進入整合後的初學者教學第 1 關（天九牌由來）
    Tutorial.open(0, () => startNewMatch('easy'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
