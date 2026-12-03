import { useRef, useState } from 'react';
import { Braces, Download, Upload, Moon, Sun, History } from 'lucide-react';
import { listPlugins } from '../core/registry';
import { presets } from '../core/presets';
import { useWorkspace } from '../core/store';
export function TopBar({ onLogs, logsOpen }: { onLogs: () => void; logsOpen: boolean }) {
  const store = useWorkspace((s) => s);
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const download = () => {
    const url = URL.createObjectURL(new Blob([store.exportJSON()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'algoscratch.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-icon">
          <Braces size={23} />
        </span>
        <div>
          <strong>AlgoScratch</strong>
          <small>把思路，放到纸上。</small>
        </div>
        <span className="badge">LOCAL</span>
      </div>
      <nav aria-label="工作台操作">
        <select
          aria-label="添加结构"
          value=""
          onChange={(e) => {
            if (e.target.value) store.addPanel(e.target.value);
          }}
        >
          <option value="">＋ 添加结构</option>
          {['Phase 1', 'Phase 2'].map((phase) => (
            <optgroup key={phase} label={phase}>
              {listPlugins()
                .filter(
                  (p) =>
                    ['linked-list', 'heap', 'matrix', 'graph'].includes(p.type) ===
                    (phase === 'Phase 2'),
                )
                .map((p) => (
                  <option key={p.type} value={p.type}>
                    {p.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <select
          aria-label="场景预设"
          value=""
          onChange={(e) => {
            const preset = presets.find((p) => p.name === e.target.value);
            if (preset) store.replacePanels(preset.create(), `加载场景：${preset.name}`);
          }}
        >
          <option value="">场景预设</option>
          {presets.map((p) => (
            <option key={p.name}>{p.name}</option>
          ))}
        </select>
        <span className="nav-divider" />
        <button onClick={download} title="导出工作台 JSON">
          <Download size={16} />
          导出
        </button>
        <button onClick={() => file.current?.click()} title="导入工作台 JSON">
          <Upload size={16} />
          导入
        </button>
        <button
          className={logsOpen ? 'active' : ''}
          onClick={onLogs}
          aria-label="操作日志"
          aria-expanded={logsOpen}
        >
          <History size={18} />
        </button>
        <button
          onClick={store.toggleTheme}
          aria-label={store.theme === 'light' ? '切换深色主题' : '切换浅色主题'}
        >
          {store.theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
        <input
          hidden
          type="file"
          ref={file}
          accept=".json,application/json"
          onChange={async (e) => {
            const selected = e.target.files?.[0];
            e.target.value = '';
            if (!selected) return;
            try {
              store.importJSON(await selected.text());
              setError('');
            } catch (err) {
              setError(err instanceof Error ? err.message : '导入失败');
            }
          }}
        />
      </nav>
      {error && (
        <div className="error" role="alert">
          {error}
          <button onClick={() => setError('')}>关闭</button>
        </div>
      )}
    </header>
  );
}
