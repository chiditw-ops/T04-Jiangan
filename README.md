# 江岸手记 · T04

江岸手记供街区文创、讲解和活动运营人员使用。四个工具共用同一套主机服务和 SQLite 数据库。版本 3.1.3（江岸夜景界面），面向 Windows 10 或 11 的 64 位电脑。主机建议至少 8 GB 内存，并为图稿、海报、导出文件和备份预留空间。

## 启动和使用

1. 完整解压后双击根目录的 **启动.cmd**，或直接运行 **江岸手记.exe**。应用包含 CPython 3.11 运行环境，首次启动会校验并解包。需要 Windows 桌面环境、.NET Framework 4.x 和可用的默认浏览器，建议使用新版 Edge 或 Chrome。不要直接打开源码里的 HTML。
2. 默认仅在本机 18765 端口启动。启动器在默认浏览器打开一次性授权页。重新双击可再次进入，关闭工作台可通过首页底部按钮或系统托盘。若提示端口占用，请先在旧应用中保存工作并关闭工作台。请勿同时运行多个版本。
3. 在首页选择「AI 设置」，填写获授权的赛事密钥，点「应用并测试」。本次输入只在当前进程有效。也可通过环境变量 `SAIG_API_KEY` 或当前用户原有的 Windows 加密配置加载。密钥不随软件分发。请求模型前确认账户授权、额度和网络可用。切勿在提示词中填写个人信息、密钥或未获授权的材料。
4. 点击页首月亮或太阳切换外观。浏览器保存该偏好，打印稿、图片与二维码维持原色。要开放手机访客入口，在首页「手机扫码」选择可信局域网地址。手机与电脑应在同一网络且主机保持运行。只在可信内网使用普通 HTTP，结束后关闭共享。管理员工具只允许在主机使用，手机访客可打开导览和指定场次报名页。这里没有配置公网域名、云托管或 HTTPS。

## 同一处建筑的四种用途

在「街角有声」查看资料和年代，点「设计文创」或「策划活动」沿用建筑名。主机可把已核对的文创印稿或活动海报直接送入「墨鉴」。接收页只拿到这次渲染的图片、作品名和来源模块，登记前还需确认授权。访客入口没有跨页传图功能。

- 文创支持逐幅核对和替换。标记需替换时暂停该图和整组出稿。待核稿仅供校样，不能作为生产稿。更换图片需重新核对。大智门另有不消耗额度的本地建筑制图，导出中附原创矢量图。这些图为 AI 辅助绘制的建筑示意，不能代替测绘资料。
- 活动主图可使用已确认授权的本地素材。只有启用局域网且地址有效时才印报名二维码，投放前须在同一网络用手机实扫。开场后停止行前提醒。活动结束后可清理名单，匿名人数仍能用于小结。
- 标识检测兼顾旋转、低对比度、否定句和课程标题。先核实识别文字再决定是否登记。写入隐式标识会生成副本，已有标识受保护。随附「自查图片」含 20 张自行制作的测试图，其中 01、04、06、07、10、12、14、16、17、19 为有标识，其余十张为无标识。仅用于功能复测。

## 业务操作与存储

