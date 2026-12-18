import { Flex, Box, Heading, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'

export function DefaultErrorFallback() {
  const { t } = useTranslation()

  return (
    <Flex h="100vh" align="center" justify="center">
      <Box textAlign="center">
        <Heading fontSize="2xl" fontWeight="bold" color="red.600">
          {t('error.somethingWentWrong')}
        </Heading>

        <Text mt={2} color="gray.600">
          {t('error.refreshOrContactSupport')}
        </Text>
      </Box>
    </Flex>
  )
}
