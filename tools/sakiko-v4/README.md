# 丰川祥子 V4.1 头壳的 3DGS 制作方法与 V4.2 右脸修复

[网页原版](https://deeps-touch.github.io/splat-atlas/#work/saki-v41?view=1) · [同角度修复版](https://deeps-touch.github.io/splat-atlas/#work/saki-v42?view=1) · [两份 PLY](https://github.com/Deeps-Touch/splat-atlas/releases/tag/sakiko-v4)

![V4.1 正面、侧面、后脑和发尾](views.jpg)

## 先选复现目标

- 有 V4.1 PLY，想复现右脸修复：直接用第一节。无需重训、照片或显卡。
- 有同一组相机原片，想重做 V4.1：按第二节执行。原片没有发布，脚本保存了本次的选片编号和场景参数。多线程配准和 GPU 训练有随机性，不能保证重新训练的点坐标和文件哈希一致。
- 换一个头壳：保留流程，重新标定中心、对称面、支架和脸部范围。所有图像序号都是按文件名排序后从 0 起算，不能把本项目的序号和空间裁剪阈值套给其他头壳。

## 一、复现 V4.2

在本目录的干净副本中执行。把下载的 saki-v41.ply 原样命名为 Sakiko.ply。主文件是 Y 向上、正面朝 +Z 的二阶球谐 PLY。不要拿网页压缩模型转回 PLY 代替。

~~~powershell
python -m pip install numpy scipy plyfile
python repair_v42.py Sakiko.ply Sakiko-v42.ply
Get-FileHash Sakiko-v42.ply -Algorithm SHA256
~~~

[修复脚本](repair_v42.py) 先验证原文件 SHA-256，拒绝覆盖已有输出。原版 333,403 点全部保持原顺序和属性，只追加 1,581 点，得到 334,984 点。本次用仓库脚本重新生成后核对了输出。

| 版本 | SHA-256 |
|---|---|
| V4.1 | e1023bc2891fd8c9f34bf81875d3c55b0866adca5a33bbd5f6303b0501db905d |
| V4.2 | 26548471b28ae705a37ab92371b089247112689f3a69387ba707dcf3047f3600 |

### 怎样定位空洞

角色右脸在正面图的左边。俯视旋转时，眼下到嘴角出现随角度移动的灰影。整头合成的 alpha 包含后发和后脑，即使面层很薄也接近 1。先把头壳前层单独渲染，再对完整模型核对外观。

~~~powershell
python -m pip install numba opencv-python-headless
python test42.py
python actual.py
~~~

[test42.py](test42.py) 用 z > 0.38、y < 0.2、|x| < 0.78 近似截出前层，将右脸点 (−0.295, −0.528, 0.685) 投影到 600×550 画面，在 46×46 像素方框内统计平均 alpha。[actual.py](actual.py) 则渲染整头。两者使用 [render.py](render.py) 的椭圆投影和从近到远的透明度合成。量化结果只适用于这个局部窗口和渲染器。

| 方位角 / 仰角 | V4.1 | V4.2 |
|---|---:|---:|
| −16° / 24° | 89.48% | 99.75% |
| −20° / 37° | 89.27% | 99.54% |
| −40° / 15° | 92.79% | 99.52% |
| 正面 | 92.79% | 99.53% |
| −62° / 5° | 98.72% | 99.67% |

**左列 V4.1，右列 V4.2。** 从上到下含两组问题角度、斜侧、正面和大侧角。留意眼下灰影和下睫毛是否保持清楚。

![同机位完整模型对照](repair.png)

### 如何修补

1. 以鼻梁附近 x = −0.046 为参考面。用角色左脸的暖色点构建二维 KD 树，取 14 个近邻深度的第 72 百分位，平滑成曲面。取 32 个皮肤近邻颜色的中位数并混入基准肤色，排除眼线和高光。
2. 将曲面镜像到右脸。对左侧采样坐标 a、b 使用 x = 2 × (−0.046) − a，y = b，z = 曲面深度 + 0.079a − 0.128。后两项补偿偏航并把补层压入头壳。实测太浅会覆盖眼睛，过亮会留下圆形色斑。
3. 仅填椭圆内侧。沿切面生成尺度 0.012、0.012、0.004 的扁高斯，边缘按椭圆半径平方渐隐，向下压暗肤色。新增点仅写直流色，原始球谐保留。详见脚本中的坐标、颜色限制与四元数。
4. 逐个看正面、俯视、侧面、黑白背景，比较眼线、嘴角和脸轮廓。补层是近似的遮挡与肤色，没有恢复被遮挡的真实纹理。发尾和极端仰视的暗部未在 V4.2 改动。

## 二、从照片制作 V4.1

### 拍摄、筛图与环境

尼康 Z8 固定 35 mm、F8、1/200 s、ISO 2500。741 张 8256×5504 JPG 各有同名 NEF。抽取 8 个 NEF 用 rawpy 解码均报不支持，元数据标记 14 bit，实际训练使用 JPG。复拍时锁定白平衡、焦距、曝光和支架，避免风吹发丝；平视、俯视、仰视绕多圈，额外拍完整马尾、下巴、颧骨和两侧眼下。光滑脸部少特征，固定背景可辅助解算位姿。

本次 Windows、Python 3.12、GTX 1660 SUPER 6 GB。将本目录复制到新的工作区，使用 [Brush v0.3.0](https://github.com/ArthurBrussee/brush/releases/tag/v0.3.0) 的 brush_app.exe，路径见下。下载 [BiRefNet Lite 权重](https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx) 为 biref.onnx。保留了 CPU 推理方式，避开本次 DirectML 在显存紧张时发生的中断。

~~~powershell
python -m pip install -r requirements.txt
$env:SRC = 'D:\capture'
# SRC 下应有 JPG 子目录，文件扩展名为 .JPG
python sfm.py
python pairs.py
python map.py
python geo.py
python prep.py
python extra.py
python cpu.py
python build.py base
python build.py fine
~~~

每步成功后再执行下一步。使用新目录避免旧数据库或遮罩混入。poses.npy 只加载自己刚生成的文件。

### 先定位，再去背景

1. [sfm.py](sfm.py) 生成 1536×1024 缩图，记录中心区域亮度、拉普拉斯方差和高光比例。检测 SIFT，单相机 SIMPLE_RADIAL，相邻 6 帧匹配。[pairs.py](pairs.py) 使用缩略图亮度与水平梯度找跨圈相似帧，生成补充匹配对和抽样联系表 all.jpg。联系表用来检查失焦、重复和地板帧，清晰度没有作为单一淘汰条件。
2. [map.py](map.py) 用 PyCOLMAP 的全局重建，741 张全部定位，78,318 个稀疏点，平均重投影误差为缩图上的 0.673 像素。[geo.py](geo.py) 用八个手工标记的视线估计头部中心，用正面相机定朝向。检查 cloud.jpg 是否与下图一致。

![稀疏点云的正面、侧面与俯视投影](sparse.jpg)

3. [prep.py](prep.py) 选择轨迹长度至少 3、误差低于 1.7 像素且在头部范围内的点。choose 函数用覆盖率、拍摄距离和视角差异挑 235 张，排除一段支架和地板帧。[extra.py](extra.py) 再补 50 张。[frames.json](frames.json) 固化了本次实际列表以便复查。裁切时同步更新旋转、焦距和主点，避免裁图后继续套用旧相机。
4. [cpu.py](cpu.py) 用 1024 方形输入做分割，按 ImageNet 均值方差归一化、sigmoid 后缩回原尺寸。检查发梢、发带、眼角。支架也可能被保留，稍后用空间范围去除。[build.py](build.py) 检查遮罩均值和稀疏投影覆盖率，输出带 alpha 的 PNG 和 COLMAP 文本。精细版从原始 JPG 半尺寸解码，经畸变校正、抗混叠和轻度锐化，最长边 1024。285 张减去 7 张共同评估图，Brush 另留 10 张，实际优化 268 张。

### 训练与选版

使用 Brush 的 MCMC 变体，限制点数与球谐阶数以适应 6 GB 显存。第一轮使用当时已经分割好的 112 张；精细版独立训练。v1、v2 在这里是训练目录，和图库 V1、V1r 等版本号无关。

~~~powershell
.\brush\brush_app.exe base --total-steps 3000 --export-every 1000 --max-resolution 544 --export-path v1 --refine-every 100 --growth-stop-iter 2400 --growth-select-fraction 0.16 --max-splats 175000 --sh-degree 2 --eval-split-every 16 --eval-every 1000 --eval-save-to-disk
.\brush\brush_app.exe fine --total-steps 18000 --export-every 3000 --max-resolution 1024 --export-path v2 --refine-every 145 --growth-stop-iter 13500 --growth-select-fraction 0.115 --max-splats 530000 --sh-degree 2 --match-alpha-weight 0.165 --eval-split-every 28 --eval-every 3000 --eval-save-to-disk
python compare.py
python deliver.py
~~~

[compare.py](compare.py) 对 11、64、179、270、311、500、598 号视角分别计算遮罩内缩 6 像素后的前景 RGB PSNR。这些帧参与相机解算，未用于高斯优化。比较在移除支架前进行。[逐图分数](metrics.json) 显示第一轮 3,000 步平均 26.485 dB，第二轮 12,000、15,000、18,000 步分别为 27.774、27.645、27.758 dB。12,000 与 18,000 步很接近，选用点数较少的 12,000 步。

[clean.py](clean.py) 和 [deliver.py](deliver.py) 根据支架和末端夹具所在的三维范围及局部亮度裁掉 8,684 点。直接按黑色全局删除会伤及缎带和眼线。最终 output/Sakiko.ply 为 333,403 点。该坐标系为相对尺度，不能直接当作可打印网格。

### 网页发布

原版和修复版各自保留 PLY。网站高清版用 SOG v2 保留视角相关颜色，轻量版用仓库转换器选取 236,000 点，只带直流颜色。以 V4.1 为例，在仓库根目录执行以下命令，输出到新目录。封面使用 V4.1，查看器的右脸预设用于两版对照。

~~~powershell
npx --yes @playcanvas/splat-transform@3.13.1 --sog-version 2 --sh-palette-size 16384 -i 8 Sakiko.ply full.sog
python tools/convert.py Sakiko.ply web --limit 236000
~~~

### 工具与参考项目

- [COLMAP / PyCOLMAP](https://github.com/colmap/colmap) 和 [GLOMAP](https://github.com/colmap/glomap) 用于相机解算。这里调用的是 PyCOLMAP 内置 global_mapping。
- [BiRefNet](https://github.com/ZhengPeng7/BiRefNet)、[rembg](https://github.com/danielgatis/rembg) 和 [ONNX Runtime](https://github.com/microsoft/onnxruntime) 用于分割模型与推理。
- [Brush](https://github.com/ArthurBrussee/brush) 用于训练。[gsplat](https://github.com/nerfstudio-project/gsplat) 的 MCMC 策略仅作选型参考。
- [splat-transform](https://github.com/playcanvas/splat-transform) 用于转换，[Spark](https://github.com/sparkjsdev/spark) 和 [Three.js](https://github.com/mrdoob/three.js) 用于网页查看。
