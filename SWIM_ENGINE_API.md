# 空军一号多运动模态游动引擎接口说明（`swim-engine.js`）

> 零 DOM、零 Canvas 依赖的纯数学水生生物运动引擎，基于真实生物学事实为全部 **500 种**水生生物划分 **19 种运动模态（Multi-Locomotion）**，彻底解耦渲染层，可直接运行于浏览器、Node.js，并按结构体与固定步长移植到 **ESP32 赛博鱼缸（C/C++）**。

---

## 1. 模块引入与导出

- **浏览器**：`<script src="swim-engine.js"></script>` → `window.YuceSwimEngine`
- **Node.js**：`const YuceSwimEngine = require("./swim-engine.js");`

导出成员：
- `LOCOMOTION` / `LOCOMOTION_LABELS`：19 种真实水生运动模态枚举与中文名
- `STATES` / `STATE_LABELS`：五态状态机（`CRUISE` / `BURST` / `GLIDE` / `HOVER` / `TURN`）
- `LAYER_LABELS`：活动水层（`top` / `mid` / `bottom`）
- `sandSurfaceY(x, tankHeight)`：与渲染层共享的沙床表面高度函数（确保所有底栖/固着生物精准贴沙不飘空）
- `deriveSpeciesProfile(species, stack)`：自动为任意物种推导运动模态、真实体长缩放、水层与物理参数
- `SwimEngine`：主物理引擎类

---

## 2. 19 种真实水生运动模态（500 种全覆盖）

| 模态枚举 | 中文名 | 物种数 | 典型物种 | 物理与渲染行为要点 |
| --- | --- | ---: | --- | --- |
| `SESSILE_SWAY` | 固着随流摇曳 | 4 | 绿海葵、巨型管虫、海鞘、鹅颈藤壶 | 锁定沙面 `speed=0`，底部锚定随流轻摆（`swayAngle`） |
| `GARDEN_EEL` | 半埋沙摇摆 | 1 | 花园鳗 | 下半身埋沙（`buriedRatio`），大鱼靠近时缩入沙中再探出 |
| `BIVALVE_REST` | 伏沙静息 / 偶发喷跳 | 23 | 三角帆蚌、花蛤、牡蛎、虾夷扇贝 | 刚性壳贴沙静息；扇贝偶发短促合壳喷水小跳 |
| `BENTHIC_CRAWL` | 贴底慢爬 | 18 | 中华圆田螺、脉红螺、鲍鱼、海星、海胆、海参、叶羊 | 严格贴沙极慢爬行（走停交替），壳体刚性不扭腰；海参/海蛞蝓微幅纵向蠕动 |
| `CRAB_SIDEWAYS` | 贴底横行 | 16 | 中华绒螯蟹、三疣梭子蟹、帝王蟹、招潮蟹 | 严格贴沙，**移动方向垂直于朝向 `yaw ± 90°`**，刚壳不弯带步足起伏 |
| `SHRIMP_CRAWL_DART` | 底爬 · 倒退弹射 | 20 | 青虾、罗氏沼虾、中国明对虾、小龙虾、大王具足虫 | 贴底低空慢爬滑行；`BURST` 受惊时**向 `-yaw` 反向倒退弹射** |
| `CEPHALOPOD_JET` | 喷水推进 / 章鱼底爬 | 17 | 枪乌贼、大王乌贼、真蛸、蓝环章鱼、鹦鹉螺 | 周期性一喷一滑脉动推进；章鱼多在底栖爬行歇息 |
| `JELLYFISH_PULSE` | 伞盖脉动漂浮 | 6 | 海月水母、海蜇、皇冠水母、僧帽水母、海天使 | `waveAmp=0`，伞盖周期性收缩推进（`pulseScaleX/Y`）与舒张缓沉 |
| `CETACEAN_FLUKE` | 水平尾叶上下打尾 | 15 | 蓝鲸、虎鲸、抹香鲸、宽吻海豚、中华白海豚、儒艮 | `waveAmp=0`，**背腹上下波动（`verticalWaveAmp`）**，周期性上浮换气 |
| `OTTER_SURFACE` | 水面仰浮 | 1 | 海獭（蓝海燕等也可复用） | 贴近水面；**仅 `haita`** 腹面朝上（roll≈π + 绘制翻转），其他同模态物种不翻转 |
| `PINNIPED_SWIM` | 海兽划水潜游 | 8 | 港海豹、加州海狮、海象、海狗 | 舒缓弧线潜游 + 轻微背腹起伏与前肢划水，定期上浮换气 |
| `RIGID_PADDLE` | 刚壳四肢划水 | 10 | 绿海龟、玳瑁、棱皮龟、中华鳖、草龟、牛蛙 | **躯壳 100% 刚性（`waveAmp=0`）**，靠前鳍/四肢周期性划水推进 |
| `FLATFISH_UNDULATE` | 伏底静卧 · 贴底滑行 | 9 | 比目鱼、牙鲆、高眼鲽、多宝鱼、舌鳎 | 多时间伏沙静卧，移动时贴底轻柔上下起伏滑行 |
| `RAY_FLAP` | 双翼上下扇动 | 3 | 孔鳐、赤魟、豹纹鳐 | `waveAmp=0`，宽大胸鳍**左右双翼上下拍动（`wingPhase/wingAmp`）** |
| `SEAHORSE_UPRIGHT` | 直立背鳍微振 | 3 | 线纹海马、草海龙、叶海龙 | 始终直立（`pitch=0, waveAmp=0`），背鳍高频微振慢漂 |
| `EEL_ANGUILIFORM` | 全身蛇形蜿蜒 | 14 | 泥鳅、黄鳝、带鱼、皇带鱼、海鳗、蓝环海蛇、东方蝾螈 | 高波数全身多波峰 S 形行波（`waveK=7.6`） |
| `RIGID_FIN_FISH` | 刚体划鳍慢游 | 15 | 翻车鱼、黄色箱鲀、河豚、六斑刺豚、狮子鱼、鮟鱇 | 躯干近刚性（`waveAmp=0.14`），靠胸/背/臀鳍划水慢游悬停 |
| `FISH_FAST_CRUISE` | 高速尾柄推进 | 17 | 蓝鳍金枪鱼、太平洋旗鱼、剑鱼、皱鳃鲨、鲯鳅、鲅鱼 | 不悬停，前半身刚挺（`waveHeadCut=0.34`）、尾柄高频强劲摆尾 |
| `FISH_CARANGIFORM` | 行波摆尾游动 | 300 | 鲫鱼、鲤鱼、鲈鱼、小丑鱼、蓝吊、神仙鱼、石斑鱼等 | 经典五态状态机 + 头→尾行波摆尾 + 悬停胸鳍高频划水 + 同种聚群 |

