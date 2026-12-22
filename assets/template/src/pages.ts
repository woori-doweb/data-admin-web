import type { ReactNode } from 'react';
import type { Config } from '../shared/dataset.ts';
import type { Engine } from '../shared/engine.ts';
import { customPages } from './custom.tsx';

export type Page = { kind: 'overview' | 'compare' | 'ledger' | 'requests' | 'custom' | 'settings'; slug: string; label: string; group: string; kicker: string; title: string; desc: string; target: string };
export type CustomPage = { slug: string; label: string; group: string; title: string; desc: string; render: (engine: Engine) => ReactNode };

// 메뉴는 설정과 데이터에서 정해져요. 업무 전용 화면만 custom.tsx에 더해요.
export function pagesOf(config: Config): Page[] {
  const short = (d: string) => d.replace(/명$/, '');
  return [
    { kind: 'overview', slug: 'overview', label: '분석 개요', group: '워크스페이스', kicker: 'OVERVIEW', title: config.brand.title, desc: config.brand.description, target: '' },
    ...config.compare.map((d, i): Page => ({ kind: 'compare', slug: `compare-${i + 1}`, label: `${short(d)}별 비교`, group: '비교 · 분석', kicker: 'COMPARISON', title: `${short(d)}별 비교`, desc: `${short(d)}마다 얼마나 차이가 나는지 비교하세요. 막대를 누르면 원장 근거가 열려요.`, target: d })),
    ...[...config.tables].sort((a, b) => Number(b.key === config.main) - Number(a.key === config.main)).map((t, i): Page => ({ kind: 'ledger', slug: `ledger-${i + 1}`, label: t.label, group: '원장', kicker: 'LEDGER', title: `${t.label} 원장`, desc: '원본에서 읽은 자료를 한 줄씩 확인하세요. 번호를 누르면 전체 항목이 열려요.', target: t.key })),
    ...customPages.map((c): Page => ({ kind: 'custom', slug: c.slug, label: c.label, group: c.group, kicker: 'ANALYSIS', title: c.title, desc: c.desc, target: c.slug })),
    ...(config.options.requests ? [{ kind: 'requests', slug: 'requests', label: '요청·반영 현황', group: '소통', kicker: 'REQUESTS', title: '요청·반영 현황', desc: '고칠 점이나 필요한 자료를 남기고 진행 상태를 확인하세요.', target: '' } as Page] : []),
    { kind: 'settings', slug: 'settings', label: '설정', group: '설정', kicker: 'SETTINGS', title: '자료 설정', desc: '자료 상태를 확인하고, 새 파일을 이 화면에서 미리 볼 수 있어요.', target: '' },
  ];
}
