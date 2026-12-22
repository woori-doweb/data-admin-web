import type { CustomPage } from './pages.ts';

// 자동 메뉴로 표현할 수 없는 업무 화면만 여기에 더해요. 부품은 ui.tsx(Panel, Bars, Metrics)와 Grid.tsx를 써요.
// 예: { slug: 'margin', label: '마진 분석', group: '비교 · 분석', title: '마진 분석', desc: '…', render: engine => <Panel …/> }
export const customPages: CustomPage[] = [];
