# AlgoScratch — 数据结构模拟器设计文档

> **项目定位**：面向刷题（LeetCode / 算法原型推演）的交互式算法草稿纸。  
> **核心目标**：在写代码前的思路推演阶段替代人脑和草稿纸，支持多数据结构同屏联动、LeetCode 样例零门槛导入、全操作时间轴回放与分叉推演。  
> **当前状态**：Phase 1（MVP）与 Phase 2 共 8 个数据结构插件均已完成并交付。

---

## 1. 产品原则与范围边界

### 核心设计原则
1. **草稿纸思维，而非教学动画**：重交互效率（快速导入、点选改值、贴指针、涂色标记），不做花哨的预设算法演示。
2. **多结构同屏**：一个工作台画布可同时摆放多个结构面板（如 `数组 + 哈希表 + 单调栈` 或 `二叉树 + 队列`）。
3. **统一时间轴**：工作台所有面板的状态变更统一记录为不可变快照，支持随时回退到任意一步并分叉继续推演。
4. **插件化隔离**：每种数据结构是一个高度内聚的独立插件，核心框架与具体结构解耦，确保 Phase 1 与 Phase 2 可平滑迭代、互不破坏。

### 明确的非目标（Out of Scope）
* ❌ 不做后端服务、账号登录、云同步（纯前端本地运行，数据存 `localStorage` + JSON 导入导出）。
* ❌ 本期不做 TS/JS 脚本驱动执行沙盒（仅在架构上保持纯函数 `dispatch(panelId, op)` 以便未来扩展）。
* ❌ 本期不做并查集、Trie、线段树、红黑树等第三批结构。

---

## 2. 视觉风格与技术栈

### 视觉与主题
* **默认浅色主题（Light Mode）**：清爽的“算法草稿纸”风格（柔和灰白底色、清晰卡片边界、高对比度文字与指针配色、低饱和度格子高亮色）。
* **深色主题切换（Dark Mode Toggle）**：顶部导航栏提供一键切换按钮，选择结果持久化到 `localStorage`，使用 Tailwind CSS `dark` class 实现，SVG 与 HTML 元素均需适配双主题。

### 技术栈
* **构建与框架**：`Vite` + `React 19` + `TypeScript`（strict 模式）
* **样式与图标**：`Tailwind CSS` + `lucide-react`
* **状态管理**：`Zustand`（管理工作台面板列表、全局时间轴快照栈、主题状态）
* **测试框架**：`Vitest`（用于测试所有插件的 `parseInput` 和 `reduce` 纯函数）
* **图形渲染策略**：
  * 数组 / 栈队列 / 哈希表 / 二维矩阵：HTML + CSS Grid/Flex
  * 二叉树 / 链表 / 堆（树形视图）/ 图：原生 `SVG`（坐标精确、指针连线/成环弧线可控）

---

## 3. 核心架构与插件协议

### 3.1 目录结构

```text
AlgoScratch/
├── README.md                   # 项目说明与快速上手
├── docs/
│   ├── DESIGN.md               # 本文档（产品与架构规范）
│   └── ACCEPTANCE.md           # 里程碑与验收清单
├── package.json
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── core/
    │   ├── types.ts            # DSPlugin、PanelInstance、TimelineSnapshot 等核心类型
    │   ├── registry.ts         # 插件注册表（按 type 查找插件）
    │   ├── store.ts            # Zustand Store（面板 CRUD、时间轴引擎、localStorage 持久化）
    │   ├── presets.ts          # 刷题常用场景预设模板
    │   └── colors.ts           # 统一的语义标注色板（适配浅色/深色）
    ├── components/
    │   ├── TopBar.tsx          # 顶部栏（添加结构、场景预设、导入/导出 JSON、主题切换）
    │   ├── Workspace.tsx       # 多面板网格布局容器
    │   ├── PanelCard.tsx       # 面板通用外壳（重命名、宽/半宽切换、折叠、LeetCode 导入弹窗、重置、删除）
    │   ├── TimelineBar.tsx     # 底部时间轴（上一步/下一步/播放/倍速/进度条/步骤计数）
    │   └── LogDrawer.tsx       # 右侧可折叠操作日志 + 单步备注编辑
    └── plugins/
        ├── array/              # [Phase 1] 数组
        ├── linear/             # [Phase 1] 栈 / 队列 / 双端队列
        ├── hashmap/            # [Phase 1] 哈希表 / 集合
        ├── binary-tree/        # [Phase 1] 二叉树
        ├── linked-list/        # [Phase 2] 链表
        ├── heap/               # [Phase 2] 堆 / 优先队列
        ├── matrix/             # [Phase 2] 二维矩阵 / DP 表
        └── graph/              # [Phase 2] 图
```

