# CSERGY Inverter for Home Assistant

Monitor CSERGY inverters over your local network. Each compatible CS-MB-PANEL appears as one device with a power flow diagram, battery readings and optional administrator controls. Data refreshes every 30 seconds. No MQTT broker, YAML configuration or vendor cloud account is needed.

<!-- ha-marketplace:exclude-start -->

[![Open CSERGY in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=mcmrzy&repository=ha-csergy&category=integration)

[在 HA Marketplace 中安装](https://my.home-assistant.io/redirect/marketplace_repository/?owner=mcmrzy&repository=ha-csergy&category=integration) · [中文说明](#中文说明)

In Home Assistant 2026.11 or newer, follow the button above. Accept the community content notice and connect GitHub if prompted. Choose **Integration** if asked for the repository type, then install. For a manual repository link use [mcmrzy/ha-csergy](https://github.com/mcmrzy/ha-csergy). On earlier releases with HACS, [open the repository in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=mcmrzy&repository=ha-csergy&category=integration). Restart Home Assistant if requested.

<!-- ha-marketplace:exclude-end -->

![Power flow with simulated readings](https://raw.githubusercontent.com/mcmrzy/ha-csergy/main/docs/home.png)

## Connect a panel

1. In the panel's auxiliary settings, enable **Home Assistant** and save. Check that the panel shows an IPv4 address and a six-character ID.
2. [Add the CSERGY integration](https://my.home-assistant.io/redirect/config_flow/?domain=csergy) once. Keep **CSERGY · LAN** enabled for discovery.
3. In **Settings → Devices & services** wait about 15 seconds, check the discovered ID against your panel and confirm. For a second inverter, repeat steps 1 and 3. If discovery is unavailable, add CSERGY again and enter the panel IP.
4. Open **CSERGY Inverter** in the sidebar. Choose the device at the top. Select a reading to view its Home Assistant history.

Use a trusted IPv4 LAN. Broadcast discovery uses UDP 39502 and panel reads use UDP 502. For virtual machines use a bridged network adapter. Do not expose either port to the internet. Telemetry is unencrypted. Panel firmware 0.6.79 supports the overview, 0.6.82 adds battery monitoring and quick controls, and 0.6.83 adds the full settings catalog. Model and operating limits apply. This integration does not install panel firmware.

## Native Home Assistant Energy dashboard

**Cumulative energy readings require compatible panel firmware (0.6.89 or later).** This release includes only the integration. Older panels retain live monitoring. To configure supported readings, open **Settings → Dashboards → Energy** and select the CSERGY sensors for your installation. Solar uses **Total solar production**. For grid consumption and return, select the respective **Grid import energy (phase A)** and **Grid export energy (phase A)** counters. **Output energy (phase A)** covers the inverter output only. Do not count the same consumption twice. A parallel battery system can expose **Parallel system battery charge energy** and **Parallel system battery discharge energy**. Add those system totals only once, even with several panels.

These are inverter counters in kWh. No power integration, interpolation, or history backfill is performed. Only select supported readings. Unsupported, stale or offline readings are unavailable. An actual zero remains zero. Phase A is not a multiphase total. Meter support varies by inverter. The live power diagram and older panels continue to work independently. No Energy dashboard settings are changed automatically.

## Optional controls

Monitoring requires no pairing. With unified firmware 0.6.88 or later, HA administrators enter the six-digit device PIN under **Settings → Control access**. Five consecutive incorrect PINs lock new pairings for ten minutes. Pairing replaces the previous controller. Press Down and confirm on the panel to revoke access. Use HTTPS for HA and protect its configuration and backups.

The settings catalog covers 54 inverter parameters in eight groups. Battery monitoring is read-only. BMS link settings change the inverter's communication parameters. Verify the connected loads, battery specifications and operating conditions before changing settings. Switching off AC output can interrupt power. Acknowledgement alone does not confirm the new state. If the result is uncertain, check the device before trying again.

Tested with Home Assistant Core 2026.10.4 and 2026.12.2 using simulated panels. The screenshots use sample data. Hardware control has not been verified on a physical inverter. [Report an issue](https://github.com/mcmrzy/ha-csergy/issues) with versions and symptoms. Never include pairing keys or private network details.

![Inverter settings with simulated readings](https://raw.githubusercontent.com/mcmrzy/ha-csergy/main/docs/settings.png)

## 中文说明

每台逆变器在 Home Assistant 中对应一台设备。添加后，打开侧边栏的 **CSERGY 逆变器**（英文为 **CSERGY Inverter**），切换「能量流」「BMS 监测」「逆变器设置」。有多台设备时，在右上角切换。面板统一版 0.6.83 支持完整参数。0.6.82 可用能量流、BMS 监测和常用控制，0.6.79 的原有只读接口可用于能量流。无需编辑 YAML、配置 MQTT 或绑定云端账号。

## 看懂能量流

能量流使用面板首页的原版 Logo、逆变器图和深浅配色，背景增加了点阵和细波纹。左上是电网，左下是光伏，右上是负载，右下是电池。青色方点沿功率方向移动。彩色上弧表示该支路有功率或电流，并不表示额定功率占比。零功率和缺失数据都停止流动，零值显示 0，缺失显示横线。电池功率取自逆变器功率寄存器，方向由电流正负确定。方向不明时保留空缺。

点图标或读数可打开 HA 的实体详情，有历史记录时可以查看趋势。后台保留 11 个运行读数和 6 个累计电量实体供历史和自动化使用，新装时默认从自动概览隐藏。已有仪表盘、实体 ID、用户名称和可见性设置保持原样。HA 标准设备页仍可管理各实体，整机视图位于独立侧边栏页面。

手动安装的用户从旧版本升级时更新整个 `custom_components/csergy` 文件夹，包含 `inverter.js`、`inverter.png`、`brand.png` 和 `brand-light.png`，重启 HA 并刷新浏览器。保留原集成和设备。仅使用能量流可以继续沿用旧面板固件。

## HA 原生能源仪表盘

**累计电量需要支持该功能的统一面板固件 0.6.89 或更高版本。** 本次只发布 HA 集成，旧版面板可继续实时监测。已有设备不用重新添加。更新后等一至两轮采集，在 **设置 → 仪表盘 → 能源** 中按需选择同一台设备的读数。集成不改动已有能源配置。

| HA 能源项目 | CSERGY 实体 | 计量范围 |
| --- | --- | --- |
| 太阳能发电 | 光伏累计发电量 | 本机光伏总计，0.1 kWh |
| 从电网取电 | 市电累计取电量（A 相） | A 相，0.01 kWh |
| 向电网送电 | 市电累计馈网电量（A 相） | A 相，0.01 kWh |
| 电池充入、放出 | 并机系统累计充电量、并机系统累计放电量 | 仅支持并提供并机总表的系统，1 kWh |
| 逆变器负载 | 累计输出电量（A 相） | 仅逆变器输出，0.01 kWh |

所有累计值直接读取逆变器，不对功率积分，不补历史。可以先在 CSERGY 页面核对有效读数。机型未提供、通信超时或数据过期时，能源实体显示不可用，专属页面隐藏对应累计项。正常的 0 会保留。单机没有并机电池总表时，仍可查看电池功率、电流和 SOC。

多相系统请勿将 A 相当成全站总量。多台面板共享同一套并机电池时，系统电量只选一组，避免重复统计。逆变器输出若已计入家庭用电，无需再作为另一份总用电添加。统计起点为 HA 开始记录时的读数，电量随逆变器计数器的最小分度更新。

## BMS 监测

面板接入电池 BMS 后，页面按协议显示电量、健康度、电压、电流、温度、循环次数、允许充电电流、告警和保护状态。单体电压最多显示 32 节，标出最高值、最低值及压差。柱状图纵轴按本轮单体电压范围缩放，单位为 mV。缺失或过期的数据用横线表示。无单体明细时不会把电池组电压平分到各节。协议未提供的数据保持空缺。这里仅监测，不提供 BMS 写入或充放电开关。

## 首次授权控制

仅查看数据无需配对。控制仅限 HA 管理员。请在可信局域网使用，并通过 HTTPS 访问 HA。集成 1.4.0 配合统一版固件 0.6.88 起支持设备 PIN。旧版已有授权可以继续使用，新配对请先升级面板。

1. 在面板「辅助设置 → Home Assistant」开启服务，等到出现 IP。发现时先显示六位识别码，读到型号和面板 SN 后自动更新默认名称。已自定义的名称保留。
2. 在 HA 侧边栏「CSERGY 逆变器」选中设备，进入「逆变器设置 → 控制授权」，输入设备原有的 6 位数字 PIN，点「验证并授权」。保留开头的 0。无需按上键。连续输错 5 次后，面板暂停新配对 10 分钟，读取和已授权的控制不受影响。重新授权会替换原控制端。
3. 点击开机、关机或工作模式，或者选电流档位后点「应用电流」。确认框会显示设备和目标操作。关机可能中断负载供电。请先确认现场允许操作。
4. 撤销时，在面板 Home Assistant 页面按下键并确认。撤销会删除当前控制密钥，知道设备 PIN 的人仍可重新配对。要停止局域网访问，请关闭该服务。关闭服务会保留已配对密钥。请保护设备 PIN、HA 配置和备份。

**开关机**控制逆变器交流输出，按输出电压变化和稳定采样确认。**工作模式**对应输出优先级，选项按机型显示。**充电电流**对应逆变器最大总充电电流，和电池实时电流、仅市电充电电流是不同的量。只提供机型允许且不超过 BMS 授权上限的档位。没有新鲜的充电许可、限流或告警数据，或电池报告告警和保护时，充电调节不可用。

只有设备独立回读匹配才显示「设备回读已确认」。3KU 支持最大总充电电流设定值回读，其他机型可能只有协议应答。若提示仅应答、回读不符或结果未知，请先在设备上核实。集成只提交一次指令，丢失应答后只查询执行结果。后台按 30 秒间隔读取，操作结束会额外刷新。

## 查看和修改完整参数

打开「逆变器设置」，电脑从左侧选组，手机点顶部的「常用设置」下拉框。常用设置保留开关机、工作模式和最大总充电电流。完整目录与面板共用同一套参数定义，合计 54 项。

| 分组 | 项数 | 主要内容 |
| --- | ---: | --- |
| 输出与模式 | 7 | 电压、频率、输出及充电优先级、输入范围、市电上下限 |
| 充电与电池 | 16 | 充放电电流、电池类型、恒压、浮充、保护点、切换电压与 SOC |
| 均衡充电 | 6 | 启用、均衡电压、时长、延时、间隔、立即均衡 |
| 发电机 | 4 | 启用、额定功率、最大功率、消除告警 |
| BMS 通信 | 2 | 逆变器侧电池协议和地址，电池本身只读 |
| 系统功能 | 13 | 远程开关机、重启、旁路、节能、告警、静音和温度降额等 |
| 并机设置 | 3 | 模式、序号、无电池运行 |
| 双路输出 | 3 | 截止电压、时间、截止 SOC |

1. 管理员配对后，点一项读取当前值和可选范围。参数按需读取，不会每轮请求全部 54 项。可编辑范围由面板根据机型、运行状态和电池类型决定。只读、暂时锁定和不支持的项目会显示原因。
2. 选择新值或输入分钟数，点「应用」，核对设备和改变前后的值，再确认。设置供电、保护、充电和并机参数前，请先核对设备规格和现场条件。变更逆变器侧的 BMS 协议或地址可能中断与电池的通信。
3. 提交前会再次读取参数。若原值、设备上下文或允许范围已改变，操作会被拦截。设置页标注「参考值」时，请以设备实际读数为准。缺少独立读数时显示横线。操作后可重新展开查看。

## 首次接入

<!-- ha-marketplace:exclude-start -->

使用 HA 2026.11 及以上版本的管理员可以点击[在 Marketplace 中打开 CSERGY](https://my.home-assistant.io/redirect/marketplace_repository/?owner=mcmrzy&repository=ha-csergy&category=integration)。按提示确认社区内容、连接 GitHub 并安装。也可在「设置 → Marketplace」从链接添加 `https://github.com/mcmrzy/ha-csergy`，类型选「集成」。如果出现重启提示，按提示重启 HA。

<!-- ha-marketplace:exclude-end -->

1. 面板进入「辅助设置 → Home Assistant」，开启并保存，查看 IP 和六位识别码。
2. [添加 CSERGY 集成](https://my.home-assistant.io/redirect/config_flow/?domain=csergy)，提交一次以启用局域网发现。保留 **CSERGY · LAN**。
3. 打开 HA「设置 → 设备与服务」，等待约 15 秒。在「已发现」中核对识别码和 IP，确认添加。第二台面板只需重复步骤 1 和 3。
4. 在 HA 侧边栏打开「CSERGY 逆变器」。只查看数据无需配对。控制功能需另行授权。

已使用 HA Core 2026.10.4、2026.12.2 和模拟面板进行测试，截图为模拟数据。尚未在真实逆变器上验证控制功能。提交问题时请隐去设备 PIN、控制密钥、IP 等隐私信息。

## 没有发现设备时

- 面板页面显示 IP 后才会广播。检查 HA 主机和面板是否位于同一可信 IPv4 子网，路由器是否启用了访客隔离。HA 需能接收局域网 UDP 39502，面板需能接收 UDP 502。无需向公网开放端口。
- 虚拟机建议使用桥接到面板所在局域网的网卡。虚拟机 NAT 或 Docker 桥接网络可能收不到广播。如果能访问面板 IP，可再次选择「添加集成 → CSERGY」，输入面板的局域网 IPv4 地址。此入口也适用于保留原只读接口的 0.6.75–0.6.78。旧版缺少稳定标识，建议在路由器保留 IP。旧版手动添加时，逆变器须在线。
- 如果提示端口占用，请检查是否已在同一台主机启动了另一个监听 UDP 39502 的服务。若 HA 未显示集成，先核对目录结构，重启后刷新浏览器。
- 关闭面板上的开关会停止广播和读取响应。HA 保留设备和历史记录，读数会在轮询超时后显示不可用。

## 读数与隐私

每 30 秒通过 Modbus UDP 读取运行状态码、市电电压、市电频率、市电功率、输出电压、负载功率、电池电压、电池电流、电池电量、电池功率、光伏总功率和机型支持的累计电量。市电功率正值代表取电，负值代表送电。电池电流正值代表放电，负值代表充电。数据取自逆变器侧缓存，电池电量可能与面板优先显示的直连 BMS 值不同。过期或缺失的读数会显示不可用。

开启后，面板联网时立即广播 16 字节的发现消息，之后约每 15 秒广播一次。消息仅含协议标记、版本和稳定设备标识。集成会向发送地址回读标识，确认后再创建设备。地址变化时按标识更新原有记录。六位识别码供用户核对，不能用作访问密码。型号和面板 SN 通过单独的局域网请求读取。设备 PIN 通过 SRP-6a 验证，HA 保存独立控制密钥。普通运行数据的局域网读取未加密，也不需要配对，请仅在可信网络启用。参数读取、控制指令与回执使用独立的密钥和随机数进行认证。普通 Modbus 写入仍被拒绝。

## License / 许可证

The Home Assistant integration code is licensed under the [GNU General Public License, version 3 only](https://github.com/mcmrzy/ha-csergy/blob/main/LICENSE) (SPDX `GPL-3.0-only`). The license applies to the integration code, including its Python and JavaScript files. CSERGY names, trademarks, logos and product artwork are separate from the code grant. This repository contains no inverter or panel firmware.

Home Assistant 集成代码采用 GNU GPL 第 3 版（仅限第 3 版）。此授权不涵盖 CSERGY 商标、Logo 及产品图。仓库不包含逆变器或面板固件。
