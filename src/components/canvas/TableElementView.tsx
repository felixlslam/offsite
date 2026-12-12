import type { TableElement } from '../../../shared/types';

export function TableElementView({
  element,
  editable,
  isDarkTheme,
  onUpdate,
}: {
  element: TableElement;
  editable?: boolean;
  isDarkTheme?: boolean;
  onUpdate?: (next: TableElement) => void;
}) {
  const handleHeaderChange = (colIdx: number, value: string) => {
    if (!onUpdate) return;
    const headers = [...element.headers];
    headers[colIdx] = value;
    onUpdate({ ...element, headers });
  };

  const handleCellChange = (rowIdx: number, colIdx: number, value: string) => {
    if (!onUpdate) return;
    const rows = element.rows.map((r, rIdx) =>
      rIdx === rowIdx ? r.map((c, cIdx) => (cIdx === colIdx ? value : c)) : r
    );
    onUpdate({ ...element, rows });
  };

  return (
    <div
      className={`w-full h-full overflow-auto rounded-2xl border shadow-xs ${
        isDarkTheme
          ? 'bg-slate-900/75 border-white/15 text-slate-100'
          : 'bg-white border-slate-200 text-slate-800'
      }`}
    >
      <table className="w-full border-collapse text-left text-sm">
        {element.showHeader && (
          <thead>
            <tr style={{ backgroundColor: element.accentColor }}>
              {element.headers.map((header, colIdx) => (
                <th
                  key={colIdx}
                  className="px-4 py-3 font-bold text-white border-b border-white/15"
                >
                  {editable ? (
                    <input
                      type="text"
                      aria-label={`Column ${colIdx + 1} header`}
                      value={header}
                      onMouseDown={(e) => e.stopPropagation()}
                      onChange={(e) => handleHeaderChange(colIdx, e.target.value)}
                      className="w-full bg-transparent text-white placeholder:text-white/60 focus:outline-none focus:ring-1 focus:ring-white/60 rounded px-1 -mx-1"
                    />
                  ) : (
                    header
                  )}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {element.rows.map((row, rowIdx) => (
            <tr
              key={rowIdx}
              className={`border-b last:border-b-0 ${
                isDarkTheme ? 'border-white/10' : 'border-slate-100'
              } ${
                element.striped && rowIdx % 2 === 1
                  ? isDarkTheme
                    ? 'bg-white/5'
                    : 'bg-slate-50/80'
                  : ''
              }`}
            >
              {row.map((cell, colIdx) => (
                <td key={colIdx} className="px-4 py-2.5 align-middle">
                  {editable ? (
                    <input
                      type="text"
                      aria-label={`Row ${rowIdx + 1}, Column ${colIdx + 1}`}
                      value={cell}
                      onMouseDown={(e) => e.stopPropagation()}
                      onChange={(e) => handleCellChange(rowIdx, colIdx, e.target.value)}
                      className={`w-full bg-transparent focus:outline-none focus:ring-1 focus:ring-indigo-400 rounded px-1 -mx-1 ${
                        isDarkTheme ? 'text-slate-100' : 'text-slate-800'
                      }`}
                    />
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