### 3.2 插件统一接口（`src/core/types.ts`）

```ts
export type HighlightColor = 'none' | 'blue' | 'green' | 'amber' | 'red' | 'purple';

export interface ReduceResult<TState> {
  nextState: TState;
  log: string; // 人类可读的操作描述，例如 "[nums] 移动指针 l -> 2"
}

export interface MultiStepReduceResult<TState> {
  steps: ReduceResult<TState>[]; // 用于堆的 siftUp/siftDown 等需要自动生成多步快照的操作
}

export interface DSPlugin<TState = unknown, TOp = unknown> {
  type: string;
  label: string;
  description: string;
  inputPlaceholder: string; // LeetCode 导入框的占位提示
  createInitialState: () => TState;
  parseInput: (raw: string) => TState; // 解析失败时 throw Error(可读中文提示)
  reduce: (
    state: TState,
    op: TOp,
    panelTitle: string
  ) => ReduceResult<TState> | MultiStepReduceResult<TState>;
  Renderer: React.FC<PluginRenderProps<TState, TOp>>;
  Toolbar?: React.FC<PluginToolbarProps<TState, TOp>>;
}

export interface PanelInstance {
  id: string;
  type: string;
  title: string;        // 用户可重命名，如 "nums"、"monoStack"
  span: 1 | 2;          // 1 = 半宽, 2 = 全宽
  collapsed: boolean;
  state: unknown;       // 必须是纯 JSON 可序列化对象
}

export interface TimelineSnapshot {
  id: string;
  timestamp: number;
  log: string;
  note?: string;        // 用户手动写的推演备注
  panels: PanelInstance[];
}
```

### 3.3 时间轴引擎规则
* **不可变快照**：每次用户对任意面板执行操作（或新增/删除/导入面板），Store 调用对应插件的 `reduce`，生成新 `panels` 快照追加到 `timeline`。
* **分叉覆写（Branching）**：若当前 `currentStep < timeline.length - 1`（用户回退到了历史某一步），此时执行新操作，则截断 `currentStep` 之后的历史快照，从当前步开始记录新分支。
* **多步操作展开**：若插件返回 `MultiStepReduceResult`（如堆的 `push` 触发多次交换），Store 按顺序展开写入多条连续快照，便于回放每一步交换细节。
* **容量保护**：时间轴默认上限 300 步（超出时丢弃最早快照，避免 `localStorage` 溢出）。

---

## 4. Phase 1：MVP 规格（底座 + 4 大高频结构）

### 4.1 工作台底座功能
1. **顶部栏（`TopBar`）**：
   * 添加数据结构下拉菜单（按 Phase 1 / Phase 2 列出已注册插件）。
   * 场景预设菜单：
     * 「双指针 + 哈希表」（Array + HashMap）
     * 「数组 + 单调栈」（Array + Linear[Stack]）
     * 「二叉树 + BFS 队列」（BinaryTree + Linear[Queue]）
     * 「空白画布」
   * 工作台 JSON 导出 / 导入按钮（方便保存某道题的完整推演现场）。
   * 浅色 / 深色主题切换按钮（默认浅色）。
2. **面板外壳（`PanelCard`）**：
   * 双击标题可重命名（如改成题目变量名 `nums`、`dp`、`q`）。
   * 操作按钮：导入 LeetCode 样例（弹窗/内联输入框，带实时错误提示）、切换半宽/全宽、折叠/展开、重置初始态、删除面板。
3. **底部时间轴（`TimelineBar`） & 右侧日志抽屉（`LogDrawer`）**：
   * 快捷键支持：`Ctrl/Cmd + Z`（上一步）、`Ctrl/Cmd + Shift + Z` 或 `Ctrl/Cmd + Y`（下一步）、`Space`（焦点不在输入框时播放/暂停）。
   * 播放倍速：`0.5x` / `1x` / `2x`。
   * 日志抽屉显示每一步的 `Step #`、`log` 文案，点击任意一行直接跳转该步，支持为任意步骤添加/编辑一行备注。

### 4.2 Phase 1 四大数据结构详解

