/**
 * Copy for the Securities workbench, charts, quote table, data import dialogs,
 * live/official market controls, and Tonghuashun Voyager integration.
 */

export interface SecuritiesCopy {
  hubWorkbench: {
    marketAnalysisName: string;
    marketAnalysisDescription: string;
  };
  fileFollow: {
    pickerDescription: string;
    accessEnded: string;
    readFailed: string;
    pickerUnavailable: string;
    description: string;
    follow: string;
    cancel: string;
    stop: string;
  };
  importDialog: {
    importFailed: string;
    title: string;
    description: string;
    marketFiles: string;
    symbolLabel: string;
    tradingDate: string;
    volumeUnit: string;
    explicitOnly: string;
    shares: string;
    lots: string;
    importing: string;
    submit: string;
  };
  marketChart: {
    dailyTitle: string;
    intradayTitle: string;
    volume: string;
    noDailyData: string;
    noIntradayData: string;
    openShort: string;
    highShort: string;
    lowShort: string;
    closeShort: string;
    price: string;
    average: string;
    legendPrice: string;
    earlier: string;
    later: string;
    cursorAriaLabel: string;
  };
  marketQuoteList: {
    tableAriaLabel: string;
    instrument: string;
    last: string;
    change: string;
    officialDaily: string;
    bulletin: string;
    localFile: string;
    againstDailyClose: (date: string, priceStr: string) => string;
    noEarlierDailyClose: string;
    quoteNote: string;
  };
  desk: {
    saveError: string;
    noReadableData: string;
    importedStatus: string;
    assistantPrompt: string;
    assistantDisconnected: string;
    vsPrevDaily: string;
    vsPrevObs: string;
    title: string;
    importData: string;
    reviewWithEcho: string;
    storageError: string;
    instrumentsAria: string;
    allInstruments: string;
    watchlist: string;
    searchAria: string;
    searchPlaceholder: string;
    noMatch: string;
    emptyWatchlistHint: string;
    analysisAria: string;
    removeWatchlist: string;
    addWatchlist: string;
    sourceArchive: string;
    sourceOfficial: string;
    sourceLocal: string;
    open: string;
    high: string;
    low: string;
    close: string;
    price: string;
    volumeShares: string;
    observationTime: string;
    dailyTab: string;
    intradayTab: string;
    intradaySessionAria: string;
    period: string;
    source: string;
    asOf: string;
    observationsTab: string;
    strategyTab: string;
    time: string;
    emptyInterval: string;
    moreObservations: string;
    maCrossHeading: string;
    maCrossHint: string;
    maCrossAbove: string;
    maCrossBelow: string;
    noCrossovers: string;
    priceConditionHeading: string;
    priceConditionHint: string;
    directionAria: string;
    crossAbove: string;
    crossBelow: string;
    priceThreshold: string;
    priceThresholdPlaceholder: string;
    addCondition: string;
    crossingsCount: (count: number) => string;
    removeCondition: string;
  };
  marketKeyForm: {
    errors: Record<string, string>;
    sectionAria: string;
    closeClearKey: string;
    openKeyButton: string;
    getKeyLink: string;
    apiKeyLabel: string;
    exchangeLabel: string;
    shanghai: string;
    shenzhen: string;
    beijing: string;
    codeLabel: string;
    codePlaceholder: string;
    loading: string;
    submit: string;
  };
  officialMarketControls: {
    messages: Record<string, string>;
    sectionAria: string;
    connectButton: string;
    authorizeHint: string;
    connected: string;
    exchangeLabel: string;
    shanghai: string;
    shenzhen: string;
    beijing: string;
    codeLabel: string;
    codePlaceholder: string;
    loading: string;
    submit: string;
    authorizing: string;
    cancelDisconnect: string;
    disconnect: string;
    checking: string;
    disconnecting: string;
    recheck: string;
    dataDate: string;
  };
  voyagerPrivateApp: {
    exited: string;
    hostUnavailable: string;
    installing: string;
    checking: string;
    loading: string;
    sectionAria: string;
    retry: string;
    installButton: string;
  };
  voyagerTradingStatus: {
    checking: string;
    ready: string;
    stopped: string;
    authRequired: string;
    forbidden: string;
    notFound: string;
    unavailable: (error: string) => string;
    voyagerPrefix: string;
    liveDisconnected: string;
  };
}

