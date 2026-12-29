import { withoutIcons } from '../views/chat/inline-icons.ts'

/** Match the terminal roster: first nonempty line, without block/bold/code markers or icons. */
export function messagePreview(text: string): string {
  const first = text.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? ''
  return withoutIcons(first.replace(/^[#>\-* ]+/, '').replaceAll('**', '').replaceAll('`', ''))
}
