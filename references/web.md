# 독립 웹형 배포 (Cloudflare Pages)

사용자가 배포를 승인한 뒤에 진행해요. Cloudflare 계정이 필요해요. `my-admin`은 정한 프로젝트 이름으로 바꾸고, `wrangler.toml`의 `name`도 같은 이름으로 맞춰요.

```
npm run web
npx wrangler login
npx wrangler pages project create my-admin --production-branch main
npx wrangler pages secret put PAGE_USER --project-name my-admin
npx wrangler pages secret put PAGE_PASS --project-name my-admin
npx wrangler pages deploy dist --project-name my-admin --branch main
```

- 반드시 프로젝트 폴더에서 실행해요. 옆에 있는 `functions/` 폴더가 함께 올라가야 잠금이 걸려요.
- `wrangler login`과 `secret put`의 값은 사용자가 직접 입력해요. 채팅이나 파일에 적지 않아요.
- `PAGE_USER`, `PAGE_PASS`가 없으면 화면이 열리지 않고 503 안내가 나와요. 잠금이 풀린 채 공개되지 않게 하려는 동작이에요.
- 누구나 봐도 되는 자료라고 사용자가 확인했을 때만 `PAGE_PUBLIC` 값을 `yes`로 넣어요.

## 배포 뒤 확인

1. 비밀 창에서 주소를 열어 로그인 창이 뜨는지 봐요.
2. 틀린 비밀번호로는 열리지 않는지 봐요.
3. 로그인한 뒤 핵심 숫자가 `out/data-report.md`와 같은지 봐요.

## 요청·반영 현황 켜기

사용자가 의견을 남기는 화면이에요. 필요할 때만 켜요.

1. `npx wrangler d1 create my-admin`을 실행하고 나온 `database_id`를 `wrangler.toml`에 넣은 뒤 D1 부분의 `#`을 지워요.
2. `npx wrangler d1 execute my-admin --remote --file schema.sql`을 실행해요.
3. `admin.config.json`의 `options.requests`를 `true`로 바꾸고 `npm run web` 뒤에 다시 배포해요.

답변과 상태는 D1의 `requests` 표에서 `status`(접수, 검토, 반영, 보류)와 `answer`를 고쳐요. 연락처나 주민번호 형식이 들어간 글은 저장하지 않아요. 그래도 이름처럼 형식이 없는 개인정보는 걸러 내지 못해요.

## 내 컴퓨터에서 미리 시험하기

```
npx wrangler pages dev dist --binding PAGE_USER=demo --binding PAGE_PASS=sample-only
```