const zhCNCopy: SecuritiesCopy = {
  hubWorkbench: {
    marketAnalysisName: "Echo 行情分析",
    marketAnalysisDescription: "网页工作台，查看证券图表和行情数据。",
  },
  fileFollow: {
    pickerDescription: "行情导出文件",
    accessEnded: "文件已移走或读取许可已结束。请重新选择行情文件。",
    readFailed: "读取或保存行情文件失败。",
    pickerUnavailable: "浏览器未能打开文件选择器。可使用「导入行情」。",
    description: "工作台打开期间，所选导出文件有修改时重新导入。",
    follow: "跟随行情文件",
    cancel: "取消选择",
    stop: "停止跟随",
  },
  importDialog: {
    importFailed: "导入失败",
    title: "导入行情文件",
    description:
      "选择 CSV、TSV 或 TXT 行情文件。日线需包含日期、开盘、最高、最低和收盘价，分时需包含交易日期、时间和价格。同一证券请使用一致的复权方式。文件数据保存在此浏览器的当前 Echo 账户下。",
    marketFiles: "行情文件",
    symbolLabel: "证券代码（文件未注明时填写）",
    tradingDate: "交易日期（文件只有时分时填写）",
    volumeUnit: "成交量单位（文件未注明时使用）",
    explicitOnly: "仅使用文件中明确的单位",
    shares: "股",
    lots: "手（每手 100 股）",
    importing: "正在导入…",
    submit: "导入并打开",
  },
  marketChart: {
    dailyTitle: "日K",
    intradayTitle: "分时",
    volume: "成交量",
    noDailyData: "暂无日K数据",
    noIntradayData: "暂无分时数据",
    openShort: "开",
    highShort: "高",
    lowShort: "低",
    closeShort: "收",
    price: "现价",
    average: "均价",
    legendPrice: "价格",
    earlier: "更早",
    later: "更新",
    cursorAriaLabel: "行情光标",
  },
  marketQuoteList: {
    tableAriaLabel: "证券行情列表",
    instrument: "证券",
    last: "最新价",
    change: "涨跌幅",
    officialDaily: "官方日线",
    bulletin: "历史月报",
    localFile: "本机导入",
    againstDailyClose: (date, priceStr) => `对比已载入日线 ${date} · ${priceStr}`,
    noEarlierDailyClose: "缺少前期日线收盘价",
    quoteNote: "涨跌幅对比上一条已载入日线收盘。",
  },
  desk: {
    saveError: "无法保存到本机，请检查浏览器存储空间。",
    noReadableData: "文件中没有可读取的行情。",
    importedStatus: "行情已导入",
    assistantPrompt:
      "请复盘当前证券视图，结合以下行情记录说明价格和成交量变化。注明数据日期、来源与样本限制。",
    assistantDisconnected: "无法连接 Echo 助手，请从工作台内打开此应用。",
    vsPrevDaily: "较前一条日线",
    vsPrevObs: "较前一笔",
    title: "证券工作台",
    importData: "导入行情",
    reviewWithEcho: "Echo 复盘",
    storageError: "无法读取当前账户的本机存储。",
    instrumentsAria: "证券列表",
    allInstruments: "全部证券",
    watchlist: "自选",
    searchAria: "搜索证券",
    searchPlaceholder: "代码 / 名称",
    noMatch: "没有匹配的证券",
    emptyWatchlistHint: "点击证券名称旁的星标，即可加入自选。",
    analysisAria: "行情分析",
    removeWatchlist: "移出自选",
    addWatchlist: "加入自选",
    sourceArchive: "历史月报",
    sourceOfficial: "同花顺官方行情",
    sourceLocal: "本机导入",
    open: "开盘",
    high: "最高",
    low: "最低",
    close: "收盘",
    price: "价格",
    volumeShares: "成交量（股）",
    observationTime: "数据时间",
    dailyTab: "日 K",
    intradayTab: "分时",
    intradaySessionAria: "分时交易日",
    period: "数据区间",
    source: "数据来源",
    asOf: "数据截至",
    observationsTab: "行情明细",
    strategyTab: "策略信号",
    time: "时间",
    emptyInterval: "当前周期没有记录。可导入对应的行情文件。",
    moreObservations: "查看更多记录",
    maCrossHeading: "日线均线交叉",
    maCrossHint: "使用已载入日线的收盘值计算 MA5 和 MA10，交叉信号标记在当日收盘。",
    maCrossAbove: "MA5 上穿 MA10",
    maCrossBelow: "MA5 下穿 MA10",
    noCrossovers: "当前日线样本中暂无交叉记录。",
    priceConditionHeading: "价格条件回放",
    priceConditionHint: "按当前图表的时间顺序检查穿越阈值的记录，导入新数据后重新计算。",
    directionAria: "穿越方向",
    crossAbove: "上穿",
    crossBelow: "下穿",
    priceThreshold: "价格阈值",
    priceThresholdPlaceholder: "价格阈值",
    addCondition: "添加条件",
    crossingsCount: (count) => `${count} 次触发`,
    removeCondition: "移除条件",
  },
  marketKeyForm: {
    errors: {
      HT_AUTH_REQUIRED: "行情密钥无效或已失效，请重新输入。",
      HT_PERMISSION: "此密钥没有该行情权限，请在同花顺核对授权。",
      HT_NO_DATA: "同花顺在此期间没有返回日线。",
      HT_SYMBOL: "请输入六位 A 股代码。",
      HT_TIMEOUT: "行情查询超时，请重试。",
      HT_VIEW: "请重新打开证券工作台后查询。",
      HT_SERVICE: "未能读取同花顺行情，请稍后重试。",
    },
    sectionAria: "官方行情查询",
    closeClearKey: "关闭并清除密钥",
    openKeyButton: "同花顺行情 · API Key",
    getKeyLink: "在同花顺获取行情密钥",
    apiKeyLabel: "行情 API Key（仅本次使用）",
    exchangeLabel: "交易所",
    shanghai: "上海",
    shenzhen: "深圳",
    beijing: "北京",
    codeLabel: "证券代码",
    codePlaceholder: "六位代码",
    loading: "查询中…",
    submit: "查询日线",
  },
  officialMarketControls: {
    messages: {
      HT_AUTH_REQUIRED: "行情授权已失效，请重新连接。",
      HT_ACTOR: "请登录 Echo 帐号后连接行情。",
      HT_BUSY: "行情服务正在处理另一项请求，请稍后重试。",
      HT_TIMEOUT: "行情请求超时，请重试。",
      HT_CALLBACK_PORT: "同花顺官方授权需要本机 18765 端口，该端口已被占用。",
      HT_NO_DATA: "此证券没有可用的日线数据。",
      HT_UNAVAILABLE: "此桌面版本无法使用同花顺行情服务。",
      HT_CANCELLED: "行情请求已取消。",
      HT_SYMBOL: "请选择交易所并输入六位证券代码。",
      HT_SERVICE: "同花顺行情服务暂时无法完成请求，请重试。",
      HT_VIEW: "行情图表尚未就绪，请重试。",
    },
    sectionAria: "同花顺行情",
    connectButton: "连接同花顺行情",
    authorizeHint: "在浏览器中授权读取行情",
    connected: "同花顺行情已连接",
    exchangeLabel: "交易所",
    shanghai: "上海",
    shenzhen: "深圳",
    beijing: "北京",
    codeLabel: "证券代码",
    codePlaceholder: "六位代码",
    loading: "查询中…",
    submit: "查询日线",
    authorizing: "请在浏览器中完成行情授权…",
    cancelDisconnect: "取消并断开",
    disconnect: "断开",
    checking: "正在检查行情连接…",
    disconnecting: "正在断开…",
    recheck: "重新检查连接",
    dataDate: "数据日期",
  },
  voyagerPrivateApp: {
    exited: "远航版已退出。",
    hostUnavailable: "此工作台尚未连接可在浏览器内运行远航版的应用宿主。",
    installing: "正在安装同花顺远航版…",
    checking: "正在检查安装状态…",
    loading: "正在载入远航版…",
    sectionAria: "同花顺远航版",
    retry: "重试",
    installButton: "安装同花顺远航版",
  },
  voyagerTradingStatus: {
    checking: "正在检查模拟条件单…",
    ready: "模拟条件单就绪",
    stopped: "模拟条件单引擎未运行",
    authRequired: "登录 Echo 后可使用模拟条件单",
    forbidden: "当前账户没有模拟条件单权限",
    notFound: "当前服务未加载模拟条件单",
    unavailable: (error) => `模拟条件单不可用（${error}）`,
    voyagerPrefix: "远航版",
    liveDisconnected: "券商实盘未连接",
  },
};

