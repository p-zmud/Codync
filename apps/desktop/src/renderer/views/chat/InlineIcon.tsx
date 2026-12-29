import { createContext } from 'react'
import { Icon } from '../../components/Icon'
import { inlineIcon, splitIcons } from './inline-icons.ts'
import './inline-icon.css'

const files = import.meta.glob<string>('../../assets/brands/*.svg', { eager: true, query: '?url', import: 'default' })

/** Whether a link to a known service starts with its logo: in a choice card, where it says at a glance what waits. */
export const LinkLogos = createContext(false)

/** The icon `:name:` draws, as tall as the text around it. `lead`: a link's own, which its label already names. */
export function InlineIcon({ name, lead = false }: { name: string; lead?: boolean }) {
  const icon = inlineIcon(name)
  if (!icon) return `:${name}:`
  const style = lead ? 'inline-icon lead' : 'inline-icon'
  if ('symbol' in icon) return <span className={`${style} symbol`}><Icon name={icon.symbol} size={12} /></span>
  const url = files[`../../assets/brands/${icon.brand}.svg`]
  if (icon.ink) return <span role={lead ? undefined : 'img'} aria-label={lead ? undefined : icon.title} aria-hidden={lead || undefined} data-brand={name} className={`${style} ink`} style={{ maskImage: `url("${url}")` }} />
  return <img alt={lead ? '' : icon.title} data-brand={name} draggable={false} className={style} src={url} />
}

/** Plain text with its icons drawn: an option, which reads as it is written otherwise. */
export function IconText({ text }: { text: string }) {
  return splitIcons(text).map((piece, i) => (i % 2 ? <InlineIcon key={i} name={piece} /> : piece))
}
