import { useEffect, useRef, useState } from 'react';
import { ChartBarIcon } from '@phosphor-icons/react/dist/csr/ChartBar';
import { PackageIcon } from '@phosphor-icons/react/dist/csr/Package';
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt';
import { ChatsCircleIcon } from '@phosphor-icons/react/dist/csr/ChatsCircle';
import { ListIcon } from '@phosphor-icons/react/dist/csr/List';
import { SunIcon } from '@phosphor-icons/react/dist/csr/Sun';
import { MoonIcon } from '@phosphor-icons/react/dist/csr/Moon';
import { StackIcon } from '@phosphor-icons/react/dist/csr/Stack';
import { ShieldCheckIcon } from '@phosphor-icons/react/dist/csr/ShieldCheck';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';
import { XIcon } from '@phosphor-icons/react/dist/csr/X';
import { TrendUpIcon } from '@phosphor-icons/react/dist/csr/TrendUp';
import { CoinsIcon } from '@phosphor-icons/react/dist/csr/Coins';
import { WalletIcon } from '@phosphor-icons/react/dist/csr/Wallet';
import { PercentIcon } from '@phosphor-icons/react/dist/csr/Percent';
import type { Config } from '../shared/dataset.ts';
import type { Page } from './pages.ts';

export function MetricIcon({ n }: { n: number }) {
  const Icon = [WalletIcon, CoinsIcon, TrendUpIcon, PercentIcon][n % 4];
  return <Icon aria-hidden="true" size={19} weight="regular" />;
}
const iconsOf: Record<Page['kind'], (typeof ChartBarIcon)[]> = {
  overview: [ChartBarIcon], compare: [CoinsIcon, TrendUpIcon, WalletIcon], ledger: [PackageIcon, ReceiptIcon],
  requests: [ChatsCircleIcon], custom: [StackIcon], settings: [ShieldCheckIcon],
};

export function Shell({ brand, pages, active, change, badge }: { brand: Config['brand']; pages: Page[]; active: number; change: (i: number) => void; badge: string }) {
  const themeKey = `admin.theme.${brand.mark}`;
  const [dark, toggle] = useState(() => { try { return localStorage.getItem(themeKey) === 'dark'; } catch { return false; } });
  const drawer = useRef<HTMLDialogElement>(null), menu = useRef<HTMLButtonElement>(null);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); try { localStorage.setItem(themeKey, dark ? 'dark' : 'light'); } catch { /* 저장소를 못 쓰면 이번 화면에만 적용해요 */ } }, [dark]);
  useEffect(() => {
    const media = window.matchMedia('(min-width:901px)');
    const close = () => { if (media.matches && drawer.current?.open) drawer.current.close(); };
    media.addEventListener('change', close);
    return () => media.removeEventListener('change', close);
  }, []);
  const go = (n: number) => { if (drawer.current?.open) drawer.current.close(); change(n); };
  const groups = [...new Set(pages.filter(p => p.kind !== 'settings').map(p => p.group))];
  const settings = pages.findIndex(p => p.kind === 'settings');
  const links = (
    <>
      <div className="identity">
        <span className="logo"><StackIcon size={24} weight="duotone" /></span>
        <span><b>{brand.mark}</b><small>{brand.sub}</small></span>
      </div>
      <nav aria-label="주 메뉴">
        {groups.map((g, i) => (
          <div key={g}>
            <p className={i ? 'groupbreak' : undefined}>{g}</p>
            {pages.map((p, n) => {
              if (p.group !== g || p.kind === 'settings') return null;
              const set = iconsOf[p.kind], Icon = set[pages.filter((x, k) => x.kind === p.kind && k < n).length % set.length];
              return <button key={p.slug} type="button" aria-current={n === active ? 'page' : undefined} onClick={() => go(n)}><Icon size={19} aria-hidden="true" />{p.label}</button>;
            })}
          </div>
        ))}
      </nav>
      <div className="sidefoot"><ShieldCheckIcon aria-hidden="true" size={18} /><span><b>{brand.footTitle}</b><small>{brand.footNote}</small></span></div>
      {settings >= 0 && <button type="button" className="settings-nav" aria-current={active === settings ? 'page' : undefined} onClick={() => go(settings)}>설정</button>}
    </>
  );
  return (
    <>
      <aside className="rail">{links}</aside>
      <dialog className="drawer" id="mobile-menu" ref={drawer} aria-label="메뉴 탐색" onClose={() => { if (document.activeElement === document.body) menu.current?.focus(); }}>
        <button type="button" className="dismiss" aria-label="메뉴 닫기" onClick={() => drawer.current?.close()}><XIcon /></button>
        {links}
      </dialog>
      <header className="topbar">
        <div className="crumb">
          <button type="button" ref={menu} className="menu-open icon" aria-haspopup="dialog" aria-controls="mobile-menu" aria-label="메뉴 열기" onClick={() => drawer.current?.showModal()}><ListIcon /></button>
          <span>{pages[active].kind === 'overview' ? '워크스페이스' : pages[active].group}</span><CaretRightIcon size={12} /><b>{pages[active].label}</b>
        </div>
        <div className="topactions">
          <span className="badge"><i />{badge}</span>
          <button type="button" className="icon" aria-label={dark ? '밝은 테마로 전환' : '어두운 테마로 전환'} onClick={() => toggle(!dark)}>{dark ? <SunIcon /> : <MoonIcon />}</button>
        </div>
      </header>
    </>
  );
}
