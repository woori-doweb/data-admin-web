# 디자인 기준

따로 말하지 않아도 항상 같은 모양이 나와요.

| | 독립 웹형 | 구글 사이트형 |
|---|---|---|
| 글꼴 | Pretendard(파일 포함) | Noto Sans KR, 숫자는 JetBrains Mono |
| 대표 색 | 초록, 그래프는 파랑 | 남보라(indigo) |
| 배치 | 왼쪽 메뉴, 조회 조건, 숫자 카드, 그래프와 순위 | 왼쪽 메뉴, 숫자 카드, 그래프 네 개 |
| 어두운 화면 | 있음 | 없음 |

빌드할 때 `scripts/check-design.mjs`가 디자인 파일 7개를 `design.lock.json`과 비교해요. 하나라도 다르면 빌드가 멈춰요.

## 사용자가 디자인 변경을 요청했을 때만

1. 독립 웹형은 `src/admin.css`, 구글 사이트형은 `google/shell.html`을 고쳐요. 색은 파일 안의 변수를 바꿔요.
2. 밝은 화면, 어두운 화면, 휴대전화 폭에서 글자가 잘 보이는지 확인해요.
3. `node scripts/check-design.mjs --accept`로 새 기준을 저장해요.

문구, 메뉴 이름, 지표는 디자인이 아니에요. `admin.config.json`에서 바꾸고 `--accept`는 쓰지 않아요.