#### 1) 数组 (`array`)
* **LeetCode 导入格式**：JSON 数组，支持数字或字符串，如 `[2, 7, 11, 15]`、`["a", "b", "c"]`、`[]`。
* **视图呈现**：横向格子序列，顶部显示下标 `0, 1, 2...`，底部显示指向该下标的命名指针气泡，支持区间背景条。
* **核心操作**：
  * 元素增删改：点击格子直接编辑值；末尾追加 / 指定位置插入 / 删除元素。
  * **命名指针**：新建指针（如 `l`, `r`, `i`, `mid`, `slow`, `fast`），每个指针有独立颜色标签；支持点击 `←` / `→` 按钮单步移动、点击目标格子快速跳转、或删除指针。
  * **区间高亮（滑动窗口）**：可添加一个或多个区间 `[start, end]`（支持手动选起止下标，或直接绑定已有两个指针如 `[l, r]` 联动高亮）。
  * **单元格涂色**：选中格子设置 `HighlightColor`。

#### 2) 栈 / 队列 / 双端队列 (`linear`)
* **LeetCode 导入格式**：JSON 数组，如 `[1, 2, 3]`；支持存简单值，也支持存键值二元组（如单调栈常用的 `[[0, 73], [1, 74]]` 或手工输入 `idx:val`）。
* **视图呈现**：
  * 模式切换：`Stack`（纵向栈容器或横向标注 `TOP`）、`Queue`（横向标注 `FRONT` / `BACK`）、`Deque`（两端均可操作）。
  * 顶部/首尾元素有明确视觉标识，最近入队/入栈元素有高亮提示。
* **核心操作**：
  * Stack：`Push`、`Pop`、`Clear`。
  * Queue：`Enqueue (尾部入)`、`Dequeue (头部出)`、`Clear`。
  * Deque：`Push Front`、`Push Back`、`Pop Front`、`Pop Back`、`Clear`。
  * 支持对单个元素涂色标记。

#### 3) 哈希表 / 集合 (`hashmap`)
* **LeetCode 导入格式**：
  * Map 模式：JSON 对象 `{"a": 1, "b": 2}` 或空 `{}`。
  * Set 模式：JSON 数组 `[1, 2, 3]` 或空 `[]`。
* **视图呈现**：
  * 紧凑的 Key-Value 表格（Set 模式为 Tag 集合视图），显示条目总数 `size`。
  * 最近一次新增/修改的条目短暂或状态高亮标记。
* **核心操作**：
  * `Set (key, value)` / `Add (key)`、`Delete`、`Clear`。
  * **频次快捷操作**：当 value 为数字时，行内直接提供 `+1` / `-1` 快捷按钮（`-1` 到 0 时可一键删除或保留 0）。
  * 支持对某条记录涂色标注。

#### 4) 二叉树 (`binary-tree`)
* **LeetCode 导入格式**：标准层序数组，如 `[3, 9, 20, null, null, 15, 7]`、`[1, null, 2, 3]`、`[]`（严格按照 LeetCode 规则：仅对非 null 节点按层序分配左右子节点，而非满二叉树下标公式！）。
* **视图呈现**：
  * SVG 自动树形布局（节点不重叠，父子节点连线清晰，支持容器内水平/垂直滚动或缩放适配深树）。
  * 节点圆形显示值，支持节点颜色标记和指针标签（如 `root`, `curr`, `p`, `q`）。
* **核心操作**：
  * 点击节点选中，弹出轻量操作条：修改值、添加左子节点（若无）、添加右子节点（若无）、删除该节点及子树。
  * 节点涂色（`visited` / 当前路径 / 目标节点）。
  * 节点指针管理：添加/移动/删除指向节点的命名指针。

---

## 5. Phase 2：进阶结构规格（4 大“手画最累”结构）

> Phase 2 在 Phase 1 验收通过后再启动，完全复用既有插件协议与时间轴引擎。

#### 5) 链表 (`linked-list`)
* **LeetCode 导入格式**：`[1, 2, 3, 4, 5]`；可选支持带环导入语法（如 `[3,2,0,-4]` + `pos=1`）。
* **视图呈现**：SVG 节点矩形（值域 + `next` 指针域）与带箭头连线；若存在跨节点指向或成环，自动使用贝塞尔弧线避让绘制，末端指向 `null` 标记。
* **核心操作**：
  * 一键开关 `dummy` 虚拟头节点。
  * **可视化重连 `next`**：点击节点 A 的「改指向」-> 点击目标节点 B（或 `null`），直接更新 `A.next = B`（安全处理成环，不死循环）。
  * 新建游离节点、删除节点、修改节点值、节点涂色。
  * 多指针标签（`prev`, `curr`, `next`, `slow`, `fast`），支持“按 `next` 前进一步”快捷按钮！

