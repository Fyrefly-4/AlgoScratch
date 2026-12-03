import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, GitBranch } from 'lucide-react';
import { useWorkspace, workspaceStore } from '../core/store';
export function TimelineBar() {
  const step = useWorkspace((s) => s.currentStep);
  const timeline = useWorkspace((s) => s.timeline);
  const goTo = useWorkspace((s) => s.goTo);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const s = workspaceStore().getState();
      if (s.currentStep >= s.timeline.length - 1) setPlaying(false);
      else s.goTo(s.currentStep + 1);
    }, 1000 / speed);
    return () => window.clearInterval(timer);
  }, [playing, speed]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement;
      if (element.closest('input, textarea, select, [contenteditable="true"]') || event.repeat)
        return;
      const s = workspaceStore().getState();
      if ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase())) {
        event.preventDefault();
        setPlaying(false);
        s.goTo(s.currentStep + (event.key.toLowerCase() === 'y' || event.shiftKey ? 1 : -1));
      } else if (event.code === 'Space' && !element.closest('button')) {
        event.preventDefault();
        setPlaying((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <footer className="timeline">
      <div className="timeline-label">
        <GitBranch size={17} />
        <strong>推演时间轴</strong>
        <small>{step < timeline.length - 1 ? '历史视图 · 新操作将创建分支' : '已在最新一步'}</small>
      </div>
      <div className="timeline-controls">
        <button
          aria-label="上一步"
          disabled={step === 0}
          onClick={() => {
            setPlaying(false);
            goTo(step - 1);
          }}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          className="primary"
          aria-label={playing ? '暂停' : '播放'}
          onClick={() => {
            if (!playing && step === timeline.length - 1) goTo(0);
            setPlaying((v) => !v);
          }}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          aria-label="下一步"
          disabled={step === timeline.length - 1}
          onClick={() => {
            setPlaying(false);
            goTo(step + 1);
          }}
        >
          <ChevronRight size={18} />
        </button>
        <select
          aria-label="播放倍速"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
        >
          {[0.5, 1, 2].map((n) => (
            <option key={n} value={n}>
              {n}x
            </option>
          ))}
        </select>
        <input
          aria-label="时间轴进度"
          type="range"
          min="0"
          max={timeline.length - 1}
          value={step}
          onChange={(e) => {
            setPlaying(false);
            goTo(Number(e.target.value));
          }}
        />
        <span className="step-count">
          {step} / {timeline.length - 1}
        </span>
      </div>
      <div className="timeline-caption">
        <span>{timeline[step].log}</span>
        <kbd>Ctrl Z</kbd>
        <kbd>Space 播放</kbd>
      </div>
    </footer>
  );
}
