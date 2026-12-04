# SKY CAT CAFE DEV 04.1 — GitHub Pages 배포 준비

- DEV 04.1 단계 / 확장 manifest 버전 **0.0.5** / 자체 API dataVersion **0.4.1** / 웹 베이스 31.2.0.
- 기존 DEV04에서 검수된 `goods.js` 언어 연동 수정본 포함. 기존 CSS/상품 이미지·가격 보존. 신규 32개 굿즈와 육성 기능은 비활성 유지.
- 기존 공동 작업 저장소 `chughwa-03/SkyCatCafe-Chrome` 사용. LIVE `chunghwa-SkyCatCafe` 변경 금지.
- DEV 홈페이지 예정 주소: https://chughwa-03.github.io/SkyCatCafe-Chrome/ ; API: 동일 주소 아래 `api/version.json` 등.
- Chrome 확장 프로그램은 DEV HTTPS 전용이며 공식 LIVE 및 localhost에는 주입하지 않음. host permission은 Chrome 규칙상 origin 단위, content script 및 메시지 허용은 정확한 프로젝트/페이지 경로 제한. 관리자에는 주입하지 않음.
- DEV 저장 키 `skycat-chrome-dev:*`, IndexedDB `skycat-chrome-dev-public-api-v1`로 분리. 동일 github.io origin은 보안 경계가 아니므로 민감한 데이터는 저장하지 않는다. 이전 localhost 주문/설정/확장 캐시 자동 이전 없음. 기존 파일/기록 삭제 없음. 확장 미설치 또는 유효 환율 미수신 시 HTTPS DEV에서 KRW 표시.
- 공개 DEV 관리자 로그인·메일·Supabase 비활성. 기존 관리자 화면은 보존하되 로그인 입력 비활성. 가상 정보만 사용. 소스는 공개되므로 실제 비밀번호/개인정보/토큰 입력·업로드 금지.

## 1. 압축 해제 위치 (중요)
ZIP의 최상위에 `.github`와 `SkyCat_FX_DEV_01`이 들어 있다. 이 두 폴더를 기존 `Documents/SkyCatCafe-Chrome/` 루트에 복사한다. 기존 동일 폴더는 병합하되 기존 DEV01~04 파일을 덮어쓰지 않는다. ZIP 파일 자체는 저장소에 넣지 않는다.

```
SkyCatCafe-Chrome/
  .github/workflows/skycat-pages.yml
  SkyCat_FX_DEV_01/
    SkyCat_FX_DEV_04/       (보존)
    SkyCat_FX_DEV_04_1/     (신규)
      extension/
      site/
      tests/
      tools/prepare-pages.mjs
      README.md
      TEST_RESULT.txt
```

## 2. 공개 저장소 업로드 전
GitHub Desktop에서 전체 변경 사항을 선택하거나 `git add .` 하지 않는다. 기존 원본/DEV01~04/PRD/내부 .git은 이번 배포에서 제외. **이번 ZIP에 들어 있는 두 경로만** 검수 대상. 다른 협업자의 변경 사항은 건드리지 않는다. GitHub Pages가 site만 배포해도 public repo에 커밋한 모든 파일은 공개된다.

GitHub Desktop의 Changes 화면에서 두 경로만 선택하기 전에 전체 변경 목록을 확인한다. 저장소 루트 CMD에서 다음 읽기 전용 명령으로 확인 가능:

```
git status --short
git diff --cached --name-only
```

이미 다른 파일이 staged라면 임의로 unstage/삭제하지 않고 검토한다. 이후 선택적 Commit/Push는 확인 후 진행한다. 원격 저장소 `main`의 동료 작업이 있다면 먼저 확인하여 충돌을 해결한다.

## 3. 배포 단계 (파일 검수 및 선택 업로드 후)
Settings → Pages → Source = GitHub Actions. 이미 설정했으면 유지. Workflow `SKY CAT CAFE DEV Pages`는 수동 실행 전용, main 및 지정 저장소만 배포한다. Actions 탭에서 해당 Workflow → Run workflow → main → Run workflow. 자동화 테스트와 공개 파일 준비를 통과한 경우에만 배포한다. `github-pages` 환경 권한 또는 Actions 정책 문제가 있으면 설정 확인. 실제 배포는 이 문서 제작 중 수행하지 않았다.

## 4. 실제 HTTPS 검수
1. Actions 실행 결과의 deploy 성공 및 Settings/Pages 주소 확인. CMD 없이 DEV 주소 접속. 4개 HTML과 API 10종 확인.
2. 이전 DEV01~04 확장 비활성화(삭제 금지). DEV04_1/extension 폴더 로드. 0.0.5 확인. 아이콘 클릭 시 DEV HTTPS 새 탭. 공식 LIVE 경로에는 주입되지 않아야 한다.
3. 서비스 워커 Console에서 `await skycatApiCheck()` → VERIFIED 또는 VERIFIED_CACHE, dataVersion 0.4.1, verifiedFiles 10. `await skycatFxTest()` → LIVE 실제 환율 확인(외부 연결 실패는 별도 기록). `await skycatChromeStatus()` → 60분 알람 확인.
4. 웹 페이지 Console에서 `await SkyCatPublicApi.check()` 및 한국어/영어/일본어 전환, 공식→굿즈→뒤로가기, 원화 기준 가격 확인. 확장 미설치 상태의 KRW 표시와 기존 디자인 검사. 기존 관리자 로그인 비활성 확인.
5. DEV04.1 성공 전까지 기존 로컬 DEV04 보존. 실제 주문/알림 재시작/장애 대응 전체 QA는 별도.

## 5. 로컬 검증 및 한계
Node 22: `node --test tests/*.mjs tests/*.cjs site/tests/*.test.cjs`.
배포 준비: `node tools/prepare-pages.mjs <새로운 출력 폴더>` (없는 폴더 지정). 131개 정적 파일 allowlist, 10종 JSON/9 해시 및 비활성 설정 검사. 테스트/문서/확장 코드는 Pages artifact에 포함하지 않는다. 기본 비밀 패턴 검사이며 완전한 보안 감사나 Git 이력 전체 검사를 대체하지 않는다.
TEST_RESULT.txt에 실행 결과. 컨테이너 Chromium은 대상 URL 접근 정책으로 차단되어 실제 페이지 이동 검수 BLOCKED. 실제 GitHub Pages 배포, Frankfurter HTTPS 연동, 사용자 Chrome 검수는 남음. `START_DEV.cmd`는 로컬 웹 페이지 확인용으로만 보존하며 DEV04.1 확장 프로그램은 HTTPS 전용이다.
