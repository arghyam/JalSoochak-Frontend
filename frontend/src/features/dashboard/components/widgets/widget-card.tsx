import type { ReactNode } from 'react'
import { Box } from '@chakra-ui/react'

/** The height of every widget that can share a row, so the widgets in a row line up. */
export const WIDGET_CARD_HEIGHT = '510px'

type WidgetCardProps = {
  children: ReactNode
}

/** The card a widget draws in: its children stack, and the last one can take the rest (`flex="1"`). */
export function WidgetCard({ children }: WidgetCardProps) {
  return (
    <Box
      bg="white"
      borderWidth="0.5px"
      borderRadius="12px"
      borderColor="neutral.200"
      px={4}
      py={6}
      h={WIDGET_CARD_HEIGHT}
      minW={0}
      display="flex"
      flexDirection="column"
    >
      {children}
    </Box>
  )
}
