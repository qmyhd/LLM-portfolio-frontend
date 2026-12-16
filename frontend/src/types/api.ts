/**
 * API Types - Shared TypeScript interfaces for Backend API communication
 *
 * These types match the FastAPI response schemas in the backend.
 * Keep in sync with src/api/routes/*.py in LLM-portfolio-project.
 */

import type { BucketName } from '@/lib/bucket';

// =============================================================================
// Portfolio & Positions
// =============================================================================

// Private fields (dollar sizes, share counts, account identity) arrive as null
// for non-owners. null means hidden; 0 is a real zero.
export interface PortfolioSummary {
  totalValue: number | null;
  totalEquity: number | null; // Equity-only (positions market value, no cash)
  totalCost: number | null;
  unrealizedPL: number | null;
  unrealizedPLPercent: number | null; // null when nothing held has a price
  dayChange: number | null;
  dayChangePercent: number | null;
  cashBalance: number | null;
  positionsCount: number;
  /** Holdings with no market price yet, left out of the returns. Absent on older backends. */
  unpricedCount?: number;
  lastSync: string; // ISO timestamp (SnapTrade last sync)
  source: string; // Data source: 'snaptrade' | 'cache'
  buyingPower?: number | null; // From account_balances.buying_power
  assetBreakdown?: Record<string, number> | null; // {assetType: totalEquity}
  cryptoValue?: number | null; // Total crypto equity
  cryptoPnl?: number | null; // Total crypto unrealized P/L
  // Sent to every role
  assetBreakdownPct?: Record<string, number> | null; // {assetType: share of 100}
  cryptoWeightPct?: number | null;
  cryptoPnlPct?: number | null;
  cashWeightPct?: number | null;
  connectionStatus?: 'connected' | 'disconnected' | 'error' | 'deleted';
}

export interface Position {
  symbol: string;
  accountId: string | null;
  quantity: number | null;
  averageBuyPrice: number;
  /** null when there is no market price yet and the viewer may not see the stand-in. */
  currentPrice: number | null;
  equity: number | null;
  openPnl: number | null;
  /** null when there is no market price yet (see `priceSource`). */
  openPnlPercent: number | null;
  dayChange: number | null;
  dayChangePercent: number | null;
  rawSymbol: string | null;
  // Robinhood-style fields (optional)
  portfolioDiversity?: number; // equity / totalEquity * 100
  companyName?: string;
  assetType?: string; // 'equity' | 'etf' | 'crypto' | 'option'
  tvSymbol?: string; // TradingView widget symbol (e.g. "COINBASE:BTCUSD", "NASDAQ:AAPL")
  weekChangePct?: number | null;
  /** Where the price came from. "avgcost" is no market price at all: show it as pending. */
  priceSource?: 'databento' | 'snaptrade' | 'yfinance' | 'avgcost' | null;
}

// Recon mode debug metadata (only present when ?recon=1)
export interface ReconPositionMeta {
  symbol: string;
  priceSource: 'databento' | 'snaptrade' | 'yfinance' | 'avgcost';
  priceUsed: number;
  databentoPrice: number | null;
  snaptradePrice: number | null;
  yfinancePrice: number | null;
  prevCloseSource: string | null;
  prevCloseValue: number | null;
}

export interface ReconMeta {
  positions: ReconPositionMeta[];
  cashRaw: number | null;
  cashForTotal: number | null;
  totalEquityComputed: number | null;
  totalCostComputed: number | null;
  priceSourceBreakdown: Record<string, number>;
}

export interface PortfolioResponse {
  summary: PortfolioSummary;
  positions: Position[];
  recon?: ReconMeta; // Only populated when ?recon=1; absent for non-owners
}

// =============================================================================
// Orders
// =============================================================================

export interface Order {
  brokerageOrderId: string;
  symbol: string;
  action: 'BUY' | 'SELL';
  orderType: 'market' | 'limit' | 'stop_limit';
  status: 'executed' | 'pending' | 'cancelled' | 'rejected';
  totalQuantity: number | null;
  executionPrice: number | null;
  limitPrice: number | null;
  stopPrice: number | null;
  timeExecuted: string | null; // ISO timestamp
  timePlaced: string | null; // ISO timestamp
  notifiedAt: string | null; // ISO timestamp for Discord notification
  tradePct: number | null; // row size as % of the portfolio (2 decimals)
}

export interface OrdersResponse {
  orders: Order[];
  total: number;
  hasMore: boolean;
}

