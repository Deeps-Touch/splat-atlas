# 丰川祥子 V1sr · 头壳修复与复现

本说明与同目录的 Python 代码组成完整修复工具。输入为作者提供的 **丰川祥子 V1s 单头版**，不能直接套用到保留房间版或另一个坐标系的模型。修复的是三维高斯数据，无需重跑训练，也没有用贴图覆盖面部。

[原版单头 PLY](https://github.com/Deeps-Touch/splat-atlas/releases/download/models-1224/saki-head.ply) · [修复成品 PLY](https://github.com/Deeps-Touch/splat-atlas/releases/download/models-1224/saki-v1sr.ply) · [网页对比](https://deeps-touch.github.io/splat-atlas/#work/saki-v1sr?view=1)

## 从零复现

1. 将 [修复脚本](./repair_v1sr.py)、[转换脚本](./convert.py)、[版本清单](./requirements-v1sr.txt) 放在同一目录。下载上面的原版单头 PLY，保存为 `saki-head.ply`，放到该目录。
2. 本次在 Windows 64 位、Python 3.12.14、NumPy 2.3.5、SciPy 1.18.1 下验证。在该目录打开 PowerShell，依次运行以下命令。已有对应依赖的环境可直接执行最后一行，改用该环境的 Python。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-v1sr.txt
.\.venv\Scripts\python.exe repair_v1sr.py saki-head.ply output/V1sr.ply output/web
```

3. `output/V1sr.ply` 是可用于后续编辑的修复版；`output/web/full.splat` 和 `output/web/lite.splat` 是适合网页浏览的轻量数据。请为每次试验使用不同的输出目录。不要用输出路径覆盖输入 PLY。
4. 复现时输入的 SHA-256 应为 `58b86793b0fcc519bff7ce629902fea1924cc171c8bebdb6a4487b0833cf5545`。可用 `Get-FileHash -LiteralPath .\saki-head.ply` 核对。仅仅点数相同不能证明是同一输入。

## 为什么这样修

有些高斯点在一个方向上非常薄，从正面看外观尚可，但从斜角看时，前层覆盖不足，会露出后层或背景。单独看黑底成片很难发现，因为后脑的高斯也可能遮住背景。因此先比较黑、白背景，再暂时隐藏后半部单独测脸部。测试裁切不写入成品。

### 1. 选出头部、脸部和发区

源文件为小端二进制 3DGS PLY，共 294,760 点，每点 59 个 float32 字段。读取位置、四元数、对数尺度、不透明度的 logit、DC 颜色与高阶球谐系数。以 (0.035, −2.85, −0.012) 为中心，以 (0.62, 0.71, 0.665) 为三个轴的半径，在归一化椭球坐标中计算径向距离和方向。

脸部、后发、头顶分别用平滑过渡的空间权重选区。远离头壳的发梢、发带、支架不做整体填充。若模型坐标变过，必须重新拟合中心、轴向、半径和选区；对应参数见脚本中的 center、axes、face、hair、weight。

### 2. 加固表层并降低头顶色块

- 对过薄点的最小尺度设局部门槛，基准为中间轴的 43%，最高 0.0015 个模型单位，再按空间权重衰减。发区的增厚比脸部弱。
- 在原有 logit 上叠加有上限的局部增量，面部最高 0.32，发区最高约 0.18。对原本极透明的点降低影响，以免放大漂浮噪点。
- 在头顶选区取 48 个近邻的 DC 颜色中位数，以最高 26% 的权重混回原色，缓和局部深浅斑块。保留原有高阶球谐和方向信息。

### 3. 只在内侧补遮挡点

在单位球面布置 31,000 个近似均匀方向。以 KD 树查找每个方向最近的 32 个可靠表面样本，用邻居半径的第 30 百分位估计内侧边界。只保留脸部或后脑、顶部且样本密度足够的方向，跳过没有可靠依据的开口。

面部沿归一化径向向内退 0.056，发区退 0.073，颜色按邻域原始不透明度和方向距离加权。新增点不赋予虚构的高阶光照。实际加了 25,382 个点，共 320,142 个点。轻量版保留 227,000 点，筛选重点放在脸和头顶。网页转换会简化颜色、透明度和旋转，编辑请用 PLY。

## 如何验收

在 [侧脸](https://deeps-touch.github.io/splat-atlas/#work/saki-v1sr?view=1)、[后脑](https://deeps-touch.github.io/splat-atlas/#work/saki-v1sr?view=2)、[头顶](https://deeps-touch.github.io/splat-atlas/#work/saki-v1sr?view=3) 三个机位切换原版与修复版，确认轮廓、眼睛和发丝间隙。建议使用高清档。检查过 12 个机位的黑白背景差；下表为另做的面部前层对照。

测试时临时去掉 z ≥ −0.05 的点。以 512 × 512 渲染，目标为 (0.025, −2.57, −0.425)，相机为 (0.025 + 1.52 sin θ, −2.56, −0.425 − 1.52 cos θ)，垂直视场角 46°。比较画面中心半轴 83、84 像素的椭圆内白底与黑底 RGB 的平均差值，量程 0–255，越小代表背景透入越少。

| 水平角 | 原版 V1s | 修复 V1sr |
| --- | ---: | ---: |
| −40° | 11.646 | 0.048 |
| 0° | 4.444 | 0.018 |
| +40° | 0.104 | 0.000 |

该数值衡量测试区域的透光，不是全模型画质评分。修复不能还原未拍摄的真实纹理，也不保证每个视角都没有排序或细发丝问题。

## 交付文件校验

使用原始单头重新运行，以下三份输出均与已发布版本的本地文件逐字节一致。不同数值库和硬件可能造成末位差异。

| 产物 | SHA-256 |
| --- | --- |
| V1sr.ply | `b212f216372468918ad911ec133d8809f91d084412a9a6ba0827a5c4cd88bcff` |
| full.splat | `0caa39b9b1654ebc9d0f336112b8ed6fbf735a5001ff8a2b658743c691d43973` |
| lite.splat | `d6407fcf957006553572d5a5c356deed5e4e3aded1429e8ad5f6c57cbfc978b4` |
