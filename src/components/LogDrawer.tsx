import { X } from 'lucide-react';
import { useWorkspace } from '../core/store';
export function LogDrawer({ onClose }: { onClose: () => void }) {
  const store = useWorkspace((s) => s);
  return (
    <aside className="log-drawer" aria-label="操作日志抽屉">
      <header>
        <div>
          <h2>操作日志</h2>
          <small>每一步，都可以重新出发。</small>
        </div>
        <button aria-label="关闭日志" onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      <div className="log-list">
        {store.timeline.map((step, index) => (
          <article className={index === store.currentStep ? 'selected' : ''} key={step.id}>
            <button className="log-entry" onClick={() => store.goTo(index)}>
              <span>STEP {index}</span>
              <strong>{step.log}</strong>
            </button>
            <input
              aria-label={`第 ${index} 步备注`}
              placeholder="＋ 记下这一步的想法"
              value={step.note ?? ''}
              onChange={(e) => store.setNote(step.id, e.target.value)}
            />
          </article>
        ))}
      </div>
      <small className="log-foot">本地保存 · 最多保留 300 步</small>
    </aside>
  );
}
