// 鱼册 · 物种级运动模态与水层精细覆盖（供 swim-engine.js 读取）
(function (root) {
  "use strict";
  const OVERRIDES = {
  "lianyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "yongyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "ganyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "ganyu2": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "qiaozui": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "hongqiyuanbo": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "qingshaohongbo": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "mengguhongbo": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "cantiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "makou": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "kuanqilie": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "douyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "queshan": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "taihuyinyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "baibang": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "baishuili": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "jiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "liyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "qingyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "nianyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "nanfangdakou": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "huzinian": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "bandianchawei": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "huangsang": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "changwenwei": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "guiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "banghua": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "sheju": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "huagu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "chungu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "shatangli": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "tangli": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "lingyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "yinxu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "xilinxiehe": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "yuanwenxu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "niqiu": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.82,
    "maxYFrac": 0.91,
    "baseSpeed": 28
  },
  "huangshan": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.82,
    "maxYFrac": 0.91,
    "baseSpeed": 28
  },
  "baijiayu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "hualing": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "huangweimixu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "yanli": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "qingdaofu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "ribenmanli": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.82,
    "maxYFrac": 0.91,
    "baseSpeed": 28
  },
  "changzuiyuan": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "zhuyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "wuchangli": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "xiehegu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "shiyouyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "qingshiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "hongweishao": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.82,
    "maxYFrac": 0.91,
    "baseSpeed": 28
  },
  "huanghecarp": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "xingguoli": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "gaobeiji": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "pengzeji": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "xueliyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "heisang": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "cusun": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "qingxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "luoshizhaoxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "heikexia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "aoxiadanshui": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "taihubai": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "huaxixie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "tianluo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "shiluo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "fushouluo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "hebang": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "beijiaobang": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "hexian": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "zhonghuabie": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 18
  },
  "caogui": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "bottom"
  },
  "baxigui": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "bottom"
  },
  "niuwa": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "bottom"
  },
  "qingwa": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "bottom"
  },
  "shuizhi": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom",
    "baseSpeed": 14,
    "minYFrac": 0.865,
    "maxYFrac": 0.905,
    "waveAmp": 3.4,
    "isBottomLocked": false,
    "burstMult": 1.25
  },
  "chanchu": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 18
  },
  "rongyuan": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom",
    "baseSpeed": 12,
    "minYFrac": 0.865,
    "maxYFrac": 0.905,
    "waveAmp": 3.4,
    "burstMult": 1.25
  },
  "luyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "ziyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "suoyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "fengji": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "daoji": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "banji": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "longtouyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "daiyu": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "mid",
    "preferredPitch": -0.7
  },
  "dahuangyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "xiaohuangyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "meitongyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "jiaoguyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "baiguyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "huangguyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "mianyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "changyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "yanweichang": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "bayu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "kangshimajiao": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "taiyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "lanyuanshen": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "zhujiayu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "shiban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "zhendiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "heidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "huangqidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "pingdiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "erchangjidi": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "hujiaodiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "shilu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "jinxianyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "liuxianyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "meiguohongyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "juncaoyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "leiyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "shadingyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "tiyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "lvqimamiantun": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "hetun": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "ankang": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "bottom"
  },
  "bimu": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "yaping": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "gaoyandie": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "duobaoyu": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "banhuasheta": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "haiman": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom"
  },
  "tantuyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.8,
    "maxYFrac": 0.91,
    "baseSpeed": 20,
    "burstMult": 1.75
  },
  "wuyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "hainian": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "jinmulu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "jingu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "yinguyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "shimuyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "dalinsuo": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "jitoumeitong": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "banweixiahu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom",
    "minYFrac": 0.84,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "heitou": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "shigougong": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "dalongliuxian": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "dongxingban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "laohuban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "qingban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "longdanban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "daimaoban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "hongdidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "zihongdidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "baixingdidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "heibandidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "nimeng": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "gaotishi": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "wutiaoshi": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "huangtiaoshi": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "niugangshen": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "qiqiu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "jianyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "qiudaoyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "feiyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "hailang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "sandaoyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "lanyingzui": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "lvyingzui": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "paodanyu": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "haiji": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "yingyudiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "kongyao": {
    "locomotion": "RAY_FLAP",
    "waterLayer": "bottom"
  },
  "chihong": {
    "locomotion": "RAY_FLAP",
    "waterLayer": "bottom"
  },
  "sishishen": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "yanjingyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "huangqimamian": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "shazuan": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "goumuyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "yongyu2": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "hongniangyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "cichang": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "jiyu2": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "heimao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "baimao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "hezhenyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top",
    "minYFrac": 0.14,
    "maxYFrac": 0.34,
    "baseSpeed": 88,
    "burstMult": 2.1
  },
  "choudu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "hongmudayan": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "wuchang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "jinchang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "zhonghuamajiao": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "longzhanyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "shibang": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "hongweidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "duanzuidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "xiaokouheilu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "bandianheilu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "tiaowenlu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "kongquelu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "shexianggouyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "huwengouyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "wolaiyanlu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "minYFrac": 0.55,
    "maxYFrac": 0.75,
    "baseSpeed": 38
  },
  "meiguohuanglu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "bailu_us": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "heimeilu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "hongertaiyang": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "lansaitaiyang": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "daxiyanggui": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "diwanggui": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "honggui": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "fengui": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "hezun": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "xizun": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "huhongdiangui": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "beijihuiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "ouzhouhelu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "ouzhousuolu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "ouzhoujingli": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "dinggui": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "ouzhoujunian": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "hongweinian": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "huwenyazui": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "jugusheyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "huangjinhehu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "hongfushuihu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "xixueguiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "duoman": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "yanjingsheleilong": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "moruixue": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "aozhoujianwenlu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "niluohejianwenlu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "feizhoujuhuyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "equeshan": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "paku": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "lannianyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "pingtounian": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "gehouzun": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "jinzun": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "ouzhoubian": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "ouzhoubaigui": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "youlinghuojian": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "lanqijinqiang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "huangqijinqiang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "dayanjinqiang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "changqijinqiang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "gouyajinqiang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "lanqiangyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "heiqiangyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "tiaowenqiangyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "taipingyangqiyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "jianyu2": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "ciba": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "daxiyangqing": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "dahailian": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "beisuoyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "bottom"
  },
  "xukechang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "lanqishen": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "huangqishen": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "hupoyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "heiguyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "bandianhaizun": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "jugaiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "yangtoudiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "daxiyangxue": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "heixianxue": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "alajiaxiaxue": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "taipingyangdabimu": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "ouzhoubimu": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "daxiyanghongdiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "huangweididiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "gubadidiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "yangtoulongtou": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "gongjiyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "daxiyanghailang": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "sanweiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "top"
  },
  "heihailu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "lvqingxue": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "hongshiban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "heishiban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "sheqing": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "fanxiyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "yueyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "jinyandiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "changweibindiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "heihoushiban": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "zhuzhenyu": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "top"
  },
  "lanyu_bf": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "ouzhouhailu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "yaxue": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "daxiyangbimu": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "aozhoudiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "hongganshen": {
    "locomotion": "FISH_FAST_CRUISE",
    "waterLayer": "mid"
  },
  "taipingyanghongxue": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "baowenyao": {
    "locomotion": "RAY_FLAP",
    "waterLayer": "bottom"
  },
  "ouzhoudie": {
    "locomotion": "FLATFISH_UNDULATE",
    "waterLayer": "bottom"
  },
  "youyu": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "ruansi": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "xiaoguan": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "jinwuzei": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "wuzhenwuzei": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "hubanwuzei": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "zhenshao": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "bottom"
  },
  "duanshao": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "bottom"
  },
  "changshao": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "bottom"
  },
  "erwuzei": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "lanhuanzhangyu": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "bottom"
  },
  "yinghuoyou": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "sanyousuozi": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "huaxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "sandianxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "qingxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "dazhaxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "mianbaoxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "diwangxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "xuexie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "zhenbaoxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "shitouxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "xuxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "jijuxie": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "zhaochao": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "pipixia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "fuguixia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "duixia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "nanmeibai": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "heihuxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "jiujiexia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "jiweixia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "beijitianxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "xiaolongxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "boshidunlongxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "aolong": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "qinglongxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "pipaxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom",
    "minYFrac": 0.83,
    "maxYFrac": 0.91,
    "baseSpeed": 22
  },
  "hongmoxia": {
    "locomotion": "SHRIMP_CRAWL_DART",
    "waterLayer": "bottom"
  },
  "baoyu": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "shenghao": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "xiayishanbei": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "zhikongshanbei": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "haiwanshanbei": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "huage": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "wenge": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "qingge": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "baige": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "maohan": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "xuehan": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "yicheng": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "dazhucheng": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "xiangbabang": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "ziyibei": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "feicuiyibei": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "riyuebei": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "niaoge": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "tianedan": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "haiguazi": {
    "locomotion": "BIVALVE_REST",
    "waterLayer": "bottom"
  },
  "maihongluo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "xiangluo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "hualuo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "maoyanluo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "laluo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "niluo": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "gouzhualuo": {
    "locomotion": "SESSILE_SWAY",
    "waterLayer": "bottom"
  },
  "mafenhaidan": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "zihaidan": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "guangjihaidan": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "fangcishen": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "meihuashen": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "haixing": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "lanhaiyan": {
    "locomotion": "OTTER_SURFACE",
    "minYFrac": 0.08,
    "maxYFrac": 0.2,
    "baseSpeed": 10,
    "burstMult": 1.2,
    "waveAmp": 0,
    "verticalWaveAmp": 0
  },
  "haizhe": {
    "locomotion": "JELLYFISH_PULSE",
    "waterLayer": "top"
  },
  "haiyueshuimu": {
    "locomotion": "JELLYFISH_PULSE",
    "waterLayer": "top"
  },
  "lvhaikui": {
    "locomotion": "SESSILE_SWAY",
    "waterLayer": "bottom"
  },
  "shacan": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "haichang": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "haiqiao": {
    "locomotion": "SESSILE_SWAY",
    "waterLayer": "bottom"
  },
  "haibinggan": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "shiziyu": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid",
    "minYFrac": 0.42,
    "maxYFrac": 0.8,
    "baseSpeed": 18,
    "burstMult": 1.4
  },
  "haima": {
    "locomotion": "SEAHORSE_UPRIGHT",
    "waterLayer": "mid"
  },
  "caohailong": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid",
    "minYFrac": 0.3,
    "maxYFrac": 0.72,
    "baseSpeed": 16,
    "burstMult": 1.35,
    "waveAmp": 0.06,
    "locomotionLabel": "水平漂游 · 背鳍微振"
  },
  "yehailong": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid",
    "minYFrac": 0.3,
    "maxYFrac": 0.72,
    "baseSpeed": 16,
    "burstMult": 1.35,
    "waveAmp": 0.06,
    "locomotionLabel": "水平漂游 · 背鳍微振"
  },
  "huangxiangtun": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "niujiaoxiangtun": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "citun": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "huayuanman": {
    "locomotion": "GARDEN_EEL",
    "waterLayer": "bottom"
  },
  "lvhaishan": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom"
  },
  "wucaiman": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom"
  },
  "qilinyu": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "bottom",
    "minYFrac": 0.72,
    "maxYFrac": 0.89,
    "baseSpeed": 16,
    "burstMult": 1.4
  },
  "zileida": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "qingjieyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "bijiashuopaodan": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "xiaochoupaodan": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "shimeiren": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "caomeiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "honghuoyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid"
  },
  "fancheyu": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "mid"
  },
  "huangdaiyu": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "mid"
  },
  "denglongyu": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "bottom"
  },
  "heiankang": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "bottom"
  },
  "kuanyanyu": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom"
  },
  "dawangwuzei": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "suanjiangyou": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid"
  },
  "xixuewuzei": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid",
    "minYFrac": 0.36,
    "maxYFrac": 0.76,
    "baseSpeed": 20,
    "burstMult": 1.45
  },
  "xiaofeixiang": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid",
    "minYFrac": 0.38,
    "maxYFrac": 0.76,
    "baseSpeed": 18,
    "burstMult": 1.35
  },
  "shuidiyu": {
    "locomotion": "RIGID_FIN_FISH",
    "waterLayer": "bottom"
  },
  "yingwuluo": {
    "locomotion": "CEPHALOPOD_JET",
    "waterLayer": "mid",
    "baseSpeed": 22,
    "burstMult": 1.4
  },
  "maoweiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "bottom"
  },
  "zhousaisha": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "mid",
    "baseSpeed": 26,
    "burstMult": 1.4,
    "waveFreq": 3.2
  },
  "dawangjuzuchong": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "gaojiaoxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "xuerenxie": {
    "locomotion": "CRAB_SIDEWAYS",
    "waterLayer": "bottom"
  },
  "juxingguanchong": {
    "locomotion": "SESSILE_SWAY",
    "waterLayer": "bottom"
  },
  "huangguanshuimu": {
    "locomotion": "JELLYFISH_PULSE",
    "waterLayer": "mid"
  },
  "sengmaoshuimu": {
    "locomotion": "JELLYFISH_PULSE",
    "waterLayer": "top",
    "minYFrac": 0.095,
    "maxYFrac": 0.175
  },
  "zhishuimu": {
    "locomotion": "JELLYFISH_PULSE",
    "waterLayer": "mid"
  },
  "haitianshi": {
    "locomotion": "JELLYFISH_PULSE",
    "waterLayer": "mid"
  },
  "yeyang": {
    "locomotion": "BENTHIC_CRAWL",
    "waterLayer": "bottom"
  },
  "lanjing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "zuotoujing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "moxiangjing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "hujing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "baijing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "dujiaojing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "huijing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "lujijing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "changxujing": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "kuanwenhaitun": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "zhonghuabaihaisun": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "feixuanhaitun": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "jiangtun": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "top"
  },
  "hainiu": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "mid"
  },
  "rugen": {
    "locomotion": "CETACEAN_FLUKE",
    "waterLayer": "mid"
  },
  "haixiang": {
    "locomotion": "PINNIPED_SWIM",
    "waterLayer": "top",
    "waveAmp": 0.62,
    "verticalWaveAmp": 0.1,
    "waveFreq": 3.2,
    "pectoralFreq": 2.4
  },
  "ganghaibao": {
    "locomotion": "PINNIPED_SWIM",
    "waterLayer": "top",
    "waveAmp": 0.68,
    "verticalWaveAmp": 0.1,
    "waveFreq": 3.5,
    "pectoralFreq": 2.6
  },
  "shuqinghaibao": {
    "locomotion": "PINNIPED_SWIM",
    "waterLayer": "top",
    "waveAmp": 0.7,
    "verticalWaveAmp": 0.1,
    "waveFreq": 3.6,
    "pectoralFreq": 2.6
  },
  "xianghaibao": {
    "locomotion": "PINNIPED_SWIM",
    "waterLayer": "top",
    "waveAmp": 0.58,
    "verticalWaveAmp": 0.12,
    "waveFreq": 3,
    "pectoralFreq": 2.2
  },
  "baohaibao": {
    "locomotion": "PINNIPED_SWIM",
    "waterLayer": "top",
    "waveAmp": 0.72,
    "verticalWaveAmp": 0.1,
    "waveFreq": 3.6,
    "pectoralFreq": 2.8
  },
  "jiazhouhaishi": {
    "locomotion": "PINNIPED_SWIM",
    "waterLayer": "top",
    "verticalWaveAmp": 0.12,
    "waveAmp": 0,
    "pectoralFreq": 2.8
  },
  "beihaishi": {
    "locomotion": "PINNIPED_SWIM",
    "waterLayer": "top",
    "verticalWaveAmp": 0.12,
    "waveAmp": 0,
    "pectoralFreq": 2.8
  },
  "haigou": {
    "locomotion": "PINNIPED_SWIM",
    "waterLayer": "top",
    "verticalWaveAmp": 0.12,
    "waveAmp": 0,
    "pectoralFreq": 2.8
  },
  "haita": {
    "locomotion": "OTTER_SURFACE",
    "waterLayer": "top",
    "minYFrac": 0.095,
    "maxYFrac": 0.165,
    "verticalWaveAmp": 0
  },
  "lvhaigui": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "mid"
  },
  "daimao": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "mid"
  },
  "lengpigui": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "mid"
  },
  "honghaigui": {
    "locomotion": "RIGID_PADDLE",
    "waterLayer": "mid"
  },
  "hailiexi": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "bottom"
  },
  "lanhuanhaishe": {
    "locomotion": "EEL_ANGUILIFORM",
    "waterLayer": "mid"
  },
  "gebulinsha": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "minYFrac": 0.42,
    "maxYFrac": 0.8,
    "baseSpeed": 28,
    "burstMult": 1.35,
    "waveFreq": 3
  },
  "jukousha": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "minYFrac": 0.38,
    "maxYFrac": 0.78,
    "baseSpeed": 26,
    "burstMult": 1.35,
    "waveFreq": 2.8
  },
  "tongyanyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "baseSpeed": 24,
    "burstMult": 1.35
  },
  "yinfuyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "baseSpeed": 24,
    "burstMult": 1.35
  },
  "jianyayu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "baseSpeed": 24,
    "burstMult": 1.35
  },
  "shenhaikuiyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "baseSpeed": 24,
    "burstMult": 1.35
  },
  "heijukouyu": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "baseSpeed": 24,
    "burstMult": 1.35
  },
  "dafandiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "turnRate": 3.6,
    "schoolAffinity": 0.15,
    "baseSpeed": 38
  },
  "touhongxiaochou": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "turnRate": 3.6,
    "schoolAffinity": 0.2,
    "baseSpeed": 36
  },
  "yinjiao": {
    "locomotion": "FISH_CARANGIFORM",
    "waterLayer": "mid",
    "baseSpeed": 28,
    "burstMult": 1.35,
    "waveFreq": 3
  }
};
  root.YUCE_LOCOMOTION_OVERRIDES = OVERRIDES;
  if (typeof module !== "undefined" && module.exports) module.exports = OVERRIDES;
})(typeof window !== "undefined" ? window : globalThis);
