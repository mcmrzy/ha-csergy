// SPDX-License-Identifier: GPL-3.0-only
// Local HA panel. Group by registry device, never by a name or IP.
const PRODUCT = "/csergy-static/inverter.png";
// Same order as panel_catalog.c. The panel supplies all permitted raw values.
const SETTINGS = [
  [0x4100,1,"输出电压","Output voltage","V",1],
  [0x4101,1,"输出频率","Output frequency","Hz",1],
  [0x4102,1,"输出优先级","Output priority","",1],
  [0x4103,1,"输入范围","AC input range","",1],
  [0x4104,1,"充电优先级","Charging priority","",1],
  [0x4105,2,"市电充电电流","Grid charging current","A",1],
  [0x4106,2,"最大充电电流","Max total charge current","A",1],
  [0x4107,2,"电池类型","Battery type","",1],
  [0x4108,2,"电池低压告警点","Low battery warning","V",10],
  [0x4109,2,"电池关机点","Battery shutdown voltage","V",10],
  [0x410a,2,"恒压点","Constant voltage","V",10],
  [0x410b,2,"浮充点","Float voltage","V",10],
  [0x410c,2,"电池转市电","Battery to grid voltage","V",10],
  [0x410d,2,"市电转电池","Grid to battery voltage","V",10],
  [0x4110,7,"并机模式","Parallel mode","",1],
  [0x4111,7,"并机序号","Parallel unit number","",1],
  [0x4112,3,"均衡充电使能","Equalization","",1],
  [0x4113,3,"均衡电压","Equalization voltage","V",10],
  [0x4114,3,"均衡充电时间","Equalization time","min",1],
  [0x4115,3,"均衡延时时间","Equalization timeout","min",1],
  [0x4116,3,"均衡间隔天数","Equalization interval","day",1],
  [0x4117,3,"立即均衡充电","Equalize now","",1],
  [0x4118,8,"双输出截止电压","Second output cutoff voltage","V",10],
  [0x4119,8,"双输出时间","Second output duration","min",1],
  [0x411a,4,"发电机使能","Generator input","",1],
  [0x411b,4,"发电机额定功率","Rated generator power","kW",10],
  [0x411c,4,"发电机最大功率","Max generator power","kW",10],
  [0x411d,4,"消除发电机告警","Clear generator alarm","",1],
  [0x411e,5,"逆变器电池协议","Inverter battery protocol","",1],
  [0x411f,5,"BMS地址","BMS address","",1],
  [0x4120,2,"低SOC关机","Low SOC shutdown","%",1],
  [0x4121,2,"转电池SOC","Switch to battery SOC","%",1],
  [0x4122,2,"转市电SOC","Switch to grid SOC","%",1],
  [0x4123,6,"开关机","Remote power","",1],
  [0x4125,6,"自动熄屏联动","Display sleep sync","",1],
  [0x4127,6,"过温重启","Restart after overheating","",1],
  [0x4128,6,"过载重启","Restart after overload","",1],
  [0x4129,6,"过载转旁路","Bypass on overload","",1],
  [0x412a,6,"低功耗省电","Power saving","",1],
  [0x412b,6,"自动检测市电频率","Detect grid frequency","",1],
  [0x412c,6,"继电器后软启动","Soft start after relay","",1],
  [0x412d,6,"电池开路警告","Battery open warning","",1],
  [0x4130,6,"逆变器蜂鸣静音","Mute inverter buzzer","",1],
  [0x4131,6,"自动返回首页","Return to home","",1],
  [0x4132,6,"主输入变化警告","AC input change alarm","",1],
  [0x414b,8,"双输出截止SOC","Second output cutoff SOC","%",1],
  [0x410e,1,"市电低压点","Low AC input limit","V",1],
  [0x410f,1,"市电高压点","High AC input limit","V",1],
  [0x4124,2,"充电功能","Charging","",1],
  [0x4142,2,"最大放电电流","Max discharge current","A",1],
  [0x4153,7,"并机无电池运行","Batteryless parallel operation","",1],
  [0x4166,2,"电池未接检测","Missing battery detection","",1],
  [0x418d,2,"低SOC告警","Low SOC warning","%",1],
  [0x41a6,6,"温度降额策略","Thermal derating","",1],
];
const GROUPS = [
  ["常用设置","Quick settings"],["输出与模式","Output & modes"],["充电与电池","Charging & battery"],
  ["均衡充电","Equalization"],["发电机","Generator"],["BMS 通信","BMS link"],
  ["系统功能","System"],["并机设置","Parallel operation"],["双路输出","Dual output"],
];
const REASONS = [
  ["当前没有可用档位，请检查机型、运行状态和电池限流。","No available values. Check the model, operating state and battery limits."],
  ["逆变器无有效应答","Inverter offline"],["当前运行状态禁止设置","Locked in the current operating state"],
  ["请先确认实际机型","Confirm inverter model"],["缺少最新电池类型数据","Waiting for fresh battery type"],
  ["并机设置仅可在待机时修改","Standby required"],["此电池类型使用固定参数","Fixed for this battery type"],
  ["均衡充电仅适用于铅酸电池","Lead-acid batteries only"],["此机型电池定义尚未确认","Unknown battery definition"],
  ["此机型不支持这一设置","Unsupported on this model"],["机型与面板配置不符","Model and profile differ"],
  ["此机型仅可读取","Read only on this model"],["缺少最新运行模式数据","Waiting for fresh mode"],
  ["当前模式使用固定值","Fixed in this mode"],
];
function settingText(item, v, lang) {
  if (v == null) return "—";
  const [a,,,,unit,scale] = SETTINGS[item.index], three = item.profile === 7;
  const t = (zh,en) => lang ? en : zh;
  const off = t("关闭","Off"), on = t("开启","On");
  if (v === 0xfff1) return [0x4111,0x411f].includes(a) ? t("自动","Auto") : off;
  if (v === 0xfff2) return a === 0x411f ? t("循环","Cycle") : t("不限时间","Unlimited");
  if (a === 0x418d && v === 0x8001) return off;
  if (a === 0x4106) return (v ? v*10 : 2) + " A";
  if (a === 0x4142) return (10+5*v) + " A";
  const names = {
    0x4100:["208 V","220 V","230 V","240 V"], 0x4101:["50 Hz","60 Hz"],
    0x4102:[t("市电优先","Grid first"), three?t("光伏优先","Solar first"):t("光伏 → 市电 → 电池","Solar → Grid → Battery"),t("光伏 → 电池 → 市电","Solar → Battery → Grid"),"MKS"],
    0x4103:[t("家用设备 (APP)","Appliances (APP)"),t("计算机设备 (UPS)","Computers (UPS)"),t("发电机 (GEN)","Generator (GEN)")],
    0x4104:[t("光伏与市电","Solar and grid"),t("仅光伏","Solar only"),t("光伏优先","Solar first"),t("市电优先","Grid first")],
    0x4107:[t("铅酸","Lead acid"),t("注水铅酸","Flooded"),three?t("锂电池","Lithium"):t("三元锂","NMC"),three?t("胶体铅酸","Gel"):t("磷酸铁锂","LiFePO₄"),t("自定义","Custom")],
    0x4110:[t("单机","Single"),t("单相并机","Single-phase parallel"),...["A","B","C"].map(p=>t("三相 "+p+" 相","Three-phase "+p))],
    0x411a:three?[on,off]:[off,on],
    0x411e:[off,"CVTE",t("古瑞瓦特 GRO","GRO"),t("日月元 VOL","VOL"),t("派能 PYL","PYL"),three?"IRON":t("铁塔 IRF","IRF"),t("沛城 PAC","PAC")],
    0x4123:[t("停用远程开关机","Disable remote power control"),t("开机","Power on"),t("关机","Power off")],
    0x4124:[t("允许充电","Allow charging"),t("停止充电","Stop charging")],
    0x41a6:[t("标准","Standard"),t("充电优先","Charging first")],
  };
  if (names[a]) return names[a][v] ?? t("未知值 ","Unknown ")+v;
  if (!unit && a !== 0x4111 && a !== 0x411f) return [off,on][v] ?? String(v);
  const suffix = {min:t("分钟","min"),day:t("天","days")}[unit] ?? unit;
  return (v/scale).toFixed(scale===10?1:0) + (suffix?" "+suffix:"");
}

