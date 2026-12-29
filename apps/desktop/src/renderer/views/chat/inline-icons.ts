// The small icons a bot can put in a line as `:name:`: a service's logo (assets/brands, from gilbarbara/logos, CC0) or one
// of the app's symbols. Only these: a picture from any other address would load without a click, and could carry what
// the bot read to whoever runs that address.

/** A service's logo: its name, and the sites whose links it marks in a choice card. */
/* eslint-disable interface/text -- the services' own names, the same in every language */
const BRANDS: Record<string, { title: string; sites: string[] }> = {
  airtable: { title: 'Airtable', sites: ['airtable.com'] },
  asana: { title: 'Asana', sites: ['asana.com'] },
  clickup: { title: 'ClickUp', sites: ['clickup.com'] },
  discord: { title: 'Discord', sites: ['discord.com', 'discord.gg'] },
  dropbox: { title: 'Dropbox', sites: ['dropbox.com'] },
  facebook: { title: 'Facebook', sites: ['facebook.com'] },
  figma: { title: 'Figma', sites: ['figma.com'] },
  github: { title: 'GitHub', sites: ['github.com'] },
  gitlab: { title: 'GitLab', sites: ['gitlab.com'] },
  gmail: { title: 'Gmail', sites: ['mail.google.com'] },
  'google-calendar': { title: 'Google Calendar', sites: ['calendar.google.com'] },
  'google-drive': { title: 'Google Drive', sites: ['drive.google.com', 'docs.google.com'] },
  'google-meet': { title: 'Google Meet', sites: ['meet.google.com'] },
  instagram: { title: 'Instagram', sites: ['instagram.com'] },
  jira: { title: 'Jira', sites: ['atlassian.net'] },
  linear: { title: 'Linear', sites: ['linear.app'] },
  linkedin: { title: 'LinkedIn', sites: ['linkedin.com'] },
  messenger: { title: 'Messenger', sites: ['messenger.com', 'm.me'] },
  notion: { title: 'Notion', sites: ['notion.so', 'notion.com', 'notion.site'] },
  slack: { title: 'Slack', sites: ['slack.com'] },
  teams: { title: 'Microsoft Teams', sites: ['teams.microsoft.com'] },
  tiktok: { title: 'TikTok', sites: ['tiktok.com'] },
  todoist: { title: 'Todoist', sites: ['todoist.com'] },
  trello: { title: 'Trello', sites: ['trello.com'] },
  whatsapp: { title: 'WhatsApp', sites: ['whatsapp.com', 'wa.me'] },
  youtube: { title: 'YouTube', sites: ['youtube.com', 'youtu.be'] },
  zoom: { title: 'Zoom', sites: ['zoom.us'] },
}
/* eslint-enable interface/text */

/** Black logos, drawn in the text's color: as they are, dark mode would hide them. */
const INK = new Set(['github', 'instagram', 'linear', 'tiktok'])

/** The app's own symbols, by a plain word. */
const SYMBOLS: Record<string, string> = {
  bell: 'bell.badge',
  bolt: 'bolt',
  calendar: 'calendar',
  chart: 'chart.bar',
  chat: 'bubble.left',
  check: 'checkmark.circle',
  clock: 'clock',
  doc: 'doc.text',
  eye: 'eye',
  folder: 'folder',
  globe: 'globe',
  image: 'photo',
  info: 'info.circle',
  key: 'key',
  link: 'link',
  list: 'list.bullet',
  lock: 'lock',
  pencil: 'pencil',
  people: 'person.2',
  person: 'person',
  pin: 'pin',
  question: 'questionmark.circle',
  send: 'paperplane',
  star: 'star',
  trash: 'trash',
  video: 'film',
  warning: 'exclamationmark.triangle',
}

export type InlineIcon = { brand: string; title: string; ink: boolean } | { symbol: string }

const own = <T,>(table: Record<string, T>, name: string) => (Object.hasOwn(table, name) ? table[name] : undefined)

/** What `:name:` draws, or null for a name that is no icon. */
export function inlineIcon(name: string): InlineIcon | null {
  const brand = own(BRANDS, name)
  if (brand) return { brand: name, title: brand.title, ink: INK.has(name) }
  const symbol = own(SYMBOLS, name)
  return symbol ? { symbol } : null
}

export const brandNames = Object.keys(BRANDS)
export const symbolNames = Object.values(SYMBOLS)

/** `:name:` of an icon there is, as a pattern's source with the name as its one group; any other `:word:` stays text. */
export const ICON_CODE = `(?<![\\w:]):(${[...brandNames, ...Object.keys(SYMBOLS)].join('|')}):(?![\\w:])`
const codes = new RegExp(ICON_CODE, 'g')

/** Text cut at its icons: every other piece, from the second, is an icon's name. */
export const splitIcons = (text: string) => text.split(codes)

/** Text without its icons, for places that draw none. */
export const withoutIcons = (text: string) => text.replace(new RegExp(`${ICON_CODE} ?`, 'g'), '').trimEnd()

/** The logo of the service a web link opens, by the address's own host; null for any other site. */
export function linkBrand(url: string): string | null {
  if (!URL.canParse(url)) return null
  const { protocol, hostname } = new URL(url)
  if (protocol !== 'https:' && protocol !== 'http:') return null
  return brandNames.find((name) => BRANDS[name]!.sites.some((site) => hostname === site || hostname.endsWith(`.${site}`))) ?? null
}
