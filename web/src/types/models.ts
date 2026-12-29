/**
 * 业务模型类型定义
 */

/**
 * 系统设置
 */
export interface Settings {
    siteTitle: string
    language: Language
    background: BackgroundSettings
    time: TimeSettings
    timezones: string[]
    weather: WeatherSettings
    titleSortOrder?: number
    greeting?: GreetingSettings
}

export interface GreetingSettings {
    enabled: boolean
}

export interface BackgroundSettings {
    provider: BackgroundProvider
    interval: string
    blur?: number
}

export interface TimeSettings {
    enabled: boolean
    timezone: string
    showSeconds: boolean
    showSolarTerm?: boolean
    mode: 'digital' | 'clock' | string
}

export interface WeatherSettings {
    city: string
    lat?: number
    lon?: number
}

export interface DataStatus {
    stale?: boolean
    refreshing?: boolean
    warning?: string
    source?: string
    sourceUrl?: string
}

export interface DataSource {
    source: string
    sourceUrl?: string
}

export interface SourceError {
    source: string
    error: string
}

/**
 * 分组
 */
export interface Group {
    id: string
    name: string
    kind: GroupKind
    sortOrder: number
    createdAt: number
}

export interface WidgetPosition {
    row: number
    col: number
}

/**
 * App 链接项
 */
export interface AppItem {
    id: string
    groupId: string | null
    name: string
    description: string | null
    url: string
    iconPath: string | null
    iconSource: string | null
    widgetPositions?: Record<number, WidgetPosition>
    sortOrder: number
    createdAt: number
    /**
     * Where this app came from. Absent or "manual" → user-created (DB row).
     * "docker" → synthesized at request time from a container's hearth.* /
     * homepage.* labels. Docker-source apps are immutable through the UI.
     */
    source?: 'manual' | 'docker'
}

/**
 * 背景信息
 */
export interface BackgroundInfo {
    provider: string
    imageUrl: string
}

/**
 * 天气数据
 */
export interface Weather extends DataStatus {
    observedAt?: number
    city: string
    temperatureC: number
    weatherCode: number
    windSpeedKph: number
    fetchedAt: number
    daily: WeatherDaily[]
}

export interface WeatherDaily {
    date: string
    weatherCode: number
    tempMaxC: number
    tempMinC: number
}

/**
 * 主机指标
 */
export interface HostMetrics {
    unavailable?: Array<'cpu' | 'memory' | 'disk' | 'network'>
    collectedAt: number
    cpuPercent: number
    cpuCores: number
    cpuModel: string
    memUsed: number
    memTotal: number
    memPercent: number
    diskUsed: number
    diskTotal: number
    diskPercent: number
    netBytesSent: number
    netBytesRecv: number
}

/**
 * 假日
 */
export interface HolidayItem {
    startDate?: string
    endDate?: string
    daysOff?: number
    workdays?: string[]
    isWorkday?: boolean
    actualDate?: string
    country: string
    date: string
    name: string
    localName: string
    daysUntil: number
    source?: string
    sourceUrl?: string
}

export interface HolidaysResponse extends DataStatus {
    fetchedAt: number
    items: HolidayItem[]
    sources?: DataSource[]
    sourceErrors?: SourceError[]
}

export interface HolidayCountry {
    code: string
    name: string
}

/**
 * Docker 容器
 */
export interface DockerContainer {
    statsAvailable?: boolean
    id: string
    name: string
    image: string
    status: 'running' | 'exited' | 'paused'
    state: string
    upSince: string
    cpuPercent: number
    memUsed: number
    memLimit: number
    memPercent: number
    netRx: number
    netTx: number
}

export interface DockerResponse {
    statsIncomplete?: boolean
    available: boolean
    containers: DockerContainer[]
    totalCpu: number
    totalMemUsed: number
    totalMemLimit: number
    collectedAt: number
    error?: string
}

// ============ 指标历史 ============

export interface MetricsHistoryPoint {
    ts: number
    cpuPercent: number
    memPercent: number
    diskPercent: number
    netSendRate: number
    netRecvRate: number
}

export interface MetricsHistoryResponse {
    period: string
    points: MetricsHistoryPoint[]
}

// ============ RSS 订阅 ============

export interface RSSItem {
    title: string
    link: string
    source: string
    publishedAt: number
}

export interface RSSResponse extends DataStatus {
    fetchedAt: number
    items: RSSItem[]
    sourceErrors?: SourceError[]
}

// ============ 每日一言 ============

export interface QuoteResponse extends DataStatus {
    text: string
    author: string
    fetchedAt: number
}

// ============ 汇率 ============

export interface CurrencyPair {
    from: string
    to: string
    rate: number
    change: number
    series: number[]
    date?: string
    fetchedAt?: number
    error?: string
    stale?: boolean
    pending?: boolean
}

export interface CurrencyResponse extends DataStatus {
    fetchedAt: number
    items: CurrencyPair[]
}

// ============ 枚举类型 ============

export type Language = 'zh' | 'en' | string

export type GroupKind = 'system' | 'app' | string

export type BackgroundProvider = 'bing' | 'bing_daily' | 'bing_random' | 'picsum' | 'default' | 'default_video' | string