const FIELDS = {
  mode: ["运行模式", "Mode", "", 0],
  pv_power: ["光伏功率", "Solar power", "W", 0],
  load_power: ["负载功率", "Load power", "W", 0],
  output_voltage: ["输出电压", "Output voltage", "V", 1],
  grid_voltage: ["市电电压", "Grid voltage", "V", 1],
  grid_frequency: ["市电频率", "Grid frequency", "Hz", 2],
  grid_power: ["市电功率", "Grid power", "W", 0],
  battery_soc: ["电池电量", "State of charge", "%", 1],
  battery_voltage: ["电池电压", "Battery voltage", "V", 1],
  battery_current: ["电池电流", "Battery current", "A", 1],
  battery_power: ["电池功率", "Battery power", "W", 0],
  pv_energy: ["累计发电量", "Total production", "kWh", 1],
  grid_import_energy: ["累计取电量 · A 相", "Import · A", "kWh", 2],
  grid_export_energy: ["累计馈网电量 · A 相", "Export · A", "kWh", 2],
  load_energy: ["累计输出电量 · A 相", "Total output · A", "kWh", 2],
  battery_charge_energy: ["并机系统累计充电量", "System charge", "kWh", 0],
  battery_discharge_energy: ["并机系统累计放电量", "System discharge", "kWh", 0],
};
const MODES = [
  ["上电","初始化","待机","市电","光伏","电池","发电机","故障","关机","测试","升级"],
  ["Power up","Starting","Standby","Grid","Solar","Battery","Generator","Fault","Off","Test","Upgrade"],
];
// Same 22 × 20 line geometry as the front panel's generate_flow_art.py.
const ICONS = {
  grid: '<path d="M5 19 10 1h2l5 18M4 8V5h14v3M1 13v-3h20v3M7.5 10l8.5 7.7M14.5 10 6 17.7M3 19h16"/>',
  pv: '<circle cx="17" cy="3" r="3" fill="currentColor" stroke="none"/><path d="M11 3h2M1 15l3-8h14l3 8zM2.5 11h17M8.7 7l-1 8m5.6-8 1 8M11 15v4m-5 0h10"/>',
  load: '<path stroke-width="1.8" d="m.5 10 10.5-9 10.5 9M3.5 7.5V19h15V7.5M9 19v-7h4v7M17 5.8V2.3"/>',
  battery: '<path d="M9 2V.7h4V2M6 3h10v16H6z"/><path d="m12.4 5.5-4.3 6H11l-1.4 5 4.4-6.9h-2.8Z" stroke="none" fill="currentColor"/>',
  power: '<path d="M11 1v9M6.5 4.2a8 8 0 1 0 9 0" stroke-linecap="round"/>',
  mode: '<path d="M2 6h17l-4-4M20 14H3l4 4" stroke-linejoin="round"/>',
  lock: '<rect x="4" y="8" width="14" height="11" rx="1.5"/><path d="M7 8V5a4 4 0 1 1 8 0v3M11 12v4"/>',
};
const svg = name => `<svg viewBox="-1 -1 24 22" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.55" aria-hidden="true">${ICONS[name]}</svg>`;
const style = `
:host{display:block;height:100%;overflow:auto;container-type:inline-size;font:15px/1.45 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;color-scheme:dark;
  --bg:#050507;--text:white;--detail:#d8e5ed;--muted:#a8bccb;--line:#1b3037;--surface:#101f27;--selected:#0c3935;--mint:#53edc4;--track:#384850;
  --grid:#56caff;--pv:#ffcb50;--battery:#53edc4;--load:#b4a5ff;--fault:#ff8073;--warn:#ffce66;--blue:#00baff;--green:#35f4c2;background:var(--bg);color:var(--text)}
:host([light]){color-scheme:light;--bg:#fff;--text:#102d32;--detail:#1e3b41;--muted:#465e65;--line:#b9d2ce;--surface:#f1f7f6;--selected:#d2f3e8;--mint:#005f4c;--track:#cddbdc;
  --grid:#006799;--pv:#935300;--battery:#00674f;--load:#61479f;--fault:#b12a30;--warn:#854500;--blue:#007db8;--green:#00836d}
*{box-sizing:border-box}button,select,input{font:inherit;cursor:pointer;color:inherit;border:0;background:none;padding:0}button:disabled,select:disabled{cursor:default}
:focus-visible{outline:2px solid var(--mint);outline-offset:3px}
main{max-width:1200px;margin:auto;padding:24px clamp(16px,3cqw,42px) 32px}
header,.identity,.top,nav,.head,.row,.summary,h2,h3,.actions,.label{display:flex;align-items:center;gap:10px}
header,.head,.row,.summary{justify-content:space-between}header{margin-bottom:22px;flex-wrap:wrap}
h1,h2,h3,p{margin:0}h1{font-size:22px;font-weight:600}h2{font-size:17px;font-weight:550}h3{font-size:15px;font-weight:550}
.logo{width:36px;height:auto}.day,:host([light]) .night{display:none}:host([light]) .day{display:block}.menu{display:none;font-size:22px}:host([narrow]) .menu{display:block}
.lock-wait:empty{display:none}.auth .actions input{flex:1 1 126px;min-width:0;font:15px system-ui}.auth .actions input::placeholder{color:var(--detail)}.auth .actions button:not(:disabled){color:var(--mint);border-color:var(--mint)}.auth .result{margin:10px 0 0;padding:9px 12px;font-size:13px}.top .single{max-width:320px;white-space:normal;overflow-wrap:anywhere;text-align:right}
select,.single,input{padding:9px 13px;border:1px solid var(--line);border-radius:5px;background:var(--surface);font-size:14px;max-width:260px;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
nav{gap:0;border-block:1px solid var(--line)}nav button{padding:12px 26px;position:relative;color:var(--detail)}
nav button[aria-pressed=true]{color:var(--mint);background:var(--selected);font-weight:550}
nav button[aria-pressed=true]:before{content:"";position:absolute;left:0;top:20%;bottom:20%;width:3px;background:currentColor}
nav button:hover,summary:hover,.details .row:hover,.details .row:hover b{color:var(--mint)}
.panel,.duo{display:grid;grid-template-columns:minmax(0,1.92fr) minmax(280px,1fr);margin-top:25px}
.duo{grid-template-columns:minmax(300px,1fr) minmax(0,1.47fr)}
section{min-width:0}section:first-child{padding-right:clamp(22px,3cqw,42px)}
section+section{border-left:1px solid var(--line);padding-left:clamp(22px,3cqw,42px)}
.status,.good{color:var(--mint)}.status{font-size:14px;display:flex;gap:7px;align-items:center}
.status:before{content:"";width:7px;height:7px;background:currentColor;border-radius:50%}
.dim,small,.summary,.duo p,.hint{color:var(--muted)}small{font-size:13px;font-weight:400}.fault{color:var(--fault)}.warn{color:var(--warn)}.gridLow{color:var(--grid)}
.flow{display:flex;flex-direction:column;container-type:inline-size}.map{position:relative;flex:auto;min-height:clamp(380px,78cqw,540px);isolation:isolate}
.map:before,.contours{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-2;mask-image:radial-gradient(ellipse at center,black 34%,transparent 77%)}
.map:before{content:"";background:radial-gradient(circle,var(--grid) .8px,transparent 1px) center/16px 16px;opacity:.18}
.contours{stroke:var(--mint);fill:none;stroke-width:.85;opacity:.19;mask-image:linear-gradient(90deg,transparent,black 16%,transparent 49%,black 84%,transparent)}
:host([light]) .contours{opacity:.15}
.lines{position:absolute;width:100%;height:100%;inset:0;z-index:-1}
.node,.core,.wire-label{position:absolute;transform:translate(-50%,-50%);text-align:center}
.node{width:20%;aspect-ratio:1;--c:var(--grid)}.node:hover .disc{background:var(--selected)}
.grid{left:15%;top:22%}.pv{--c:var(--pv);left:15%;top:78%}.battery{--c:var(--battery);left:85%;top:78%}.load{--c:var(--load);left:85%;top:22%}
.disc{background:var(--bg);display:block;width:100%;height:100%;position:relative;border-radius:50%;overflow:hidden}
.arc{position:absolute;inset:0;width:100%;height:100%;color:var(--c)}.idle .arc{color:var(--track)}
.symbol{position:absolute;inset:0 0 50%;display:flex;justify-content:center;align-items:flex-end;padding-bottom:5%}
.symbol svg{height:78%;width:auto}.battery .symbol svg{height:82%}
.disc strong{display:block;position:absolute;inset:50% 0 0;background:#0c695b;color:white;padding-top:3%;font-weight:500;font-size:clamp(16px,4.15cqw,30px);white-space:nowrap}
.disc small{font-size:.68em;color:inherit;margin-left:.12em}
.caption{position:absolute;top:calc(100% + 9px);left:50%;transform:translateX(-50%);white-space:nowrap;font-size:clamp(13px,2.6cqw,17px);color:var(--detail)}
.wire-label{width:21%;color:var(--detail);font-size:clamp(12px,2.42cqw,17px);line-height:1.25;white-space:nowrap}
.wire-label span{display:block;padding:6px 0}.wire-label span+span{color:var(--muted)}
.core{left:50%;top:50%;width:23%;display:flex;align-items:center;flex-direction:column;gap:6px}
.core img{width:min(100%,86px);display:block}.core span{font-size:clamp(13px,2.6cqw,17px);background:var(--selected);padding:3px 14px;border-radius:4px;color:var(--mint);white-space:nowrap}.core span.fault{color:var(--fault)}
.summary{border-top:1px solid var(--line);padding-top:14px;font-size:13px}.hint{font-size:13px;margin-top:18px}
.row.operating{margin-top:10px;border-bottom:1px solid var(--line);padding-bottom:13px}.group,.ctrl{padding:15px 0;border-bottom:1px solid var(--line)}
.group:last-child,.ctrl:last-child{border-bottom:0;padding-bottom:0}
h3{margin-bottom:6px}h2 svg,h3 svg,.label svg{width:22px;height:21px;flex-shrink:0}
.row{width:100%;padding:5px 0;color:var(--detail);font-size:14px;text-align:left}.row b{color:var(--text);font-size:16px;font-weight:500;text-align:right}
.details .row b:after{content:"›";margin-left:12px;color:var(--muted)}
.meter{height:4px;background:var(--line);margin-top:8px}.meter div{height:100%;background:var(--mint)}
.metrics,.cells{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:22px}
.metric b{display:block;font-size:25px;font-weight:500;margin-top:2px}.metrics{border-bottom:1px solid var(--line);padding-bottom:20px}
.duo p{margin:14px 0;font-size:14px;line-height:1.7}summary{cursor:pointer;color:var(--mint);font-size:14px}
.cells{grid-template-columns:repeat(4,minmax(0,1fr));gap:0 20px}
.cells>div{display:flex;justify-content:space-between;align-items:center;gap:4px;padding:13px 0;border-top:1px solid var(--line)}
.cells b{font-weight:500;font-size:17px}.cells .extreme small{color:inherit}
.graph{display:flex;align-items:stretch;gap:12px;margin-top:28px}.scale{display:flex;flex-direction:column;justify-content:space-between}.scale small{font-size:11px}.plot{flex:1;min-width:0;height:190px;display:flex;align-items:stretch;gap:3px;background:repeating-linear-gradient(to top,var(--line) 0 1px,transparent 1px 25%);border-top:1px solid var(--line)}
.bar{flex:1;display:flex;align-items:flex-end;justify-content:center;position:relative;color:var(--mint)}
.bar i{display:block;background:currentColor;width:55%;max-width:20px}.bar small{position:absolute;top:calc(100% + 5px);font-size:11px}
.graph+.summary{margin-top:36px;padding:0;border:0}
.ctrl{padding:19px 0}.actions{margin-top:13px;flex-wrap:wrap;gap:8px}.ctrl .row{font-size:15px}.ctrl .row b{color:var(--mint);font-size:15px}
.modes{display:grid;grid-template-columns:repeat(3,1fr)}.actions.modes button{padding-inline:8px}.actions button{min-height:40px;padding:8px 15px;border:1px solid var(--track);border-radius:5px;font-size:14px}
.actions button:not(:disabled):hover,.actions .chosen{background:var(--selected);border-color:var(--mint);color:var(--mint)}
.actions .stop:not(:disabled){color:var(--fault);border-color:var(--fault)}
.actions :disabled:not(.chosen){opacity:.45}.actions input{cursor:text;width:100%;font:16px monospace}
.result{padding:12px 15px;background:var(--surface);border-left:3px solid currentColor;margin-bottom:18px}.empty{padding:28px 0}
.catalog{display:grid;margin:12px 0 24px}.catalog button,.setting{display:flex;align-items:center;justify-content:space-between;text-align:left;padding:11px 12px;font-size:15px;color:var(--detail);border-bottom:1px solid var(--line)}
.catalog button[aria-pressed=true]{box-shadow:inset 3px 0 var(--mint);background:var(--selected);color:var(--mint)}
.catalog button:hover,.setting:hover,.setting[aria-expanded=true]{color:var(--mint);background:var(--surface)}
.setting{width:100%;min-height:52px;padding-inline:4px}.setting span{display:flex;gap:10px;align-items:center}.setting small{font-size:12px}
.setting small{margin-left:auto;margin-right:12px}.setting:after{content:"›";font-size:20px;color:var(--muted);margin-right:6px}.setting[aria-expanded=true]:after{transform:rotate(90deg)}
.editor{padding:14px 16px 17px;background:var(--surface);border-bottom:1px solid var(--line)}
.editor p,.duo .note{margin:8px 0;font-size:13px}.editor .row{padding:0}.editor select{background:var(--bg);min-width:125px}
.editor .actions .minutes{width:156px;font:inherit;background:var(--bg)}.editor .actions button:not(:disabled){border-color:var(--mint);color:var(--mint)}.editor .actions .reread:not(:disabled){border-color:var(--track);color:var(--detail)}
.options h2{margin-bottom:14px}.picker{display:none}.auth{border-top:1px solid var(--line);padding-top:18px}.auth h2{font-size:15px}.auth p{font-size:13px;margin:9px 0}
@container (max-width:850px){
  .catalog,.catalog-title{display:none}.picker{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:16px}
  .picker select{flex:1;max-width:none;color:var(--mint)}.auth{border:0;padding:0}.options h2{display:none}
  .editor{padding:12px}.editor select{max-width:100%}.setting{min-height:48px}
}
@keyframes move{to{stroke-dashoffset:-44}}.pulse{animation:move 1.8s linear infinite}.back{animation-direction:reverse}
@media(prefers-reduced-motion:reduce){.pulse{animation:none}}
@container (max-width:850px){
  .panel,.duo{grid-template-columns:1fr;gap:25px}
  .paired>section:last-child{order:-1;border:0;padding:0}
  .paired>section:first-child{border-top:1px solid var(--line);padding-top:22px}main{max-width:690px;padding:18px 20px 28px}
  section:first-child{padding-right:0}section+section{border-left:0;border-top:1px solid var(--line);padding:22px 0 0}
  .panel,.duo{margin-top:20px}.menu{display:block}.details .group{padding:14px 0}.summary{font-size:12px}
}
@container (max-width:540px){
  main{padding:16px 14px 24px}h1{font-size:17px}.logo{width:30px}header{gap:6px;margin-bottom:16px}.identity{gap:7px}
  h2{font-size:16px}.top select,.top .single{max-width:165px;padding:7px 8px;font-size:13px}
  nav button{flex:1;padding:11px 2px;font-size:14px}.cells{gap:0 13px}.cells>div{padding:11px 0}
  .graph{gap:6px}.plot{gap:1px}.bar small{font-size:10px}.cells b{font-size:15px}.cells small{font-size:11px}.actions button{padding:9px 12px}.plot{height:140px}
  .modes{grid-template-columns:1fr;gap:6px}.modes button{text-align:left}
  .modes button.chosen:after{content:"✓";float:right}.ctrl{padding:14px 0}.actions{margin-top:9px}
  .core span{padding:3px 8px}.node{width:23%}.core{width:20%}.wire-label{font-size:12px}.map{min-height:370px}
}
@container (max-width:370px){
  .logo{width:23px}.top select,.top .single{max-width:132px}.identity{gap:5px}h1{font-size:16px}
  .cells{grid-template-columns:repeat(3,minmax(0,1fr))}.wire-label{font-size:11px}.caption{font-size:12px}
}
`;