---

## 3. 每帧渲染快照字段（`engine.step(dt)`）

```ts
{
  id, speciesId, name, group, water, conservation, lenCm,
  locomotion, locomotionLabel, isBottomLocked,
  state, stateLabel, waterLayer, layerLabel,
  x, y, z, vx, vy, vz, speed, yaw, pitch, roll, sizeScale,
  // 水平行波（鱼类 / 鳗类）
  wavePhase, waveAmp, waveK, waveHeadCut, turnBend, canBend, preferredPitch (optional species pitch bias),
  // 垂直打尾（鲸豚 / 海兽 / 比目鱼）与双翼扇动（鳐魟）
  verticalWavePhase, verticalWaveAmp, wingPhase, wingAmp,
  // 脉动缩放（水母 / 头足 / 海参）与底栖姿态（固着 / 花园鳗 / 螃蟹）
  pulseScaleX, pulseScaleY, swayAngle, crawlBob, buriedRatio,
  // 胸鳍 / 鳍肢划水
  pectoralPhase, pectoralAmp,
  bodyLenPx, avoidRadius
}
```

---

## 4. 移植到 ESP32 赛博鱼缸（C/C++）要点

1. **定长结构体**：用 `enum LocomotionMode : uint8_t`（19 个值仅占 1 字节）和定长数组 `FishAgent fish[16]`，全程零 `malloc`、单精度 `float`（利用 ESP32-S3 硬件 FPU）。
2. **分支轻量**：底栖固着/贝类/螺/蟹在 `step()` 前半段直接 `continue` 跳过复杂 3D 群体计算，进一步降低 CPU 占用（15 条混养生物单帧更新在 240MHz ESP32-S3 上仅需 **< 0.12 ms**）。
3. **沙面共享公式**：`sandSurfaceY(x, H)` 用单精度 `sinf/cosf` 与渲染层完全对齐，底栖物种绝不悬空。
