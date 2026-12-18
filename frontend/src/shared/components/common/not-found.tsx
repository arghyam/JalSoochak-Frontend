import { Link } from 'react-router-dom'
import { Box, Flex, Heading, Text, Button, Stack } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/shared/constants/routes'

export function NotFoundPage() {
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
        <Heading as="h1" fontSize="3xl" fontWeight="bold" color="gray.900">
          {t('notFound.title')}
        </Heading>

        <Text mt={3} fontSize="sm" color="gray.600">
          {t('notFound.message')}
        </Text>

        <Stack mt={6} direction="row" spacing={3} justify="center">
          <Button as={Link} to={ROUTES.DASHBOARD} colorScheme="blue" size="sm">
            {t('button.goToDashboard')}
          </Button>

          <Button as={Link} to={ROUTES.LOGIN} variant="outline" size="sm">
            {t('button.goToLogin')}
          </Button>
        </Stack>
      </Box>
    </Flex>
  )
}