// A segment always starts at the outside node and ends at the inverter.
function path(d, power) {
  const on = power != null && power !== 0;
  return `<g fill="none" stroke="${on ? "#208d98" : "var(--track)"}">
    <path d="${d}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
    ${on ? `<path class="pulse ${power < 0 ? 'back' : ''}" d="${d}" stroke="var(--mint)" stroke-dasharray="5 39"
      stroke-width="4" vector-effect="non-scaling-stroke"/>` : ""}</g>`;
}

function number(state, key) {
  if (!state || !state.state?.trim()) return null;
  const value = Number(state.state);
  if (!Number.isFinite(value)) return null;
  const unit = state.attributes?.unit_of_measurement;
  const expected = FIELDS[key][2];
  if (!unit || unit === expected) return value;
  if (expected === "kWh" && unit === "Wh") return value / 1000;
  if (expected === "kWh" && unit === "MWh") return value * 1000;
  if (unit === "k" + expected) return value * 1000;
  if (unit === "m" + expected) return value / 1000;
  return null;
}

class CsergyInverter extends HTMLElement {
  constructor() {
    super();
    this.view = 0;
    this.group = 0;
    this.results = new Map();
    this.attachShadow({mode: "open"});
    this.shadowRoot.addEventListener("input", e => {
      if (!e.target.matches(".minutes") || !this.edit?.item) return;
      const item=this.edit.item;
      this.edit.next=e.target.valueAsNumber;
      const apply=this.shadowRoot.querySelector('[data-action="22"]');
      apply.disabled=!item.options.includes(this.edit.next) || this.edit.next>900 ||
        (item.observed && item.value===this.edit.next);
      const special=this.shadowRoot.querySelector(".timeMode");
      if (special) special.value="";
    });
    this.shadowRoot.addEventListener("change", e => {
      if (e.target.matches(".picker select")) {
        this.group=Number(e.target.value);
        this.edit=null;
        this.render();
      }
      if (e.target.matches(".newValue") && this.edit?.item) {
        this.edit.next=e.target.value===""?null:Number(e.target.value);
        const minutes=this.shadowRoot.querySelector(".minutes");
        if (minutes) minutes.value="";
        this.shadowRoot.querySelector('[data-action="22"]').disabled=!this.edit.item.options.includes(this.edit.next);
      }
      if (e.target.matches(".top select")) {
        this.edit=null;
        this.selected = e.target.value;
        this.render();
      }
    });
    this.shadowRoot.addEventListener("click", e => {
      const el = e.target.closest("button");
      if (!el) return;
      if (el.dataset.group != null) {
        this.group=Number(el.dataset.group);
        this.edit=null;
        this.render();
        return;
      }
      if (el.dataset.index != null || el.dataset.refresh != null) {
        this.openSetting(Number(el.dataset.index ?? el.dataset.refresh),el.dataset.refresh != null);
        return;
      }
      if (el.dataset.tab != null) {
        this.edit=null;
        this.view = Number(el.dataset.tab);
        this.render();
        return;
      }
      if (el.dataset.action != null) {
        this.send(el);
        return;
      }
      const id = this.current?.[el.dataset.key];
      if (id) this.fire("hass-more-info", {entityId:id});
      else if (el.classList.contains("menu")) this.fire("hass-toggle-menu", {});
    });
  }
  async openSetting(index, refresh=false) {
    const h=this._hass, device_id=this.selected, entity_id=this.current?.mode;
    if (this.pending || this.reading || !entity_id) return;
    if (this.edit?.index===index && !refresh) {
      this.edit=null;
      this.render();
      return;
    }
    const state=h.states[entity_id], x=state?.attributes?.csergy;
    const edit=this.edit={index,device_id,entity_id};
    this.results.delete(device_id);
    if (!h.user?.is_admin || !x?.enabled || !x.paired || !x.settings || number(state,"mode")==null || h.connected===false) {
      this.render();
      return;
    }
    edit.loading=true;
    this.reading=true;
    this.render();
    try {
      const reply=await h.callWS({type:"csergy/control",device_id,entity_id,action:-2,index});
      const item=reply.setting;
      if (item?.index===index && item.address===SETTINGS[index][0]) edit.item=item;
    } catch { /* A failed read leaves the editor locked. */ }
    finally {
      edit.loading=false;
      this.reading=false;
      this.render();
    }
  }
  settingRows(x,ready,lang,t) {
    const e=this.edit;
    const editor=()=>{
      if (!x.settings) return t("完整参数需要面板固件 0.6.83 或更高版本。","Requires panel firmware 0.6.83 or newer.");
      if (!this._hass.user?.is_admin) return t("仅管理员可读取和修改参数。","Administrator access required.");
      if (!x.enabled || !x.paired) return t("请先在控制授权中完成配对。","Pair the panel under Control access first.");
      if (e.loading) return t("正在读取设备…","Reading device…");
      const item=e.item;
      const reload=`<button class="reread" data-refresh="${e.index}" ${!ready?"disabled":""}>${t("重新读取","Reload")}</button>`;
      if (!item) return t("读取失败，请检查连接和配对。","Read failed. Check connection and pairing.")+`<div class="actions">${reload}</div>`;
      const fmt=v=>settingText(item,v,lang);
      const values=item.options;
      const timed=SETTINGS[item.index][4]==="min" && values.length>60;
      const numbers=timed ? values.filter(v=>v<=900) : [];
      const choices=timed ? values.filter(v=>v>900) : values;
      const target=timed ? `<input class="minutes" type="number" inputmode="numeric" min="${numbers[0]}" max="${numbers.at(-1)}" step="${numbers[1]-numbers[0]}" aria-label="${t("分钟","Minutes")}" placeholder="${numbers[0]}–${numbers.at(-1)} ${t("分钟","min")}" value="${numbers.includes(e.next)?e.next:""}" ${!ready?"disabled":""}>` : "";
      const valid=values.includes(e.next) && !(item.observed && e.next===item.value);
      const list=choices.length?`<select class="newValue ${timed?"timeMode":""}" aria-label="${t("目标值","New value")}" ${!ready?"disabled":""}>
          <option value="">${timed?t("按分钟","Minutes"):t("选择新值","Select value")}</option>${choices.map(v=>`<option value="${v}" ${v===e.next?"selected":""} ${item.observed && item.value===v?"disabled":""}>${fmt(v)}</option>`).join("")}</select>`:"";
      const label=item.value==null?t("当前值","Current value"):item.observed?t("设备回读","Device reading"):t("参考值","Reference");
      const warning=item.observed || item.access?"":t("此项暂无独立回读，请在设备上核实。","No independent readback. Verify on the device.");
      return `<div class="row"><span>${label}</span><b>${fmt(item.value)}</b></div>
        ${warning?`<p>${warning}</p>`:""}
        ${!values.length?`<p>${(REASONS[item.access] || REASONS[0])[lang]}</p>`:""}
        <div class="actions">${values.length?`${target}${list}
          <button data-action="22" ${!ready || !valid?"disabled":""}>${t("应用","Apply")}</button>`:""}${reload}</div>`;
    };
    return SETTINGS.map(([a,g,...labels],i)=>{
      if (g!==this.group) return "";
      const open=e?.index===i;
      return `<button class="setting" data-index="${i}" aria-expanded="${open}" ${this.pending||this.reading?"disabled":""}>
        <span>${labels[lang]}</span><small>${a.toString(16).toUpperCase()}</small></button>
        ${open?`<div class="editor" aria-live="polite">${editor()}</div>`:""}`;
    }).join("");
  }
  async send(button) {
    const h = this._hass, device_id = this.selected, entity_id = this.current?.mode;
    if (button.disabled || this.pending || this.reading || !h.user?.is_admin || !entity_id || h.connected === false) return;
    const zh = h.language?.startsWith("zh");
    const choice = button.dataset.action === "charge" ? this.shadowRoot.querySelector(".amps") : null;
    const action = Number(choice ? choice.value : button.dataset.action);
    const msg = {type:"csergy/control", device_id, entity_id, action};
    if (action === -1) {
      const input = this.shadowRoot.querySelector('input[type="password"]');
      msg.pin = input.value.trim();
      input.value = "";
      if (!/^[0-9]{6}$/.test(msg.pin)) {
        this.results.set(device_id,"pin_format");
        this.render();
        return;
      }
    } else {
      let label = choice ? (zh ? "最大总充电电流 " : "Max total charge current ") + choice.selectedOptions[0].text : button.textContent;
      if (action===22) {
        const e=this.edit, item=e?.item, lang=zh?0:1;
        if (!item || e.device_id!==device_id || e.entity_id!==entity_id || !item.options.includes(e.next)) return;
        Object.assign(msg,{index:item.index,context:item.context,address:item.address,original:item.value??65535,value:e.next});
        label=SETTINGS[item.index][2+lang]+" · "+settingText(item,item.value,lang)+" → "+settingText(item,e.next,lang);
      }
      const target = h.devices[device_id];
      const warning = action === 22 ? (zh?"参数变更可能影响供电和电池保护，请核对现场条件。":"This may affect supply and battery protection. Check the installation.") : action === 1 ? (zh ? "关机可能中断负载供电。":"Powering off may interrupt connected loads.") : "";
      if (!window.confirm([target.name_by_user, target.name, (zh ? "确认执行 " : "Confirm ") + label + "?",warning].filter(Boolean).join("\n"))) return;
    }
    this.edit=null;
    this.pending = device_id;
    this.results.delete(device_id);
    this.render();
    try {
      const reply = await h.callWS(msg);
      this.results.set(device_id,reply.status);
    } catch (err) {
      this.results.set(device_id,err?.code === "busy" ? "busy" : action === -1 ? "pair_failed" : "uncertain");
    } finally {
      this.pending = null;
      this.render();
    }
  }
  fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, {detail, bubbles:true, composed:true}));
  }
  set narrow(value) { this.toggleAttribute("narrow", Boolean(value)); }
  set route(route) {
    if (route?.path !== this._route) {
      this._route = route?.path;
      this.edit=null;
      this.selected = null;
      this.render();
    }
  }
  set hass(hass) {
    this.toggleAttribute("light", hass.themes?.darkMode === false);
    if (this._hass?.entities !== hass.entities || this._hass?.devices !== hass.devices || !this.groups) {
      this.groups = new Map();
      for (const [id, entity] of Object.entries(hass.entities || {})) {
        if (entity.platform !== "csergy" || !entity.device_id || !Object.hasOwn(FIELDS, entity.translation_key)) continue;
        const key = entity.device_id;
        if (!this.groups.has(key)) this.groups.set(key, {});
        this.groups.get(key)[entity.translation_key] = id;
      }
    } else if (this._hass.user?.is_admin === hass.user?.is_admin && this._hass.language === hass.language && this._hass.connected === hass.connected &&
               this.current && Object.values(this.current).every(id => this._hass.states[id] === hass.states[id])) {
      this._hass = hass;
      return;
    }
    this._hass = hass;
    this.render();
  }
  disconnectedCallback() {
    clearInterval(this.pinTimer);
    const input=this.shadowRoot.querySelector('input[type="password"]');
    if (input) input.value="";
  }
  connectedCallback() { if (this._hass) this.render(); }
  render() {
    clearInterval(this.pinTimer);
    const h = this._hass;
    if (!h) return;
    const lang = h.language?.startsWith("zh") ? 0 : 1;
    const t = (zh,en) => lang ? en : zh;
    const devices = [...this.groups.keys()].filter(key =>
      Object.values(this.groups.get(key)).some(id => h.states[id]));
    const requested = this._route?.split("/").filter(part => part && part !== "csergy").pop();
    const target = devices.find(key => {
      const device = h.devices?.[key];
      return requested && device && (device.config_entry_id === requested || device.config_entries?.includes(requested)
        || device.configuration_url === "homeassistant://csergy/" + requested);
    });
    const key = this.selected || (requested ? target : devices[0]);
    if (key && devices.includes(key)) this.selected = key;
    this.current = this.groups.get(key);
    if (this.edit && (this.edit.device_id!==key || this.edit.entity_id!==this.current?.mode)) this.edit=null;
    const root = this.shadowRoot;
    // Preserve an in-progress pairing entry across normal 30-second refreshes only.
    const oldInput = root.querySelector('input[type="password"]');
    const draft = this.displayed === key && oldInput ? oldInput.value : "";
    this.displayed = key;
    root.innerHTML = `<style>${style}</style><main><header><div class="identity">
      <button class="menu" aria-label="${t("菜单","Menu")}">☰</button>
      <img class="logo night" alt="" src="/csergy-static/brand.png"><img class="logo day" alt="" src="/csergy-static/brand-light.png">
      <h1>CSERGY ${t("逆变器","Inverter")}</h1></div><div class="top"></div></header><div id="body"></div></main>`;
    const top = root.querySelector(".top");
    const body = root.querySelector("#body");
    if (devices.length) {
      const choices = document.createElement("select");
      choices.setAttribute("aria-label", t("切换逆变器","Select inverter"));
      if (!devices.includes(key)) choices.add(new Option(t("选择设备","Select device"),""));
      for (const id of devices) {
        const d = h.devices?.[id];
        // Keep the full identifying suffix visible even on narrow phones.
        const name = d?.name_by_user || d?.name?.replace(/^CSERGY ([0-9A-F]{6})$/, "# $1") || id.slice(-6);
        choices.add(new Option(name, id, false, id === key));
      }
      if (devices.length === 1 && key === devices[0]) {
        const single = document.createElement("span");
        single.className = "single";
        single.textContent = choices.options[0].text;
        single.title = single.textContent;
        top.append(single);
      } else top.append(choices);
    }
    if (!devices.includes(key)) {
      this.current = null;
      body.className = "empty";
      body.textContent = t("暂无可用的逆变器数据，请检查设备连接或选择其他设备。","No readings available. Check the connection or select another inverter.");
      return;
    }
    const ids = this.current;
    const value = k => h.connected === false ? null : number(h.states[ids[k]], k);
    const fmt = (v,n=0) => v == null ? "—" : v.toLocaleString(lang ? "en-US" : "zh-CN",
      {maximumFractionDigits:n, useGrouping:false});
    const nav = document.createElement("nav");
    nav.innerHTML = [t("能量流","Power flow"),t("BMS 监测","BMS"),t("逆变器设置","Settings")]
      .map((label,i)=>`<button data-tab="${i}" aria-pressed="${this.view===i}">${label}</button>`).join("");
    body.before(nav);
    if (this.view) {
      const state = h.states[ids.mode];
      const x = h.connected !== false && state?.state !== "unavailable" && state?.attributes?.csergy;
      if (!x) {
        this.edit=null;
        body.innerHTML = `<section class="empty">${t("暂无扩展数据。请检查连接，并确认面板固件支持 BMS 和控制（0.6.82 起）。","No extended data. Check the connection and panel firmware (0.6.82 or later).")}</section>`;
        return;
      }
      const unit = (v,u,n=1) => Number.isFinite(v) ? fmt(v,n) + " " + u : "—";
      const row = (label,v,icon) => `<div class="row"><span class="label">${icon?svg(icon):""}${label}</span><b>${v}</b></div>`;
      body.className = "duo";
      if (this.view === 1) {
        const proto = ["BBJ","CSERGY","JBD A14","Pylon"].includes(x.protocol) ? x.protocol : "BMS";
        const cells = (x.cells || []).slice(0,32);
        while (cells.length && cells.at(-1) == null) cells.pop();
        const valid = cells.filter(Number.isFinite);
        const min = Math.min(...valid), max = Math.max(...valid);
        const alarm = v => !Number.isInteger(v) ? "—" : v === 0 ? t("正常","Clear") : `<span class="fault">0x${v.toString(16).toUpperCase().padStart(4,"0")}</span>`;
        const metric = (label,v,u,bar=false) => `<div class="metric"><small>${label}</small><b>${unit(v,u,2)}</b>
          ${bar && Number.isFinite(v) ? `<div class="meter"><div style="width:${Math.max(0,Math.min(v,100))}%"></div></div>` : ""}</div>`;
        body.innerHTML = `<section><div class="head" style="padding:0"><h2>${svg("battery")}${t("电池组","Battery pack")} · ${proto}</h2>
          <span class="status ${x.online?"":"dim"}">${x.online?t("在线","Online"):t("未连接","Offline")}</span></div>
          ${x.online ? `<div class="metrics">${metric(t("剩余电量 SOC","Charge · SOC"),x.soc,"%",true)}
            ${metric(t("健康度 SOH","Health · SOH"),x.soh,"%",true)}${metric(t("总电压","Voltage"),x.voltage,"V")}
            ${metric(t("电流","Current"),x.current,"A")}</div><div class="group">
            ${row(t("循环次数","Cycles"),fmt(x.cycles))}${row(t("允许充电电流","Charge limit"),unit(x.limit,"A"))}
            ${row(t("最高温度","Highest temperature"),unit(x.high,"°C"))}${row(t("最低温度","Lowest temperature"),unit(x.low,"°C"))}</div>
            <div class="group">${row(t("告警","Warnings"),alarm(x.warnings))}${row(t("保护","Protection"),alarm(x.protection))}</div>` :
            `<p>${t("未收到有效的电池组数据，请检查面板与 BMS 的连接。","No fresh battery data. Check the panel’s BMS connection.")}</p>`}
          <p>${t("电流为正时放电，为负时充电。","Monitoring only. Positive current is discharge, negative is charge.")}</p></section>
          <section><div class="head" style="padding:0"><h2>${t("单体电压","Cell voltage")} <small>mV</small></h2>
          <span class="good">${t("压差","Spread")} ${unit(valid.length>1 ? max-min : null,"mV")}</span></div>
          ${valid.length ? `<div class="graph"><div class="scale"><small>${max+2}</small><small>${min-2}</small></div><div class="plot" aria-hidden="true">${cells.map((v,i)=>{
            // Scale to the displayed voltage range, keeping equal cells equal.
            const height = v == null ? 0 : (v-min+2)/(max-min+4)*100;
            const color = v === max && max !== min ? "var(--pv)" : v === min && max !== min ? "var(--grid)" : "var(--mint)";
            return `<div class="bar" style="color:${color}"><i style="height:${height}%"></i>${cells.length<=16 || !(i%4) ? `<small>${i+1}</small>` : ""}</div>`;
          }).join("")}</div></div><div class="summary"><span class="gridLow">${t("最低","Min")} ${min} mV</span><span class="warn">${t("最高","Max")} ${max} mV</span></div>
          <div class="cells">${cells.map((v,i)=>{
            const high = v === max && max !== min, low = v === min && max !== min;
            return `<div class="${high?"extreme warn":low?"extreme gridLow":""}"><small>${String(i+1).padStart(2,"0")}</small><b>${fmt(v)}</b></div>`;
          }).join("")}</div>` :
            `<p>${t("暂无单体电压数据","Cell readings unavailable")}</p>`}</section>`;
        return;
      }
      const admin = h.user?.is_admin, ready = admin && x.enabled && x.paired && !this.pending && !this.reading && value("mode") != null;
      if (this.edit?.item && (!admin || !x.enabled || !x.paired || !x.settings || value("mode")==null)) this.edit=null;
      if (x.paired && x.enabled && admin) body.classList.add("paired");
      const can = a => ready && Boolean(x.allowed & (1 << a));
      const modes = [t("市电优先","Grid first"), x.is_3ku ? t("光伏优先","Solar first") : t("光伏 → 市电 → 电池","Solar → Grid → Battery"),t("光伏 → 电池 → 市电","Solar → Battery → Grid")];
      const btn = (a,label,chosen=false) => `<button data-action="${a}" class="${chosen?"chosen":a===1?"stop":""}" ${!can(a)||chosen?"disabled":""}>${label}</button>`;
      const currents = Array.from({length:17},(_,i)=>i+5).filter(a=>x.allowed & (1<<a));
      let result = this.pending === key ? "pending" : this.results.get(key);
      if ((result==="paired" && !x.paired) || (result==="pin_locked" && !x.lock_seconds)) result=null;
      const pairResult = ["paired","pin_format","pin_wrong","pin_locked","pair_busy","pair_failed","upgrade_required"].includes(result);
      const labels = {
        changed:t("设备状态或可选值已变化，操作未下发。请重新读取。","State or allowed values changed. Nothing sent. Read again."),
        pending:t("正在等待设备响应，请勿重复操作。","Waiting for the device. Do not repeat."),
        paired:t("设备 PIN 验证成功，已授权控制。","Device PIN verified. Control authorized."),
        pin_format:t("请输入 6 位数字设备 PIN，保留开头的 0。","Enter all 6 PIN digits, including leading zeros."),
        pin_wrong:t("设备 PIN 不正确，请核对后重试。","Incorrect device PIN. Check and try again."),
        pin_locked:t("连续输错 5 次，配对已暂时锁定。","Pairing temporarily locked after 5 incorrect attempts."),
        pair_busy:t("面板正在配对，请稍后再试。","Pairing busy. Try again shortly."),
        upgrade_required:t("请先更新面板固件至 0.6.88 或更高版本。","Update panel firmware to 0.6.88 or later."),
        pair_failed:t("配对未确认，请检查面板连接后重试。","Pairing not confirmed. Check the panel connection and try again."),
        rejected:t("设备未允许此操作。","Operation not permitted."), busy:t("有操作正在执行。","Command in progress."),
        confirmed:t("设备回读已确认。","Verified by device readback."), accepted:t("协议已应答，未独立回读。请在设备上核实。","Acknowledged only. Check the device for actual state."),
        mismatch:t("回读未确认目标值，请检查设备。","Readback did not confirm the target. Check the device."),
        uncertain:t("结果未知，请先核实设备状态。系统不会自动重发。","Outcome unknown. Check the device before trying again. No automatic retry.")
      };
      const groupOptions=GROUPS.map((names,i)=>{
        const count=SETTINGS.filter(s=>s[1]===i).length;
        return {title:names[lang],count:count||""};
      });
      const groupButtons=groupOptions.map(({title,count},i)=>`<button data-group="${i}" aria-pressed="${i===this.group}">${title}<small>${count}</small></button>`).join("");
      const picker=`<label class="picker"><select aria-label="${t("设置分组","Settings category")}">${groupOptions.map(({title,count},i)=>`<option value="${i}" ${this.group===i?"selected":""}>${title} ${count}</option>`).join("")}</select><small>${t("共 54 项","54 settings")}</small></label>`;
      const linkNote=this.group===5 ? `<p class="note">${t("这里设置逆变器与电池的通信方式。BMS 只读。","These settings affect the inverter’s battery link. The BMS is read only.")}</p>`:"";
      body.innerHTML = `<section>
        <div class="head catalog-title"><h2>${t("逆变器设置","Inverter settings")}</h2><small>${t("共 54 项","54 settings")}</small></div>
        <div class="catalog">${groupButtons}</div>
        <div class="auth"><h2>${svg("lock")}${t("控制授权","Control access")}</h2>
        <p>${!admin?t("仅 HA 管理员可以配对和操作。","Only HA admins can pair or control.") :
          x.paired && x.enabled?t("已授权。可在面板 Home Assistant 页面按下键并确认撤销。","Authorized. Press Down and confirm on the panel to revoke access.") :
          !x.pin_supported?labels.upgrade_required :
          t("当前只读。输入设备的 6 位 PIN 即可授权控制。","Read only. Enter the 6-digit device PIN to authorize control.")}</p>
        ${admin && x.pin_supported ? `<details ${!x.paired || !x.enabled || draft?"open":""}><summary>${x.paired && x.enabled?t("重新授权","Pair again"):t("使用设备 PIN","Use device PIN")}</summary>
          <div class="actions"><input type="password" aria-label="${t("设备 PIN","Device PIN")}" inputmode="numeric" pattern="[0-9]{6}" autocomplete="off" spellcheck="false" placeholder="${t("6 位设备 PIN","6-digit device PIN")}" maxlength="6">
          <button data-action="-1" ${this.pending?"disabled":""}>${t("验证并授权","Authorize")}</button></div>
          <p class="lock-wait"></p></details>` : ""}
        ${pairResult && admin && !x.lock_seconds ? `<div role="status" class="result ${result==="paired"?"good":"warn"}">${labels[result]}</div>` : ""}
        <div class="group">${row(t("BMS 允许充电","BMS charge limit"),unit(x.limit,"A"))}
        ${row(t("电池管理系统","Battery management"),t("只读","Read only"))}</div>
        <p>${t("可选电流取决于机型和 BMS 充电上限。","Available charge settings depend on model and BMS limits. Missing data, protection or a busy device may block controls.")}</p></div></section>
        <section class="options">${picker}${result && !pairResult ? `<div role="status" class="result ${["confirmed","paired"].includes(result)?"good":"warn"}">${labels[result] || labels.uncertain}</div>` : ""}
          <h2>${GROUPS[this.group][lang]}</h2>${linkNote}
          ${this.group ? this.settingRows(x,ready,lang,t) : `<div class="ctrl">${row(t("交流输出","AC output"),x.power===1?t("已开启","On"):x.power===0?t("已关闭","Off"):"—","power")}
          <div class="actions">${btn(0,t("开机","Power on"),x.power===1)}${btn(1,t("关机","Power off"),x.power===0)}</div></div>
          <div class="ctrl">${row(t("工作模式","Output priority"),x.priority===3?"MKS":modes[x.priority] || "—","mode")}
          <div class="actions modes">${modes.map((m,i)=>btn(i+2,m,x.priority===i)).join("")}</div></div>
          <div class="ctrl">${row(t("最大总充电电流","Max total charge current"),unit(x.charge,"A"),"battery")}
          <div class="actions"><select class="amps" aria-label="${t("充电电流","Charge current")}" ${!ready || !currents.length?"disabled":""}>
            <option value="">${t("请选择档位","Select current")}</option>${currents.map(a=>`<option value="${a}">${a===5?2:(a-5)*10} A</option>`).join("")}</select>
          <button data-action="charge" disabled>${t("应用电流","Apply current")}</button></div>
          ${x.charge==null?`<p>${t("暂无独立设定值回读。","No independent setpoint readback.")}</p>`:""}</div>`}</section>`;
      const input = root.querySelector('input[type="password"]');
      if (input) input.onkeydown = e => {
        if (e.key==="Enter" && !e.isComposing) root.querySelector('[data-action="-1"]').click();
      };
      if (input && draft && !x.lock_seconds) { input.value = draft; input.focus(); }
      if (input && x.lock_seconds) {
        const until = Date.parse(state.last_updated || state.last_changed) + 1000 * x.lock_seconds;
        const tick = () => {
          const left = Math.max(0,Math.ceil((until-Date.now())/1000)) || 0;
          input.disabled = Boolean(left);
          root.querySelector('[data-action="-1"]').disabled = Boolean(left || this.pending);
          root.querySelector(".lock-wait").textContent = left ?
            t("配对已锁定，剩余 ","Pairing locked for ") + Math.floor(left/60) + ":" + String(left%60).padStart(2,"0") : "";
          if (!left) {
            clearInterval(this.pinTimer);
            if (this.results.get(key)==="pin_locked") this.results.delete(key);
          }
        };
        this.pinTimer = setInterval(tick,1000);
        tick();
      }
      const select = root.querySelector(".amps");
      if (select) select.onchange = () => { root.querySelector('[data-action="charge"]').disabled = !select.value || !can(Number(select.value)); };
      return;
    }
    const reading = k => fmt(value(k), FIELDS[k][3]) + (value(k) == null ? "" : " " + FIELDS[k][2]);
    const mode = MODES[lang][value("mode")] ?? t("状态未知","Unknown");
    const pv = value("pv_power"), grid = value("grid_power"), load = value("load_power");
    const amps = value("battery_current"), soc = value("battery_soc");
    const battery = value("battery_power");
    const valid = Object.keys(FIELDS).filter(k => !k.endsWith("_energy") && k !== "battery_power" && value(k) != null).length;
    const state = h.connected === false ? t("连接中断","Disconnected") : valid === 0 ? t("无数据","No data") : valid < 10 ? t("部分数据缺失","Partial data") : t("在线","Online");
    const dir = (v,positive,negative) => v == null ? "—" : v > 0 ? positive : v < 0 ? negative : t("空闲","Idle");
    const gridLabel = dir(grid, t("取电","Import"), t("送电","Export"));
    const batLabel = dir(amps, t("放电","Discharging"), t("充电","Charging"));
    const watts = v => v == null ? "—" : Math.abs(v) < 1000
      ? fmt(Math.abs(v)) + "<small>W</small>" : (Math.abs(v)/1000).toFixed(1) + "<small>kW</small>";
    // A solid rim identifies a live channel. No invented rated-power denominator.
    const node = (type,k,title,amount,active,first,second) => {
      const left = type === "grid" || type === "pv", upper = type === "grid" || type === "load";
      return `<button class="node ${type} ${active ? "" : "idle"}" data-key="${k}" ${ids[k] ? "" : "disabled"}>
        <span class="disc"><svg class="arc" viewBox="0 0 100 100" aria-hidden="true"><path d="M3 50a47 47 0 0 1 94 0" fill="none" stroke="currentColor" stroke-width="6"/></svg>
          <span class="symbol">${svg(type)}</span><strong>${amount}</strong></span><span class="caption">${title}</span>
        </button><div class="wire-label" style="left:${left?35:65}%;top:${upper?22:78}%"><span>${first}</span><span>${second}</span></div>`;
    };
    const group = (type,title,keys) => `<div class="group">
      <h3>${svg(type)}${title}</h3>${keys.filter(k => !k.endsWith("_energy") || value(k) != null).map(k =>
        `<button class="row" data-key="${k}" ${ids[k] ? "" : "disabled"}><span>${FIELDS[k][lang]}</span>
        <b>${k === "mode" ? mode : reading(k)}</b></button>` +
        (k === "battery_soc" && soc != null ? `<div class="meter"><div style="width:${Math.min(100,Math.max(0,soc))}%"></div></div>` : "")).join("")}</div>`;
    body.className = "panel";
    body.innerHTML = `<section class="flow">
      <div class="head"><h2>${t("实时功率","Live power")}</h2><span class="status ${!valid ? 'dim' : valid < 10 ? 'warn' : ''}">${state}</span></div>
      <div class="map">
        <svg class="contours" viewBox="0 0 600 440" preserveAspectRatio="none" aria-hidden="true">
          ${Array.from({length:15},(_,i)=>`<path d="M-10 ${176+i*7} C105 ${188+i*8} 120 ${301-i*3} 233 ${218+i*4} S413 ${143+i*5} 478 ${184+i*6} S571 ${243+i*3} 610 ${196+i*6}"/>`).join("")}
        </svg>
        <svg class="lines" viewBox="0 0 600 440" preserveAspectRatio="none" aria-hidden="true">
          ${path("M149 96.8H278V199",grid)}
          ${path("M451 96.8H322V199",load == null ? null : -load)}
          ${path("M149 343.2H278V244",pv)}
          ${path("M451 343.2H322V244",battery)}
        </svg>
        ${node("grid","grid_power",t("电网","Grid"),watts(grid),grid,reading("grid_voltage"),gridLabel)}
        ${node("load","load_power",t("负载","Load"),watts(load),load,reading("output_voltage"),load==null?"—":load?t("用电中","Active"):t("空闲","Idle"))}
        ${node("pv","pv_power",t("光伏","Solar"),watts(pv),pv,pv==null?"—":pv>0?t("发电中","Generating"):t("未发电","Idle"),reading("pv_power"))}
        ${node("battery","battery_soc",t("电池","Battery")+" · "+batLabel,soc==null?"—":fmt(soc)+"<small>%</small>",amps,reading("battery_current"),reading("battery_voltage"))}
        <button class="core" data-key="mode"><img alt="CSERGY" src="${PRODUCT}"><span class="${value("mode")===7?"fault":""}">${mode}</span></button>
      </div>
      <div class="summary"><span>${t("电池功率","Battery power")} ${battery==null?"—":fmt(Math.abs(battery))+" W"}</span><span>${t("每 30 秒刷新","Updates every 30 s")}</span></div>
    </section><section class="details"><h2>${t("运行数据","Live readings")}</h2>
      <button class="row operating" data-key="mode"><span>${FIELDS.mode[lang]}</span><b>${mode}</b></button>
      ${group("grid",t("电网","Grid"),["grid_power","grid_voltage","grid_frequency","grid_import_energy","grid_export_energy"])}
      ${group("pv",t("光伏","Solar"),["pv_power","pv_energy"])}
      ${group("battery",t("电池","Battery"),["battery_soc","battery_voltage","battery_current","battery_charge_energy","battery_discharge_energy"])}
      ${group("load",t("负载","Load"),["load_power","output_voltage","load_energy"])}
    </section>`;
  }
}
if (!customElements.get("csergy-inverter")) customElements.define("csergy-inverter", CsergyInverter);
