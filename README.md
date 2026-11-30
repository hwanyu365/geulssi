# 글씨 (geulssi)

내 손글씨를 그대로 담은 한글 폰트를 브라우저에서 바로 만드는 무료 웹 서비스입니다.

**👉 바로 쓰기: https://hwanyu365.github.io/geulssi/**

설치도 가입도 없습니다.
글씨는 기기 밖으로 나가지 않습니다 → 사진 처리·폰트 만들기가 모두 브라우저 안에서 끝납니다.

## 어떻게 만드나요

1. **쓰기** — 한 번에 30~40글자를 화면에 손가락·펜으로 쓰거나, 종이에 인쇄해 쓰고 사진으로 올립니다.
2. **확인** — 앱이 글자를 초성·중성·종성으로 나누다 헷갈린 칸만 골라 보여 줍니다.
3. **저장** — 회차마다 모은 글씨 조각이 이 브라우저에 쌓입니다. 다섯 번쯤 쓰면 완성도 90% 입니다.
4. **폰트 받기** — 모은 조각을 조합해 11,172자 한글과 영문·숫자를 채운 폰트(OTF·WOFF2)를 만듭니다.

- 아이 모드: 쉬운 문장으로 짧게 써서 아이 글씨 폰트를 만듭니다.
- 이어 쓰기: 작업을 파일로 내보내 다른 기기에서 이어 쓸 수 있습니다.
- 화면: 라이트 · 다크 · 기기 설정 중에서 고릅니다.

## 지원 브라우저

- 데스크톱 Chrome · Edge
- 안드로이드 Chrome
- iPhone · iPad Safari

휴대폰·태블릿 실기기 확인은 아직 진행 중입니다 ([#12](https://github.com/hwanyu365/geulssi/issues/12)).

## 개발

Node 24 LTS 가 필요합니다.

```sh
npm ci
npm run dev
```

완료 전에 로컬과 CI 가 같은 검증 명령을 돌립니다.

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

- 스펙: [`docs/specification.md`](docs/specification.md) (색인) · 기능별 `docs/spec_*.md`
- 개발 절차·원칙: [`CLAUDE.md`](CLAUDE.md)
- 배포: `v*` 태그를 push 하면 GitHub Pages 로 배포됩니다.

## 라이선스

- 코드: [MIT](LICENSE)
- 만든 폰트: 만든 사람의 것입니다. 폰트 받기 화면에서 OFL 로 공개할지 고를 수 있습니다.