| 模块 | 操作和复验 | 数据边界 |
| --- | --- | --- |
| 22 巷印 | 填写建筑名称，使用 AI 生成三幅图，或导入同一主题的三张已有 AI 原图。调整产品、构图、出血和印厂规格。点「保存整组」，重启后在「订单库」打开，检查原画、尺寸和清晰度，再下载印稿。 | 主机保存原图和规格。订单库列出最近 500 组。单张导入不超过 14 MB。导出文件中的订单 JSON 只保存参数，完整图案由订单库或输出稿保留。 |
| 23 街角有声 | 切换 English，输入 When was Bagong House built?，核对史料编号，点击播放回答。切换中文可继续追问或按关键词查阅。 | 主机数据库保留最近 25 条提问与史料编号，可在「提问记录」清空。局域网游客的问答记录只留在当前页面。英文讲解使用本机史料录音。年份差优先使用浏览器英语语音。语音输入前请先选对应语言。 |
| 24 岸上手帖 | 新建活动，填好主题、时间、受众和地点，选用 AI 或基础策划，保存后生成报名入口。在「我的活动」重开，管理报名、签到、提醒和活动小结。 | 活动、AI 方案、主图、报名及签到状态存入主机。报名凭证由访客保管，预算单价覆盖值在本浏览器。回执页须保持打开才能接收页面提醒，也可导出日历。 |
| 25 墨鉴 | 导入原图，检查显式与隐式标识，在「来源登记」填入类别、作者和凭证，保存后查看「来源台账」。重开并重新导入相同文件可匹配已有登记。 | 本机保存登记信息与原图 SHA-256，匹配到相同指纹时更新该条记录。原图文件不写入登记库。台账展示最近 500 条已存登记。可分别导出当前队列或登记库全部记录，支持 CSV 和 JSON。 |

第 22 题可使用随附「原画」文件夹的三件巴公房子主题图案，模型来源填写 OpenAI Image。它们来自原项目图案档案 artbook-1 至 artbook-3，分别为梧桐暖阳、月下茶路、玉兰春信。三个文件独立提供，不会预载进业务库。导入的图案会标明来源，重新生成需要模型服务。导出含 AI 生成标识。印前请复核图稿权利、原图有效 PPI、出血、裁切、刀模和印厂色彩要求。PDF 为 RGB 打样稿。

第 25 题使用本机 Windows OCR 与文件结构解析，需允许本地 PowerShell 脚本执行并具备对应 OCR 语言包。OCR 返回结果需要核对，弱对比、图形标识和小字可能漏检。指纹用于匹配同一文件。登记结果仅供自查，不能证明版权归属或替代人工审核。

## 模型来源与技术引用

