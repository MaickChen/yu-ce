# 鱼册游动引擎接口说明（`swim-engine.js`）

> 零 DOM、零 Canvas 依赖的纯数学游动状态机与群体物理模块，已解耦渲染层，可直接运行于浏览器、Node.js，并按结构体与固定步长直接移植到 **ESP32 赛博鱼缸（C/C++）**。

---

## 1. 模块引入

- **浏览器**：引入 `<script src="swim-engine.js"></script>`，全局对象为 `window.YuceSwimEngine`。
- **Node.js / 测试**：`const YuceSwimEngine = require("./swim-engine.js");`

导出成员：
- `STATES`：五态枚举（`CRUISE` / `BURST` / `GLIDE` / `HOVER` / `TURN`）
- `STATE_LABELS` / `LAYER_LABELS`：状态与水层中文名称映射
- `createRng(seed)`：Mulberry32 确定性随机数生成器
- `createPerlin(seed)`：轻量 2D 梯度 Perlin Noise（返回 `[-1, 1]`）
- `deriveSpeciesProfile(species, stack)`：根据物种元信息与切片参数自动推导体型、水层与游动参数
- `SwimEngine`：主物理引擎类

---

## 2. 坐标与角度约定

| 轴 / 量 | 范围与方向 | 说明 |
| --- | --- | --- |
| `x` | `[0, width]` | 水平位置（`0` 左壁 → `width` 右壁） |
| `y` | `[0, height]` | 水深（`0` 水面 → `height` 缸底） |
| `z` | `[0, depth]` | 景深（`0` 后壁 → `depth` 前玻璃，越大越近） |
| `yaw` | `[-π, π]` 弧度 | 水平朝向，严格满足 `yaw = atan2(vz, vx)`：`0` 朝右，`±π` 朝左，`+π/2` 朝前玻璃，`-π/2` 朝后壁 |
| `pitch` | `[-0.34, 0.34]` 弧度 | 俯仰角：正值抬头（上浮），负值低头（下潜） |
| `turnBend` | `[-1.25, 1.25]` | 转向弯曲度，正负与转弯方向一致，供渲染层叠加弯身 |

---

## 3. 五态状态机（FSM）

| 状态 | 中文 | 速度倍率 | 摆尾频率/幅度 | 胸鳍划水 | 典型转换 |
| --- | --- | --- | --- | --- | --- |
| `CRUISE` | 巡游 | `1.0× baseSpeed` | 中等，叠加低频 Perlin 噪声 | 中速舒缓 | → `BURST` / `GLIDE` / `HOVER` / `TURN` |
| `BURST` | 冲刺 | `1.8× ~ 2.5×` | 高频大幅（`1.55×` 幅、`1.85×` 频） | 收拢贴身 | 结束后自然进入 `GLIDE` |
| `GLIDE` | 滑行 | `0.46×` 惯性减速 | 大幅收敛（`0.26×` 幅） | 收拢贴身 | → `CRUISE` 或 `HOVER` |
| `HOVER` | 悬停 | `0.14×` 近原地微漂 | 轻缓微摆（`0.38×` 幅） | **高频小幅划水（`2.35×` 频）** | → `CRUISE` 或 `BURST` |
| `TURN` | 转向 | `0.78×` | 叠加向内弯曲 `turnBend` | 辅助拨水（`1.45×` 频） | 避墙/避让完成后回归 `CRUISE` |

---

## 4. 物种参数表（`deriveSpeciesProfile` 返回值）

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `sizeScale` | `number` | 基于真实体长 `len` 的分段对数缩放系数（`0.66 ~ 2.08`） |
| `waterLayer` | `"top" \| "mid" \| "bottom"` | 习性水层：上层 `13%–38%`、中层 `28%–72%`、底层 `70%–89%` |
| `baseSpeed` | `number` | 基础巡游速度（逻辑单位/秒） |
| `burstMult` | `number` | 冲刺速度倍率 |
| `turnRate` | `number` | 最大转向角速度（弧度/秒），防止突然折返 |
| `waveAmp` / `waveFreq` | `number` | 基础行波摆幅与摆频 |
| `pectoralFreq` | `number` | 胸鳍基础划水频率 |
| `schoolAffinity` | `number` | 同种聚群亲和度（`0 ~ 1`） |
| `avoidRadius` | `number` | 3D 避让包围半径（防重叠穿模） |
| `canBend` | `boolean` | 蟹类/贝螺等硬壳物种置为 `false`，大幅抑制体干弯曲 |

---

## 5. 核心 API 与每帧输出

```js
const engine = new YuceSwimEngine.SwimEngine({
  width: 1280,
  height: 720,
  depth: 360,
  speedScale: 1.0,
  seed: 20261227,
});

// 随机抽取 12 条（均衡覆盖上中下水层与体型）
engine.populateRandom(allSpecies, window.YUCE_STACK_BY_ID, 12);

// 指定加入单条鱼（支持重复加入同种以观察聚群）
engine.addFish(speciesObj, stackObj);

// 每帧步进（建议传入真实 dt 秒，引擎内部自动限幅 <= 0.05s）
const fishStates = engine.step(dt);
```

每条鱼的渲染快照字段：
```ts
{
  id, speciesId, name, group, water, conservation, lenCm,
  state, stateLabel, waterLayer, layerLabel,
  x, y, z, vx, vy, vz, speed,
  yaw, pitch, roll,
  sizeScale, wavePhase, waveAmp, turnBend,
  pectoralPhase, pectoralAmp,
  bodyLenPx, avoidRadius, canBend
}
```

渲染层只需消费上述纯数据：
- **行波身体位移**（沿鱼体头 `s=0` → 尾 `s=1`）：
  `lateralOffset(s) = waveAmp * pow(s, 1.55) * sin(wavePhase - 4.3 * s) + turnBend * pow(s, 1.45)`
- **胸鳍微摆**：使用 `pectoralAmp * sin(pectoralPhase)` 驱动胸鳍区像素偏移。

---

## 6. 移植到 ESP32 赛博鱼缸（C/C++）要点

1. **零堆分配**：将 `FishAgent` 定义为定长数组 `FishAgent fish[MAX_FISH];`（如 `MAX_FISH = 16`），全部用 `float` 单精度（ESP32-S3 带硬件单精度 FPU）。
2. **Perlin Noise 查表**：`uint8_t perm[512]` 仅占 512 字节 RAM，可直接放 `DRAM` 或 `PROGMEM`。
3. **固定步长更新**：在 FreeRTOS 任务中以固定 `dt = 1.0f / 60.0f`（或 `1/30`）调用 `swim_step(dt)`，单帧 15 条鱼的 `O(N²)` 避让与聚群仅约 210 次距离计算，在 240MHz ESP32-S3 上耗时 **< 0.15 ms**。
4. **渲染解耦**：ESP32 端可用 TFT_eSPI / LovyanGFX / LVGL 按 `z` 排序后将预烘焙的 RGB565 切片按 `yaw` 与 `wavePhase` 绘到帧缓冲，直接复用本引擎输出的状态结构体。