// =============================================================================
// Stock Profile
// =============================================================================

export interface StockProfileCurrent {
  ticker: string;
  lastUpdated: string; // ISO timestamp

  // Price metrics (from RDS ohlcv_daily)
  latestClosePrice: number | null;
  previousClosePrice: number | null;
  dailyChangePct: number | null;
  return1wPct: number | null;
  return1mPct: number | null;
  return3mPct: number | null;
  return1yPct: number | null;
  volatility30d: number | null;
  volatility90d: number | null;
  yearHigh: number | null;
  yearLow: number | null;
  avgVolume30d: number | null;

  // Position metrics (from positions/orders)
  held: boolean; // explicit: currentPositionQty is null for non-owners
  positionWeightPct: number | null;
  currentPositionQty: number | null;
  currentPositionValue: number | null;
  avgBuyPrice: number | null;
  unrealizedPnl: number | null;
  unrealizedPnlPct: number | null;
  totalOrdersCount: number;
  buyOrdersCount: number;
  sellOrdersCount: number;
  avgOrderSize: number | null;
  firstTradeDate: string | null;
  lastTradeDate: string | null;

  // Sentiment metrics (from discord_parsed_ideas)
  totalMentionCount: number;
  mentionCount30d: number;
  mentionCount7d: number;
  avgSentimentScore: number | null;
  avgSentimentScore30d: number | null;
  avgSentimentScore7d: number | null;
  bullishMentionPct: number | null;
  bearishMentionPct: number | null;
  neutralMentionPct: number | null;
  firstMentionedAt: string | null;
  lastMentionedAt: string | null;

  // Label counts
  labelTradeExecutionCount: number;
  labelTradePlanCount: number;
  labelTechnicalAnalysisCount: number;
  labelOptionsCount: number;
  labelCatalystNewsCount: number;

  // Company metadata (from yfinance)
  companyName?: string;
  sector?: string;
  industry?: string;
  marketCap?: number;
}

// =============================================================================
// OHLCV Data
// =============================================================================

