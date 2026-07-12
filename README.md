# Plorid

데스크톱에 설치되는 검색엔진 겸 미니 브라우저입니다. (Electron 기반)

- 홈 화면: 큰 Plorid 로고 + 검색창 ("궁금한 내용을 검색하세요.")
- 검색 결과: 구글처럼 제목/설명 리스트 + 페이지네이션
- 결과 제목 클릭 시 해당 사이트로 실제 이동 (내장 브라우저)
- 주소창에 URL을 직접 입력해서 이동 가능
- 방문기록 자동 저장 (검색어 + 방문한 사이트)
- 세이프서치(유해 콘텐츠 필터) 기본 적용
- 로그인 기능 없음
- **완전 무료** — API 키, 회원가입, 카드 등록 전혀 필요 없음

## 어떻게 무료로 동작하나요

Google/Brave 같은 검색 API는 전부 유료(또는 카드 등록 필수)라서, 대신 **DuckDuckGo의 공개 검색 결과 페이지**를 가져와서 Plorid 화면으로 다시 그려주는 방식을 사용합니다. 회원가입도 키 발급도 필요 없고, 바로 빌드해서 쓸 수 있어요.

다만 이건 DuckDuckGo의 정식 API가 아니라 "검색결과 화면을 그대로 읽어오는" 방식이라:
- DuckDuckGo가 페이지 구조를 바꾸면 갑자기 결과가 안 나올 수 있습니다 (그럴 땐 알려주시면 파싱 코드를 고쳐드릴게요)
- 짧은 시간에 검색을 아주 많이 하면 일시적으로 결과가 안 나올 수 있습니다 (친구와 개인적으로 쓰는 정도면 문제없습니다)

## 1. 로컬에서 테스트 실행

```bash
cd plorid
npm install
npm start
```

Plorid 창이 뜨고 바로 검색이 되면 정상입니다. (API 키 설정 필요 없음)

## 2. 실제 exe 파일 만들기 (GitHub Actions로 자동 빌드)

로컬 리눅스/맥에서는 Windows용 exe를 만들기 까다롭기 때문에, GitHub의 무료 빌드 서버(Windows)를 사용합니다.

1. GitHub에 새 저장소를 만들고 이 프로젝트 폴더 전체를 push 합니다.
   ```bash
   git init
   git add .
   git commit -m "Plorid 초기 버전"
   git branch -M main
   git remote add origin https://github.com/내계정/plorid.git
   git push -u origin main
   ```
2. 저장소 페이지 → **Actions** 탭 → "Build Plorid Windows EXE" → **Run workflow** 클릭
   (또는 `main` 브랜치에 push할 때마다 자동 실행됩니다.)
3. 빌드가 끝나면(3~5분 정도) 해당 실행 결과 페이지 하단 **Artifacts**에서
   `Plorid-Windows-Installer.zip`을 다운로드 → 압축 풀면 `Plorid Setup x.x.x.exe`가 있습니다.
4. 이 exe를 **친구에게 그대로 전달**하면 됩니다. 실행하면 설치 마법사가 뜨고,
   완료 시 **바탕화면에 Plorid 아이콘**이 생깁니다. 별도 설정/가입 없이 바로 검색 가능합니다.

## 3. 폴더 구조

```
plorid/
├─ src/
│  ├─ main.js              # Electron 메인 프로세스 (DuckDuckGo 검색 결과 가져오기, 방문기록 저장)
│  ├─ index.html            # 툴바(주소창/뒤로가기 등) + 브라우징 영역
│  ├─ webview-preload.js    # 내부 페이지에 안전하게 API 노출
│  └─ pages/
│     ├─ home.html          # 첫 화면 (로고 + 검색창)
│     ├─ results.html       # 검색 결과 화면
│     └─ history.html       # 방문기록 화면
├─ build/
│  ├─ icon.ico               # Windows 앱 아이콘 (P + 데이지 로고)
│  └─ make_icon.py           # 아이콘 생성 스크립트 (재생성용)
├─ .github/workflows/build.yml  # 자동 exe 빌드
└─ package.json
```

## 4. 안전 관련 처리

- DuckDuckGo 세이프서치(`kp=1`, 강함)를 항상 적용해 유해 콘텐츠를 최대한 걸러냅니다.
- 다만 100% 완벽하게 걸러지진 않으므로, 완전한 무필터 보장은 어렵습니다.
- 로그인 기능은 없으므로 개인정보 저장 리스크는 낮지만, 방문기록은 로컬(사용자 PC)에 저장됩니다.

## 5. 나중에 더 안정적인 검색이 필요해지면

친구들끼리 쓰는 걸 넘어서 더 많은 사람이 쓰게 되거나 안정성이 중요해지면, 유료 검색 API(Brave Search API 등)로 교체하는 걸 추천드립니다. 그때 다시 요청해 주시면 `src/main.js`의 검색 부분만 바꿔드릴 수 있어요.

## 6. 다음에 추가하면 좋은 기능 (아직 미구현)

- 검색어 자동완성
- 즐겨찾기/북마크
- 다크모드
- 여러 탭 지원 (현재는 단일 화면)
- 로그인 및 기기 간 동기화