本次修订使用 OpenAI Codex 协助编写、排查和测试代码，修订史料索引并辅助设计本地建筑图案。应用运行时调用的模型与开发工具分别说明。下列名称对应项目内的服务配置，供应方实际开放范围、模型版本和余额以 [赛事服务平台](https://llm.markyin.com/saig/) 为准。

- 文字检索和活动策划使用 [DeepSeek](https://www.deepseek.com/) 的服务标识 `deepseek-v4.1-flash` 或 [通义千问](https://qwenlm.github.io/) 的 `qwen3.8-flash`。服务端通过 [赛事文字接口](https://llm.markyin.com/v1/chat/completions) 发送 POST 请求。导览根据提问语言与主题选择候选史料。模型结合上一轮的史料编号选择原句和比较年份，服务端核对出处和年份，页面按公历年份显示差值。切换地点可开始新话题。无可用模型时，页面会明确标出本地检索。活动可选本地基础方案。
- 文创图案和活动主图通过 [赛事图片接口](https://llm.markyin.com/v1/images/generations) 发送 POST 请求。可配置 [Qwen Image](https://github.com/QwenLM/Qwen-Image) 系列标识 `qwen-image-3.0-pro`、`qwen-image-2.0-pro`、`qwen-image-2.0` 或 [通义万相](https://wan.video/) 系列标识 `wan2.7-image-pro`、`wan2.7-image`。新图请求会消耗额度，每次文创三幅，海报一幅。未连通时不会把存量图当作新图返回。随附图案的原始元数据只记载 [OpenAI Image](https://platform.openai.com/docs/guides/image-generation)，没有更细版本号。
- 英语音频使用 Windows [System.Speech](https://learn.microsoft.com/en-us/dotnet/api/system.speech.synthesis.speechsynthesizer) 的 Microsoft Zira Desktop 生成。语音输入可使用浏览器 [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)，可能访问浏览器厂商服务，局域网 HTTP 下麦克风可能受限。可选装 [Whisper](https://github.com/openai/whisper)、[faster-whisper](https://github.com/SYSTRAN/faster-whisper) 和 [CTranslate2](https://github.com/OpenNMT/CTranslate2)。将 `T04_ASR_PYTHON` 指向已安装依赖的 Python，将 `T04_ASR_MODEL` 指向本机权重目录。可选模型不随包提供。
- 作品自查使用 [Windows.Media.Ocr](https://learn.microsoft.com/en-us/uwp/api/windows.media.ocr) 及项目本地文件解析逻辑。应用引用 [人工智能生成合成内容标识办法](https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm) 和 [GB 45438—2025](https://www.tc260.org.cn/zgwabwtzggfile/1742009439794081593/1742009439794081593.pdf)。
- 二维码使用 [qrcode-terminal](https://github.com/gtanner/qrcode-terminal) 的 QRCode 库，作者 Kazuhiko Arase，MIT 许可见 [QR-LICENSE.txt](work/app/24/QR-LICENSE.txt)。后端运行环境采用 [Python 3.11](https://www.python.org/downloads/) 和 [SQLite](https://www.sqlite.org/)，Python 许可随内置运行环境分发。

## 源码、维护与备份

前端位于 `work/app/22` 至 `work/app/25`。后端入口为 `work/app/desktop.py`，HTTP 路由和活动数据库在 `server.py`，其余三项的持久化在 `archive.py`。AI 请求由 `text_service.py`、`art_service.py`、`ai_guide.py` 和 `ai_plan.py` 实现。主机管理员会话有效期八小时，重新运行启动器可再次授权。

关闭工作台后，请将 `%LOCALAPPDATA%\Moyi-T04\events.sqlite3` 复制到受限的备份目录。升级前应备份该文件。库内包含活动、参与者昵称、授权凭证等业务数据，请勿分发。恢复前先关闭程序，保留当前库副本，再恢复匹配的备份。上传交付物时仅打包工程和许可分发的素材。

源代码启动需要 Windows x64 和 Python 3.11。在解压目录运行 `python -B -X utf8 work\app\desktop.py`。保持控制台开启，关闭时在首页退出。可用 `python -B -X utf8 work\networkcheck.py` 在临时目录验证访客权限及回环监听。使用完整 CPython 3.11 x64 与 .NET Framework 4.x 编译器执行 `python -B -X utf8 work\pack.py`，新的可执行文件为 `outputs\江岸手记.exe`。更新时请用它替换根目录的同名程序。

## 建筑实拍与许可

首页使用江汉关夜景。墨鉴初次打开会把三张带来源水印的实拍照片加入识别队列。导入自己的作品时，未经编辑或登记的预置照片会自动退出队列。摄影署名与 AI 生成标识用途不同，照片的来源和许可可从预览区打开。

| 照片 | Wikimedia Commons 原图及作者 | 许可与改动 |
| --- | --- | --- |
| 江汉关夜景 | [The Fool's Age of Wandering](https://commons.wikimedia.org/wiki/File:Wuhan_Custom_House.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)，加水印，首页裁切显示 |
| 江汉路 · 石雕窗饰 | [Vmenkov](https://commons.wikimedia.org/wiki/File:Hankou_Jianghan_Lu_-_P1050129.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，缩放、加水印 |
| 江汉路 · 街角楼宇 | [Vmenkov](https://commons.wikimedia.org/wiki/File:Hankou_Jianghan_Lu_-_P1050139.JPG) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，旋转、缩放、加水印 |

以上照片的修改版本各自沿用原图所列许可。再次分发时请保留署名、出处、许可链接和改动说明。

## 史料引用

[双语史料索引](work/app/23/建筑与史料索引.html) 内含 19 处地点的 86 条记录及 20 份来源。资料用于历史讲解，实时开放、票务及营业情况请向场馆核实。

1. [巴公房子复活记](https://www.wuhan.gov.cn/sy/whyw/202205/t20220525_1976737.shtml)　文末「巴公房子历史背景」、修缮记录
2. [112岁巴公房子露出老底子“活起来”](https://www.wuhan.gov.cn/zjwh/whly/202205/t20220524_1976148.shtml)　文末历史背景，地上地下层数及大、小巴公
3. [百年巴公房子变身酒店对外开放](https://www.wuhan.gov.cn/sy/whyw/202412/t20241206_2494358.shtml)　开业、茶道及保护沿革
4. [百年建筑再现峥嵘岁月](https://wlj.wuhan.gov.cn/zwgk_27/zwdt/xydt/202101/t20210125_1616677.shtml)　怡和新房、会址考证、纪念馆开放及题字
5. [八七会议会址纪念馆](https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437249.shtml)　馆址、会议、展厅与保护身份
6. [江汉关博物馆等三馆简介](https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437247.shtml)　詹天佑故居博物馆段
7. [武汉中共中央机关旧址纪念馆](https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437239.shtml)　地址、原四民街、建筑组成及展陈
8. [武汉市第五批市级文物保护单位名单](https://www.wuhan.gov.cn/zwgk/xxgk/zfgb/202306/P020230627599373630990.pdf#page=6)　近现代史迹及代表性建筑，见各条总序号
9. [平和坊开街](https://www.wuhan.gov.cn/zwgk/xxgk/zdjsxm/ssqk/202011/t20201102_1490107.shtml)　平和打包厂旧址、一期修缮及获奖
10. [志愿者带着外地游客“走读”汉口老建筑](https://www.wuhan.gov.cn/zjwh/whly/202304/t20230430_2194202.shtml)　平和打包厂段，棉花打包和工业遗迹
11. [现场实拍！武汉这座不可移动的老建筑 重回百年前模样](https://www.wuhan.gov.cn/sy/whyw/202405/t20240522_2405513.shtml)　卜内门洋行，租界志引述、建筑与修缮
12. [帧帧照片诉说：江岸人间烟火、诗意栖居](https://www.wuhan.gov.cn/sy/whyw/202508/t20250801_2628418.shtml)　大智门开通和停用
13. [武汉市公安局江岸区分局车站派出所相关报道](https://gaj.wuhan.gov.cn/jmzx/jwdt/202410/t20241028_2474727.html)　首段，车站位置和建筑风格
14. [武汉美术馆](https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202310/t20231017_2281350.shtml)　汉口馆前身、设计与地址
15. [古德寺：汉传佛教第一奇观](https://www.wuhan.gov.cn/zjwh/whly/202506/t20250628_2602209.shtml)　寺史、圆通宝殿外观、年代及设计争议
16. [八路军武汉办事处旧址纪念馆](https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437250.shtml)　旧址位置、人员、活动与修复
17. [武汉市第十批优秀历史建筑保护目录](https://www.wuhan.gov.cn/zwgk/xxgk/zfwj/szfwj/202003/P020191022607748143387.pdf#page=2)　二级保护第 1 项，惠罗公司旧址
18. [《中国日报》跨版聚焦！江岸被世界看见](https://www.wuhan.gov.cn/sy/kwh/202607/t20260706_2817301.shtml)　黎黄陂路的长度、沿革、旧名及街头博物馆
19. [《武汉文史资料》2020 年第 8 期 · 大智门火车站](https://www.whzx.gov.cn/zxzl/wsl/whwszl/202301/P020240129741540350213.pdf#page=54)　第 53–54 页，京汉铁路沿线车站、历代站房与四座塔堡
20. [《武汉文史资料》2023 年第 3 期 · 武汉图书馆](https://www.dxh.gov.cn/YXLKG_16692/wszl/202305/P020250508258021618616.pdf#page=6)　第 6 页，金城银行大楼落成及武汉图书馆迁入

## 核对源代码

项目专用的「源码记录.bundle」内含本次修订及导入时的源码。使用 Git 在空目录的上级运行 `git clone -b main 源码记录.bundle T04-src`，再运行 `git -C T04-src log -2 --oneline`。源码不含密钥、运行数据库或现场报名记录。
