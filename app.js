/**
 * EyeSpeed Lab - Main Application Controller
 * 네비게이션, 게임 라이프사이클 관리, 결과 분석 및 종합 진단표 렌더링
 */

class EyeSpeedApp {
  constructor() {
    this.currentGame = null;
    this.currentGameId = null;
    this.records = this.loadRecords();

    // DOM 요소 캐싱
    this.lobbyView = document.getElementById('lobby-view');
    this.gameView = document.getElementById('game-view');
    this.resultModal = document.getElementById('result-modal');
    this.diagnosisModal = document.getElementById('diagnosis-modal');
    this.canvas = document.getElementById('game-canvas');
    this.keypadContainer = document.getElementById('keypad-container');
    this.dirpadContainer = document.getElementById('dirpad-container');

    this.soundToggleBtn = document.getElementById('btn-sound-toggle');

    this.initEventListeners();
    this.updateLobbyStats();
  }

  loadRecords() {
    try {
      const saved = localStorage.getItem('eyespeed_lab_records');
      if (saved) return JSON.parse(saved);
    } catch (e) {}

    return {
      flyby: { bestScore: 0, accuracy: 0, playCount: 0 },
      landolt: { bestScore: 0, accuracy: 0, playCount: 0 },
      mot: { bestScore: 0, accuracy: 0, playCount: 0 },
      flash: { bestScore: 0, bestMs: 999, playCount: 0 }
    };
  }

  saveRecords() {
    try {
      localStorage.setItem('eyespeed_lab_records', JSON.stringify(this.records));
    } catch (e) {}
  }

