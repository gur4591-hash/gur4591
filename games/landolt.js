/**
 * Game 2: 🧭 움직이는 란돌트 C 방향 식별 (Dynamic Landolt C)
 * 실제 안과/스포츠 시력 검사 표준인 란돌트 고리가 움직일 때 틈새 방향을 순간 포착하는 게임
 */

class LandoltGame {
  constructor(canvas, onComplete) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onComplete = onComplete;

    this.totalRounds = 8;
    this.currentRound = 0;
    this.score = 0;
    this.correctCount = 0;

    this.state = 'idle'; // 'idle', 'countdown', 'moving', 'waiting_input', 'feedback', 'finished'
    this.targetDirection = 'right'; // 'up', 'right', 'down', 'left'
    this.targetAngle = 0; // 라디안
    this.ring = null;
    this.animId = null;

    this.roundData = [];
    this.boundKeyDown = this.handleKeyDown.bind(this);
  }

  start() {
    this.currentRound = 0;
    this.score = 0;
    this.correctCount = 0;
    this.roundData = [];
    window.addEventListener('keydown', this.boundKeyDown);
    this.nextRound();
  }

  stop() {
    window.removeEventListener('keydown', this.boundKeyDown);
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    this.state = 'finished';
  }

  getRoundProfile(round) {
    // 라운드별 고리 외경(radius), 이동 속도, 지속 노출 시간(ms)
    const profiles = [
      { radius: 48, speed: 6, duration: 2500, label: 'DVA 0.3' },
      { radius: 42, speed: 8, duration: 2200, label: 'DVA 0.5' },
      { radius: 36, speed: 11, duration: 1900, label: 'DVA 0.7' },
      { radius: 32, speed: 14, duration: 1600, label: 'DVA 0.9' },
      { radius: 28, speed: 18, duration: 1300, label: 'DVA 1.2' },
      { radius: 24, speed: 22, duration: 1100, label: 'DVA 1.5' },
      { radius: 20, speed: 26, duration: 900,  label: 'DVA 1.8' },
      { radius: 17, speed: 31, duration: 750,  label: 'DVA 2.0+ (프로선수)' }
    ];
    return profiles[Math.min(round, profiles.length - 1)];
  }

  nextRound() {
    if (this.currentRound >= this.totalRounds) {
      this.finishGame();
      return;
    }

    this.currentRound++;
    this.state = 'countdown';

    const directions = ['up', 'right', 'down', 'left'];
    this.targetDirection = directions[Math.floor(Math.random() * directions.length)];

    // 방향에 따른 각도 (틈새의 중심 각도)
    // 우: 0, 하: PI/2, 좌: PI, 상: 3*PI/2
    const angleMap = {
      'right': 0,
      'down': Math.PI / 2,
      'left': Math.PI,
      'up': (Math.PI * 3) / 2
    };
    this.targetAngle = angleMap[this.targetDirection];

    const profile = this.getRoundProfile(this.currentRound - 1);

    // 캔버스 내 랜덤 위치 및 속도 벡터
    const margin = profile.radius * 2;
    const startX = margin + Math.random() * (this.canvas.width - margin * 2);
    const startY = margin + Math.random() * (this.canvas.height - margin * 2);

    const moveAngle = Math.random() * Math.PI * 2;
    this.ring = {
      x: startX,
      y: startY,
      vx: Math.cos(moveAngle) * profile.speed,
      vy: Math.sin(moveAngle) * profile.speed,
      radius: profile.radius,
      profile,
      direction: this.targetDirection,
      angle: this.targetAngle,
      startTime: 0,
      trail: []
    };

    let count = 2;
    if (window.soundEngine) window.soundEngine.playCountDown(false);
    this.renderCountdown(count);

    const timer = setInterval(() => {
      count--;
      if (count > 0) {
        if (window.soundEngine) window.soundEngine.playCountDown(false);
        this.renderCountdown(count);
      } else {
        clearInterval(timer);
        if (window.soundEngine) window.soundEngine.playCountDown(true);
        this.launchRing();
      }
    }, 600);
  }

  renderCountdown(num) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 18px Pretendard';
    ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${this.currentRound} / ${this.totalRounds}`, this.canvas.width / 2, 50);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px Pretendard';
    ctx.fillText(`검사 규격: ${this.ring.profile.label} | 고리의 뚫린 방향을 확인하세요!`, this.canvas.width / 2, 80);

    ctx.fillStyle = '#10b981';
    ctx.font = '900 70px Orbitron';
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 25;
    ctx.fillText(num.toString(), this.canvas.width / 2, this.canvas.height / 2 + 25);
    ctx.shadowBlur = 0;
  }

  launchRing() {
    this.state = 'moving';
    this.ring.startTime = performance.now();
    if (window.app) window.app.showDirectionPad(true);
    this.loopRing();
  }

  loopRing() {
    if (this.state !== 'moving') return;

    const elapsed = performance.now() - this.ring.startTime;
    if (elapsed >= this.ring.profile.duration) {
      this.state = 'waiting_input';
      this.renderInputPrompt();
      return;
    }

    this.updateRing();
    this.renderRing();

    this.animId = requestAnimationFrame(() => this.loopRing());
  }

  updateRing() {
    const r = this.ring;
    r.x += r.vx;
    r.y += r.vy;

    // 벽 충돌 반사
    if (r.x - r.radius < 0) {
      r.x = r.radius;
      r.vx *= -1;
    } else if (r.x + r.radius > this.canvas.width) {
      r.x = this.canvas.width - r.radius;
      r.vx *= -1;
    }

    if (r.y - r.radius < 0) {
      r.y = r.radius;
      r.vy *= -1;
    } else if (r.y + r.radius > this.canvas.height) {
      r.y = this.canvas.height - r.radius;
      r.vy *= -1;
    }

    // 잔상 효과
    r.trail.push({ x: r.x, y: r.y });
    if (r.trail.length > 5) r.trail.shift();
  }

  renderRing() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const r = this.ring;

    // 란돌트 C 링 렌더링
    // 표준 규격: 외경 R, 굵기 W = R / 2.5, 틈새 각도 = 약 45도 (PI / 4)
    const gapAngle = Math.PI / 4;
    const startAngle = r.angle + gapAngle / 2;
    const endAngle = r.angle - gapAngle / 2 + Math.PI * 2;
    const lineWidth = Math.max(4, r.radius * 0.4);

    ctx.save();
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 15;
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'butt';

    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius - lineWidth / 2, startAngle, endAngle, false);
    ctx.stroke();

    ctx.restore();
  }

  renderInputPrompt() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px Pretendard';
    ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${this.currentRound} / ${this.totalRounds}`, this.canvas.width / 2, 60);

    ctx.fillStyle = '#34d399';
    ctx.font = '700 28px Pretendard';
    ctx.fillText('고리의 틈새가 뚫린 방향은?', this.canvas.width / 2, this.canvas.height / 2 - 30);

    ctx.fillStyle = '#64748b';
    ctx.font = '16px Pretendard';
    ctx.fillText('키보드 방향키(↑, ↓, ←, →) 또는 화면 컨트롤을 누르세요', this.canvas.width / 2, this.canvas.height / 2 + 15);
  }

  submitAnswer(chosenDir) {
    if (this.state !== 'moving' && this.state !== 'waiting_input') return;
    this.state = 'feedback';
    if (window.app) window.app.showDirectionPad(false);

    const isCorrect = chosenDir === this.targetDirection;
    const roundScore = isCorrect ? Math.round(120 + (this.currentRound * 15)) : 0;

    if (isCorrect) {
      this.score += roundScore;
      this.correctCount++;
      if (window.soundEngine) window.soundEngine.playSuccess();
    } else {
      if (window.soundEngine) window.soundEngine.playError();
    }

    this.roundData.push({
      round: this.currentRound,
      target: this.targetDirection,
      selected: chosenDir,
      isCorrect,
      dvaLevel: this.ring.profile.label,
      score: roundScore
    });

    this.renderFeedback(isCorrect, chosenDir);

    setTimeout(() => {
      this.nextRound();
    }, 1400);
  }

  renderFeedback(isCorrect, chosenDir) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const dirSymbol = {
      up: '▲ 위쪽',
      right: '▶ 오른쪽',
      down: '▼ 아래쪽',
      left: '◀ 왼쪽'
    };

    ctx.fillStyle = isCorrect ? '#10b981' : '#f43f5e';
    ctx.font = '900 44px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText(isCorrect ? 'ACCURATE!' : 'INCORRECT!', this.canvas.width / 2, this.canvas.height / 2 - 30);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px Pretendard';
    ctx.fillText(`정답: [ ${dirSymbol[this.targetDirection]} ] | 선택: [ ${dirSymbol[chosenDir]} ]`, this.canvas.width / 2, this.canvas.height / 2 + 25);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px Pretendard';
    ctx.fillText(`검사 규격: ${this.ring.profile.label}`, this.canvas.width / 2, this.canvas.height / 2 + 65);
  }

  handleKeyDown(e) {
    if (this.state !== 'moving' && this.state !== 'waiting_input') return;

    let dir = null;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dir = 'up';
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dir = 'right';
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dir = 'down';
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dir = 'left';

    if (dir) {
      e.preventDefault();
      this.submitAnswer(dir);
    }
  }

  finishGame() {
    this.stop();
    const accuracy = Math.round((this.correctCount / this.totalRounds) * 100);
    const finalReport = {
      gameId: 'landolt',
      gameName: '란돌트 C 방향 식별',
      score: this.score,
      maxScore: 1000,
      accuracy,
      correctCount: this.correctCount,
      totalRounds: this.totalRounds,
      roundData: this.roundData
    };

    if (window.soundEngine) window.soundEngine.playComplete();
    if (this.onComplete) this.onComplete(finalReport);
  }
}

window.LandoltGame = LandoltGame;