const enUSCopy: SecuritiesCopy = {
  hubWorkbench: {
    marketAnalysisName: "Echo market analysis",
    marketAnalysisDescription: "Web workbench for securities charts and market data.",
  },
  fileFollow: {
    pickerDescription: "Market export",
    accessEnded: "File access ended. Select the export again.",
    readFailed: "Could not read or save the export.",
    pickerUnavailable: "The file picker is unavailable. Use Import data instead.",
    description: "Reimport the selected export when it changes while this workbench is open.",
    follow: "Follow export",
    cancel: "Cancel selection",
    stop: "Stop following",
  },
  importDialog: {
    importFailed: "Import failed",
    title: "Import market data",
    description:
      "Choose CSV, TSV or TXT files. Daily bars need a date, open, high, low and close. Intraday records need a trading date, time and price. Use one price adjustment per instrument. Imported data stays in this browser for this Echo account.",
    marketFiles: "Market files",
    symbolLabel: "Symbol if missing from the file",
    tradingDate: "Trading date for time-only rows",
    volumeUnit: "Volume unit for unlabeled columns",
    explicitOnly: "Use explicit units only",
    shares: "Shares",
    lots: "Lots of 100 shares",
    importing: "Importing…",
    submit: "Import and open",
  },
  marketChart: {
    dailyTitle: "Daily candles",
    intradayTitle: "Intraday",
    volume: "Volume",
    noDailyData: "No daily data",
    noIntradayData: "No intraday data",
    openShort: "O",
    highShort: "H",
    lowShort: "L",
    closeShort: "C",
    price: "Price",
    average: "Average",
    legendPrice: "Price",
    earlier: "Earlier",
    later: "Later",
    cursorAriaLabel: "Chart cursor",
  },
  marketQuoteList: {
    tableAriaLabel: "Market quotes",
    instrument: "Instrument",
    last: "Last",
    change: "Change",
    officialDaily: "Official daily",
    bulletin: "Bulletin",
    localFile: "Local file",
    againstDailyClose: (date, priceStr) =>
      `Against loaded daily close ${date} · ${priceStr}`,
    noEarlierDailyClose: "No earlier daily close",
    quoteNote: "Change uses the preceding available daily close.",
  },
  desk: {
    saveError: "Could not save. Check local browser storage.",
    noReadableData: "No market data in these files.",
    importedStatus: "Market data imported",
    assistantPrompt:
      "Review the selected instrument using the following observations. Include the dates, provenance and limitations.",
    assistantDisconnected:
      "Open this app in its Echo workbench to connect the assistant.",
    vsPrevDaily: "vs previous daily bar",
    vsPrevObs: "vs previous observation",
    title: "Securities",
    importData: "Import data",
    reviewWithEcho: "Review with Echo",
    storageError: "Cannot read local storage for this account.",
    instrumentsAria: "Instruments",
    allInstruments: "Instruments",
    watchlist: "Watchlist",
    searchAria: "Search instruments",
    searchPlaceholder: "Symbol / name",
    noMatch: "No matching instruments",
    emptyWatchlistHint: "Star an instrument to add it to your watchlist.",
    analysisAria: "Market analysis",
    removeWatchlist: "Remove from watchlist",
    addWatchlist: "Add to watchlist",
    sourceArchive: "Historical bulletin",
    sourceOfficial: "Official THS market data",
    sourceLocal: "Local import",
    open: "Open",
    high: "High",
    low: "Low",
    close: "Close",
    price: "Price",
    volumeShares: "Volume (shares)",
    observationTime: "Observation",
    dailyTab: "Daily",
    intradayTab: "Intraday",
    intradaySessionAria: "Intraday session",
    period: "Period",
    source: "Source",
    asOf: "As of",
    observationsTab: "Observations",
    strategyTab: "Strategy signals",
    time: "Time",
    emptyInterval: "Import a file for this interval to see observations.",
    moreObservations: "More observations",
    maCrossHeading: "Daily moving average crossovers",
    maCrossHint:
      "MA5 and MA10 use loaded daily closes. Crossovers are marked at the close.",
    maCrossAbove: "MA5 crossed above MA10",
    maCrossBelow: "MA5 crossed below MA10",
    noCrossovers: "No crossovers in the available daily history.",
    priceConditionHeading: "Replay a price condition",
    priceConditionHint:
      "Find threshold crossings in the selected chart. Results update when you import data.",
    directionAria: "Direction",
    crossAbove: "Cross above",
    crossBelow: "Cross below",
    priceThreshold: "Price threshold",
    priceThresholdPlaceholder: "Threshold",
    addCondition: "Add condition",
    crossingsCount: (count) => `${count} crossings`,
    removeCondition: "Remove condition",
  },
  marketKeyForm: {
    errors: {
      HT_AUTH_REQUIRED: "Enter a valid market data key.",
      HT_PERMISSION: "Check this key’s permissions in Tonghuashun.",
      HT_NO_DATA: "Tonghuashun returned no daily bars for this period.",
      HT_SYMBOL: "Enter a six-digit A-share code.",
      HT_TIMEOUT: "The market data request timed out. Try again.",
      HT_VIEW: "Reopen the securities workbench and try again.",
      HT_SERVICE: "Could not read Tonghuashun market data. Try again later.",
    },
    sectionAria: "Official market data",
    closeClearKey: "Close and clear key",
    openKeyButton: "Tonghuashun market data · API key",
    getKeyLink: "Get a market data key from Tonghuashun",
    apiKeyLabel: "Market API key (this session)",
    exchangeLabel: "Exchange",
    shanghai: "Shanghai",
    shenzhen: "Shenzhen",
    beijing: "Beijing",
    codeLabel: "Security code",
    codePlaceholder: "6-digit code",
    loading: "Loading…",
    submit: "Get daily bars",
  },
  officialMarketControls: {
    messages: {
      HT_AUTH_REQUIRED: "Market data authorization expired. Connect again.",
      HT_ACTOR: "Sign in to your Echo account to connect market data.",
      HT_BUSY: "The market service is busy. Try again shortly.",
      HT_TIMEOUT: "The market request timed out. Try again.",
      HT_CALLBACK_PORT:
        "Tonghuashun authorization needs local port 18765, which is already in use.",
      HT_NO_DATA: "No daily bars are available for this security.",
      HT_UNAVAILABLE:
        "The Tonghuashun market service is unavailable in this desktop build.",
      HT_CANCELLED: "Market request cancelled.",
      HT_SYMBOL: "Select an exchange and enter a six-digit security code.",
      HT_SERVICE: "Tonghuashun could not complete the request. Try again.",
      HT_VIEW: "The chart is not ready. Try again.",
    },
    sectionAria: "Tonghuashun market data",
    connectButton: "Connect Tonghuashun market data",
    authorizeHint: "Authorize market data access in your browser",
    connected: "Tonghuashun market data connected",
    exchangeLabel: "Exchange",
    shanghai: "Shanghai",
    shenzhen: "Shenzhen",
    beijing: "Beijing",
    codeLabel: "Security code",
    codePlaceholder: "6-digit code",
    loading: "Loading…",
    submit: "Get daily bars",
    authorizing: "Complete market data authorization in your browser…",
    cancelDisconnect: "Cancel and disconnect",
    disconnect: "Disconnect",
    checking: "Checking market connection…",
    disconnecting: "Disconnecting…",
    recheck: "Check connection again",
    dataDate: "Data date",
  },
  voyagerPrivateApp: {
    exited: "Voyager has exited.",
    hostUnavailable: "An in-browser Voyager host is unavailable for this workspace.",
    installing: "Installing Tonghuashun Voyager…",
    checking: "Checking Voyager installation…",
    loading: "Loading Voyager…",
    sectionAria: "Tonghuashun Voyager",
    retry: "Retry",
    installButton: "Install Tonghuashun Voyager",
  },
  voyagerTradingStatus: {
    checking: "Checking simulated orders…",
    ready: "Simulated orders ready",
    stopped: "Simulated order engine stopped",
    authRequired: "Sign in to Echo for simulated orders",
    forbidden: "No access to simulated orders",
    notFound: "Simulated order service unavailable on this server",
    unavailable: (error) => `Simulated orders unavailable (${error})`,
    voyagerPrefix: "Voyager",
    liveDisconnected: "Live broker disconnected",
  },
};

