import { registerPlugin } from '../core/registry';
import { arrayPlugin } from './array';
import { linearPlugin } from './linear';
registerPlugin(arrayPlugin);
registerPlugin(linearPlugin);
