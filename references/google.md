# 구글 사이트형 게시

사용자가 게시를 승인한 뒤에 진행해요. 원장은 Google Sheets, 화면은 Google Sites에 둬요.

## 1. 게시용 파일 만들기

아이디와 비밀번호는 사용자가 자기 터미널에서 직접 넣어요. 비밀번호는 10자 이상이고, 다른 곳에서 쓰지 않는 긴 문장이 좋아요.

Windows PowerShell:

```powershell
$env:ADMIN_ID = Read-Host "아이디"
$env:ADMIN_PW = Read-Host "비밀번호" -MaskInput   # 오류가 나면(PowerShell 5.1) -MaskInput을 빼요
npm run google
Remove-Item Env:ADMIN_ID, Env:ADMIN_PW
```

macOS·Linux(bash, zsh):

```bash
printf '아이디: '; read -r ADMIN_ID; printf '비밀번호: '; read -rs ADMIN_PW; echo
ADMIN_ID="$ADMIN_ID" ADMIN_PW="$ADMIN_PW" npm run google
unset ADMIN_ID ADMIN_PW
```

| 파일 | 쓰임 |
|---|---|
| `out/google-login.html` | 게시용. 자료가 암호화되어 있어요. |
| `out/google-preview.html` | 내 컴퓨터에서만 보는 확인용. **게시하지 않아요.** |
| `out/ledger-*.csv` | Google Sheets에 넣을 원장 |

## 2. 원장 넣기

새 Google Sheets를 만들고 `파일 → 가져오기`로 `ledger-*.csv`를 시트마다 넣어요. 공유는 필요한 사람에게만 해요. 링크 전체 공개로 두지 않아요.

원장을 고쳐도 화면은 저절로 바뀌지 않아요. 새 자료로 파일을 다시 만들어 붙여야 해요.

## 3. Google Sites에 붙이기

1. sites.google.com에서 새 사이트를 만들어요.
2. `페이지` 탭의 `+`에서 `전체 페이지 삽입`을 골라요.
3. `삽입 추가 → 삽입 코드`에 `google-login.html` 내용을 모두 붙여 넣어요.
4. 게시하고 비밀 창에서 로그인을 시험해요.

화면 문구는 구글 사정에 따라 바뀔 수 있어요.

## 갱신

1. 지금 시트를 CSV로 내려받아 비교해요.
   ```
   node scripts/ledger.mjs 내려받은시트.csv out/ledger-3.csv 판매번호
   ```
2. `out/ledger-new-rows.csv`의 새 행만 시트 아래에 더해요.
3. 값이 달라졌거나 사라진 행이 있으면 멈추고 사용자에게 물어봐요.
4. 게시용 파일을 다시 만들어 Google Sites에 바꿔 붙여요.

## 알아 둘 점

- 암호화된 파일은 누구나 내려받을 수 있어서 비밀번호가 짧으면 맞혀 볼 수 있어요. 새어 나가면 곤란한 자료라면 독립 웹형을 쓰거나 Google Sites의 보기 권한도 함께 제한해요.
- 이 화면은 Tailwind CSS, Chart.js, Google Fonts를 외부 주소에서 불러와요. 인터넷이 없으면 모양과 그래프가 나오지 않아요.