#### 6) 堆 / 优先队列 (`heap`)
* **LeetCode 导入格式**：`[3, 2, 1, 5, 6, 4]`（导入时可选择“直接按数组建堆 heapify”）。
* **视图呈现**：
  * 上下或左右**双视图联动**：上方为完全二叉树 SVG 视图，下方为底层数组视图（含下标）；悬停或高亮某节点时双视图同步高亮。
  * 顶部切换 `大顶堆 (Max Heap)` / `小顶堆 (Min Heap)`。
* **核心操作**：
  * `Push(val)`：自动执行 `siftUp`，将“插入末尾”和“每次父子交换”拆分为多步时间轴快照（带高亮对比节点）。
  * `Pop()`：自动执行“堆顶与末尾交换 -> 移除末尾 -> `siftDown`”，同样拆分为分步快照。
  * `Heapify`：一键按当前大/小顶堆模式重建堆。

#### 7) 二维矩阵 / DP 表 (`matrix`)
* **LeetCode 导入格式**：
  * 二维数组：`[[1,3,1],[1,5,1],[4,2,1]]`
  * 或快捷创建器：输入行数 `m`、列数 `n` 与初始值（如 `0`、`Infinity`、`false`）。
* **视图呈现**：
  * 带行号 `0..m-1` 与列号 `0..n-1` 表头的二维表格。
  * 支持在表格覆盖层（SVG Overlay）绘制单元格之间的依赖箭头。
* **核心操作**：
  * 点击单元格直接编辑值、单元格涂色。
  * 行指针 / 列指针标记（如 `i`, `j` 高亮当前行/列交叉点）。
  * **状态转移箭头**：选中目标格 `(r, c)`，可勾选或点选来源格（如上/左/左上格），画出指向当前格的依赖箭头，辅助推演 DP 转移方程。

#### 8) 图 (`graph`)
* **LeetCode 导入格式**：
  * 无权边列表：`[[0,1],[1,2],[2,0]]`
  * 带权边列表：`[[0,1,4],[1,2,2],[0,2,5]]`
  * 可选指定节点总数 `n`（用于包含孤立节点的场景）。
* **视图呈现**：
  * SVG 画布，支持有向（带箭头）/ 无向切换；带权边在中点显示权值标签。
  * 初始自动环形或简易力导向布局，**支持鼠标拖拽任意节点微调位置**（位置信息随状态保存，拖拽结束不刷屏时间轴或合并为单步）。
* **核心操作**：
  * 新增节点、删除节点、新增/删除边、修改边权。
  * 节点涂色（如三色标记法：未访问/访问中/已完成）+ **节点角标文本**（手动标注 `dist=3`、`inDeg=0` 等）。
  * 边高亮标记（用于标记最短路树 / MST / 当前遍历边）。

---

## 6. 给开发 Agent 的工程纪律

1. **禁止直接修改历史 State**：所有 `reduce` 必须返回全新不可变对象（可用浅拷贝/结构共享或 `structuredClone`），严禁 mutate 入参 `state`，否则时间轴回退必然出现脏数据。
2. **解析器健壮性**：`parseInput` 必须处理空白字符、空数组、负数、非法 JSON 等情况，出错时抛出清晰的中文错误提示，绝不允许白屏崩溃。
3. **测试先行/同步补齐**：每个插件目录下必须附带 `*.test.ts`，覆盖 `parseInput` 边界用例和核心 `reduce` 操作（尤其是二叉树 LeetCode 层序解析、链表成环、堆的 `siftUp`/`siftDown`）。
4. **分阶段交付**：严格按 `ACCEPTANCE.md` 中的里程碑顺序交付——完成一个里程碑并通过 `tsc --noEmit`、`vitest run`、`vite build` 与界面核验后，再进入下一个里程碑。
5. **小步原子提交（Git Discipline）**：不要把整个里程碑攒成一次超大 commit。每完成一个独立可验证的子模块（例如：项目脚手架初始化、`core/` 引擎、工作台 UI、单个数据结构插件及其单测），在确保 `tsc --noEmit` 与 `vitest run` 通过后**立即单独 commit**，使用清晰的 Conventional Commits 规范（如 `chore: init vite react ts project`、`feat(core): add plugin registry and timeline store`、`feat(array): add array plugin and tests`）。
