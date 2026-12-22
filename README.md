# data-admin-web

**엑셀 파일을 주면 관리자웹이 나오는 AI 스킬이에요.** Claude Code나 Codex에게 한 문장으로 부탁하면 대시보드, 항목별 비교, 원장, 자료 챗봇이 있는 웹 화면을 만들어요. 디자인과 글꼴은 정해져 있어서 따로 설명하지 않아도 아래 모양 그대로 나와요.

![달빛카페 예시의 독립 웹형 첫 화면. 왼쪽 메뉴, 조회 조건, 숫자 카드 네 개, 월별 그래프와 매장 순위가 보여요.](docs/images/web-overview.webp)

> 이 저장소의 카페, 매장, 문화교실, 숫자는 모두 지어낸 예시예요. 실제 업체나 사람과 관계없어요.

**바로 가기:** [처음 시작하기](#처음-시작하기) · [이렇게 지시하세요](#이렇게-지시하세요) · [예시 두 가지](#예시-두-가지) · [인터넷에 올리기](#인터넷에-올리기) · [자주 묻는 질문](#자주-묻는-질문)

## 무엇을 해 주나요

![엑셀과 CSV 자료를 AI 도우미가 받아 독립 웹 또는 구글 사이트 화면으로 만드는 구조도](docs/images/concept.webp)

- **자료:** 엑셀(`.xlsx`)이나 CSV 파일이에요. 시트가 여러 개면 같은 번호를 쓰는 시트끼리 이어 줘요.
- **AI 도우미:** Claude Code나 Codex가 이 스킬의 순서대로 자료를 읽고, 원본과 맞는지 대조하고, 화면을 만들어요.
- **결과:** 두 형태 중에서 고를 수 있어요. 같은 자료라면 두 형태의 숫자는 같은 계산으로 나와요.

| | 독립 웹형 (기본) | 구글 사이트형 |
|---|---|---|
| 이런 때 좋아요 | 회사 관리자 화면처럼 쓰고 싶을 때 | 서버 없이 구글 안에서 운영하고 싶을 때 |
| 올리는 곳 | Cloudflare Pages | Google Sites, 원장은 Google Sheets |
| 잠금 | 접속할 때 아이디·비밀번호 | 자료를 암호화하고 로그인하면 열림 |
| 자료 챗봇 | 있음 | 없음 |
| 새 파일 미리 보기 | 있음 | 없음 |
| 요청 접수 | 켤 수 있음 | 없음 |

<details>
<summary><b>구글 사이트형 화면 보기</b></summary>

![구글 사이트형 첫 화면. 남보라색 메뉴와 숫자 카드, 그래프 네 개가 보여요.](docs/images/google-overview.webp)

![구글 사이트형 월별 타임라인. 월과 매장이 만나는 칸의 색이 금액에 따라 진해져요.](docs/images/google-timeline.webp)

</details>

## 처음 시작하기

프로그래밍을 몰라도 괜찮아요. 세 단계면 돼요.

### 1단계. 준비물 두 가지

1. **Node.js 22.18 이상:** [nodejs.org](https://nodejs.org)에서 LTS라고 적힌 버전을 내려받아 설치해요.
2. **AI 도우미 하나:** [Claude Code](https://code.claude.com/docs) 또는 [Codex](https://developers.openai.com/codex)를 설치하고 로그인해요.

터미널(Windows는 PowerShell, Mac은 터미널 앱)에 `node -v`를 넣어 `v22.18` 이상이 나오면 준비가 끝났어요.

### 2단계. 스킬 설치

가장 쉬운 방법은 AI에게 부탁하는 거예요. 쓰는 도구에 맞는 문장을 그대로 붙여 넣으세요.

**Claude Code**

```text
https://github.com/woori-doweb/data-admin-web 저장소를 내 개인 스킬 폴더 ~/.claude/skills/data-admin-web 에 git clone으로 설치해 줘. 설치하기 전에 SKILL.md와 scripts 폴더를 읽고 무슨 일을 하는 스킬인지 먼저 설명해 줘.
```

**Codex**

```text
https://github.com/woori-doweb/data-admin-web 저장소를 내 개인 스킬 폴더 ~/.agents/skills/data-admin-web 에 git clone으로 설치해 줘. 설치하기 전에 SKILL.md와 scripts 폴더를 읽고 무슨 일을 하는 스킬인지 먼저 설명해 줘.
```

<details>
<summary>직접 명령으로 설치하기</summary>

[Git](https://git-scm.com)이 필요해요. 아래 명령은 Windows PowerShell, Mac, Linux에서 같아요.

```bash
# Claude Code
git clone https://github.com/woori-doweb/data-admin-web.git "$HOME/.claude/skills/data-admin-web"

# Codex
git clone https://github.com/woori-doweb/data-admin-web.git "$HOME/.agents/skills/data-admin-web"
```

새 버전은 그 폴더에서 `git pull`로 받아요.

</details>

설치한 뒤 AI 도우미를 껐다 켜면 스킬을 찾아요.

### 3단계. 예시로 한 번 만들어 보기

내 자료를 넣기 전에 함께 들어 있는 가상 카페 자료로 시험해 보세요.

**Claude Code**

```text
/data-admin-web 스킬에 들어 있는 examples/cafe-sales 자료로 "달빛카페" 관리자웹을 cafe-admin 폴더에 만들고, 완성되면 out/web.html을 열어 줘.
```

**Codex**

```text
$data-admin-web 스킬에 들어 있는 examples/cafe-sales 자료로 "달빛카페" 관리자웹을 cafe-admin 폴더에 만들고, 완성되면 out/web.html을 열어 줘.
```

`cafe-admin/out/web.html`을 두 번 누르면 브라우저에서 열려요. 판매 건수 **480건**, 판매금액 **73,481,900원**이 보이면 성공이에요.

> [!TIP]
> 도중에 "명령을 실행해도 될까요?", "인터넷에 접속해도 될까요?"라고 물을 수 있어요. 처음 만들 때 화면 부품을 npm에서 내려받기 때문이에요. `node`와 `npm` 명령인지 확인하고 허용하면 돼요.

## 이렇게 지시하세요

Claude Code에서는 `/data-admin-web`, Codex에서는 `$data-admin-web`으로 시작해요. 나머지 문장은 같아요. 아래는 Claude Code 기준이니 Codex에서는 맨 앞의 `/`만 `$`로 바꾸세요.

### 처음 만들 때

파일 위치와 이름만 알려 주면 돼요.

```text
/data-admin-web 바탕화면의 판매내역.xlsx로 "우리매장" 관리자웹을 만들어 줘.
```

뜻을 조금 더 알려 주면 더 정확해져요.

```text
/data-admin-web 바탕화면의 판매내역.xlsx로 "우리매장" 관리자웹을 만들어 줘.
- 가장 중요한 숫자는 "실결제금액"이야.
- 매장별, 상품별로 비교하고 싶어.
- "비고" 열은 화면에 보이지 않게 빼 줘.
- 원본 합계와 맞는지 확인한 결과를 알려 줘.
```

### 자주 쓰는 지시

| 하고 싶은 일 | 그대로 붙여 넣을 문장 |
|---|---|
| 구글 사이트용으로 만들기 | `/data-admin-web 이 엑셀로 구글 사이트형 관리자웹을 만들어 줘.` |
| 새 달 자료로 갱신 | `/data-admin-web my-admin 폴더의 관리자웹을 새 파일 7월판매.xlsx까지 넣어 갱신해 줘. 설정은 그대로 두고, 바뀐 건수와 합계를 알려 줘.` |
| 메뉴 이름 바꾸기 | `/data-admin-web my-admin에서 "판매" 메뉴 이름을 "주문 내역"으로 바꿔 줘.` |
| 챗봇이 알아듣는 말 더하기 | `/data-admin-web my-admin 챗봇이 "매출"을 "판매금액"으로 알아듣게 해 줘.` |
| 숫자가 이상할 때 | `/data-admin-web my-admin의 8월 판매금액이 어떤 행을 더한 값인지 원본과 대조해 줘.` |
| 인터넷에 올리기 | `/data-admin-web my-admin을 Cloudflare Pages에 올려 줘. 비밀번호는 내가 직접 넣을게.` |

### 좋은 지시와 아쉬운 지시

| 아쉬운 지시 | 좋은 지시 | 이유 |
|---|---|---|
| 대시보드 예쁘게 만들어 줘 | `판매내역.xlsx`로 관리자웹 만들어 줘 | 디자인은 정해져 있어요. 자료 위치가 더 중요해요. |
| 매출 보여 줘 | 가장 중요한 숫자는 `실결제금액` 열이야 | 비슷한 금액 열이 여럿이면 어느 것인지 알려 줘야 해요. |
| 비밀번호는 1234로 해 줘 | 비밀번호는 내가 직접 넣을게 | 비밀번호는 대화에 남기지 않는 편이 안전해요. |

## 어떤 순서로 만드나요

![자료 넣기, 원본 대조, 화면 확인, 승인 후 배포의 네 단계 흐름도](docs/images/flow.webp)

1. **자료 넣기:** 원본은 그대로 두고 새 폴더에 복사해 읽어요.
2. **원본 대조:** 행 수를 세고, 원본에 합계 줄이 있으면 값을 비교해 `out/data-report.md`에 적어요.
3. **화면 확인:** 내 컴퓨터에서 먼저 열어 봐요. 아직 인터넷에 올라가지 않았어요.
4. **승인 후 배포:** 올려 달라고 말했을 때만 올려요.

```mermaid
flowchart TD
  A[엑셀·CSV 파일] --> B[원본과 대조]
  B --> C{합계가 맞나요?}
  C -- 다름 --> D[멈추고 차이를 알려 줌]
  D --> A
  C -- 맞음 또는 합계 줄 없음 --> E[화면 만들기]
  E --> F[내 컴퓨터에서 확인]
  F --> G{인터넷에 올릴까요?}
  G -- 아니요 --> H[내 컴퓨터에서만 사용]
  G -- 예, 독립 웹 --> I[내가 비밀번호 입력] --> J[Cloudflare Pages]
  G -- 예, 구글 --> K[내가 비밀번호 입력] --> L[Google Sites]
```

| 이런 상황이면 | AI가 하는 일 | 내가 할 일 |
|---|---|---|
| 원본 합계와 값이 다름 | 배포하지 않고 차이를 알려 줘요 | 원본이 맞는지 확인해요 |
| 이름, 연락처 같은 열이 있음 | 기본으로 빼고 목록을 보여 줘요 | 꼭 필요한 열만 넣어 달라고 말해요 |
| 금액 열이 없고 수량과 단가만 있음 | 곱해서 계산하고 식을 알려 줘요 | 식이 맞는지 확인해요 |
| 비밀번호가 필요함 | 넣을 곳을 안내해요 | 직접 입력해요 |
| 인터넷에 올리는 단계 | 승인을 기다려요 | 올릴지 정해요 |

## 예시 두 가지

### 달빛카페: 시트 세 개를 이어요

`examples/cafe-sales`에는 매장, 메뉴, 판매 파일이 따로 있어요. 판매 파일에는 매장 코드만 있지만 화면에는 매장 이름이 나와요.

| 판매번호 | 판매일 | 매장코드 | 메뉴코드 | 주문방식 | 수량(개) | 판매금액 |
|---|---|---|---|---|---:|---:|
| T0001 | 2026-01-01 | S01 | M02 | 매장 | 29 | 150,800 |

- 판매 480건과 맨 아래 합계 줄을 대조했고 수량과 금액이 모두 맞아요.
- 일부러 넣은 가짜 `고객연락처` 열은 화면에서 빠져요.
- 오른쪽 아래 챗봇에 "6월 별빛점 판매금액 얼마야?"라고 물으면 3,857,400원이라고 답해요.

![메뉴별 비교 화면 위에 자료 챗봇이 열려 있고 6월 별빛점 판매금액을 답한 모습](docs/images/web-chat.webp)

챗봇은 정해진 규칙으로 내 자료만 찾아요. 외부 AI에 자료를 보내지 않고, 자료에 없는 이름은 지어내지 않고 되물어요.

### 한빛문화교실: 금액이 없어도 돼요

`examples/class-signups`는 수강신청 파일 하나예요. 금액이 없으면 건수를 중심으로 화면이 바뀌어요.

![한빛문화교실 예시 화면. 수강신청 160건과 과정별 순위가 보여요.](docs/images/web-class.webp)

휴대전화에서는 이렇게 보여요.

<img src="docs/images/web-mobile.webp" alt="휴대전화 폭에서 조회 조건과 숫자 카드가 두 줄로 놓인 화면" width="300">

## 내 자료를 준비하는 법

- 첫 줄에 열 이름을 적고, 한 줄에 한 건씩 넣어요.
- 날짜는 `2026-07-01`처럼 적으면 가장 잘 읽어요.
- 단위는 `수량(개)`처럼 열 이름에 괄호로 적으면 화면에도 나와요.
- 맨 아래에 `합계` 줄이 있으면 지우지 마세요. 숫자가 맞는지 대조할 때 써요.
- 옛 엑셀 파일(`.xls`)은 엑셀에서 `.xlsx`로 다시 저장해 주세요.

## 인터넷에 올리기

내 컴퓨터에서만 볼 거라면 이 단계는 필요 없어요.

- **독립 웹형:** Cloudflare 계정이 필요해요. [배포 안내](references/web.md)
- **구글 사이트형:** 구글 계정이 필요해요. [게시 안내](references/google.md)

> [!WARNING]
> `out/web.html`과 `out/google-preview.html`에는 자료가 그대로 들어 있어요. 확인용이니 공개된 곳에 올리거나 아무에게나 보내지 마세요. 인터넷에 올릴 때는 위 안내의 잠금이 걸린 방법을 쓰세요.

## 자주 묻는 질문

<details>
<summary><b>색이나 글꼴을 바꿀 수 있나요?</b></summary>

네. "대표 색을 남색으로 바꿔 줘"처럼 말하면 돼요. 말하지 않으면 늘 같은 디자인으로 나와요. 실수로 디자인이 바뀌면 만들기가 멈추도록 되어 있어요. 자세한 기준은 [디자인 기준](references/design.md)에 있어요.

</details>

<details>
<summary><b>내 자료가 밖으로 나가나요?</b></summary>

이 스킬의 프로그램은 자료를 내 컴퓨터에서 읽고 처리해요. 다만 Claude Code나 Codex가 자료를 직접 읽으면 그 내용은 해당 회사의 AI로 전달될 수 있어요. 민감한 자료라면 회사 기준을 먼저 확인하고, 아래의 AI 없이 만드는 명령을 쓰세요. 구글 사이트형은 글꼴과 그래프 부품을 외부 주소에서 불러와요.

</details>

<details>
<summary><b>AI 없이도 만들 수 있나요?</b></summary>

네. 스킬 폴더에서 아래 명령을 실행하면 같은 디자인의 초안이 나와요.

```bash
node scripts/new-admin.mjs --name "달빛카페" --data examples/cafe-sales --out ../cafe-admin --mode web
```

`--mode`에는 `web`, `google`, `both`를 쓸 수 있어요.

</details>

<details>
<summary><b>항목이나 지표를 잘못 골랐어요.</b></summary>

어느 열이 맞는지 말로 알려 주세요. 직접 고치려면 만든 폴더의 `admin.config.json`을 열어 [설정 설명](references/config.md)을 보고 바꾼 뒤 `npm run data`, `npm run web`을 실행해요.

</details>

<details>
<summary><b>AI가 스킬을 찾지 못해요.</b></summary>

1. 폴더 안에 `SKILL.md`가 바로 보이는지 확인해요. `data-admin-web/data-admin-web/SKILL.md`처럼 두 번 겹치면 찾지 못해요.
2. Claude Code는 `~/.claude/skills`, Codex는 `~/.agents/skills`에 있는지 확인해요.
3. AI 도우미를 껐다 켜요.

</details>

<details>
<summary><b>설치하다가 멈췄어요.</b></summary>

- "Node.js 22.18 이상이 필요해요": [nodejs.org](https://nodejs.org)에서 LTS를 다시 설치하고 터미널을 새로 열어요.
- "npm 설치에 실패했어요": 인터넷이나 회사 보안 프로그램이 막는지 확인해요.
- "이미 있는 폴더예요": 덮어쓰지 않도록 멈춘 거예요. 다른 폴더 이름을 알려 주세요.

</details>

## 확인한 것과 아직 확인하지 않은 것

| 확인했어요 (2026-12-22) | 아직 확인하지 않았어요 |
|---|---|
| 가상 자료 두 가지로 처음부터 만들기 | 실제 Cloudflare 계정에 배포한 화면 |
| 카페 자료의 행 수와 합계 대조 | 이 틀을 실제 Google Sites에 붙인 화면 |
| 메뉴, 조회, 챗봇, 파일 미리 보기, 어두운 화면 | 수만 행이 넘는 큰 자료의 속도 |
| 390px 휴대전화 폭 | 실제 휴대전화 기기 |
| 로컬 서버에서 잠금과 요청 접수 | 화면 읽기 프로그램 사용성 |
| 구글 사이트형의 맞는·틀린 로그인 | |
| Windows의 Claude Code와 Codex CLI에 3단계 문장을 넣어 독립 웹형 만들기 | Mac·Linux에서 AI 도우미로 만들기 |

자동 검사는 Windows, macOS, Linux에서 돌아가요. 결과는 [Actions](https://github.com/woori-doweb/data-admin-web/actions)에서 볼 수 있어요.

## 폴더 구조

```text
data-admin-web/
├─ SKILL.md            AI가 읽는 작업 순서
├─ scripts/            새 관리자웹을 만드는 명령
├─ assets/template/    디자인이 완성된 화면 틀
├─ references/         설정, 배포, 디자인 설명
├─ examples/           지어낸 예시 자료
├─ tests/              자동 검사
└─ docs/images/        이 문서의 그림
```

## 라이선스

직접 작성한 코드와 문서는 [MIT](LICENSE)예요. 함께 들어 있거나 불러오는 글꼴과 부품은 각자의 라이선스를 따라요. [외부 구성 요소](THIRD_PARTY_NOTICES.md)에 정리했어요.
