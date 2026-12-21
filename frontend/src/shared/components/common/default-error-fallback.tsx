import { Button, Flex, Heading, Text, VStack } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { reloadPage } from '@/shared/utils/reload-page'

export function DefaultErrorFallback() {
  const { t } = useTranslation()

  return (
    <Flex h="100vh" align="center" justify="center" px={4}>
      <VStack spacing={4} textAlign="center">
        <Heading fontSize="2xl" fontWeight="bold" color="red.600">
          {t('error.somethingWentWrong')}
        </Heading>

        <Text color="gray.600">{t('error.refreshOrContactSupport')}</Text>

        <Button colorScheme="blue" size="sm" onClick={reloadPage}>
          {t('button.reload')}
        </Button>
      </VStack>
    </Flex>
  )
}
