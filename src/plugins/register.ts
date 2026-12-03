import { registerPlugin } from '../core/registry';
import { arrayPlugin } from './array';
import { linearPlugin } from './linear';
import { hashmapPlugin } from './hashmap';
registerPlugin(arrayPlugin);
registerPlugin(linearPlugin);
registerPlugin(hashmapPlugin);
