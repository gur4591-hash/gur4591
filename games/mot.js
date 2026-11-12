/**
 * Game 3: 🎯 다중 객체 추적 (Multi-Object Tracking - MOT)
 * 여러 구체 중 목표 타깃들을 눈으로 끝까지 놓치지 않고 추적하는 동체시각 훈련 게임
 */

class MOTGame {
  constructor(canvas, onComplete) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onComplete = onComplete;

    this.totalRounds = 5;
    this.currentRound = 0;
    this.score = 0;
    this.totalTargetsGuessed = 0;
    this.totalPossibleTargets = 0;

    this.state = 'idle'; // 'idle', 'highlight', 'moving', 'guessing', 'feedback', 'finished'
    this.balls = [];
    this.targetIndices = [];
    this.selectedIndices = [];
    this.animId = null;
    this.moveStartTime = 0;
    this.moveDuration = 5500; // 5.5초간 이동

    this.roundData = [];
    this.boundClickHandler = this.handleClick.bind(this);
  }

  start() {
    this.currentRound = 0;
    this.score = 0;
    this.totalTargetsGuessed = 0;
    this.totalPossibleTargets = 0;
    this.roundData = [];
    this.canvas.addEventListener('pointerdown', this.boundClickHandler);
    this.nextRound();
  }

  stop() {
    this.canvas.removeEventListener('pointerdown', this.boundClickHandler);
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    this.state = 'finished';
  }

  getRoundConfig(round) {
    // totalBalls, targetCount, ballSpeed
    const configs = [
      { total: 8,  targets: 3, speed: 4.5, label: '난이도: 보통 (8구체 중 3개 추적)' },
      { total: 8,  targets: 3, speed: 6.0, label: '난이도: 빠름 (8구체 중 3개 추적)' },
      { total: 9,  targets: 4, speed: 5.5, label: '난이도: 정밀 (9구체 중 4개 추적)' },
      { total: 10, targets: 4, speed: 7.0, label: '난이도: 고속 (10구체 중 4개 추적)' },
      { total: 10, targets: 4, speed: 8.5, label: '난이도: 익스트림 (10구체 중 4개 추적)' }
    ];
    return configs[Math.min(round, configs.length - 1)];
  }

  nextRound() {
    if (this.currentRound >= this.totalRounds) {
      this.finishGame();
      return;
    }

    this.currentRound++;
    this.state = 'highlight';
    this.selectedIndices = [];

    const config = this.getRoundConfig(this.currentRound - 1);
    this.totalPossibleTargets += config.targets;

    // 구체 생성 (서로 겹치지 않게)
    this.balls = [];
    const radius = 22;

    for (let i = 0; i < config.total; i++) {
      let x, y, overlapping;
      let attempts = 0;
      do {
        overlapping = false;
        x = radius * 2 + Math.random() * (this.canvas.width - radius * 4);
        y = 60 + radius * 2 + Math.random() * (this.canvas.height - 120 - radius * 2);

        for (const b of this.balls) {
          const dist = Math.hypot(b.x - x, b.y - y);
          if (dist < radius * 2.5) {
            overlapping = true;
            break;
          }
        }
        attempts++;
      } while (overlapping && attempts < 100);

      const angle = Math.random() * Math.PI * 2;
      this.balls.push({
        id: i,
        x,
        y,
        vx: Math.cos(angle) * config.speed,
        vy: Math.sin(angle) * config.speed,
        radius,
        isTarget: false
      });
    }

    // 타겟 구체 무작위 선정
    const indices = Array.from({ length: config.total }, (_, idx) => idx);
    indices.sort(() => Math.random() - 0.5);
    this.targetIndices = indices.slice(0, config.targets);
    this.targetIndices.forEach(idx => {
      this.balls[idx].isTarget = true;
    });

    if (window.soundEngine) window.soundEngine.playCountDown(false);

    // 2초간 타겟 강조 렌더링
    let highlightTimer = 2000;
    const startTime = performance.now();

    const loopHighlight = (time) => {
      const elapsed = time - startTime;
      this.renderHighlight(Math.max(0, 1 - elapsed / highlightTimer));

      if (elapsed < highlightTimer) {
        requestAnimationFrame(loopHighlight);
      } else {
        if (window.soundEngine) window.soundEngine.playWhoosh();
        this.startMoving();
      }
    };
    requestAnimationFrame(loopHighlight);
  }

  renderHighlight(pulseRatio) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 헤더 안내문
    const config = this.getRoundConfig(this.currentRound - 1);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 16px Pretendard';
    ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${this.currentRound} / ${this.totalRounds} | ${config.label}`, this.canvas.width / 2, 40);

    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 24px Pretendard';
    ctx.fillText(`[ 반짝이는 타깃 ${config.targets}개 ]를 눈으로 기억하세요!`, this.canvas.width / 2, 75);

    this.balls.forEach(b => {
      ctx.save();
      if (b.isTarget) {
        // 강조 구체 (앰버/골드 네온)
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 20 + Math.sin(pulseRatio * Math.PI * 4) * 8;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#000000';
        ctx.font = '900 14px Orbitron';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TARGET', b.x, b.y);
      } else {
        // 일반 구체 (뮤트된 다크 시안)
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  startMoving() {
    this.state = 'moving';
    this.moveStartTime = performance.now();
    this.loopMoving();
  }

  loopMoving() {
    if (this.state !== 'moving') return;

    const elapsed = performance.now() - this.moveStartTime;
    if (elapsed >= this.moveDuration) {
      this.state = 'guessing';
      this.renderGuessing();
      return;
    }

    this.updateBalls();
    this.renderMoving(elapsed);

    this.animId = requestAnimationFrame(() => this.loopMoving());
  }

  updateBalls() {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const topMargin = 70;

    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      b.x += b.vx;
      b.y += b.vy;

      // 벽 반사
      if (b.x - b.radius < 0) {
        b.x = b.radius;
        b.vx *= -1;
      } else if (b.x + b.radius > W) {
        b.x = W - b.radius;
        b.vx *= -1;
      }

      if (b.y - b.radius < topMargin) {
        b.y = topMargin + b.radius;
        b.vy *= -1;
      } else if (b.y + b.radius > H) {
        b.y = H - b.radius;
        b.vy *= -1;
      }

      // 구체 간 탄성 충돌
      for (let j = i + 1; j < this.balls.length; j++) {
        const b2 = this.balls[j];
        const dx = b2.x - b.x;
        const dy = b2.y - b.y;
        const dist = Math.hypot(dx, dy);

        if (dist < b.radius + b2.radius) {
          // 겹침 방지 및 방향 반전
          const nx = dx / dist;
          const ny = dy / dist;
          const kx = b.vx - b2.vx;
          const ky = b.vy - b2.vy;
          const p = 2 * (nx * kx + ny * ky) / 2;

          b.vx -= p * nx;
          b.vy -= p * ny;
          b2.vx += p * nx;
          b2.vy += p * ny;
        }
      }
    }
  }

  renderMoving(elapsed) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const timeLeft = Math.max(0, ((this.moveDuration - elapsed) / 1000).toFixed(1));
    ctx.fillStyle = '#64748b';
    ctx.font = '600 16px Pretendard';
    ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${this.currentRound} / ${this.totalRounds}`, this.canvas.width / 2, 40);

    ctx.fillStyle = '#06b6d4';
    ctx.font = '700 24px Orbitron';
    ctx.fillText(`TRACKING IN PROGRESS... ${timeLeft}s`, this.canvas.width / 2, 75);

    // 모든 구체를 동일한 네온 시안으로 렌더링하여 위장
    this.balls.forEach(b => {
      ctx.save();
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 12;

      const grad = ctx.createRadialGradient(b.x - 5, b.y - 5, 2, b.x, b.y, b.radius);
      grad.addColorStop(0, '#a5f3fc');
      grad.addColorStop(0.7, '#0891b2');
      grad.addColorStop(1, '#0e7490');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#cffafe';
      ctx.stroke();
      ctx.restore();
    });
  }

  renderGuessing() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const config = this.getRoundConfig(this.currentRound - 1);
    const remaining = config.targets - this.selectedIndices.length;

    ctx.fillStyle = '#64748b';
    ctx.font = '600 16px Pretendard';
    ctx.textAlign = 'center';
    ctx.fillText(`ROUND ${this.currentRound} / ${this.totalRounds}`, this.canvas.width / 2, 40);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 24px Pretendard';
    ctx.fillText(`원래 타깃 구체를 선택하세요! (남은 선택: ${remaining}개)`, this.canvas.width / 2, 75);

    this.balls.forEach((b, idx) => {
      const isSelected = this.selectedIndices.includes(idx);
      ctx.save();

      if (isSelected) {
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#f59e0b';
      } else {
        ctx.shadowColor = '#06b6d4';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#0891b2';
      }

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();

      if (isSelected) {
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 16px Orbitron';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✓', b.x, b.y);
      }

      ctx.restore();
    });
  }

  handleClick(e) {
    if (this.state !== 'guessing') return;

    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    // 클릭된 구체 찾기
    for (let idx = 0; idx < this.balls.length; idx++) {
      const b = this.balls[idx];
      const dist = Math.hypot(b.x - clickX, b.y - clickY);
      if (dist <= b.radius * 1.5) {
        this.toggleBallSelection(idx);
        break;
      }
    }
  }

  toggleBallSelection(idx) {
    const exists = this.selectedIndices.indexOf(idx);
    if (exists >= 0) {
      this.selectedIndices.splice(exists, 1);
      if (window.soundEngine) window.soundEngine.playClick();
    } else {
      const config = this.getRoundConfig(this.currentRound - 1);
      if (this.selectedIndices.length < config.targets) {
        this.selectedIndices.push(idx);
        if (window.soundEngine) window.soundEngine.playClick();
      }
    }

    const config = this.getRoundConfig(this.currentRound - 1);
    if (this.selectedIndices.length === config.targets) {
      this.evaluateGuess();
    } else {
      this.renderGuessing();
    }
  }

  evaluateGuess() {
    this.state = 'feedback';
    const config = this.getRoundConfig(this.currentRound - 1);

    let correctCount = 0;
    this.selectedIndices.forEach(idx => {
      if (this.balls[idx].isTarget) {
        correctCount++;
      }
    });

    this.totalTargetsGuessed += correctCount;
    const isAllCorrect = correctCount === config.targets;
    const roundScore = Math.round((correctCount / config.targets) * 200);
    this.score += roundScore;

    if (isAllCorrect) {
      if (window.soundEngine) window.soundEngine.playSuccess();
    } else {
      if (window.soundEngine) window.soundEngine.playError();
    }

    this.roundData.push({
      round: this.currentRound,
      correctCount,
      targetCount: config.targets,
      isAllCorrect,
      score: roundScore
    });

    this.renderFeedback(correctCount, config.targets);

    setTimeout(() => {
      this.nextRound();
    }, 2200);
  }

  renderFeedback(correctCount, totalTargets) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const isAllCorrect = correctCount === totalTargets;

    ctx.fillStyle = isAllCorrect ? '#10b981' : (correctCount > 0 ? '#f59e0b' : '#f43f5e');
    ctx.font = '900 32px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText(
      isAllCorrect ? 'PERFECT TRACKING!' : `${correctCount} / ${totalTargets} TARGETS FOUND`,
      this.canvas.width / 2, 45
    );

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px Pretendard';
    ctx.fillText('녹색: 진짜 타깃 / 적색: 잘못된 선택', this.canvas.width / 2, 75);

    // 정답/오답 컬러링하여 구체 렌더링
    this.balls.forEach((b, idx) => {
      const isTarget = b.isTarget;
      const wasSelected = this.selectedIndices.includes(idx);

      ctx.save();
      if (isTarget) {
        // 진짜 타깃이었음 -> 녹색
        ctx.shadowColor = '#10b981';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#10b981';
      } else if (wasSelected) {
        // 타깃이 아닌데 잘못 골랐음 -> 적색
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#f43f5e';
      } else {
        // 일반 미선택 구체
        ctx.fillStyle = '#1e293b';
      }

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();

      if (wasSelected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.restore();
    });
  }

  finishGame() {
    this.stop();
    const accuracy = Math.round((this.totalTargetsGuessed / this.totalPossibleTargets) * 100);
    const finalReport = {
      gameId: 'mot',
      gameName: '다중 객체 추적 (MOT)',
      score: this.score,
      maxScore: 1000,
      accuracy,
      correctCount: this.totalTargetsGuessed,
      totalPossible: this.totalPossibleTargets,
      totalRounds: this.totalRounds,
      roundData: this.roundData
    };

    if (window.soundEngine) window.soundEngine.playComplete();
    if (this.onComplete) this.onComplete(finalReport);
  }
}

window.MOTGame = MOTGame;
