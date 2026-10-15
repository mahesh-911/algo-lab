import type { TreeStructure } from '../treeTypes';
import { avl } from './avl';
import { bst } from './bst';
import { btree } from './btree';

export const TREE_STRUCTURES: TreeStructure[] = [bst, avl, btree];
