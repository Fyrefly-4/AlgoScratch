import { useState } from 'react';
import type { DSPlugin, PluginRenderProps } from '../../core/types';
import { ActionForm, ColorPicker, field, parseScalar, showValue } from '../shared';
import { createInitialState, parseInput, reduce, type HashState, type HashOp } from './model';
function Renderer({ state, dispatch }: PluginRenderProps<HashState, HashOp>) {
  const [deleteZero, setDeleteZero] = useState(false);
  return (
    <>
      <div className="structure-meta">
        <select
          aria-label="哈希结构模式"
          value={state.mode}
          onChange={(e) => dispatch({ type: 'mode', mode: e.target.value as 'map' | 'set' })}
        >
          <option value="map">Map 哈希表</option>
          <option value="set">Set 集合</option>
        </select>
        <span>size = {state.entries.length}</span>
      </div>
      <small>切换模式会清空当前内容，可从时间轴撤销。</small>
      {state.mode === 'map' ? (
        <div className="structure-scroll">
          <table className="hash-table">
            <thead>
              <tr>
                <th>KEY</th>
                <th>VALUE</th>
                <th>操作 / 标注</th>
              </tr>
            </thead>
            <tbody>
              {state.entries.map((entry) => (
                <tr
                  className={`color-${entry.color} ${state.recent === entry.key ? 'recent' : ''}`}
                  key={JSON.stringify(entry.key)}
                >
                  <td>{showValue(entry.key)}</td>
                  <td>{showValue(entry.value)}</td>
                  <td>
                    <div className="row">
                      {typeof entry.value === 'number' && (
                        <>
                          <button
                            aria-label={`${entry.key} 加一`}
                            onClick={() =>
                              dispatch({
                                type: 'increment',
                                key: entry.key,
                                delta: 1,
                                deleteZero: false,
                              })
                            }
                          >
                            +1
                          </button>
                          <button
                            aria-label={`${entry.key} 减一`}
                            onClick={() =>
                              dispatch({ type: 'increment', key: entry.key, delta: -1, deleteZero })
                            }
                          >
                            −1
                          </button>
                        </>
                      )}
                      <ColorPicker
                        value={entry.color}
                        onChange={(color) => dispatch({ type: 'color', key: entry.key, color })}
                        label={`${entry.key} 颜色`}
                      />
                      <button
                        aria-label={`删除键 ${entry.key}`}
                        onClick={() => dispatch({ type: 'delete', key: entry.key })}
                      >
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="set-tags">
          {state.entries.map((entry) => (
            <div
              className={`set-tag color-${entry.color} ${state.recent === entry.key ? 'recent' : ''}`}
              key={JSON.stringify(entry.key)}
            >
              <strong>{JSON.stringify(entry.key)}</strong>
              <ColorPicker
                value={entry.color}
                onChange={(color) => dispatch({ type: 'color', key: entry.key, color })}
              />
              <button
                aria-label={`删除键 ${entry.key}`}
                onClick={() => dispatch({ type: 'delete', key: entry.key })}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {!state.entries.length && <p className="hint">暂无条目 · 导入样例或添加第一个键</p>}
      <ActionForm
        onSubmit={(data) =>
          dispatch({
            type: 'set',
            key: state.mode === 'map' ? field(data, 'key') : parseScalar(field(data, 'key')),
            value: state.mode === 'map' ? parseScalar(field(data, 'value')) : 0,
          })
        }
      >
        <input aria-label="键" name="key" placeholder="key" required />
        {state.mode === 'map' && (
          <input aria-label="值" name="value" placeholder="value" required />
        )}
        <button className="primary">{state.mode === 'map' ? 'Set 新增 / 修改' : 'Add 添加'}</button>
      </ActionForm>
      <div className="row operation-row">
        <button disabled={!state.entries.length} onClick={() => dispatch({ type: 'clear' })}>
          Clear
        </button>
        {state.mode === 'map' && (
          <label className="check-label">
            <input
              type="checkbox"
              checked={deleteZero}
              onChange={(e) => setDeleteZero(e.target.checked)}
            />
            减到 0 时删除
          </label>
        )}
      </div>
    </>
  );
}
export const hashmapPlugin: DSPlugin<HashState, HashOp> = {
  type: 'hashmap',
  label: '哈希表 / 集合',
  description: '键值映射、集合与频次统计',
  inputPlaceholder: '{"a": 1, "b": 2} 或 [1,2,3]',
  createInitialState,
  parseInput,
  reduce,
  Renderer,
};
