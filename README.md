# 浮光图册 · Splat Atlas

河妖 **v2.7.8 双侧耳后** · 59 cm 四槽。两侧回缩 1.05 mm，内收 0.35 mm，沿用 v2.7.7 舌根直角。
[2.7.5 至 2.7.8 差异热图](https://deeps-touch.github.io/longtail-tit/compare/?model=hoyo&a=v31&b=v34&m=heat&max=.5) · [头壳设计台](https://deeps-touch.github.io/longtail-tit/designer/?model=hy&rev=278&view=earB) · [查看双侧](https://deeps-touch.github.io/longtail-tit/inspect/?model=hoyo&variant=v34&quality=high&view=2)


## 河妖后壳与头壳设计台

[头壳设计台 1.3](https://deeps-touch.github.io/longtail-tit/designer/) · [使用图解](https://deeps-touch.github.io/longtail-tit/designer/guide/) · [v2.7.7 舌根近看](https://deeps-touch.github.io/splat-atlas/#work/hoyo-backshell-v33?quality=full&view=2) · [与 v2.7.6 对比](https://deeps-touch.github.io/longtail-tit/designer/change/)

在「装配精修」中选择锁舌，先近看两侧，再按需解锁。主版、少退和多退均提供整壳及局部试件。v2.7.7 保持 v2.7.6 的放平角和耳后让位量，只把舌根两侧与壳口的交接改成直角。请在网站内下载，仓库中的受保护资源需通过站点打开。

## AI 发布助手

[复制发布指令](https://deeps-touch.github.io/splat-atlas/publish/) · [给 AI 的纯文本网址](https://deeps-touch.github.io/splat-atlas/PUBLISH.txt) · [下载便携包](https://deeps-touch.github.io/splat-atlas/publish/atlas-publish.zip)

把上面的纯文本网址交给能访问工程目录的 AI，单独通过安全方式提供对应仓库授权。AI 按最近完工项目归集版本，核对图册和已发布原件，仅补齐缺失内容并实测上线结果。网站没有令牌输入框。只想查看差异时，请明确告诉 AI 仅检查。

可选工具 `tools/atlas_pack.py` 只读本地目录与已保存的资产清单，`pack` 可更新选定项目的文字包。用法见 [使用说明](publish/start.txt)。维护发布规则时同步更新 `PUBLISH.txt` 和相关说明，再运行 `python tools/build_publish.py` 重建便携包。不要加入个人信息或真实凭证。

## 仅发布工程资料

[资料发布助手](https://deeps-touch.github.io/splat-atlas/publish/records.html) · [完整提示词](https://deeps-touch.github.io/splat-atlas/PUBLISH-DOCS.txt) · [离线便携包](https://deeps-touch.github.io/splat-atlas/publish/atlas-docs.zip)

在 AI 发布页切换到「仅发布工程资料」，或从资料页点「添加资料」带入当前版本。可用短指令让本机 AI 自动检索，也可以选择 TXT、Markdown 或粘贴正文，下载待审文字后交给 AI。内容只在当前页面处理。网站不接收令牌，公开发布由获得授权的 AI 完成。

未关联作品的资料项目使用 `standalone: true` 和空的 `works`，`docs` 至少一份。按 `#docs/project-<项目id>` 访问。已有作品继续使用 `#docs/<作品id>`。工具 `python tools/build_publish.py` 同步生成两个便携包。

## 工程资料

[在线阅读与下载](https://deeps-touch.github.io/splat-atlas/#docs) · [缦山谣工程对话](https://deeps-touch.github.io/splat-atlas/#docs/manshanyao-v10?doc=dialogue) · [火炬广场历史原稿](https://deeps-touch.github.io/splat-atlas/#docs/torch-v10?doc=v20)

在作品查看器点下载可取当前版本的提示词。工程资料页按项目提供原稿摘录、对话摘录、复现稿和实测记录，支持复制正文、分享文档链接、单份 TXT 和项目 ZIP。仅收录能确认来源的文字，未收录原片、完整本地会话或访问凭证。复现稿经过整理，标题里的版本号对应作品，历史原稿沿用文稿编号。

目录索引见 `records/index.js`。每个 `works[].id` 对应 `catalog.json` 里的作品，`prompt` 指向同项目 `docs[].id`。先在公开目录外完成内容筛选，再添加 UTF-8 文本并同步更新索引和 ZIP。沿用现有 TXT 的标题、来源和分隔线格式，正文支持小标题、表格和对话角色标记。发布前核对 ZIP 与单文件一致。

## 南昌 · 缦山谣城市营地酒馆

[缦山谣 · 环绕与露台漫游 v1.0 空地联合](https://deeps-touch.github.io/splat-atlas/#work/manshanyao-v10) · [v1.1 地面全景](https://deeps-touch.github.io/splat-atlas/#work/manshanyao-v11) · [v1.2 无人机](https://deeps-touch.github.io/splat-atlas/#work/manshanyao-v12) · [原始 PLY 与完整视频](https://github.com/Deeps-Touch/splat-atlas/releases/tag/manshanyao-1227)

2026 年 12 月 27 日拍摄。查看器顶部可切换三个独立版本，每版有五个预设视角。v1.0 与 v1.1 支持沿露台步行，地形和边界按路线近似设置。v1.2 适合从空中观察屋面和台阶。三个版本的拍摄范围不同，切换时回到各自的初始视角。作品信息中的原件链接指向对应版本的 1080p 漫游视频。

## 南昌 · 火炬广场与 699 夜航

[火炬广场初版](https://deeps-touch.github.io/splat-atlas/#work/torch-v10) · [天空修复版](https://deeps-touch.github.io/splat-atlas/#work/torch-v11) · [步行进入阶梯剧场](https://deeps-touch.github.io/splat-atlas/#work/torch-v13?walk=1) · [699 电吉他高斯](https://deeps-touch.github.io/splat-atlas/#work/guitar-699) · [近地建模步行](https://deeps-touch.github.io/splat-atlas/#work/guitar-mesh?walk=1) · [高位全景](https://deeps-touch.github.io/splat-atlas/#work/guitar-pano20) · [低位全景](https://deeps-touch.github.io/splat-atlas/#work/guitar-pano58) · [丰川祥子 V1](https://deeps-touch.github.io/splat-atlas/#work/saki-mesh) · [丰川祥子 V2](https://deeps-touch.github.io/splat-atlas/#work/saki-mesh-v2)

查看器顶部切换同一场景的不同版本。火炬广场 V1.0 和 V1.1.1 均保留 2,999,661 个高斯，轻量版分别为 69.5 万和 134 万点。两版在 Three.js 中统一为 Y 向上，原始 PLY 映射为 (16.5x, 16.5(z+0.184), −16.5y)。尺度以台阶估计。V1.1.1 保留原版建筑和树木，只修正剧场中央上方低云。为保留细节，修正版在常规设备上优先载入高清版，省流量或低内存设备可用轻量版。V1.3 是近似重建的结构网格，背景从实拍高斯投影为远景，无法提供完整的远景视差。头壳 V2 采用面部和发型双壳建模及多机位纹理融合，部分遮挡细节为拟合补面。

699 电吉他有航拍高斯、近地建模和两处独立全景。拍摄主要覆盖正面弧线，高斯限制环绕角度，步行时低机位图像属于外推，地面和侧后方细节可能不完整。推荐用近地建模版探索广场，店面和天际线为近似重建。高斯带 25 万点轻量版，完整版保留训练后清理过的点集。

点「步行」切换到人眼高度。WASD 移动，按住 Shift 加速，拖动环视，空格跳跃，R 回到起点，Esc 返回环绕。手机用左侧摇杆和右侧滑动。对准近处地面或方块，按 E 放置、Q 拆除，或点底部按钮。最多放置 96 个方块，保存在当前浏览器内。碰撞采用按建筑轮廓近似拟合的盒体，远景、树叶及细节没有独立碰撞。

浏览器使用 Three.js r184 的 GLTFLoader、SkeletonUtils 与 BufferGeometryUtils，许可证随 vendor 目录一并提供。本地体验时请从 HTTP 服务启动站点。查看 [3DGS 制作指南](https://deeps-touch.github.io/cutbook/3dgs/) 或 [仓库目录](https://deeps-touch.github.io/1217-pages/#repositories)。

## 丰川祥子 V4.1 与 V4.2

[**V4.1 头壳如何制作 · 筛图、训练、晒图与修补空洞**](tools/sakiko-v4/README.md) · [V4.2 修复脚本](tools/sakiko-v4/repair_v42.py) · [下载两版原始 PLY](https://github.com/Deeps-Touch/splat-atlas/releases/tag/sakiko-v4)

[打开封面 V4.1](https://deeps-touch.github.io/splat-atlas/#work/saki-v41) · [从右脸查看 V4.2](https://deeps-touch.github.io/splat-atlas/#work/saki-v42?view=1)。在查看器顶部切换 V1 单头、V1r 保留房间、V1.1 单头修复、V4.1 和 V4.2。两个 V4 版本共用相机坐标，跨代按头部中心和比例近似对齐。

![丰川祥子 V4.1 四视图](tools/sakiko-v4/views.jpg)

## 12.24 更新

**[V1sr 头壳修复方法与完整复现步骤](./tools/V1sr-头壳修复方法.md)** · [修复脚本](./tools/repair_v1sr.py) · [修复专用依赖](./tools/requirements-v1sr.txt) · [坐标转换与验收](./MAP-CHECK.md)

[V1.1 单头修复](https://deeps-touch.github.io/splat-atlas/#work/saki-v1sr) · [V1 单头](https://deeps-touch.github.io/splat-atlas/#work/saki-head) · [V1r 保留房间](https://deeps-touch.github.io/splat-atlas/#work/saki-room) · [四份 PLY 下载](https://github.com/Deeps-Touch/splat-atlas/releases/tag/models-1224)

共 40 件作品，含 6 个高斯场景、21 张完整 360° 全景和 13 张平面照片或局部全景。元数据来自图片 EXIF 和作者提供的模型坐标与时间，地点是粗略区域标签。保留原始 JPG，卡片和浏览采用独立 WebP。非 2:1 的局部全景、普通照片和小行星截图按平面呈现，避免强行拉伸。查看器下载菜单提供原件及可用的网页模型。箭头和方向键切换作品，丰川祥子五个版本的顶部按钮可对齐视角。移动端可捏合放大平面照片。

修复仅针对单头源文件：安装 NumPy 与 SciPy 后，在仓库根目录运行 `python tools/repair_v1sr.py 原版单头.ply 修复版.ply media/saki-v1sr`。按原始坐标系、尺度和顶点结构调整面部及发区过薄高斯点的局部透明度与厚度，在头部内侧添加 25,382 个按邻域颜色插值的遮挡点，保留原始外层高阶球谐。V1.1（原 V1sr）共 320,142 个点；轻量版 227,000 点。未重新训练，不对未拍摄区域做真实纹理还原。可通过 `?view=1`、`?view=2`、`?view=3` 查看侧脸、后脑和头顶。

地图支持高德街道、Esri World Imagery 卫星影像与 OSM，坐标转换来自 [PanoGeoTagger](https://github.com/Deeps-Touch/pano-geotagger)，MIT 授权见 vendor/PanoGeoTagger-LICENSE.txt。保留 WGS84 原坐标，仅高德显示时转换。底图来自第三方在线服务。鼠标停留可预览，点击标记可打开作品，同地点继续放大后可展开多个标记。

[作品集](https://deeps-touch.github.io/splat-atlas/)　·　[12.23 八宝粥](https://deeps-touch.github.io/splat-atlas/#work/1223-babaozhou)　·　[空间地图](https://deeps-touch.github.io/splat-atlas/#map)

纯静态站，一个图册，多个作品直达链接。首页只读目录和封面、动态预览；进入场景才下载模型。无账号、无上传接口、无服务器数据库。电脑默认高清，窄屏、触控设备或省流模式默认轻量。点击右上角画质可重载另一个版本。

## 在本地运行

在项目根目录运行 `python -m http.server 8080 --bind 127.0.0.1`，打开 `http://127.0.0.1:8080/`。请使用 HTTP，不要双击 HTML。网站本身不要求 Node.js 或构建过程。三维需要现代浏览器及 WebGL 2；模型不可用时可看预览。场景里拖动旋转、右键平移、滚轮缩放、双指触控，R 复位，F 全屏。全景视频默认静音，使用右上方播放器控件开声。

## 建立私有媒体库

准备 Python 3.10+，运行 `python -m pip install -r tools/requirements.txt`。用全新的输出文件夹，避免把旧媒体一起带走。示例：

```powershell
python tools/index_library.py "D:\精选素材" "D:\本地图库" --gps --paths
```

在网页点“本地图册”，选择生成的整个文件夹。浏览器仅在内存中读取目录和选中的媒体，不会向本站上传。刷新后恢复公开作品；本地图册不能直接分享。地图底图会向 OpenStreetMap 请求相应区域的瓦片，外链素材仍从其来源加载。`--gps` 读取照片的 EXIF 经纬度，`--paths` 保留源文件绝对路径，仅限自己本地使用。两者默认关闭。图片重新编码为 WebP、单独生成小图，普通图最大边 1920，全景 4096。视频按原样复制，如安装了 FFmpeg 会提取封面。浏览器兼容性以 H.264/AAC MP4 为佳。视频中的私密元数据需自行清理。

支持 JPG / PNG / WebP、MP4 / WebM、`.360.jpg` 全景照片、`.360.mp4` 全景视频、标准 3DGS 二进制 PLY / SPLAT / SPZ / KSPLAT；`.url` 文件内写 `URL=https://...` 可指向哔哩哔哩等。全景素材需 2:1 等距柱状投影。为 `park.ply` 配 `park.cover.jpg`、`park.preview.mp4`、`park.ply.json`，可自定义封面、循环预览和作品信息。每个项目使用不同的文件名。索引器在相同来源路径下保持编号稳定，重跑会更新输出清单；不会删除已不再索引的旧文件。

```json
{
  "title":"公园小径", "date":"2026-12-23", "place":"示例公园",
  "location":[30.6,114.3], "path":[[30.6,114.3],[30.601,114.302]],
  "series":"街景", "description":"从入口走到湖边。",
  "up":[0,0,1], "target":[0,0,0], "views":[{"name":"入口","eye":[2,3,1]}],
  "original":"https://example.com/replace-with-share-link"
}
```

示例坐标仅演示格式，实际填 WGS84 **纬度、经度**。不填位置则归入未定位。`path` 是可选的可点击路线，需配 `location` 作为入口；街道分段可分成多项，每段各有链接。`original` 是自愿分享的网盘或原件链接。定位点靠近时合并，放大或点击聚合标记展开。模型未提供相机时按包围盒推算，离群点可能让作品显得很小，建议手工配置 `views`。可按需指定 `fov` 和近裁切距离相对目标距离的比率 `clip`。

## 增加公开作品

1. 只把打算公开的素材放到新目录，不要复制整个私有库。运行索引器，不加 `--gps` 和 `--paths`，检查手工提供的坐标和链接。复制所选 `media/<id>` 到本站 `media/`，把对应作品对象加入根目录 `catalog.json` 的 `items`，不覆盖已有条目。排在第一的作品在首页精选展示；每项 `id` 唯一且固定，建议英文和短横线。
2. `type` 可用 `splat`、`photo`、`video`、`pano`、`pano-video`、`link`。`src` 是模型、图片、视频或外部播放页；`cover`、`thumbnail`、`preview`、`lite` 分别是封面、小图、预览视频和轻量模型。`src` 和 `lite` 也可填带正确扩展名、允许本域跨域访问的 HTTPS 文件直链。普通网盘分享页填 `original`，不能代替模型直链。
3. 本地验证后，将改动推送到 `main`。GitHub Pages 从根目录发布，无需每件作品单独建仓。URL 为 `#work/作品id`，哈希路由刷新不需要重写规则。哈希不会传给社交平台的抓取器，分享卡片共用首页封面。

单独转换：`python tools/convert.py scene.ply media/example --limit 218000`。要求标准浮点小端 3DGS 属性、对数尺度、logit 不透明度、wxyz 旋转。输出每点 32 字节，使用 DC 颜色、量化旋转与透明度，省略高阶球谐，非无损归档。可用 `--focus X Y Z --radius R` 给主体周围更多轻量点预算。首个作品来自修复版「1223_3DGS_八宝粥.ply」，高清 489,975 点，轻量 218,000 点，预览为 144 帧循环。请把训练工程和原始 PLY 保存在站外。

首页的四个镜头按 `views` 中的图片生成，点开即可到该视角。链接末尾加 `?view=2` 表示第三个镜头（从 0 起算）。进入作品后点分享，会把当前相机位置与目标点写为 `?pose=`，允许朋友看到同一个观察方向。画幅会随对方屏幕调整。

## 扩容与来源

GitHub Pages 发布站点上限 1 GB，每月软流量限制 100 GB；常规 Git 单文件大于 100 MiB 会被拒绝。先采用小图、短预览和按需下载。作品增多后优先将模型、全景和视频迁到支持 CORS 的对象存储/CDN；按年份或区域分清单，按地图视口加载；大街景分段或另配支持流式 LOD 的引擎。当前版本为单清单、单模型整包加载，不是无限容量的云存储。底图使用量变大时依瓦片政策切换商业或自托管服务。

- [GitHub Pages 配额](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Git 文件限制](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
- 交互参考：[PLPro-A](https://github.com/Deeps-Touch/3DGS-PLPro-A)、[Scaniverse](https://scaniverse.com/map)、[SuperSplat](https://superspl.at/)。本项目的页面、数据与控制逻辑独立编写。
- 本地依赖：[Spark 2.4.0](https://sparkjs.dev/)、[Three.js 0.184.0](https://threejs.org/)、[Leaflet 1.9.4](https://leafletjs.com/)、[MarkerCluster 1.5.3](https://github.com/Leaflet/Leaflet.markercluster)、[Lucide 0.468.0](https://lucide.dev/)，许可见 `vendor/*-LICENSE.txt`。
- 底图 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，遵循[瓦片使用政策](https://operations.osmfoundation.org/policies/tiles/)。网络不可用时仅展示 [Natural Earth 1:110m 陆地轮廓](https://www.naturalearthdata.com/)和已有定位点。
