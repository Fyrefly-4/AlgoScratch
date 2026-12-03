import { Layers, Plus } from 'lucide-react';
import { useWorkspace } from '../core/store';
import { listPlugins } from '../core/registry';
import { PanelCard } from './PanelCard';
export function Workspace() {
  const panels = useWorkspace((s) => s.timeline[s.currentStep].panels);
  const add = useWorkspace((s) => s.addPanel);
  return (
    <main className="workspace">
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">WORKSPACE / 草稿纸</span>
          <h1>
            推演工作台 <span>{panels.length} 个结构</span>
          </h1>
        </div>
        <p>自由操作 · 随时回退 · 从任意一步继续</p>
      </div>
      {panels.length ? (
        <div className="panel-grid">
          {panels.map((panel) => (
            <PanelCard key={panel.id} panel={panel} />
          ))}
        </div>
      ) : (
        <section className="empty">
          <Layers size={40} />
          <h2>从一个数据结构开始</h2>
          <p>
            导入题目样例，移动指针，记下每一步想法。
            <br />
            所有操作都会留在下方时间轴里。
          </p>
          <div className="empty-actions">
            {listPlugins().map((p) => (
              <button key={p.type} onClick={() => add(p.type)}>
                <Plus size={16} />
                {p.label}
              </button>
            ))}
          </div>
          <small>也可以从顶部「场景预设」开始一段推演</small>
        </section>
      )}
    </main>
  );
}
