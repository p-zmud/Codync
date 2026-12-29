import { Action } from '../../components/Primitives'
import { Icon } from '../../components/Icon'
import { HStack } from '../../components/Stack'
import { Text } from '../../components/Text'
import { useTr } from '../../lib/use-language'

/** A long message in a conversation between bots, folded or not. */
export type Fold = { expanded: boolean; toggle: () => void }

/** Inside the bubble: folded, the message's first lines fade out into its fill above Show more; unfolded, Show less closes it. */
export function MessageFold({ fold, children }: { fold: Fold; children: React.ReactNode }) {
  return (
    <>
      <div className={fold.expanded ? 'message-fold' : 'message-fold folded'}>{children}</div>
      <FoldToggle fold={fold} />
    </>
  )
}

/** Show more or Show less, under the text it unfolds. */
export function FoldToggle({ fold }: { fold: Fold }) {
  const tr = useTr()
  return (
    <Action className="press message-fold-toggle" data-toggles-row aria-expanded={fold.expanded} onClick={fold.toggle}>
      <HStack gap={4}>
        <Text size="caption" weight="medium" tone="secondary">{fold.expanded ? tr('Show less') : tr('Show more')}</Text>
        <Icon name={fold.expanded ? 'chevron.up' : 'chevron.down'} size={9} color="var(--secondary)" />
      </HStack>
    </Action>
  )
}