const jaJPCopy: SecuritiesCopy = {
  ...enUSCopy,
  hubWorkbench: {
    marketAnalysisName: "Echo マーケット分析",
    marketAnalysisDescription: "証券チャートと相場データを確認する Web ワークベンチ。",
  },
  fileFollow: {
    ...enUSCopy.fileFollow,
    pickerDescription: "相場エクスポートファイル",
    accessEnded: "ファイルへのアクセス権が終了しました。再度選択してください。",
    readFailed: "相場ファイルの読み込みまたは保存に失敗しました。",
    pickerUnavailable: "ファイル選択ダイアログを開けません。「データを取り込む」をご利用ください。",
    description: "ワークベンチが開いている間、選択したファイルの変更時に再取り込みします。",
    follow: "ファイルを監視",
    cancel: "選択をキャンセル",
    stop: "監視を停止",
  },
  marketQuoteList: {
    ...enUSCopy.marketQuoteList,
    tableAriaLabel: "証券相場一覧",
    instrument: "銘柄",
    last: "現在値",
    change: "騰落率",
    officialDaily: "公式日足",
    bulletin: "月次アーカイブ",
    localFile: "ローカル取込",
    againstDailyClose: (date, priceStr) => `既読日足終値との比較 ${date} · ${priceStr}`,
    noEarlierDailyClose: "比較対象の前日終値がありません",
    quoteNote: "騰落率は直前の読み込み済み日足終値との比較です。",
  },
  voyagerTradingStatus: {
    checking: "シミュレーション条件注文を確認中…",
    ready: "シミュレーション条件注文 準備完了",
    stopped: "シミュレーション条件注文エンジン停止中",
    authRequired: "Echo にサインインして利用してください",
    forbidden: "シミュレーション条件注文の権限がありません",
    notFound: "このサーバーではシミュレーション条件注文を利用できません",
    unavailable: (error) => `シミュレーション条件注文を利用できません (${error})`,
    voyagerPrefix: "Voyager",
    liveDisconnected: "実取引ブローカー未接続",
  },
};

