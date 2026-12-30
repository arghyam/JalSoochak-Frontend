import { Button, Text, VStack } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'

type WidgetLoadErrorProps = {
  onRetry: () => void
}

/** A failed load the user can retry without reloading the page. */
export function WidgetLoadError({ onRetry }: WidgetLoadErrorProps) {
  const { t } = useTranslation('dashboard')

  return (
    <VStack role="alert" spacing={3} py={4} textAlign="center">
      <Text color="neutral.600">
        {t('failedToLoadData', { defaultValue: 'Failed to load data. Please try again.' })}
      </Text>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        {t('common:retry', { defaultValue: 'Retry' })}
      </Button>
    </VStack>
  )
}
