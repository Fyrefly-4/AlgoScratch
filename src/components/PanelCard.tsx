import { useState } from 'react';
import { ChevronDown, ChevronUp, Expand, Minimize, RotateCcw, Trash2, Upload } from 'lucide-react';
import type { PanelInstance } from '../core/types';
import { getPlugin } from '../core/registry';
import { useWorkspace } from '../core/store';
export function PanelCard({ panel }: { panel: PanelInstance }) {
  const store = useWorkspace((s) => s);
  const plugin = getPlugin(panel.type);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(panel.title);
  const [importing, setImporting] = useState(false);
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');
  let parseError = '';
  if (importing)
    try {
      plugin.parseInput(raw);
    } catch (err) {
      parseError = err instanceof Error ? err.message : '输入无效';
    }
  const safe = (action: () => void) => {
    try {
      action();
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
    }
  };
  const props = {
    state: panel.state,
    dispatch: (op: unknown) => safe(() => store.dispatch(panel.id, op)),
  };
  const rename = () => {
    if (title.trim() && title.trim() !== panel.title)
      store.updatePanel(panel.id, { title: title.trim() });
    setRenaming(false);
  };
  return (
    <section
      className={`panel ${panel.span === 2 ? 'full' : ''}`}
      aria-label={`${panel.title} 面板`}
    >
      <header className="panel-heading">
        <span className="panel-type">{plugin.label}</span>
        {renaming ? (
          <input
            autoFocus
            aria-label="面板名称"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={rename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') rename();
              if (e.key === 'Escape') setRenaming(false);
            }}
          />
        ) : (
          <button
            className="panel-title"
            title="双击重命名"
            onDoubleClick={() => {
              setTitle(panel.title);
              setRenaming(true);
            }}
          >
            {panel.title}
          </button>
        )}
        <div className="panel-actions">
          <button
            aria-label="导入样例"
            title="导入 LeetCode 样例"
            onClick={() => setImporting((v) => !v)}
          >
            <Upload size={15} />
          </button>
          <button
            aria-label={panel.span === 1 ? '切换全宽' : '切换半宽'}
            onClick={() => store.updatePanel(panel.id, { span: panel.span === 1 ? 2 : 1 })}
          >
            {panel.span === 1 ? <Expand size={15} /> : <Minimize size={15} />}
          </button>
          <button aria-label="重置面板" onClick={() => store.resetPanel(panel.id)}>
            <RotateCcw size={15} />
          </button>
          <button
            aria-label={panel.collapsed ? '展开面板' : '折叠面板'}
            onClick={() => store.updatePanel(panel.id, { collapsed: !panel.collapsed })}
          >
            {panel.collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
          <button aria-label="删除面板" onClick={() => store.deletePanel(panel.id)}>
            <Trash2 size={15} />
          </button>
        </div>
      </header>
      {importing && (
        <form
          className="import-box"
          onSubmit={(e) => {
            e.preventDefault();
            safe(() => {
              store.importPanel(panel.id, raw);
              setImporting(false);
            });
          }}
        >
          <label>
            LeetCode 样例
            <textarea
              autoFocus
              value={raw}
              placeholder={plugin.inputPlaceholder}
              onChange={(e) => setRaw(e.target.value)}
            />
          </label>
          {parseError && (
            <p className="error" role="alert">
              {parseError}
            </p>
          )}
          <div className="row">
            <button className="primary" disabled={!!parseError}>
              导入样例
            </button>
            <button type="button" onClick={() => setImporting(false)}>
              取消
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!panel.collapsed && (
        <div className="panel-body">
          {plugin.Toolbar && <plugin.Toolbar {...props} />}
          <plugin.Renderer {...props} />
        </div>
      )}
    </section>
  );
}
