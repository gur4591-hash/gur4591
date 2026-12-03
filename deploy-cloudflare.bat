@echo off
chcp 65001 > nul
title EyeSpeed Lab - Cloudflare Pages Deployer

echo ===================================================
echo   EyeSpeed Lab - Cloudflare Pages 자동 배포기
echo ===================================================
echo.

where npx >nul 2>nul
if %errorlevel% neq 0 (
    echo [경고] Node.js(npx)가 설치되어 있지 않습니다.
    echo Node.js 설치 후 다시 실행하시거나,
    echo Cloudflare 웹 대시보드(dash.cloudflare.com)에서
    echo 직접 폴더를 업로드하여 배포하실 수 있습니다.
    echo.
    echo 자세한 안내는 CLOUDFLARE_DEPLOY.md 파일을 참고해 주세요.
    pause
    exit /b 1
)

echo [1/2] Cloudflare Pages 배포를 시작합니다...
echo (처음 실행 시 브라우저에서 Cloudflare 로그인 창이 열릴 수 있습니다)
echo.

call npx wrangler pages deploy . --project-name=eyespeed-lab

if %errorlevel% equ 0 (
    echo.
    echo ===================================================
    echo   배포가 성공적으로 완료되었습니다!
    echo   Cloudflare에서 제공한 .pages.dev 주소로 접속해 보세요!
    echo ===================================================
) else (
    echo.
    echo [알림] 배포 중 문제가 발생했습니다. Cloudflare 계정 및 권한을 확인해 주세요.
)

echo.
pause
