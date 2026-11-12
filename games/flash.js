/**
 * Game 4: ⚡ 찰나의 플래시 반응 (Flash Reflex)
 * 화면에 불시에 출현하는 타깃을 0.1초 단위의 반사신경으로 탭하는 순발력/시각반응 측정 게임
 */

class FlashGame {
  constructor(canvas, onComplete) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onComplete = onComplete;

    this.totalRounds = 5;
    this.currentRound = 0;
    this.score = 0;
    this.reactionTimes = [];

    this.state = 'idle'; // 'idle', 'waiting', 'flash', 'feedback', 'false_start', 'finished'
    this.target = null;
    this.flashStartTime = 0;
    this.waitTimeout = null;
    this.expireTimeout = null;
    this.roundData = [];

    this.boundPointerDown = this.handlePointerDown.bind(this);
  }

  start() {
    this.currentRound = 0;
    this.score = 0;
    this.reactionTimes = [];
    this.roundData = [];
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    this.nextRound();
  }

  stop() {
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    if (this.waitTimeout) clearTimeout(this.waitTimeout);
    if (this.expireTimeout) clearTimeout(this.expireTimeout);
    this.state = 'finished';
  }

  nextRound() {
    if (this.currentRound >= this.totalRounds) {
      this.finishGame();
      return;
    }

    this.currentRound++;
    this.state = 'waiting';

    this.renderWaiting();

    // 1.5초 ~ 4.0초 사이의 불규칙한 대기 시간
    const waitDelay = 1500 + Math.random() * 2500;

    this.waitTimeout = setTimeout(() => {
      this.triggerFlash();
    }, waitDelay);
  }

  renderWaiting() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 16px Pretendard';
    ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${this.currentRound} / ${this.totalRounds}`, this.canvas.width / 2, 50);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 26px Pretendard';
    ctx.fillText('화면을 주시하세요...', this.canvas.width / 2, this.canvas.height / 2 - 20);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px Pretendard';
    ctx.fillText('타깃이 번쩍이면 즉시 그 위치를 터치/클릭하세요!', this.canvas.width / 2, this.canvas.height / 2 + 25);

    ctx.fillStyle = '#ef4444';
    ctx.font = '14px Pretendard';
    ctx.fillText('※ 미리 누르면 부정출발 처리됩니다', this.canvas.width / 2, this.canvas.height / 2 + 65);
  }

  triggerFlash() {
    this.state = 'flash';
    this.flashStartTime = performance.now();

    // 타깃 위치 및 반경
    const radius = 38 - (this.currentRound * 2); // 라운드별로 약간 작아짐
    const margin = radius + 40;
    const x = margin + Math.random() * (this.canvas.width - margin * 2);
    const y = 80 + radius + Math.random() * (this.canvas.height - 100 - radius * 2);

    this.target = { x, y, radius };

    if (window.soundEngine) window.soundEngine.playTone(950, 'sine', 0.08, 0.3);
    this.renderTarget();

    // 타깃 지속 시간: 최대 1200ms 내에 눌러야 함
    this.expireTimeout = setTimeout(() => {
      if (this.state === 'flash') {
        this.handleMiss();
      }
    }, 1200);
  }

  renderTarget() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const t = this.target;

    // 타깃 펄스 링
    ctx.save();
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 25;

    // 외곽 링
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 12, 0, Math.PI * 2);
    ctx.stroke();

    // 중앙 타깃 본체
    const grad = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, t.radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, '#f43f5e');
    grad.addColorStop(1, '#9f1239');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
    ctx.fill();

    // 조준 십자선
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t.x - t.radius - 8, t.y);
    ctx.lineTo(t.x + t.radius + 8, t.y);
    ctx.moveTo(t.x, t.y - t.radius - 8);
    ctx.lineTo(t.x, t.y + t.radius + 8);
    ctx.stroke();

    ctx.restore();
  }

  handlePointerDown(e) {
    if (this.state === 'waiting') {
      // 부정 출발!
      clearTimeout(this.waitTimeout);
      this.handleFalseStart();
      return;
    }

    if (this.state !== 'flash') return;

    clearTimeout(this.expireTimeout);
    const hitTime = performance.now();
    const reactionMs = Math.round(hitTime - this.flashStartTime);

    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    const dist = Math.hypot(this.target.x - clickX, this.target.y - clickY);
    const isHit = dist <= this.target.radius * 2.0;

    if (isHit) {
      this.handleHit(reactionMs);
    } else {
      this.handleMiss(true);
    }
  }

  handleHit(reactionMs) {
    this.state = 'feedback';
    this.reactionTimes.push(reactionMs);

    // 점수 계산: 200ms 이하 = 최고점, 느릴수록 감점
    let roundScore = Math.max(0, Math.round(250 - (reactionMs - 150) * 0.8));
    this.score += roundScore;

    if (window.soundEngine) window.soundEngine.playSuccess();

    this.roundData.push({
      round: this.currentRound,
      reactionMs,
      status: 'HIT',
      score: roundScore
    });

    this.renderFeedback(true, reactionMs);

    setTimeout(() => {
      this.nextRound();
    }, 1500);
  }

  handleMiss(offTarget = false) {
    this.state = 'feedback';
    if (window.soundEngine) window.soundEngine.playError();

    this.roundData.push({
      round: this.currentRound,
      reactionMs: 999,
      status: offTarget ? '빗나감' : '시간 초과',
      score: 0
    });

    this.renderFeedback(false, 0, offTarget ? '타깃을 빗나갔습니다!' : '반응 시간 초과!');

    setTimeout(() => {
      this.nextRound();
    }, 1500);
  }

  handleFalseStart() {
    this.state = 'false_start';
    if (window.soundEngine) window.soundEngine.playError();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.fillStyle = '#f43f5e';
    ctx.font = '900 36px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText('FALSE START!', this.canvas.width / 2, this.canvas.height / 2 - 20);

    ctx.fillStyle = '#fca5a5';
    ctx.font = '600 18px Pretendard';
    ctx.fillText('타깃이 나타나기 전에 화면을 눌렀습니다.', this.canvas.width / 2, this.canvas.height / 2 + 25);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px Pretendard';
    ctx.fillText('잠시 후 이번 라운드를 다시 시작합니다.', this.canvas.width / 2, this.canvas.height / 2 + 65);

    setTimeout(() => {
      this.nextRound();
    }, 1800);
  }

  renderFeedback(isHit, reactionMs, message) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (isHit) {
      let rating = '보통';
      let ratingColor = '#94a3b8';

      if (reactionMs <= 180) {
        rating = '⚡ 초인적 (GOD-LIKE)';
        ratingColor = '#a855f7';
      } else if (reactionMs <= 220) {
        rating = '🔥 프로게이머급 (ELITE)';
        ratingColor = '#06b6d4';
      } else if (reactionMs <= 260) {
        rating = '✨ 우수 (SUPERIOR)';
        ratingColor = '#10b981';
      } else if (reactionMs <= 310) {
        rating = '👍 양호 (NORMAL)';
        ratingColor = '#f59e0b';
      }

      ctx.fillStyle = ratingColor;
      ctx.font = '900 48px Orbitron';
      ctx.textAlign = 'center';
      ctx.fillText(`${reactionMs} ms`, this.canvas.width / 2, this.canvas.height / 2 - 20);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 22px Pretendard';
      ctx.fillText(`반응 등급: ${rating}`, this.canvas.width / 2, this.canvas.height / 2 + 30);
    } else {
      ctx.fillStyle = '#f43f5e';
      ctx.font = '900 38px Orbitron';
      ctx.textAlign = 'center';
      ctx.fillText('MISSED!', this.canvas.width / 2, this.canvas.height / 2 - 20);

      ctx.fillStyle = '#fca5a5';
      ctx.font = '600 20px Pretendard';
      ctx.fillText(message, this.canvas.width / 2, this.canvas.height / 2 + 30);
    }
  }

  finishGame() {
    this.stop();
    const validTimes = this.reactionTimes;
    const avgMs = validTimes.length > 0 ? Math.round(validTimes.reduce((a, b) => a + b, 0) / validTimes.length) : 999;
    const bestMs = validTimes.length > 0 ? Math.min(...validTimes) : 999;

    const finalReport = {
      gameId: 'flash',
      gameName: '찰나의 플래시 반응',
      score: this.score,
      maxScore: 1000,
      avgMs,
      bestMs,
      hitCount: validTimes.length,
      totalRounds: this.totalRounds,
      roundData: this.roundData
    };

    if (window.soundEngine) window.soundEngine.playComplete();
    if (this.onComplete) this.onComplete(finalReport);
  }
}

window.FlashGame = FlashGame;