const koKRCopy: SecuritiesCopy = {
  ...enUSCopy,
  hubWorkbench: {
    marketAnalysisName: "Echo 시세 분석",
    marketAnalysisDescription: "증권 차트와 시세 데이터를 확인하는 웹 워크벤치입니다.",
  },
  fileFollow: {
    ...enUSCopy.fileFollow,
    pickerDescription: "시세 내보내기 파일",
    accessEnded: "파일 접근 권한이 만료되었습니다. 다시 선택해 주세요.",
    readFailed: "시세 파일을 읽거나 저장하지 못했습니다.",
    pickerUnavailable: "파일 선택기를 열 수 없습니다. 데이터 가져오기를 이용해 주세요.",
    description: "워크벤치가 열려 있는 동안 선택한 파일이 변경되면 다시 가져옵니다.",
    follow: "파일 추적",
    cancel: "선택 취소",
    stop: "추적 중지",
  },
  marketQuoteList: {
    ...enUSCopy.marketQuoteList,
    tableAriaLabel: "증권 시세 목록",
    instrument: "종목",
    last: "현재가",
    change: "등락률",
    officialDaily: "공식 일봉",
    bulletin: "월간 자료",
    localFile: "로컬 가져오기",
    againstDailyClose: (date, priceStr) => `이전 일봉 종가 기준 ${date} · ${priceStr}`,
    noEarlierDailyClose: "이전 일봉 종가 없음",
    quoteNote: "등락률은 직전 일봉 종가를 기준으로 계산됩니다.",
  },
  voyagerTradingStatus: {
    checking: "모의 조건 주문 확인 중…",
    ready: "모의 조건 주문 준비됨",
    stopped: "모의 조건 주문 엔진 중지됨",
    authRequired: "모의 조건 주문을 사용하려면 Echo에 로그인하세요",
    forbidden: "모의 조건 주문 접근 권한이 없습니다",
    notFound: "이 서버에서 모의 조건 주문 서비스를 사용할 수 없습니다",
    unavailable: (error) => `모의 조건 주문을 사용할 수 없습니다 (${error})`,
    voyagerPrefix: "Voyager",
    liveDisconnected: "실거래 브로커 연결 안 됨",
  },
};

export function isChineseLocale(locale: string): boolean {
  return locale.startsWith("zh");
}

export function resolveSecuritiesLocale(contextLocale?: string | null): string {
  return contextLocale ?? (typeof document !== "undefined" ? document.documentElement.lang || "zh-CN" : "zh-CN");
}

export function securitiesCopy(locale: string): SecuritiesCopy {
  if (locale.startsWith("zh")) return zhCNCopy;
  if (locale.startsWith("ja")) return jaJPCopy;
  if (locale.startsWith("ko")) return koKRCopy;
  return enUSCopy;
}

export function securitiesCopyFromFlag(zh: boolean): SecuritiesCopy {
  return zh ? zhCNCopy : enUSCopy;
}
