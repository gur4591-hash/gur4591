# Cloudflare 배포 가이드 (Cloudflare Pages)

EyeSpeed Lab은 정적 웹사이트(Static Web App)이므로 **Cloudflare Pages**를 통해 **무료, 무제한 대역폭, 초고속 글로벌 CDN**으로 간편하게 배포할 수 있습니다.

---

## 🚀 방법 1: 원클릭 CLI 배포 (가장 빠름)

프로젝트 폴더에 포함된 **`deploy-cloudflare.bat`** 파일을 더블 클릭하거나, 터미널에서 다음 명령어를 입력합니다:

```bash
npx wrangler pages deploy . --project-name=eyespeed-lab
```

1. 처음 실행 시 브라우저가 열리며 Cloudflare 계정 로그인/승인 창이 나타납니다.
2. 승인 버튼을 누르면 5~10초 내에 전 세계 엣지 네트워크에 자동 배포됩니다.
3. 배포가 완료되면 `https://eyespeed-lab.pages.dev` 형태의 전용 URL이 발급됩니다!

---

## 🌐 방법 2: Cloudflare 웹 대시보드에서 드래그 & 드롭 (30초 완성)

CLI나 터미널 사용이 익숙하지 않다면, 웹 브라우저에서 폴더를 드래그하는 것만으로 배포할 수 있습니다:

1. [Cloudflare 대시보드 (dash.cloudflare.com)](https://dash.cloudflare.com/)에 로그인합니다.
2. 좌측 메뉴에서 **Compute (Workers & Pages)** > **Create** 선택.
3. **Pages** 탭을 클릭하고 **Upload assets (직접 업로드)** 선택.
4. 프로젝트 이름에 `eyespeed-lab` 입력.
5. `C:\Users\560ST00.DESKTOP-IQV4I67\.gemini\antigravity\scratch\eyespeed-lab` 폴더의 모든 파일을 브라우저 창으로 드래그 앤 드롭합니다.
6. **Deploy site** 버튼을 누르면 즉시 전 세계에 배포 완료!

---

## 🔄 방법 3: GitHub 연동 자동 배포 (CI/CD)

1. 코드를 GitHub 저장소에 Push합니다.
2. Cloudflare 대시보드에서 **Pages** > **Connect to Git**을 선택하고 해당 리포지토리를 연결합니다.
3. 빌드 설정:
   - Framework preset: `None`
   - Build output directory: `.`
4. 이후 `main` 브랜치에 코드를 푸시할 때마다 Cloudflare가 자동으로 새 버전을 배포합니다.

---

## 🌐 방법 4: 커스텀 도메인(`gg.gemtalk.site`) & Firebase Analytics 연결

1. **Cloudflare Pages 커스텀 도메인 연결**:
   - Cloudflare 대시보드 > **Workers & Pages** > **`eyespeed-lab`** 프로젝트 선택.
   - 상단 **Custom domains** 탭 > **Set up a custom domain** 클릭 후 `gg.gemtalk.site` 입력.
   - `gemtalk.site` 도메인이 Cloudflare DNS에서 관리 중이면 CNAME 레코드(`gg` → `eyespeed-lab.pages.dev`)와 SSL 인증서가 자동 발급됩니다.
   - 외부 DNS를 사용하는 경우 DNS 설정에 `CNAME` 레코드(이름: `gg`, 대상: `eyespeed-lab.pages.dev`)를 추가하세요.
2. **Firebase Analytics 확인**:
   - `index.html`에 `gemtalk-1ff59` 프로젝트(`G-ZBX1FXTDQD`)용 Firebase SDK v13.4.0 및 Analytics가 연결되어 있습니다.
   - `https://gg.gemtalk.site/`로 배포 후 접속하면 기본 `page_view`와 게임 이벤트(`game_start`, `game_complete`, `diagnosis_view`, `diagnosis_download`)가 Firebase Analytics 실시간 보고서에서 확인됩니다.
