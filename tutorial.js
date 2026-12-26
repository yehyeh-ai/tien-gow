/**
 * 天九牌統一初學者教學模組（5 關一氣呵成）
 * 第 1 關（step 0）：天九牌的由來（歷史淵源、32 張組成與特色）
 * 第 2 關（step 1）：逐張認識牌面（21 種／32 張純點數大牌逐張導覽 ＋ 互動找牌小測驗）
 * 第 3 關（step 2）：文打文、武打武與墊牌
 * 第 4 關（step 3）：對子與文武牌組合
 * 第 5 關（step 4）：4 張牌實戰小演練
 */
(function (global) {
  'use strict';

  const Tiles = global.TienGowTiles;
  const Rules = global.TienGowRules;
  const Audio = global.TienGowAudio;

  const TOTAL_STEPS = 5;
  let currentStep = 0;
  const completedSteps = new Set();
  let onFinishToEasy = null;

  // 第 2 關（逐張認牌 + 找牌小測驗）狀態
  let recognizeSubMode = 'tour'; // 'tour' | 'quiz'
  let tourIndex = 0;
  const tourSeen = new Set([0]);
  let quizIdx = 0;

  // 第 3、4、5 關狀態
  let lesson3Stage = 0;
  let lesson3SelectedId = null;
  let lesson4Stage = 0;
  let lesson4SelectedIds = [];
  let lessonTransitioning = false;
  let miniGame = null;
  let miniTimer = null;

  const RECOGNIZE_QUIZZES = [
    {
      prompt: '找牌測驗 1/3：請點出文子最大的【天牌】（6-6）',
      targetKeys: ['tian'],
      success: '答對了！天牌上下各六點、紅黑對稱，是文子最大牌。'
    },
    {
      prompt: '找牌測驗 2/3：請點出武子八點中的【平八】（2-6）',
      targetKeys: ['za8a'],
      success: '答對了！上 2 橫排、下 6 雙直列就是平八（2-6），和斜八（3-5）同為雜八！'
    },
    {
      prompt: '找牌測驗 3/3：請點出能與「二四」合稱至尊對的【丁三】（1-2）',
      targetKeys: ['ding3'],
      success: '太棒了！全部 3 題認牌測驗過關，可以進入下一關學習比大小囉！'
    }
  ];

  const LESSON3_SCENARIOS = [
    {
      title: '練習 1/3：文打文',
      prompt: '對手打出文子【人牌】。請點選一張「更大的文子」壓過去！',
      opponentKey: 'ren',
      handKeys: ['tian', 'za9a', 'mei', 'lingliu'],
      needSluff: false,
      explainWrong: (tile) => {
        if (tile.category === 'military') return '這張是「武子」，規則是文打文、武打武，武子不能壓文子喔！';
        return `${tile.fullName}比人牌小，請選擇比人牌更大的文子（例如天牌）。`;
      },
      successMsg: '漂亮！天牌（文子第 1）成功壓過人牌（文子第 3）！'
    },
    {
      title: '練習 2/3：武打武',
      prompt: '對手打出武子【紅七（雜七）】。請點選一張「更大的武子」壓過去！',
      opponentKey: 'za7a',
      handKeys: ['di', 'za9b', 'za5a', 'ding3'],
      needSluff: false,
      explainWrong: (tile) => {
        if (tile.category === 'civil') return '地牌雖然很大，但它是「文子」，不能用來壓武子喔！';
        return `${tile.fullName}比雜七小，請挑一張點數更大的武子（例如雜九）。`;
      },
      successMsg: '答對了！雜九（9 點）順利壓過雜七（7 點）！'
    },
    {
      title: '練習 3/3：打不過就墊牌',
      prompt: '對手打出文子最大的【天牌】！場上沒牌能壓它，請選一張小牌按下「確認墊牌（蓋牌棄權）」。',
      opponentKey: 'tian',
      handKeys: ['di', 'za8a', 'lingliu', 'ding3'],
      needSluff: true,
      successMsg: '完全正確！打不過時挑小牌墊掉，把大牌（地牌、平八）留到下一回合！'
    }
  ];

  const LESSON4_SCENARIOS = [
    {
      title: '組合 1/3：經典文武牌【天九】',
      prompt: '請從下方選出 2 張牌，組成最強的文武組合「天九」（天牌＋雜九）',
      trayKeys: ['tian', 'di', 'za9a', 'za7a', 'mei', 'ding3'],
      check: (tiles) => {
        const c = Rules.evaluateCombo(tiles, { allowThreeFour: false });
        return c && c.type === 'mixed_pair' && c.rank === 4;
      },
      hintWrong: '提示：需要 1 張「天牌 (6-6)」搭配 1 張「雜九 (4-5)」。',
      successMsg: '成功湊出【天九】！天九 > 地八 > 人七 > 和五，是最具代表性的文武牌！'
    },
    {
      title: '組合 2/3：最強武對【至尊對】',
      prompt: '請選出 2 張牌，組成無人能敵的武對之王「至尊對」（二四＋丁三）',
      trayKeys: ['daji6', 'ding3', 'za9a', 'za9b', 'ren', 'he'],
      check: (tiles) => {
        const c = Rules.evaluateCombo(tiles, { allowThreeFour: false });
        return c && c.isZhizun;
      },
      hintWrong: '提示：至尊對是由「二四（大雞六）」與「丁三（一二）」這兩張武子組成。',
      successMsg: '太厲害了！【至尊對】壓倒所有武對（雜九對～雜五對），領牌出擊無人能壓！'
    },
    {
      title: '組合 3/3：文對【雙地】',
      prompt: '請選出 2 張一模一樣的文子，組成強力的「雙地」文對！',
      trayKeys: ['di', 'di', 'ban', 'za8a', 'za8b', 'ping'],
      check: (tiles) => {
        const c = Rules.evaluateCombo(tiles, { allowThreeFour: false });
        return c && c.type === 'civil_pair' && c.rank === 10;
      },
      hintWrong: '提示：找出兩張相同的「地牌（上下各一紅點）」。',
      successMsg: '第四關過關！文對、武對與文武牌您都掌握了，最後來場實戰小演練！'
    }
  ];

  function getStageEl() { return document.getElementById('tutorial-stage'); }
  function getFeedbackEl() { return document.getElementById('tut-feedback-bar'); }

  function setFeedback(text, kind = '') {
    const el = getFeedbackEl();
    if (!el) return;
    el.textContent = text;
    el.className = 'tut-feedback-bar' + (kind ? ` tut-feedback-bar--${kind}` : '');
  }

  function updateStepperUI() {
    document.querySelectorAll('[data-tut-step]').forEach((btn) => {
      const idx = Number(btn.dataset.tutStep);
      btn.classList.toggle('step-tab--active', idx === currentStep);
      btn.classList.toggle('step-tab--done', completedSteps.has(idx));
    });

    const prevBtn = document.getElementById('btn-tut-prev');
    const nextBtn = document.getElementById('btn-tut-next');
    if (prevBtn) prevBtn.disabled = currentStep === 0;
    if (nextBtn) {
      if (currentStep === 0) {
        nextBtn.textContent = '開始逐張認牌 →';
      } else if (currentStep === TOTAL_STEPS - 1) {
        nextBtn.textContent = '前往新手簡易玩法 →';
      } else {
        nextBtn.textContent = '下一關 →';
      }
    }

    const homeProgress = document.getElementById('home-tutorial-progress');
    if (homeProgress) {
      homeProgress.textContent = completedSteps.size > 0
        ? `已完成 ${completedSteps.size} / ${TOTAL_STEPS} 關`
        : `${TOTAL_STEPS} 關完整引導`;
    }
  }

  function clearMiniTimer() {
    lessonTransitioning = false;
    if (miniTimer) {
      clearTimeout(miniTimer);
      miniTimer = null;
    }
  }

  // ==================== 第 1 關：天九牌的由來 ====================
  function renderOriginStep() {
    completedSteps.add(0);
    updateStepperUI();

    const stage = getStageEl();
    stage.innerHTML = `
      <div class="tut-card tut-card--origin">
        <div class="intro-hero">
          <div id="tut-origin-tiles" class="intro-origin-tiles" aria-hidden="true"></div>
          <div class="intro-hero-copy">
            <span class="mode-badge mode-badge--gold">經典傳承・三十二張骨牌</span>
            <h1 class="intro-title">天九牌的由來</h1>
            <p class="intro-lead">源遠流長的傳統骨牌遊戲，在方寸點數之間蘊藏天地人和與出牌智慧。</p>
          </div>
        </div>

        <div class="origin-grid">
          <article class="origin-card">
            <div class="origin-card__icon" aria-hidden="true">📜</div>
            <h2 class="origin-card__title">源自宋代「宣和牌」</h2>
            <p class="origin-card__desc">天九牌又稱骨牌，相傳起於宋代「宣和牌」。古時多以象牙、牛骨或竹木雕琢紅黑點數，流傳數百年至今依然深受喜愛。</p>
          </article>

          <article class="origin-card">
            <div class="origin-card__icon" aria-hidden="true">🎲</div>
            <h2 class="origin-card__title">兩顆骰子變化出 32 張牌</h2>
            <p class="origin-card__desc">兩顆骰子共有 21 種點數組合：其中 <strong>11 種各配 2 張相同牌稱為「文子」（22 張）</strong>，其餘 <strong>10 種各 1 張稱為「武子」（10 張）</strong>，共 32 張。</p>
          </article>

          <article class="origin-card">
            <div class="origin-card__icon" aria-hidden="true">⚖️</div>
            <h2 class="origin-card__title">天地人和・文武分途</h2>
            <p class="origin-card__desc">文子以「天、地、人、和」領銜，武子依點數大小排列（並含最強武對「至尊」）。玩法講究「文打文、武打武」，步步皆有策略樂趣。</p>
          </article>
        </div>
      </div>
    `;

    const originTiles = document.getElementById('tut-origin-tiles');
    ['tian', 'di', 'ren', 'he'].forEach((k) => {
      originTiles.appendChild(Tiles.createTileElement(Tiles.getSampleTile(k), { size: 'md', showLabel: true }));
    });
  }

  // ==================== 第 2 關：逐張認識牌面（21 種／32 張 ＋ 找牌小測驗） ====================
  function renderRecognizeStep() {
    const stage = getStageEl();
    const specs = Tiles.TILE_SPECS;
    const total = specs.length; // 21 種圖樣（32 張）
    const quizDone = quizIdx >= RECOGNIZE_QUIZZES.length;

    if (recognizeSubMode === 'tour') {
      tourIndex = Math.max(0, Math.min(total - 1, tourIndex));
      tourSeen.add(tourIndex);
      if (tourSeen.size >= 5 || tourIndex === total - 1) {
        completedSteps.add(1);
        updateStepperUI();
      }

      const spec = specs[tourIndex];
      const sample = Tiles.getSampleTile(spec.key);
      const isCivil = spec.category === 'civil';
      const badgeClass = isCivil ? 'mode-badge--crimson' : 'mode-badge--gold';
      const badgeText = isCivil
        ? `文子・第 ${12 - spec.rank} 大（同牌共 2 張）`
        : `武子・${spec.points} 點（單張獨特牌面）`;
      const copyNote = spec.count === 2 ? '整副牌有 2 張相同' : '整副牌僅此 1 張';

      stage.innerHTML = `
        <div class="tut-card tut-card--compact">
          <div class="tut-header">
            <div>
              <h2 class="tut-title">第二關｜逐張認識全部 32 張天九牌</h2>
              <p class="tut-sub">文子 11 種（各 2 張＝22 張）＋ 武子 10 張（各 1 張＝10 張），共 21 種點數圖樣。</p>
            </div>
            <div class="seg-group" role="tablist" aria-label="認牌模式切換">
              <button type="button" class="seg-btn seg-btn--active" data-rec-mode="tour">逐張導覽（${tourIndex + 1}/${total}）</button>
              <button type="button" class="seg-btn" data-rec-mode="quiz">${quizDone ? '✓ 找牌測驗（已完成）' : '🎯 找牌小測驗（3題）'}</button>
            </div>
          </div>

          <div class="card-tour-shell">
            <div class="card-tour-stage">
              <div class="card-tour-visual">
                <div id="tour-tile-display" class="tour-tile-display"></div>
              </div>

              <div class="card-tour-info">
                <div class="tour-meta-row">
                  <span class="mode-badge ${badgeClass}">${badgeText}</span>
                  <span class="tour-counter">第 ${tourIndex + 1} / ${total} 種牌面</span>
                </div>
                <h3 class="tour-title">${spec.fullName}</h3>
                <p class="tour-points">上 ${spec.top} 點 ＋ 下 ${spec.bottom} 點 ＝ 共 ${spec.points} 點（${copyNote}）</p>
                <p class="tour-hint">${spec.hint}</p>

                <div class="tour-controls">
                  <button type="button" id="btn-tour-prev" class="ctrl-btn ctrl-btn--lg" ${tourIndex === 0 ? 'disabled' : ''}>← 上一張</button>
                  <button type="button" id="btn-tour-speak" class="ctrl-btn ctrl-btn--lg ctrl-btn--accent">🔊 唸出牌名</button>
                  <button type="button" id="btn-tour-next" class="primary-btn primary-btn--gold">${tourIndex === total - 1 ? '去挑戰找牌測驗 🎯' : '下一張 →'}</button>
                </div>
              </div>
            </div>

            <div class="card-tour-index">
              <div class="tour-index-group">
                <span class="tour-index-label tour-index-label--civil">文子（11 種・各 2 張）</span>
                <div id="tour-index-civil" class="tour-index-pills"></div>
              </div>
              <div class="tour-index-group">
                <span class="tour-index-label tour-index-label--military">武子（10 張・各 1 張）</span>
                <div id="tour-index-military" class="tour-index-pills"></div>
              </div>
            </div>
          </div>
        </div>
      `;

      const displayWrap = document.getElementById('tour-tile-display');
      displayWrap.appendChild(Tiles.createTileElement(sample, { size: 'xl', showLabel: false }));

      const civilIdxWrap = document.getElementById('tour-index-civil');
      const milIdxWrap = document.getElementById('tour-index-military');
      specs.forEach((s, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tour-pill';
        if (idx === tourIndex) btn.classList.add('tour-pill--active');
        else if (tourSeen.has(idx)) btn.classList.add('tour-pill--seen');
        btn.textContent = s.category === 'civil' ? s.name : s.fullName.replace(/（.*）/, '');
        btn.addEventListener('click', () => {
          Audio.playSelect();
          tourIndex = idx;
          renderRecognizeStep();
          Audio.speak(`${s.category === 'civil' ? '文子' : '武子'}，${s.fullName}`);
        });
        (s.category === 'civil' ? civilIdxWrap : milIdxWrap).appendChild(btn);
      });

      document.getElementById('btn-tour-prev').addEventListener('click', () => {
        if (tourIndex > 0) {
          Audio.playSelect();
          tourIndex--;
          renderRecognizeStep();
        }
      });

      document.getElementById('btn-tour-next').addEventListener('click', () => {
        Audio.playSelect();
        if (tourIndex < total - 1) {
          tourIndex++;
          renderRecognizeStep();
        } else {
          recognizeSubMode = 'quiz';
          renderRecognizeStep();
        }
      });

      document.getElementById('btn-tour-speak').addEventListener('click', () => {
        Audio.playSelect();
        Audio.speak(`${isCivil ? '文子' : '武子'}，${spec.fullName}，上${spec.top}點，下${spec.bottom}點，共${spec.points}點`, true);
      });
    } else {
      // 子模式二：全覽 21 種牌面 + 找牌小測驗（3 題）
      const curQ = RECOGNIZE_QUIZZES[Math.min(quizIdx, RECOGNIZE_QUIZZES.length - 1)];

      stage.innerHTML = `
        <div class="tut-card tut-card--compact">
          <div class="tut-header">
            <div>
              <h2 class="tut-title">第二關｜認牌小測驗（全牌面總覽）</h2>
              <p class="tut-sub">${quizDone ? '🎉 恭喜通過 3 題找牌測驗！可以按右下角「下一關」練習比大小。' : curQ.prompt}</p>
            </div>
            <div class="seg-group" role="tablist" aria-label="認牌模式切換">
              <button type="button" class="seg-btn" data-rec-mode="tour">← 回到逐張導覽</button>
              <button type="button" class="seg-btn seg-btn--active" data-rec-mode="quiz">${quizDone ? '✓ 測驗完成' : `🎯 測驗 ${quizIdx + 1}/3`}</button>
            </div>
          </div>

          <div class="tut-panel" style="flex:1 1 auto;">
            <h3 class="tut-panel__title"><span>文子（11 種・每種 2 張相同，共 22 張）</span></h3>
            <div id="tut-quiz-civil" class="tut-tile-row"></div>
            <h3 class="tut-panel__title" style="margin-top:8px;"><span>武子（10 張・各 1 張，共 10 張）</span></h3>
            <div id="tut-quiz-military" class="tut-tile-row"></div>
          </div>
        </div>
      `;

      const civilWrap = document.getElementById('tut-quiz-civil');
      const milWrap = document.getElementById('tut-quiz-military');

      specs.forEach((s) => {
        const sample = Tiles.getSampleTile(s.key);
        const el = Tiles.createTileElement(sample, { size: 'sm', showLabel: true, interactive: true });
        el.addEventListener('click', () => {
          Audio.playSelect();
          Audio.speak(`${s.category === 'civil' ? '文子' : '武子'}，${s.fullName}`);

          if (quizDone) {
            setFeedback(`【${s.fullName}】上 ${s.top} 下 ${s.bottom}（${s.points} 點）— ${s.hint}`);
            return;
          }

          if (curQ.targetKeys.includes(s.key)) {
            Audio.playWinTrick();
            setFeedback(curQ.success, 'ok');
            quizIdx++;
            if (quizIdx >= RECOGNIZE_QUIZZES.length) {
              completedSteps.add(1);
              Audio.playVictory();
              updateStepperUI();
            }
            renderRecognizeStep();
          } else {
            Audio.playError();
            setFeedback(`您點選了【${s.fullName}】（上 ${s.top} 下 ${s.bottom}），請再照上方題目找找看！`, 'err');
          }
        });
        (s.category === 'civil' ? civilWrap : milWrap).appendChild(el);
      });
    }

    // 綁定子模式切換按鈕
    stage.querySelectorAll('[data-rec-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        recognizeSubMode = btn.dataset.recMode;
        if (recognizeSubMode === 'tour') {
          setFeedback('點擊「下一張」或下方索引鍵，逐張認識每一張天九牌。');
        } else {
          setFeedback(quizDone ? '全部認牌測驗已完成！點任一張牌都可複習。' : RECOGNIZE_QUIZZES[quizIdx].prompt);
        }
        renderRecognizeStep();
      });
    });
  }

  // ==================== 第 3 關：比大小與墊牌 ====================
  function renderLesson3() {
    const stage = getStageEl();
    const isAllDone = lesson3Stage >= LESSON3_SCENARIOS.length;
    const sc = LESSON3_SCENARIOS[Math.min(lesson3Stage, LESSON3_SCENARIOS.length - 1)];
    const oppTile = Tiles.getSampleTile(sc.opponentKey, 'tut_opp');
    const handTiles = sc.handKeys.map((k, idx) => Tiles.getSampleTile(k, `tut_h_${idx}`));

    stage.innerHTML = `
      <div class="tut-card">
        <div class="tut-header">
          <div>
            <h2 class="tut-title">第三關｜文打文、武打武與墊牌</h2>
            <p class="tut-sub">同類別（文對文、武對武）才能比大小；若手牌打不過，可任選一張牌「墊牌（蓋牌）」留住大牌。</p>
          </div>
          <span class="mode-badge mode-badge--gold">${isAllDone ? '✓ 全部完成' : sc.title}</span>
        </div>

        <div class="tut-arena">
          <div class="tut-prompt-badge">${isAllDone ? '🎉 第三關練習全部完成！點擊下方「下一關」認識組合牌型。' : sc.prompt}</div>

          <div class="tut-versus">
            <div class="tut-slot-box">
              <span class="tut-slot-label">對手領牌</span>
              <div id="tut-l3-opp"></div>
            </div>
            <div style="font-size:1.6rem; color:var(--gold); font-weight:900;">VS</div>
            <div class="tut-slot-box">
              <span class="tut-slot-label">您的選擇</span>
              <div id="tut-l3-my-slot" style="min-width:96px; min-height:158px; display:flex; align-items:center; justify-content:center; border:2px dashed rgba(230,194,122,0.45); border-radius:14px; padding:8px;">
                <span style="font-size:0.95rem; color:var(--text-muted); font-weight:700;">點選下方手牌</span>
              </div>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; align-items:center; gap:10px; width:100%;">
            <div id="tut-l3-hand" class="tut-tile-row"></div>
            ${sc.needSluff && !isAllDone ? `<button type="button" id="tut-l3-sluff-btn" class="action-btn action-btn--sluff" ${lesson3SelectedId ? '' : 'disabled'}>確認墊牌（蓋牌棄權）</button>` : ''}
          </div>
        </div>
      </div>
    `;

    const oppWrap = document.getElementById('tut-l3-opp');
    oppWrap.appendChild(Tiles.createTileElement(oppTile, { size: 'lg', showLabel: true }));

    const mySlot = document.getElementById('tut-l3-my-slot');
    const handWrap = document.getElementById('tut-l3-hand');

    handTiles.forEach((tile) => {
      const el = Tiles.createTileElement(tile, { size: 'lg', showLabel: true, interactive: !isAllDone });
      if (lesson3SelectedId === tile.id) {
        el.classList.add('domino-tile--selected');
      }
      el.addEventListener('click', () => {
        if (isAllDone || lessonTransitioning) return;
        Audio.playSelect();
        lesson3SelectedId = tile.id;

        if (sc.needSluff) {
          setFeedback(`已選【${tile.fullName}】，請按「確認墊牌（蓋牌棄權）」完成練習。`);
          renderLesson3();
          return;
        }

        const oppCombo = Rules.evaluateCombo([oppTile]);
        const myCombo = Rules.evaluateCombo([tile]);
        if (Rules.canBeat(myCombo, oppCombo)) {
          lessonTransitioning = true;
          Audio.playPlace();
          Audio.playWinTrick();
          Audio.speak(myCombo.speechName);
          mySlot.innerHTML = '';
          mySlot.appendChild(Tiles.createTileElement(tile, { size: 'lg', showLabel: true }));
          setFeedback(sc.successMsg, 'ok');
          lesson3SelectedId = null;
          miniTimer = setTimeout(() => {
            lessonTransitioning = false;
            lesson3Stage++;
            if (lesson3Stage >= LESSON3_SCENARIOS.length) {
              completedSteps.add(2);
              Audio.playVictory();
              updateStepperUI();
            }
            renderLesson3();
          }, 1150);
        } else {
          Audio.playError();
          setFeedback(sc.explainWrong(tile), 'err');
        }
      });
      handWrap.appendChild(el);
    });

    if (sc.needSluff && !isAllDone) {
      const sluffBtn = document.getElementById('tut-l3-sluff-btn');
      if (sluffBtn) {
        sluffBtn.addEventListener('click', () => {
          if (lessonTransitioning) return;
          const chosen = handTiles.find((t) => t.id === lesson3SelectedId);
          if (!chosen) return;
          lessonTransitioning = true;
          Audio.playSluff();
          Audio.playWinTrick();
          mySlot.innerHTML = '';
          mySlot.appendChild(Tiles.createTileElement(chosen, { size: 'lg', faceDown: true }));
          setFeedback(sc.successMsg, 'ok');
          lesson3SelectedId = null;
          miniTimer = setTimeout(() => {
            lessonTransitioning = false;
            lesson3Stage++;
            completedSteps.add(2);
            Audio.playVictory();
            updateStepperUI();
            renderLesson3();
          }, 1100);
        });
      }
    }
  }

  // ==================== 第 4 關：對子與文武牌 ====================
  function renderLesson4() {
    const stage = getStageEl();
    const isAllDone = lesson4Stage >= LESSON4_SCENARIOS.length;
    const sc = LESSON4_SCENARIOS[Math.min(lesson4Stage, LESSON4_SCENARIOS.length - 1)];
    const trayTiles = sc.trayKeys.map((k, idx) => Tiles.getSampleTile(k, `tut4_${lesson4Stage}_${idx}`));

    stage.innerHTML = `
      <div class="tut-card">
        <div class="tut-header">
          <div>
            <h2 class="tut-title">第四關｜認識對子與文武牌</h2>
            <p class="tut-sub">天九牌可以一次出兩張牌！常見雙張包含「文對」、「武對（含至尊對）」與「文武牌（天九、地八、人七、和五）」。</p>
          </div>
          <span class="mode-badge mode-badge--crimson">${isAllDone ? '✓ 全部完成' : sc.title}</span>
        </div>

        <div class="tut-arena">
          <div class="tut-prompt-badge">${isAllDone ? '🎉 您已掌握雙張組合！點擊「下一關」體驗實戰小演練。' : sc.prompt}</div>

          <div id="tut-l4-tray" class="tut-tile-row" style="gap:16px;"></div>

          <div style="display:flex; gap:12px;">
            <button type="button" id="tut-l4-clear" class="action-btn action-btn--ghost" ${lesson4SelectedIds.length === 0 || isAllDone ? 'disabled' : ''}>重新選擇</button>
            <button type="button" id="tut-l4-submit" class="action-btn action-btn--primary" ${lesson4SelectedIds.length !== 2 || isAllDone ? 'disabled' : ''}>驗證組合（已選 ${lesson4SelectedIds.length}/2）</button>
          </div>
        </div>
      </div>
    `;

    const trayWrap = document.getElementById('tut-l4-tray');
    trayTiles.forEach((tile) => {
      const el = Tiles.createTileElement(tile, { size: 'lg', showLabel: true, interactive: !isAllDone });
      if (lesson4SelectedIds.includes(tile.id)) {
        el.classList.add('domino-tile--selected');
      }
      el.addEventListener('click', () => {
        if (isAllDone || lessonTransitioning) return;
        Audio.playSelect();
        if (lesson4SelectedIds.includes(tile.id)) {
          lesson4SelectedIds = lesson4SelectedIds.filter((id) => id !== tile.id);
        } else {
          if (lesson4SelectedIds.length >= 2) lesson4SelectedIds.shift();
          lesson4SelectedIds.push(tile.id);
        }
        renderLesson4();
      });
      trayWrap.appendChild(el);
    });

    const clearBtn = document.getElementById('tut-l4-clear');
    const submitBtn = document.getElementById('tut-l4-submit');

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        lesson4SelectedIds = [];
        renderLesson4();
      });
    }

    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        if (lessonTransitioning) return;
        const chosen = trayTiles.filter((t) => lesson4SelectedIds.includes(t.id));
        if (sc.check(chosen)) {
          lessonTransitioning = true;
          Audio.playPlace();
          Audio.playWinTrick();
          const combo = Rules.evaluateCombo(chosen, { allowThreeFour: false });
          if (combo) Audio.speak(combo.speechName);
          setFeedback(sc.successMsg, 'ok');
          lesson4SelectedIds = [];
          miniTimer = setTimeout(() => {
            lessonTransitioning = false;
            lesson4Stage++;
            if (lesson4Stage >= LESSON4_SCENARIOS.length) {
              completedSteps.add(3);
              Audio.playVictory();
              updateStepperUI();
            }
            renderLesson4();
          }, 1150);
        } else {
          Audio.playError();
          setFeedback(sc.hintWrong, 'err');
        }
      });
    }
  }

  // ==================== 第 5 關：實戰小演練（4 張牌迷你對局） ====================
  function initMiniGame() {
    clearMiniTimer();
    miniGame = {
      playerHand: Tiles.sortHand([
        Tiles.getSampleTile('tian', 'mg_p1'),
        Tiles.getSampleTile('za9a', 'mg_p2'),
        Tiles.getSampleTile('ren', 'mg_p3'),
        Tiles.getSampleTile('lingliu', 'mg_p4')
      ]),
      aiHand: Tiles.sortHand([
        Tiles.getSampleTile('di', 'mg_a1'),
        Tiles.getSampleTile('za8a', 'mg_a2'),
        Tiles.getSampleTile('ban', 'mg_a3'),
        Tiles.getSampleTile('ding3', 'mg_a4')
      ]),
      playerTricks: 0,
      aiTricks: 0,
      leader: 'player',
      turn: 'player',
      leadPlay: null,
      followPlay: null,
      selectedIds: [],
      finished: false,
      banner: '您先領牌！可以試著單出，或同時點選【天牌＋雜九】打出「天九」喔！'
    };
  }

  function renderLesson5() {
    if (!miniGame) initMiniGame();
    const stage = getStageEl();
    const g = miniGame;

    const selectedTiles = g.playerHand.filter((t) => g.selectedIds.includes(t.id));
    let canPlay = false;
    let canSluff = false;
    let playBtnLabel = '出牌';

    if (!g.finished && g.turn === 'player') {
      if (!g.leadPlay) {
        const c = Rules.evaluateCombo(selectedTiles, { allowThreeFour: false });
        if (c) {
          canPlay = true;
          playBtnLabel = `領牌：${c.name}`;
        }
      } else {
        const need = g.leadPlay.combo.count;
        if (selectedTiles.length === need) {
          const c = Rules.evaluateCombo(selectedTiles, { allowThreeFour: false });
          if (c && Rules.canBeat(c, g.leadPlay.combo)) {
            canPlay = true;
            playBtnLabel = `壓牌：${c.name}`;
          } else {
            canSluff = true;
          }
        }
      }
    }

    stage.innerHTML = `
      <div class="tut-card">
        <div class="tut-header">
          <div>
            <h2 class="tut-title">第五關｜實戰小演練（4 棟對決）</h2>
            <p class="tut-sub">親手打完一局 4 張牌的完整天九小對戰！您目前 ${g.playerTricks} 棟 vs 教學對手 ${g.aiTricks} 棟。</p>
          </div>
          <button type="button" id="tut-l5-restart" class="ctrl-btn">🔄 重玩本關</button>
        </div>

        <div class="tut-arena">
          <div class="tut-prompt-badge">${g.banner}</div>

          <div class="tut-versus">
            <div class="tut-slot-box">
              <span class="tut-slot-label">教學對手（剩 ${g.aiHand.length} 張）</span>
              <div id="tut-l5-ai-slot" class="trick-slot__tiles" style="min-height:132px;"></div>
            </div>
            <div class="tut-slot-box">
              <span class="tut-slot-label">您的出牌</span>
              <div id="tut-l5-my-slot" class="trick-slot__tiles" style="min-height:132px;"></div>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; align-items:center; gap:10px; width:100%;">
            <div id="tut-l5-hand" class="tut-tile-row"></div>
            <div style="display:flex; gap:10px;">
              ${g.finished
                ? `<button type="button" id="tut-l5-go-easy" class="primary-btn primary-btn--gold">完成教學・開始新手簡易玩法 →</button>`
                : `
                  <button type="button" id="tut-l5-sluff" class="action-btn action-btn--sluff ${canSluff ? '' : 'hidden'}">墊牌（蓋牌）</button>
                  <button type="button" id="tut-l5-play" class="action-btn action-btn--primary" ${canPlay ? '' : 'disabled'}>${playBtnLabel}</button>
                `
              }
            </div>
          </div>
        </div>
      </div>
    `;

    const aiSlot = document.getElementById('tut-l5-ai-slot');
    const mySlot = document.getElementById('tut-l5-my-slot');

    const renderPlayedInto = (container, play) => {
      if (!play) return;
      play.tiles.forEach((t) => {
        container.appendChild(Tiles.createTileElement(t, { size: 'md', faceDown: Boolean(play.isSluff), showLabel: !play.isSluff }));
      });
    };

    if (g.leadPlay) {
      renderPlayedInto(g.leadPlay.who === 'ai' ? aiSlot : mySlot, g.leadPlay);
    }
    if (g.followPlay) {
      renderPlayedInto(g.followPlay.who === 'ai' ? aiSlot : mySlot, g.followPlay);
    }

    const handWrap = document.getElementById('tut-l5-hand');
    const hintIds = new Set();
    if (!g.finished && g.turn === 'player' && g.leadPlay) {
      const beats = Rules.getBeatingPlays(g.playerHand, g.leadPlay.combo, { allowThreeFour: false });
      beats.forEach((b) => b.tiles.forEach((t) => hintIds.add(t.id)));
    }

    g.playerHand.forEach((tile) => {
      const el = Tiles.createTileElement(tile, { size: 'lg', showLabel: true, interactive: !g.finished && g.turn === 'player' });
      if (g.selectedIds.includes(tile.id)) el.classList.add('domino-tile--selected');
      else if (hintIds.has(tile.id)) el.classList.add('domino-tile--hinted');

      el.addEventListener('click', () => {
        if (g.finished || g.turn !== 'player') return;
        Audio.playSelect();
        if (g.selectedIds.includes(tile.id)) {
          g.selectedIds = g.selectedIds.filter((id) => id !== tile.id);
        } else {
          const maxPick = g.leadPlay ? g.leadPlay.combo.count : 2;
          if (g.selectedIds.length >= maxPick) g.selectedIds.shift();
          g.selectedIds.push(tile.id);
        }
        renderLesson5();
      });
      handWrap.appendChild(el);
    });

    const restartBtn = document.getElementById('tut-l5-restart');
    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        initMiniGame();
        setFeedback('已重新開始實戰小演練！');
        renderLesson5();
      });
    }

    const goEasyBtn = document.getElementById('tut-l5-go-easy');
    if (goEasyBtn && onFinishToEasy) {
      goEasyBtn.addEventListener('click', () => onFinishToEasy());
    }

    const playBtn = document.getElementById('tut-l5-play');
    if (playBtn) {
      playBtn.addEventListener('click', () => handleMiniPlayerAction(false));
    }

    const sluffBtn = document.getElementById('tut-l5-sluff');
    if (sluffBtn) {
      sluffBtn.addEventListener('click', () => handleMiniPlayerAction(true));
    }
  }

  function handleMiniPlayerAction(isSluff) {
    const g = miniGame;
    const chosen = g.playerHand.filter((t) => g.selectedIds.includes(t.id));
    if (chosen.length === 0) return;

    g.playerHand = g.playerHand.filter((t) => !g.selectedIds.includes(t.id));
    g.selectedIds = [];

    if (!g.leadPlay) {
      const combo = Rules.evaluateCombo(chosen, { allowThreeFour: false });
      g.leadPlay = { who: 'player', tiles: chosen, combo, isSluff: false };
      Audio.playPlace();
      Audio.speak(combo.speechName);
      g.turn = 'ai';
      g.banner = `您領牌打出【${combo.name}】，看看對手的回應…`;
      renderLesson5();

      miniTimer = setTimeout(() => {
        const aiMove = Rules.decideAIMove(g.aiHand, combo, { allowThreeFour: false, difficulty: 'easy' });
        const aiIds = new Set(aiMove.tiles.map((t) => t.id));
        g.aiHand = g.aiHand.filter((t) => !aiIds.has(t.id));
        g.followPlay = { who: 'ai', tiles: aiMove.tiles, combo: aiMove.combo, isSluff: aiMove.action === 'sluff' };
        if (aiMove.action === 'sluff') {
          Audio.playSluff();
          g.banner = `對手打不過選擇墊牌！您贏得這 ${combo.count} 棟！`;
        } else {
          Audio.playPlace();
          g.banner = `對手用【${aiMove.combo.name}】壓過，對手贏得這 ${combo.count} 棟！`;
        }
        renderLesson5();
        miniTimer = setTimeout(() => finishMiniTrick(), 1100);
      }, 750);
    } else {
      const combo = isSluff ? null : Rules.evaluateCombo(chosen, { allowThreeFour: false });
      g.followPlay = { who: 'player', tiles: chosen, combo, isSluff };
      if (isSluff) {
        Audio.playSluff();
        g.banner = `您選擇墊牌保留實力，對手收下這 ${g.leadPlay.combo.count} 棟。`;
      } else {
        Audio.playPlace();
        Audio.speak(combo.speechName);
        g.banner = `漂亮！您用【${combo.name}】反壓成功，收下這 ${combo.count} 棟！`;
      }
      g.turn = 'wait';
      renderLesson5();
      miniTimer = setTimeout(() => finishMiniTrick(), 1100);
    }
  }

  function finishMiniTrick() {
    const g = miniGame;
    const count = g.leadPlay.combo.count;
    const winner = (!g.followPlay.isSluff && g.followPlay.combo && Rules.canBeat(g.followPlay.combo, g.leadPlay.combo))
      ? g.followPlay.who
      : g.leadPlay.who;

    if (winner === 'player') {
      g.playerTricks += count;
      Audio.playWinTrick();
    } else {
      g.aiTricks += count;
    }

    g.leadPlay = null;
    g.followPlay = null;

    if (g.playerHand.length === 0) {
      g.finished = true;
      completedSteps.add(4);
      updateStepperUI();
      Audio.playVictory();
      g.banner = `🎉 實戰小演練結束！您共獲得 ${g.playerTricks} 棟，對手 ${g.aiTricks} 棟！`;
      setFeedback('恭喜完成全部五關教學，現在可以進入實戰對局了！', 'ok');
      renderLesson5();
      return;
    }

    g.leader = winner;
    g.turn = winner;
    if (winner === 'player') {
      g.banner = '上一回合您勝出，繼續由您領牌！';
      renderLesson5();
    } else {
      g.banner = '上一回合對手勝出，輪到對手領牌…';
      renderLesson5();
      miniTimer = setTimeout(() => {
        const aiMove = Rules.decideAIMove(g.aiHand, null, { allowThreeFour: false, difficulty: 'easy' });
        const aiIds = new Set(aiMove.tiles.map((t) => t.id));
        g.aiHand = g.aiHand.filter((t) => !aiIds.has(t.id));
        g.leadPlay = { who: 'ai', tiles: aiMove.tiles, combo: aiMove.combo, isSluff: false };
        Audio.playPlace();
        g.turn = 'player';
        g.banner = `對手領牌打出【${aiMove.combo.name}】（${aiMove.combo.typeLabel}），輪到您壓牌或墊牌！`;
        renderLesson5();
      }, 750);
    }
  }

  function renderCurrentStep() {
    clearMiniTimer();
    updateStepperUI();
    if (currentStep === 0) {
      setFeedback('先認識天九牌的由來與 32 張牌的組成，準備好就按「開始逐張認牌」！');
      renderOriginStep();
    } else if (currentStep === 1) {
      setFeedback(recognizeSubMode === 'tour'
        ? '點擊「下一張」或下方索引鍵逐張認識牌面，也可切換右上「找牌小測驗」考考自己！'
        : (quizIdx < RECOGNIZE_QUIZZES.length ? RECOGNIZE_QUIZZES[quizIdx].prompt : '找牌測驗已全部過關！'));
      renderRecognizeStep();
    } else if (currentStep === 2) {
      setFeedback('記得口訣：文打文、武打武，打不過可墊牌！');
      renderLesson3();
    } else if (currentStep === 3) {
      setFeedback('請從牌堆挑出符合題目的 2 張骨牌組成牌型。');
      renderLesson4();
    } else {
      setFeedback('這是一局 4 棟迷你對局，放心試著領牌、壓牌與墊牌！');
      renderLesson5();
    }
  }

  function open(stepIndex, finishCallback) {
    onFinishToEasy = finishCallback || null;
    if (typeof stepIndex === 'number') {
      currentStep = Math.max(0, Math.min(TOTAL_STEPS - 1, stepIndex));
    }
    renderCurrentStep();
  }

  function goToStep(stepIndex) {
    currentStep = Math.max(0, Math.min(TOTAL_STEPS - 1, stepIndex));
    renderCurrentStep();
  }

  function nextStep() {
    if (currentStep < TOTAL_STEPS - 1) {
      currentStep++;
      renderCurrentStep();
    } else if (onFinishToEasy) {
      onFinishToEasy();
    }
  }

  function prevStep() {
    if (currentStep > 0) {
      currentStep--;
      renderCurrentStep();
    }
  }

  function bindEvents() {
    document.querySelectorAll('[data-tut-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSelect();
        goToStep(Number(btn.dataset.tutStep));
      });
    });

    const prevBtn = document.getElementById('btn-tut-prev');
    const nextBtn = document.getElementById('btn-tut-next');
    if (prevBtn) prevBtn.addEventListener('click', () => { Audio.playSelect(); prevStep(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { Audio.playSelect(); nextStep(); });
  }

  global.TienGowTutorial = {
    bindEvents,
    open,
    goToStep,
    clearMiniTimer
  };
})(window);
