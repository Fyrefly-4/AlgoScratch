import { registerPlugin } from '../core/registry';
import { arrayPlugin } from './array';
import { linearPlugin } from './linear';
import { hashmapPlugin } from './hashmap';
import { binaryTreePlugin } from './binary-tree';
import { linkedListPlugin } from './linked-list';
import { validateList } from './linked-list/model';
import { heapPlugin } from './heap';
import { validateHeap } from './heap/model';
import { matrixPlugin } from './matrix';
import { validateMatrix } from './matrix/model';
import { graphPlugin } from './graph';
import { validateGraph } from './graph/model';
registerPlugin(arrayPlugin, (state) => {
  arrayPlugin.reduce(state, { type: 'validate' }, '');
});
registerPlugin(linearPlugin, (state) => {
  linearPlugin.reduce(state, { type: 'validate' }, '');
});
registerPlugin(hashmapPlugin, (state) => {
  hashmapPlugin.reduce(state, { type: 'validate' }, '');
});
registerPlugin(binaryTreePlugin, (state) => {
  binaryTreePlugin.reduce(state, { type: 'validate' }, '');
});
registerPlugin(linkedListPlugin, validateList);
registerPlugin(heapPlugin, validateHeap);
registerPlugin(matrixPlugin, validateMatrix);
registerPlugin(graphPlugin, validateGraph);
