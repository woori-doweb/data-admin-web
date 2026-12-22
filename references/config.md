# admin.config.json 설명

처음 만들 때 자료를 보고 초안이 생겨요. 고친 뒤에는 프로젝트 폴더에서 `npm run data`를 다시 실행해요.

| 항목 | 뜻 | 예 |
|---|---|---|
| `brand` | 화면 이름과 안내 문구 | `"mark": "달빛카페"` |
| `main` | 중심이 되는 자료. 보통 날짜와 금액이 있는 표예요. | `"판매"` |
| `primary` | 대표 지표 | `"판매금액"` |
| `measures` | 비교할 수 있는 지표. `건수`는 행 수예요. | `["판매금액", "수량", "건수"]` |
| `dims` | 조회 조건이 되는 항목. 초안은 4개까지 골라요. | `["매장명", "메뉴명"]` |
| `compare` | 비교 메뉴로 만들 항목 | `["매장명", "메뉴명"]` |
| `overview.kpis` | 첫 화면의 숫자 카드 | 아래 참고 |
| `overview.rank` | 첫 화면 순위 표의 기준 | `"매장명"` |
| `tables` | 시트마다 읽을 열과 연결 방법 | 아래 참고 |
| `aliases` | 챗봇이 알아들을 다른 말 | `{"매출": "판매금액"}` |
| `options` | `upload`, `chat`, `requests` 켜고 끄기 | `"requests": false` |
| `excluded` | 화면에서 뺀 열과 이유 | 개인정보 열 |

## 숫자 카드

```json
{ "label": "건당 판매금액", "measure": "판매금액", "agg": "ratio", "hint": "판매금액 ÷ 건수" }
```

`agg`는 `sum`(합계), `avg`(평균), `ratio`(건당 값), `distinct`(종류 수, `by`에 항목 이름)예요. 강조할 카드 하나에만 `"highlight": true`를 넣어요.

## 표와 열

```json
{
  "key": "판매", "label": "판매", "sheet": "판매", "headerRow": 1, "id": "판매번호", "date": "판매일",
  "fields": [
    { "key": "주문방식", "source": "주문방식", "type": "text", "role": "dim" },
    { "key": "수량", "source": "수량(개)", "type": "number", "role": "measure", "unit": "개", "agg": "sum" }
  ],
  "lookups": [{ "on": "매장코드", "table": "매장", "take": ["매장명", "지역"] }]
}
```

- `source`는 원본의 열 이름과 똑같아야 해요. `key`는 화면에 쓸 이름이에요.
- `type`: `text`, `number`, `money`, `percent`, `date`
- `role`: `id`(번호·코드), `date`(기준일), `dim`(항목), `measure`(지표), `text`(설명)
- 단가, 비율, 환율, 평균처럼 더하면 안 되는 값은 `"agg": "avg"`로 둬요.
- `lookups`는 번호가 같은 다른 표에서 이름을 가져와요.

## 계산 열

원본에 금액이 없고 수량과 단가만 있을 때 써요. `op`는 `mul`, `div`, `add`, `sub`예요.

```json
"derived": [{ "key": "판매금액", "type": "money", "unit": "원", "agg": "sum", "op": "mul", "of": ["판매수량", "판매단가"] }]
```

초안이 계산 열을 만들었으면 보고할 때 식을 그대로 알려요.
