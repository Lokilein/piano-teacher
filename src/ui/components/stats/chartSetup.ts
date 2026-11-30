import { BarElement, CategoryScale, Chart, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'

/** Colours of the statistics charts; one place so all charts read as one system. */
export const CHART_COLORS = {
  surface: '#ffffff',
  ink: '#191919',
  inkSecondary: '#666666',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  /** The data series (blue) and the overall median as neutral reference. */
  series: '#257de0',
  reference: '#8a8a8a',
  /** Diverging: faster than usual / slower than usual. */
  faster: '#257de0',
  slower: '#ec4647',
} as const

/** Sequential blue ramp for reaction times: light = fast, dark = slow. */
export const HEAT_RAMP = ['#cce3fd', '#84b9f3', '#338ced', '#2370cd', '#0e3d7e'] as const

Chart.register(LineElement, PointElement, BarElement, LinearScale, CategoryScale, Tooltip)
Chart.defaults.font.family = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
Chart.defaults.font.size = 13
Chart.defaults.color = CHART_COLORS.inkSecondary
Chart.defaults.animation = false

export const TOOLTIP = {
  backgroundColor: CHART_COLORS.ink,
  padding: 10,
  cornerRadius: 6,
  displayColors: true,
  boxPadding: 4,
} as const
