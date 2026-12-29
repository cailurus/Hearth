/**
 * 类型定义统一导出
 */

// 业务模型
export type {
    Settings,
    GreetingSettings,
    BackgroundSettings,
    TimeSettings,
    WeatherSettings,
    DataStatus,
    DataSource,
    SourceError,
    Group,
    AppItem,
    WidgetPosition,
    BackgroundInfo,
    Weather,
    WeatherDaily,
    HostMetrics,
    HolidayItem,
    HolidaysResponse,
    HolidayCountry,
    DockerContainer,
    DockerResponse,
    MetricsHistoryPoint,
    MetricsHistoryResponse,
    RSSItem,
    RSSResponse,
    QuoteResponse,
    CurrencyPair,
    CurrencyResponse,
    Language,
    GroupKind,
    BackgroundProvider,
} from './models'

// API 类型
export type {
    Me,
    ApiError,
    IconResolve,
    GeocodeResult,
    GeocodeResponse,
    TimezoneResolve,
    LoginRequest,
    ChangePasswordRequest,
    CreateGroupRequest,
    UpdateGroupRequest,
    ReorderRequest,
    ReorderAppsRequest,
    CreateAppRequest,
    UpdateAppRequest,
    IconResolveRequest,
} from './api'

// UI 类型
export type {
    WidgetKind,
    SettingsTab,
    IconMode,
    ClockConfig,
    MetricsConfig,
    WeatherConfig,
    HolidaysConfig,
    TimezonesConfig,
    DragState,
    NetRate,
    Position,
    RSSConfig,
    CurrencyConfig,
} from './ui'
