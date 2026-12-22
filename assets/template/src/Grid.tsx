import { useEffect, useState } from 'react';
import { useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel, flexRender, type ColumnDef, type SortingState } from '@tanstack/react-table';

export function Grid<T>({ data, cols, label, pageSize = 50 }: { data: T[]; cols: ColumnDef<T, any>[]; label: string; pageSize?: number }) {
  const [sorting, setSorting] = useState<SortingState>([]), [pagination, setPagination] = useState({ pageIndex: 0, pageSize });
  useEffect(() => setPagination(p => ({ ...p, pageIndex: 0 })), [data]);
  const table = useReactTable({ data, columns: cols, state: { sorting, pagination }, onSortingChange: setSorting, onPaginationChange: setPagination, autoResetPageIndex: false, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel() });
  const pages = table.getPageCount();
  return (
    <>
      <div className="scroll" role="region" aria-label={label} tabIndex={0}>
        <table aria-label={label}>
          <thead>{table.getHeaderGroups().map(g => <tr key={g.id}>{g.headers.map(h => { const s = h.column.getIsSorted(); return <th key={h.id} scope="col" aria-sort={s === 'asc' ? 'ascending' : s === 'desc' ? 'descending' : 'none'}><button type="button" onClick={h.column.getToggleSortingHandler()}>{flexRender(h.column.columnDef.header, h.getContext())} <small>{s === 'asc' ? '↑' : s === 'desc' ? '↓' : '↕'}</small></button></th>; })}</tr>)}</thead>
          <tbody>{table.getRowModel().rows.map(r => <tr key={r.id}>{r.getVisibleCells().map(c => <td key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {pages > 1 && <div className="pager"><button type="button" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>이전</button><span>{pagination.pageIndex + 1} / {pages}</span><button type="button" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>다음</button></div>}
    </>
  );
}