  initEventListeners() {
    // 사운드 토글
    if (this.soundToggleBtn) {
      this.soundToggleBtn.addEventListener('click', () => {
        const isMuted = window.soundEngine.toggleMute();
        this.soundToggleBtn.innerHTML = isMuted
          ? '<span class="text-rose-400">🔇 음소거됨</span>'
          : '<span class="text-cyan-400">🔊 사운드 ON</span>';
      });
    }

    // 로비 게임 카드 클릭
    document.querySelectorAll('[data-start-game]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const gameId = btn.getAttribute('data-start-game');
        this.startGame(gameId);
      });
    });

    // 종합 진단 버튼
    const diagBtn = document.getElementById('btn-total-diagnosis');
    if (diagBtn) {
      diagBtn.addEventListener('click', () => this.showTotalDiagnosis());
    }

    // 온스크린 키패드 (1~9)
    document.querySelectorAll('.num-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.soundEngine) window.soundEngine.playClick();
        const num = parseInt(btn.getAttribute('data-val'), 10);
        if (this.currentGame && typeof this.currentGame.submitAnswer === 'function') {
          this.currentGame.submitAnswer(num);
        }
      });
    });

    // 온스크린 방향키
    document.querySelectorAll('.dir-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.soundEngine) window.soundEngine.playClick();
        const dir = btn.getAttribute('data-dir');
        if (this.currentGame && typeof this.currentGame.submitAnswer === 'function') {
          this.currentGame.submitAnswer(dir);
        }
      });
    });

    // 게임 중 나가기 버튼
    const exitGameBtn = document.getElementById('btn-exit-game');
    if (exitGameBtn) {
      exitGameBtn.addEventListener('click', () => {
        if (confirm('게임을 종료하고 로비로 돌아가시겠습니까?')) {
          this.exitToLobby();
        }
      });
    }

    // 모달 닫기 / 재시작 버튼
    document.getElementById('btn-retry-game')?.addEventListener('click', () => {
      this.closeModal(this.resultModal);
      if (this.currentGameId) this.startGame(this.currentGameId);
    });

    document.getElementById('btn-modal-lobby')?.addEventListener('click', () => {
      this.closeModal(this.resultModal);
      this.exitToLobby();
    });

    document.getElementById('btn-close-diagnosis')?.addEventListener('click', () => {
      this.closeModal(this.diagnosisModal);
    });

    document.getElementById('btn-download-cert')?.addEventListener('click', () => {
      this.downloadDiagnosisCard();
    });

    // 윈도우 리사이즈 대응
    window.addEventListener('resize', () => {
      this.resizeCanvas();
    });
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const container = this.canvas.parentElement;
    const rect = container.getBoundingClientRect();

    // 16:9 비율 유지
    let w = rect.width;
    let h = (w * 9) / 16;
    if (h > window.innerHeight * 0.6) {
      h = window.innerHeight * 0.6;
      w = (h * 16) / 9;
    }

    // 픽셀 비율 2배 (레티나 고해상도)
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = 800 * dpr;
    this.canvas.height = 450 * dpr;

    const ctx = this.canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    // 내부 렌더링 기준 좌표계를 800 x 450으로 고정
    this.canvas.internalWidth = 800;
    this.canvas.internalHeight = 450;
  }

  updateLobbyStats() {
    const r = this.records;
    document.getElementById('stat-flyby').innerText = `${r.flyby.bestScore}점`;
    document.getElementById('stat-landolt').innerText = `${r.landolt.bestScore}점`;
    document.getElementById('stat-mot').innerText = `${r.mot.bestScore}점`;
    document.getElementById('stat-flash').innerText = r.flash.bestMs < 999 ? `${r.flash.bestMs}ms` : '-';

    // 종합 플레이 횟수
    const totalPlays = r.flyby.playCount + r.landolt.playCount + r.mot.playCount + r.flash.playCount;
    const playCountElem = document.getElementById('total-plays-count');
    if (playCountElem) playCountElem.innerText = `${totalPlays}회 측정`;
  }

  startGame(gameId) {
    if (window.soundEngine) window.soundEngine.init();

    this.currentGameId = gameId;
    this.lobbyView.classList.add('hidden');
    this.gameView.classList.remove('hidden');

    this.showKeypad(false);
    this.showDirectionPad(false);

    // 캔버스 크기 조정
    this.resizeCanvas();

    // 캔버스 내부 가상 크기 설정
    const virtCanvas = {
      width: 800,
      height: 450,
      getContext: () => this.canvas.getContext('2d'),
      getBoundingClientRect: () => this.canvas.getBoundingClientRect(),
      addEventListener: (evt, fn) => this.canvas.addEventListener(evt, fn),
      removeEventListener: (evt, fn) => this.canvas.removeEventListener(evt, fn)
    };

    // 게임 타이틀 및 아이콘 세팅
    const titles = {
      flyby: '🚀 초고속 비행 포착 (High-Speed Flyby)',
      landolt: '🧭 란돌트 C 방향 식별 (Dynamic Landolt C)',
      mot: '🎯 다중 객체 추적 (Multi-Object Tracking)',
      flash: '⚡ 찰나의 플래시 반응 (Flash Reflex)'
    };
    document.getElementById('active-game-title').innerText = titles[gameId] || '';

    // 게임 인스턴스 시작
    const onComplete = (report) => this.handleGameComplete(report);

    if (gameId === 'flyby') {
      this.currentGame = new window.FlybyGame(virtCanvas, onComplete);
    } else if (gameId === 'landolt') {
      this.currentGame = new window.LandoltGame(virtCanvas, onComplete);
    } else if (gameId === 'mot') {
      this.currentGame = new window.MOTGame(virtCanvas, onComplete);
    } else if (gameId === 'flash') {
      this.currentGame = new window.FlashGame(virtCanvas, onComplete);
    }

    if (this.currentGame) {
      if (typeof window.trackEvent === 'function') {
        window.trackEvent('game_start', { game_id: gameId });
      }
      this.currentGame.start();
    }
  }

  exitToLobby() {
    if (this.currentGame) {
      this.currentGame.stop();
      this.currentGame = null;
    }
    this.currentGameId = null;
    this.showKeypad(false);
    this.showDirectionPad(false);

    this.gameView.classList.add('hidden');
    this.lobbyView.classList.remove('hidden');
    this.updateLobbyStats();
  }

  showKeypad(show) {
    if (!this.keypadContainer) return;
    if (show) {
      this.keypadContainer.classList.remove('hidden');
    } else {
      this.keypadContainer.classList.add('hidden');
    }
  }

  showDirectionPad(show) {
    if (!this.dirpadContainer) return;
    if (show) {
      this.dirpadContainer.classList.remove('hidden');
    } else {
      this.dirpadContainer.classList.add('hidden');
    }
  }

  handleGameComplete(report) {
    this.showKeypad(false);
    this.showDirectionPad(false);

    // 기록 업데이트
    const rec = this.records[report.gameId];
    rec.playCount = (rec.playCount || 0) + 1;
    if (report.score > rec.bestScore) rec.bestScore = report.score;

    if (report.gameId === 'flash' && report.bestMs < rec.bestMs) {
      rec.bestMs = report.bestMs;
    }
    if (report.accuracy && report.accuracy > (rec.accuracy || 0)) {
      rec.accuracy = report.accuracy;
    }

    this.saveRecords();
    this.updateLobbyStats();

    if (typeof window.trackEvent === 'function') {
      const eventParams = {
        game_id: report.gameId,
        score: report.score
      };
      if (typeof report.accuracy === 'number') eventParams.accuracy = report.accuracy;
      if (typeof report.bestMs === 'number') eventParams.best_ms = report.bestMs;
      window.trackEvent('game_complete', eventParams);
    }

    // 결과 모달 세팅
    document.getElementById('modal-game-name').innerText = report.gameName;
    document.getElementById('modal-final-score').innerText = `${report.score}점`;

    let detailHtml = '';
    if (report.gameId === 'flyby') {
      detailHtml = `
        <div class="flex justify-between border-b border-slate-700/60 pb-2">
          <span class="text-slate-400">적중률</span>
          <span class="font-bold text-cyan-400">${report.accuracy}% (${report.correctCount}/${report.totalRounds})</span>
        </div>
        <div class="flex justify-between border-b border-slate-700/60 pb-2">
          <span class="text-slate-400">최대 포착 속도</span>
          <span class="font-bold text-emerald-400">최대 400 km/h</span>
        </div>
      `;
    } else if (report.gameId === 'landolt') {
      detailHtml = `
        <div class="flex justify-between border-b border-slate-700/60 pb-2">
          <span class="text-slate-400">방향 정확도</span>
          <span class="font-bold text-emerald-400">${report.accuracy}% (${report.correctCount}/${report.totalRounds})</span>
        </div>
        <div class="flex justify-between border-b border-slate-700/60 pb-2">
          <span class="text-slate-400">측정 등급</span>
          <span class="font-bold text-cyan-400">DVA 2.0+ 프로 규격 완료</span>
        </div>
      `;
    } else if (report.gameId === 'mot') {
      detailHtml = `
        <div class="flex justify-between border-b border-slate-700/60 pb-2">
          <span class="text-slate-400">타깃 포착 정확도</span>
          <span class="font-bold text-amber-400">${report.accuracy}% (${report.correctCount}/${report.totalPossible})</span>
        </div>
        <div class="flex justify-between border-b border-slate-700/60 pb-2">
          <span class="text-slate-400">동시 추적 역량</span>
          <span class="font-bold text-cyan-400">최대 4개 타깃 고속 추적</span>
        </div>
      `;
    } else if (report.gameId === 'flash') {
      detailHtml = `
        <div class="flex justify-between border-b border-slate-700/60 pb-2">
          <span class="text-slate-400">평균 반응 속도</span>
          <span class="font-bold text-rose-400">${report.avgMs} ms</span>
        </div>
        <div class="flex justify-between border-b border-slate-700/60 pb-2">
          <span class="text-slate-400">최고 반응 속도</span>
          <span class="font-bold text-purple-400">${report.bestMs} ms</span>
        </div>
      `;
    }

    document.getElementById('modal-detail-stats').innerHTML = detailHtml;
    this.openModal(this.resultModal);
  }

  openModal(modal) {
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  closeModal(modal) {
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // 종합 동체시력 진단표 계산 및 표시
  showTotalDiagnosis() {
    const r = this.records;
    const scores = {
      flyby: r.flyby.bestScore,
      landolt: r.landolt.bestScore,
      mot: r.mot.bestScore,
      flash: r.flash.bestScore
    };

    // 0~1000 종합 합산 평균
    const totalScore = Math.round((scores.flyby + scores.landolt + scores.mot + scores.flash) / 4);

    let tier = 'B';
    let title = '표준 동체시력';
    let desc = '일상생활에 충분한 정상 수준의 동체시력입니다. 꾸준히 훈련하면 순간 포착 속도와 추적 시야가 더욱 날카로워집니다.';
    let tierColor = '#3b82f6';

    if (totalScore >= 880) {
      tier = 'SSS';
      title = '전설의 신의 시야 (Pro God-Eye)';
      desc = '최상위 0.1% 전투기 조종사 및 세계 정상급 e스포츠 프로게이머 수준의 경이로운 동체시력입니다. 눈으로 쫓을 수 없는 속도가 거의 없습니다!';
      tierColor = '#a855f7';
    } else if (totalScore >= 760) {
      tier = 'SS';
      title = '초인적 포착자 (Super Human)';
      desc = '프로 야구 타자, 축구 골키퍼급의 뛰어난 동체시각과 반사신경을 보유하고 있습니다. 순간적인 위험 인지능력이 매우 탁월합니다.';
      tierColor = '#06b6d4';
    } else if (totalScore >= 640) {
      tier = 'S';
      title = '엘리트 시각 에이스 (Elite Vision)';
      desc = '상위 5% 수준의 빼어난 동체시력입니다. 고속으로 움직이는 물체의 세밀한 형태와 방향을 정확히 간파합니다.';
      tierColor = '#10b981';
    } else if (totalScore >= 500) {
      tier = 'A';
      title = '우수 동체시력 (Superior)';
      desc = '평균 이상의 훌륭한 시각 반응 속도와 물체 추적력을 갖추고 있습니다.';
      tierColor = '#f59e0b';
    } else if (totalScore < 300) {
      tier = 'C';
      title = '안구 피로 상태 (Eye Fatigue)';
      desc = '현재 눈의 피로도가 높거나 화면 집중도가 떨어져 있습니다. 가벼운 눈 마사지와 휴식 후 다시 도전해 보세요!';
      tierColor = '#f43f5e';
    }

    document.getElementById('diag-tier').innerText = tier;
    document.getElementById('diag-tier').style.color = tierColor;
    document.getElementById('diag-title').innerText = title;
    document.getElementById('diag-desc').innerText = desc;
    document.getElementById('diag-score').innerText = `${totalScore}점 / 1000점`;

    // 레이더 차트 렌더링
    this.renderRadarChart({
      flyby: Math.min(100, Math.round(scores.flyby / 10)),
      landolt: Math.min(100, Math.round(scores.landolt / 10)),
      mot: Math.min(100, Math.round(scores.mot / 10)),
      flash: Math.min(100, Math.round(scores.flash / 10)),
      stability: Math.min(100, Math.round((scores.flyby + scores.landolt) / 20))
    }, tierColor);

    this.openModal(this.diagnosisModal);

    if (typeof window.trackEvent === 'function') {
      window.trackEvent('diagnosis_view', {
        tier,
        total_score: totalScore
      });
    }
  }

  renderRadarChart(values, accentColor) {
    const canvas = document.getElementById('radar-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = 320 * dpr;
    canvas.height = 320 * dpr;
    ctx.scale(dpr, dpr);

    const cx = 160;
    const cy = 160;
    const maxR = 105;

    ctx.clearRect(0, 0, 320, 320);

    const labels = ['순간 포착력', '동적 해상도', '다중 추적력', '반사 신경', '시야 안정성'];
    const dataKeys = ['flyby', 'landolt', 'mot', 'flash', 'stability'];
    const totalPoints = labels.length;

    // 거미줄 동심원 배경 그리기
    const rings = [0.25, 0.5, 0.75, 1.0];
    rings.forEach(r => {
      ctx.beginPath();
      for (let i = 0; i < totalPoints; i++) {
        const angle = (Math.PI * 2 / totalPoints) * i - Math.PI / 2;
        const x = cx + Math.cos(angle) * (maxR * r);
        const y = cy + Math.sin(angle) * (maxR * r);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // 축 선 및 라벨
    for (let i = 0; i < totalPoints; i++) {
      const angle = (Math.PI * 2 / totalPoints) * i - Math.PI / 2;
      const x = cx + Math.cos(angle) * maxR;
      const y = cy + Math.sin(angle) * maxR;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.stroke();

      // 라벨 텍스트
      const lx = cx + Math.cos(angle) * (maxR + 24);
      const ly = cy + Math.sin(angle) * (maxR + 18);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 12px Pretendard';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[i], lx, ly);
    }

    // 플레이어 능력치 다각형
    ctx.beginPath();
    for (let i = 0; i < totalPoints; i++) {
      const val = Math.max(15, values[dataKeys[i]] || 20); // 최소값 15
      const ratio = val / 100;
      const angle = (Math.PI * 2 / totalPoints) * i - Math.PI / 2;
      const x = cx + Math.cos(angle) * (maxR * ratio);
      const y = cy + Math.sin(angle) * (maxR * ratio);

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();

    ctx.fillStyle = 'rgba(6, 182, 212, 0.35)';
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 각 포인트 꼭짓점 원
    for (let i = 0; i < totalPoints; i++) {
      const val = Math.max(15, values[dataKeys[i]] || 20);
      const ratio = val / 100;
      const angle = (Math.PI * 2 / totalPoints) * i - Math.PI / 2;
      const x = cx + Math.cos(angle) * (maxR * ratio);
      const y = cy + Math.sin(angle) * (maxR * ratio);

      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  downloadDiagnosisCard() {
    // 진단증 카드 다운로드 (캔버스 합성)
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 600;
    offCanvas.height = 750;
    const ctx = offCanvas.getContext('2d');

    // 다크 그라데이션 배경
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 750);
    bgGrad.addColorStop(0, '#0a0e1a');
    bgGrad.addColorStop(1, '#030712');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 600, 750);

    // 테두리 네온
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 3;
    ctx.strokeRect(15, 15, 570, 720);

    // 헤더
    ctx.fillStyle = '#06b6d4';
    ctx.font = '900 28px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText('EYESPEED LAB', 300, 65);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px Pretendard';
    ctx.fillText('공식 동체시력 능력 진단서', 300, 95);

    // 등급
    const tier = document.getElementById('diag-tier').innerText;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 72px Orbitron';
    ctx.fillText(tier, 300, 180);

    const title = document.getElementById('diag-title').innerText;
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 20px Pretendard';
    ctx.fillText(title, 300, 220);

    const score = document.getElementById('diag-score').innerText;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 18px Pretendard';
    ctx.fillText(`종합 평가: ${score}`, 300, 255);

    // 레이더 차트 이미지 복사
    const radar = document.getElementById('radar-canvas');
    if (radar) {
      ctx.drawImage(radar, 150, 280, 300, 300);
    }

    // 푸터
    const now = new Date();
    const dateStr = `${now.getFullYear()}.${now.getMonth() + 1}.${now.getDate()}`;
    ctx.fillStyle = '#64748b';
    ctx.font = '14px Pretendard';
    ctx.fillText(`측정 일시: ${dateStr} | EyeSpeed Lab (gg.gemtalk.site)`, 300, 680);

    // 이미지 저장 다운로드 링크 트리거
    const link = document.createElement('a');
    link.download = `동체시력_진단서_${tier}_${dateStr}.png`;
    link.href = offCanvas.toDataURL('image/png');
    link.click();

    if (typeof window.trackEvent === 'function') {
      window.trackEvent('diagnosis_download', { tier });
    }
  }
}

// DOM 로드 완료 후 인스턴스화
window.addEventListener('DOMContentLoaded', () => {
  window.app = new EyeSpeedApp();
});
