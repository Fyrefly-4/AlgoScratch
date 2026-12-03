import type { PanelInstance } from './types';
import { makePanel } from './store';
import { arrayPlugin } from '../plugins/array';
import { linearPlugin } from '../plugins/linear';
import { binaryTreePlugin } from '../plugins/binary-tree';
export const presets: { name: string; create: () => PanelInstance[] }[] = [
  {
    name: '双指针 + 哈希表',
    create: () => {
      const state = arrayPlugin.parseInput('[2,7,11,15]');
      state.pointers = [
        { name: 'l', index: 0, color: 'blue' },
        { name: 'r', index: 3, color: 'purple' },
      ];
      state.ranges = [{ start: 'l', end: 'r', color: 'green' }];
      return [makePanel('array', 'nums', state), makePanel('hashmap', 'seen')];
    },
  },
  {
    name: '数组 + 单调栈',
    create: () => [
      makePanel('array', 'temperatures', arrayPlugin.parseInput('[73,74,75,71,69,72,76,73]')),
      makePanel('linear', 'monoStack', linearPlugin.createInitialState()),
    ],
  },
  {
    name: '二叉树 + BFS 队列',
    create: () => [
      makePanel('binary-tree', 'root', binaryTreePlugin.parseInput('[3,9,20,null,null,15,7]')),
      makePanel('linear', 'queue', { ...linearPlugin.parseInput('[3]'), mode: 'queue' }),
    ],
  },
  { name: '空白画布', create: () => [] },
];
