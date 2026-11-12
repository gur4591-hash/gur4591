/**
 * Game 1: 🚀 초고속 비행 포착 (High-Speed Flyby)
 * 화면을 쏜살같이 가로지르는 비행체 속의 숫자를 순간 포착하는 동체시력 게임
 */

class FlybyGame {
  constructor(canvas, onComplete) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onComplete = onComplete;

    this.totalRounds = 7;
    this.currentRound = 0;
    this.score = 0;
    this.correctCount = 0;

    this.state = 'idle'; // 'idle', 'countdown', 'flying', 'waiting_input', 'feedback', 'finished'
    this.targetNumber = 0;
    this.particleTrail = [];
    this.flyer = null;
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

  getSpeedProfile(round) {
    // 라운드별 속도, 체감 시속 km/h, 크기, 궤적 형태
    const profiles = [
      { speed: 14, kmh: '70 km/h', radius: 46, trajectory: 'straight' },
      { speed: 19, kmh: '110 km/h', radius: 42, trajectory: 'straight' },
      { speed: 25, kmh: '160 km/h', radius: 38, trajectory: 'wave' },
      { speed: 32, kmh: '220 km/h', radius: 35, trajectory: 'diagonal' },
      { speed: 40, kmh: '280 km/h', radius: 32, trajectory: 'wave' },
      { speed: 48, kmh: '340 km/h', radius: 30, trajectory: 'straight' },
      { speed: 56, kmh: '400 km/h', radius: 28, trajectory: 'diagonal' },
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
    this.particleTrail = [];
    this.targetNumber = Math.floor(Math.random() * 9) + 1; // 1 ~ 9

    const profile = this.getSpeedProfile(this.currentRound - 1);
    const startFromLeft = Math.random() > 0.5;

    const startX = startFromLeft ? -profile.radius * 2 : this.canvas.width + profile.radius * 2;
    const endX = startFromLeft ? this.canvas.width + profile.radius * 2 : -profile.radius * 2;
    const vx = startFromLeft ? profile.speed : -profile.speed;

    const marginY = 90;
    const startY = marginY + Math.random() * (this.canvas.height - marginY * 2);
    const targetY = marginY + Math.random() * (this.canvas.height - marginY * 2);

    this.flyer = {
      x: startX,
      y: startY,
      startX,
      startY,
      targetY,
      vx,
      vy: (targetY - startY) / (Math.abs(endX - startX) / profile.speed),
      radius: profile.radius,
      number: this.targetNumber,
      profile,
      angle: 0,
      startTime: 0,
      reachedEnd: false
    };

    // 카운트다운 시작 (3 -> 2 -> 1 -> 발사)
    let countdownNum = 2;
    if (window.soundEngine) window.soundEngine.playCountDown(false);

    this.renderCountdown(countdownNum);

    const interval = setInterval(() => {
      countdownNum--;
      if (countdownNum > 0) {
        if (window.soundEngine) window.soundEngine.playCountDown(false);
        this.renderCountdown(countdownNum);
      } else {
        clearInterval(interval);
        if (window.soundEngine) {
          window.soundEngine.playCountDown(true);
          window.soundEngine.playWhoosh();
        }
        this.launchFlyer();
      }
    }, 700);
  }

  renderCountdown(num) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 안내 문구 및 라운드
    ctx.fillStyle = '#64748b';
    ctx.font = '600 18px Pretendard';
    ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${this.currentRound} / ${this.totalRounds}`, this.canvas.width / 2, 50);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px Pretendard';
    ctx.fillText(`예상 속도: ${this.flyer.profile.kmh} | 날아가는 공 속의 숫자를 보세요!`, this.canvas.width / 2, 80);

    // 카운트다운 숫자
    ctx.fillStyle = '#06b6d4';
    ctx.font = '900 70px Orbitron';
    ctx.shadowColor = '#06b6d4';
    ctx.shadowBlur = 25;
    ctx.fillText(num.toString(), this.canvas.width / 2, this.canvas.height / 2 + 25);
    ctx.shadowBlur = 0;
  }

  launchFlyer() {
    this.state = 'flying';
    this.flyer.startTime = performance.now();
    this.loopFlyer();
  }

  loopFlyer() {
    if (this.state !== 'flying') return;

    this.updateFlyer();
    this.renderFlyer();

    // 화면 통과 완료 체크
    const isOutOfBounds = (this.flyer.vx > 0 && this.flyer.x > this.canvas.width + this.flyer.radius * 2) ||
                          (this.flyer.vx < 0 && this.flyer.x < -this.flyer.radius * 2);

    if (isOutOfBounds) {
      this.state = 'waiting_input';
      this.renderInputPrompt();
      return;
    }

    this.animId = requestAnimationFrame(() => this.loopFlyer());
  }

  updateFlyer() {
    this.flyer.x += this.flyer.vx;
    
    if (this.flyer.profile.trajectory === 'wave') {
      this.flyer.y = this.flyer.startY + Math.sin(this.flyer.x * 0.02) * 50;
    } else {
      this.flyer.y += this.flyer.vy;
    }

    // 잔상 파티클 추가
    this.particleTrail.push({
      x: this.flyer.x,
      y: this.flyer.y,
      radius: this.flyer.radius * 0.9,
      alpha: 0.5,
      color: '#06b6d4'
    });

    if (this.particleTrail.length > 8) {
      this.particleTrail.shift();
    }
  }

  renderFlyer() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 잔상 렌더링
    this.particleTrail.forEach((p, idx) => {
      p.alpha *= 0.75;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * (idx / this.particleTrail.length), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(6, 182, 212, ${p.alpha * 0.4})`;
      ctx.fill();
    });

    const f = this.flyer;
    // 날아가는 원형 구체 외곽 글로우
    ctx.save();
    ctx.shadowColor = '#06b6d4';
    ctx.shadowBlur = 20;

    const grad = ctx.createRadialGradient(f.x - f.radius * 0.3, f.y - f.radius * 0.3, f.radius * 0.1, f.x, f.y, f.radius);
    grad.addColorStop(0, '#67e8f9');
    grad.addColorStop(0.6, '#0891b2');
    grad.addColorStop(1, '#0e7490');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();

    // 테두리
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#cffafe';
    ctx.stroke();
    ctx.restore();

    // 구체 내부 숫자 렌더링
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.floor(f.radius * 1.05)}px Orbitron`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.number.toString(), f.x, f.y + 1);
  }

  renderInputPrompt() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px Pretendard';
    ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${this.currentRound} / ${this.totalRounds}`, this.canvas.width / 2, 60);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 28px Pretendard';
    ctx.fillText('공 속에 있던 숫자는 무엇이었습니까?', this.canvas.width / 2, this.canvas.height / 2 - 30);

    ctx.fillStyle = '#64748b';
    ctx.font = '16px Pretendard';
    ctx.fillText('키보드 숫자키(1~9) 또는 아래 키패드를 누르세요', this.canvas.width / 2, this.canvas.height / 2 + 15);

    // 온스크린 키패드 활성화
    if (window.app) window.app.showKeypad(true);
  }

  submitAnswer(selectedNum) {
    if (this.state !== 'waiting_input') return;
    this.state = 'feedback';
    if (window.app) window.app.showKeypad(false);

    const isCorrect = selectedNum === this.targetNumber;
    const profile = this.flyer.profile;
    const roundScore = isCorrect ? Math.round(profile.speed * 25) : 0;

    if (isCorrect) {
      this.score += roundScore;
      this.correctCount++;
      if (window.soundEngine) window.soundEngine.playSuccess();
    } else {
      if (window.soundEngine) window.soundEngine.playError();
    }

    this.roundData.push({
      round: this.currentRound,
      speedKmh: profile.kmh,
      target: this.targetNumber,
      selected: selectedNum,
      isCorrect,
      score: roundScore
    });

    this.renderFeedback(isCorrect, selectedNum);

    setTimeout(() => {
      this.nextRound();
    }, 1500);
  }

  renderFeedback(isCorrect, selectedNum) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.fillStyle = isCorrect ? '#10b981' : '#f43f5e';
    ctx.font = '900 44px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText(isCorrect ? 'PERFECT HIT!' : 'MISSED!', this.canvas.width / 2, this.canvas.height / 2 - 30);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px Pretendard';
    ctx.fillText(`정답: [ ${this.targetNumber} ]  |  입력한 번호: [ ${selectedNum} ]`, this.canvas.width / 2, this.canvas.height / 2 + 25);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px Pretendard';
    ctx.fillText(`비행 속도: ${this.flyer.profile.kmh}`, this.canvas.width / 2, this.canvas.height / 2 + 65);
  }

  handleKeyDown(e) {
    if (this.state !== 'waiting_input') return;
    const num = parseInt(e.key, 10);
    if (!isNaN(num) && num >= 1 && num <= 9) {
      this.submitAnswer(num);
    }
  }

  finishGame() {
    this.stop();
    const accuracy = Math.round((this.correctCount / this.totalRounds) * 100);
    const finalReport = {
      gameId: 'flyby',
      gameName: '초고속 비행 포착',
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

window.FlybyGame = FlybyGame;
