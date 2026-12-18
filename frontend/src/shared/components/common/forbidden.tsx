import { Box, Flex, Heading, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'

export function ForbiddenPage() {
  const { t } = useTranslation()

  return (
    <Flex minH="100vh" align="center" justify="center" bg="gray.50">
      <Box
        maxW="md"
        rounded="lg"
        borderWidth="1px"
        bg="white"
        p={8}
        textAlign="center"
        boxShadow="sm"
      >
        <Heading fontSize="3xl" fontWeight="bold" color="red.600">
          {t('forbidden.title')}
        </Heading>

        <Text mt={3} fontSize="sm" color="gray.600">
          {t('forbidden.message')}
        </Text>
      </Box>
    </Flex>
  )
}
