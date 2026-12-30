# 拆解学习与实践 · 8BitDo Ultimate C

设计手册按装配、手感、布局与反馈组织 24 组零件。每一步的「设计观察」都能打开对应模型。点选单件后可直接阅读设计原则，再点「设计讲解」对照实拍、比较相关零件并完成验证练习。设计分析来自可见结构与教学推演，未经厂家确认。

「我的实践记录」按零件自动保存在当前浏览器，支持导出和导入 Markdown 笔记；移动离线文件、切换设备或清除浏览器数据前可先导出备份。浏览器禁用本地存储时，记录只在当前页面保留。

「试按四键」默认从握持方向观察，左右以玩家为准。切到背面后，画面中的左右位置会随观察方向翻转。按下的键和扳机滑杆值会保留。

在仓库的 `teardown/` 目录维护三维模型、拆解动画和网页。模型按拆解照片的比例重建，尺寸和装配间隙仅用于演示。

## 交互入口

在网站或离线文件地址末尾加上以下片段，可以直达指定状态。可用浏览器前进、后退或刷新。

| 地址片段 | 查看内容 |
| --- | --- |
| `#xray=1` | 透过外壳查看板卡、摇杆和双马达 |
| `#part=screws&socket=1` | 4 颗外壳螺钉中的一颗，T6 内梅花槽 |
| `#part=mainBolts&socket=1` | 主板十字槽螺钉，其他内部螺钉同为十字槽 |
| `#part=main&fit=1` | 主板与相邻件的装配关系 |
| `#part=rings&study=1` | 直达零件对应的设计讲解与实践记录 |
| `#step=2` | 取下扳机总成 |
| `#demo=press&lens=rear` | 从背面试按扳机和肩键 |
| `#demo=press&lens=spring` | 回位簧的两条簧脚 |
| `#demo=press&lens=switch` | 副板上的斜置开关 |
| `#demo=joint` | 边缘卡扣 |
| `#demo=stick` | 用鼠标或触屏拖动摇杆，也可以用 WASD、IJKL 或标准手柄 |
| `#demo=stick&shell=open` | 取下前壳，直接观察主板贴片灯珠、导光圈与摇杆机构联动 |
| `#view=exploded` | 24 组零件的爆炸图 |

打开「结构细节」阅读完整说明。实拍图与海报支持滚轮缩放、拖动和双击还原，也可将实拍固定到工作台角落与三维模型并排对照。卡扣和试按中的机械音效需要主动开启。摇杆倾角上限 16° 和环形灯效仅用于演示。

## 从仓库重建

推荐使用 Node.js 22.12 或更新的 LTS 版本。先在仓库根目录执行以下命令。

```sh
cd teardown
npm ci
npm run build
npm test
```

构建从 `../public/assets/teardown/` 读取 24 张 WebP 照片、24 张缩略图和 3 张封面。模型的曲面数据在 `src/surfaces.json`。无需下载原始照片或登录飞书。

| 输出 | 用途 |
| --- | --- |
| `dist/index.html` | 离线单文件，可直接在浏览器打开 |
| `check/site/` | 供根目录 Vite 项目使用的入口、脚本和资源 |
| `dist/零件索引.csv` | 零件、参考照片和拆解阶段对照表 |
| `check/packed.bin` | 网页端压缩模型，用于测试 |

如需带拆解动画的三维文件，构建后在同一目录执行 `npm run export`，文件会写入 `dist/8BitDo-82CF.glb`。

## 验证

`npm test` 会检查普通动画与减少动态效果两种模式、手柄输入、界面交互、肩键运动和扳机装配。修改模型后先重新构建，以便测试最新的压缩网格。

以下命令可分别查看原始模型与压缩模型的肩键行程、扳机装配及 USB 接口与外壳的间隙报告。

```sh
node check/bumper-motion.mjs
node check/bumper-motion.mjs --packed
node check/trigger-fit.mjs --strict
node check/clearance-test.mjs
```

手动检查时，在第 2 步选择「试按四键」。按住 Q、W、O、P 分别操作 LT、LB、RB、RT。组合按住两键后只松开其中一个，确认另一个仍保持按下。旋转观察扳机、外壳和肩键的相对运动。

点「回位簧」可透视观察内侧轴端的两枚扭簧。支架上的槽限制固定脚，另一脚随扳机转动。滑杆可保持所选扳机的任意行程。肩键的胶垫则推动副板上的微动开关。可直接按模型，也可用屏幕按钮或浏览器识别的标准手柄。

## 结构依据

肩键和磁臂参考 [82CF 同款实拆 5 分 45 秒](https://www.youtube.com/watch?v=698EVpWD8YY&t=345s)及[6 分 04 秒](https://www.youtube.com/watch?v=698EVpWD8YY&t=364s)，霍尔扳机和纽扣马达类型见[八位堂产品页](https://www.8bitdo.cn/ultimate-c-wired-controller-xbox/)。弹簧在内侧轴端的安装方式参考 [iFixit 同系列 Ultimate 蓝牙版第 9 步](https://www.ifixit.com/Guide/Disassembling+8BitDo+Ultimate+Bluetooth+Controller/197755)。82CF 实拍未完全露出两条簧脚，圈数、落点、预紧和行程均为示意。扳机和肩键的展示转角分别为 7.5°、1.6°。网页展示的是按压运动，GLB 保留整机展开动画。

按握持方向看，主板下沿中央的黑色方座为 3.5 mm CTIA 耳麦插座，上沿的 USB-C 用于有线连接与供电。实拍 13 的板子旋转了 180°，耳麦插座位于照片顶部。实拍 03 可见白色后壳的下沿圆孔。接口用途见[八位堂官方规格](https://www.8bitdo.com/ultimate-c-wired-controller-xbox/)。

摇杆的金属框外各有 12 颗贴片 LED，数量来自实拍 13。实拍 21 可见圆形出光窗与内部键合线，实拍 22 可见轴座旁的按压开关。[八位堂产品页](https://www.8bitdo.com/ultimate-c-wired-controller-xbox/)列出了 RGB 灯环。网页里的灯效用于说明导光关系，未测量原机亮度或控制时序。

模型按照片比例重建。键帽与导向槽、马达座、胶垫、螺纹和电路板的局部尺寸均为展示估算，不能用于加工。运行 `npm test` 会分别检查源模型与网页解码模型的 275 对装配关系和两圈灯位。前后壳共用的合缝面不参与该项检查，摇杆模组与主板允许在焊接面接触。需要修改壳体曲面时，安装 NumPy、SciPy 和 Shapely 2.1 以上版本，运行 `python src/shell.py` 后重新构建。

## 更新站点

在 `teardown/` 完成构建和测试后执行以下命令。回到仓库根目录后使用根项目的依赖来预览。

```sh
node sync-site.cjs
cd ..
npm install
npm run build
npm run preview
```

同步更新根目录的 `index.html`、离线副本 `index-1.html`、网站图标、`public/teardown/app.js` 和 `public/assets/teardown/` 下的模型与图片。脚本会跳过内容相同的文件，不执行提交或部署。提交前用 `git status` 核对源码和构建产物是否一起更新。

预览时打开终端显示的地址，确认模型、原图与爆炸图均能加载。分离版会通过 HTTP 请求模型资源，直接双击打开时请使用离线副本。
