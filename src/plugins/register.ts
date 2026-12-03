import { registerPlugin } from '../core/registry';
import { arrayPlugin } from './array';
import { linearPlugin } from './linear';
import { hashmapPlugin } from './hashmap';
import { binaryTreePlugin } from './binary-tree';
registerPlugin(arrayPlugin);
registerPlugin(linearPlugin);
registerPlugin(hashmapPlugin);
registerPlugin(binaryTreePlugin);