export interface OHLCVBar {
  date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OHLCVSeries {
  ticker: string;
  period: string;
  data: OHLCVBar[];
  orders: ChartOrder[]; // Orders within the period for chart overlay
}

export interface ChartOrder {
  date: string;
  action: 'BUY' | 'SELL';
  price: number;
  quantity: number | null;
}

// =============================================================================
// Stock Ideas (Parsed from Discord)
// =============================================================================

export type Direction = 'bullish' | 'bearish' | 'neutral' | 'mixed';

export type TradingLabel =
  | 'TRADE_EXECUTION'
  | 'TRADE_PLAN'
  | 'TECHNICAL_ANALYSIS'
  | 'FUNDAMENTAL_THESIS'
  | 'CATALYST_NEWS'
  | 'EARNINGS'
  | 'INSTITUTIONAL_FLOW'
  | 'OPTIONS'
  | 'RISK_MANAGEMENT'
  | 'SENTIMENT_CONVICTION'
  | 'PORTFOLIO_UPDATE'
  | 'QUESTION_REQUEST'
  | 'RESOURCE_LINK';

export interface PriceLevel {
  kind: 'entry' | 'target' | 'stop' | 'support' | 'resistance';
  value: number | null;
  qualifier: string | null;
}

export interface StockIdea {
  id: string; // the backend sends the uuid as a string
  messageId: string;
  primarySymbol: string;
  symbols: string[];
  direction: Direction;
  action: string | null;
  confidence: number;
  labels: TradingLabel[];
  levels: PriceLevel[];
  ideaText: string;
  ideaSummary: string | null;
  author: string;
  sourceChannel: string;
  sourceCreatedAt: string; // ISO timestamp
  parsedAt: string; // ISO timestamp
}

export interface IdeasResponse {
  ticker: string;
  ideas: StockIdea[];
  total: number;
}

// =============================================================================
// Idea Context (surrounding Discord messages)
// =============================================================================

export interface ContextMessage {
  messageId: string;
  content: string;
  author: string;
  sentAt: string;
  channel: string;
  isParent: boolean;
}

export interface IdeaContextResponse {
  idea: StockIdea;
  parentMessage: ContextMessage | null;
  contextMessages: ContextMessage[];
}

// =============================================================================
// Chat (OpenAI-powered stock analysis)
// =============================================================================

export interface ChatRequest {
  message: string;
  context?: string; // Additional context for the AI
}

export interface ChatResponse {
  response: string;
  sources: string[]; // Data sources used (e.g. "OHLCV data", "Discord trading ideas")
}

// =============================================================================
// SnapTrade Webhook
// =============================================================================

export interface SnapTradeWebhookPayload {
  eventType: string;
  userId: string;
  accountId: string;
  timestamp: string;
  data?: Record<string, unknown>;
}

// =============================================================================
// API Response Wrappers
// =============================================================================

export interface ApiError {
  error: string;
  detail?: string;
  statusCode?: number; // Optional - may not always be present in error responses
}

export interface HealthResponse {
  status: 'ok' | 'degraded' | 'error';
  version: string;
  database: boolean;
  rds: boolean;
  timestamp: string;
}

// =============================================================================
// OpenBB Insights (Fundamentals, Transcripts, Management, Filings, News, Notes)
// =============================================================================

export interface TranscriptItem {
  date: string | null;
  content: string;
  quarter: number | null;
  year: number | null;
  symbol: string;
}

export interface TranscriptResponse {
  ticker: string;
  transcripts: TranscriptItem[];
}

export interface ExecutiveItem {
  name: string;
  title: string;
  pay: number | null;
  currency: string | null;
  gender: string | null;
  yearBorn: number | null;
  titleSince: string | null;
}

export interface ManagementResponse {
  ticker: string;
  executives: ExecutiveItem[];
}

export interface FundamentalsResponse {
  ticker: string;
  marketCap: number | null;
  peRatio: number | null;
  pegRatio: number | null;
  epsActual: number | null;
  revenuePerShare: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  returnOnEquity: number | null;
  returnOnAssets: number | null;
  dividendYield: number | null;
  priceToBook: number | null;
  priceToSales: number | null;
  bookValuePerShare: number | null;
  freeCashFlowPerShare: number | null;
}

export interface FilingItem {
  filingDate: string | null;
  formType: string;
  reportUrl: string | null;
  description: string | null;
  acceptedDate: string | null;
}

export interface FilingsResponse {
  ticker: string;
  filings: FilingItem[];
  total: number;
}

export interface NewsItem {
  date: string | null;
  title: string;
  text: string | null;
  url: string | null;
  source: string | null;
  images: string[];
}

export interface NewsResponse {
  ticker: string;
  articles: NewsItem[];
  total: number;
}

export interface StockNote {
  id: number;
  symbol: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotesResponse {
  ticker: string;
  notes: StockNote[];
  total: number;
}

// =============================================================================
// Activities (SnapTrade trade history)
// =============================================================================

export interface Activity {
  id: string;
  accountId: string | null;
  activityType: string | null; // BUY, SELL, DIVIDEND, FEE
  tradeDate: string | null;
  settlementDate: string | null;
  amount: number | null;
  price: number | null;
  units: number | null;
  symbol: string | null;
  description: string | null;
  currency: string;
  fee: number | null;
  fxRate: number | null;
  institution: string | null;
  optionType: string | null;
  tradePct: number | null; // null for dividends
}

export interface ActivitiesResponse {
  activities: Activity[];
  total: number;
  startDate: string;
  endDate: string;
}

// =============================================================================
// Stock Activities (per-ticker trade history)
// =============================================================================

export interface StockActivity {
  id: string;
  activityType: string | null;
  tradeDate: string | null;
  price: number | null;
  units: number | null;
  amount: number | null;
  fee: number | null;
  description: string | null;
  tradePct: number | null; // null for dividends
}

export interface StockActivitiesResponse {
  ticker: string;
  activities: StockActivity[];
  total: number;
}

// =============================================================================
// Enriched Trades (unified orders + activities with P/L)
// =============================================================================

export interface EnrichedTrade {
  id: string;
  source: 'activity' | 'order';
  type: 'BUY' | 'SELL' | 'DIVIDEND' | 'FEE' | string;
  symbol: string;
  tradeDate: string | null;
  price: number | null;
  units: number | null;
  amount: number | null;
  fee: number | null;
  description: string | null;
  tradePct: number | null; // null for dividends
  // Enrichment from positions
  currentPrice: number | null;
  avgCost: number | null;
  totalShares: number | null;
  marketValue: number | null;
  portfolioPct: number | null;
  unrealizedPnl: number | null;
  unrealizedPnlPct: number | null;
  realizedPnl: number | null;
  realizedPnlPct: number | null;
}

export interface EnrichedTradesResponse {
  trades: EnrichedTrade[];
  ticker?: string;
  total: number;
}

// =============================================================================
// Brokerage Connections (SnapTrade)
// =============================================================================

export interface ConnectionInfo {
  accountId: string;
  name: string | null;
  institutionName: string | null;
  connectionStatus: 'connected' | 'disconnected' | 'error' | 'deleted';
  disabledAt: string | null;
  errorMessage: string | null;
  lastSync: string | null;
  bucket: BucketName;
}

export interface BucketUpdateResponse {
  accountId: string;
  bucket: BucketName;
}

export interface ConnectionsResponse {
  connections: ConnectionInfo[];
}

// =============================================================================
// Multi-Agent Stock Analysis
// =============================================================================

export type AnalysisSignal = 'strong_buy' | 'buy' | 'hold' | 'sell' | 'strong_sell';

export interface AgentSignal {
  agent_id: string;
  signal: 'bullish' | 'bearish' | 'neutral';
  confidence: number; // 0-1
  reasoning: string;
  metrics: Record<string, unknown>;
}

/** Body served to a non-owner when no analysis is saved. No other keys. */
export interface AnalysisUnavailable {
  available: false;
  ticker?: string;
}

export interface ConsensusReport {
  ticker: string;
  overall_signal: AnalysisSignal;
  overall_confidence: number; // 0-1
  bull_bear_score: number; // -1 to 1
  agent_signals: AgentSignal[];
  summary: string;
  data_sources: string[] | null;
  computed_at: string; // ISO datetime
  model_used: string;
}

export interface PortfolioRiskReport {
  var_95_1d: number | null;
  var_95_5d: number | null;
  var_95_1d_pct: number;
  var_95_5d_pct: number;
  concentration_hhi: number;
  diversification_ratio: number;
  correlation_matrix: Record<string, Record<string, number>>;
  top_risk_contributors: Array<{ symbol: string; weight: number; contribution: number }>;
  sector_exposure: Record<string, number>;
  computed_at: string; // ISO datetime
  data_sources: string[];
}

/** What /stocks/{t}/analysis* returns. Check `available` before reading a report. */
export type StockAnalysisResponse = (ConsensusReport & { available: true }) | AnalysisUnavailable;

/** What /portfolio/risk returns. Check `available` before reading a report. */
export type PortfolioRiskResponse = (PortfolioRiskReport & { available: true }) | AnalysisUnavailable;

export interface ReturnSeriesPoint {
  date: string;      // ISO date
  returnPct: number; // cumulative % return vs window start
}

export interface ReturnSeriesResponse {
  period: string;
  asOf: string;
  periodReturnPct: number | null; // null when there are no points
  points: ReturnSeriesPoint[];
  /** Holdings left out of the curve because they had no price history. */
  missing?: string[];
}

// Daily account-value series from nightly position_snapshots
// (GET /api/portfolio/equity-curve). Unlike ReturnSeries, this is the
// portfolio's actual dollar value over time, including flows.
export interface EquityPoint {
  date: string;   // ISO date
  equity: number; // total equity at close, USD
}

export interface EquityCurveResponse {
  points: EquityPoint[];
  bucket: string;
  days: number;
}

// === AI stock profiling (Project B) ===

export interface TrackRecord {
  symbol: string;
  bucket: string;
  tradeCount: number;
  realizedPnlPct: number;
  winRate: number;
  avgHoldDays: number;
  best: number;
  worst: number;
  currentQty: number | null;
  currentWeightPct: number;
  firstTradeDate: string | null;
  lastTradeDate: string | null;
}

export interface ThesisProfile {
  symbol: string;
  bucket: string;
  thesis: string | null;
  conviction: number | null;
  convictionRationale: string | null;
  bullCase: string | null;
  bearCase: string | null;
  catalysts: Array<{ text?: string; title?: string; date?: string; source?: string; url?: string }>;
  risks: Array<{ text?: string; source?: string }>;
  levels: { entry?: number; target?: number; stop?: number };
  horizon: string | null;
  tags: string[];
  status: string;
  updatedAt: string | null;
  reviewedAt: string | null;
  trackRecord: TrackRecord | null;
}

export interface InterviewQuestion {
  field: string;
  question: string;
}

export interface ProfileAutofill {
  symbol: string;
  bucket: string;
  trackRecord: TrackRecord | null;
  catalysts: Array<{ title?: string; date?: string; source?: string; url?: string }>;
  consensus: { overall_signal?: string; overall_confidence?: number; summary?: string } | null;
  ideas: Array<{ direction?: string; labels?: string[]; text?: string; author?: string }>;
  dataSources: string[];
}

export interface ProfileQueueItem {
  symbol: string;
  bucket: string;
  hasProfile: boolean;
  reason: string;
}

// =============================================================================
// Sparklines (batch close prices for portfolio sparklines)
// =============================================================================

export interface SparklineData {
  symbol: string;
  closes: number[];
  dates: string[];
}

export interface SparklineResponse {
  sparklines: SparklineData[];
  period: string;
}

// =============================================================================
// Users and access (owner only)
// =============================================================================

export type AppUserRole = 'pending' | 'guest' | 'family' | 'owner';

export interface AppUserRow {
  id: string;
  provider: 'google' | 'password';
  username: string | null;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  role: AppUserRole;
  createdAt: string;
  lastSeenAt: string;
  isSelf: boolean;
}

export interface UsersResponse {
  users: AppUserRow[];
  pendingCount: number;
}

// ---------------------------------------------------------------------------
// Trade story (mirrors app/routes/trade_story.py and trade_review.py)
// Fields the backend removes for non-owners are `number | null`.
// ---------------------------------------------------------------------------
export interface StoryBar {
  d: string;
  c: number;
  h: number;
  l: number;
}

export interface StoryCheckpoint {
  label: string;
  ret: number | null;
  why: string | null;
  close: number | null;
  date: string | null;
}

export type ClaimKind = 'direction' | 'target' | 'zone' | 'support' | 'resistance' | 'stop';

export interface StoryClaim {
  id: number;
  kind: ClaimKind | string;
  dir: number | null;
  low: number | null;
  high: number | null;
  value: number | null;
  label: string;
  source: string;
  verdict: string;
  line: string;
  checkpoints: StoryCheckpoint[];
  hitDate: string | null;
  touchDate: string | null;
  breakDate: string | null;
}

export interface StoryNote {
  id: string;
  postedAt: string;
  channel: string;
  text: string;
  self: boolean;
  refDate: string | null;
  refClose: number | null;
  /**
   * Claim levels arrive split-adjusted (the bars' basis); level / splitFactor is the
   * price as written in the note. 1 when no split came after the note.
   */
  splitFactor: number;
  claims: StoryClaim[];
}

export interface StoryLot {
  buyOrderId: string;
  buyDate: string;
  buyPrice: number;
  /** null for non-owners */
  quantity: number | null;
}

export interface StoryTrade {
  id: string;
  executedAt: string;
  action: string;
  price: number;
  /** null for non-owners */
  usd: number | null;
  /** null for non-owners */
  quantity: number | null;
  lots: StoryLot[];
  lotUnknown: boolean;
  lotReturn: number | null;
  checkpoints: StoryCheckpoint[];
  today: StoryCheckpoint | null;
  rangePosition: number | null;
  defaultNoteId: string | null;
}

export interface TradeStory {
  symbol: string;
  asOf: string | null;
  bars: StoryBar[];
  /** pairs of [fromDate, toDate] spanning a price gap */
  gaps: [string, string][];
  trades: StoryTrade[];
  notes: StoryNote[];
  unpricedCount: number;
  /** null for non-owners */
  minUsd: number | null;
}

/** Fixed review tags, in display order (backend REVIEW_TAGS). */
export const REVIEW_TAGS = [
  'Good entry',
  'Chased it',
  'Sold too early',
  'Held too long',
  'Thesis right, timing wrong',
  'Lucky',
  'Followed my plan',
  'Broke my plan',
] as const;
export type ReviewTag = (typeof REVIEW_TAGS)[number];

/** Backend limits (trade_review.py NOTES_MAX, MAX_CLAIMS). */
export const NOTES_MAX = 4000;
export const MAX_CLAIMS = 20;

export interface TradeReview {
  orderId: string;
  tags: string[];
  notes: string | null;
  updatedAt: string;
}

export interface TradeReviewIn {
  tags: ReviewTag[];
  notes?: string | null;
}

export interface ClaimIn {
  kind: ClaimKind;
  dir?: -1 | 1 | null;
  low?: number | null;
  high?: number | null;
  value?: number | null;
  /** required, 1 to 200 characters */
  label: string;
}

export interface ClaimsIn {
  claims: ClaimIn[];
}

export interface ClaimsSaved {
  messageId: string;
  symbol: string;
  claims: number;
}

export interface MinUsd {
  value: number;
}
