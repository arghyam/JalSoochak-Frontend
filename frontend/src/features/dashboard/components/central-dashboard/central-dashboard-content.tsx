import type { ComponentProps } from 'react'
import { Box, Flex } from '@chakra-ui/react'
import { LoadingSpinner } from '@/shared/components/common'
import { DashboardFilters } from '../filters/dashboard-filters'
import { DashboardLayoutRenderer } from '../layout/dashboard-layout-renderer'

type CentralDashboardContentProps = {
  filterProps: ComponentProps<typeof DashboardFilters>
  /** The level's layout isn't known yet: its widgets wait, so a configured layout never flashes. */
  isLayoutResolving: boolean
  layoutProps: ComponentProps<typeof DashboardLayoutRenderer>
}

export function CentralDashboardContent({
  filterProps,
  isLayoutResolving,
  layoutProps,
}: CentralDashboardContentProps) {
  return (
    <Box>
      <DashboardFilters {...filterProps} />
      {isLayoutResolving ? (
        <Flex align="center" justify="center" minH="320px">
          <LoadingSpinner />
        </Flex>
      ) : (
        <DashboardLayoutRenderer {...layoutProps} />
      )}
    </Box>
  )
}
