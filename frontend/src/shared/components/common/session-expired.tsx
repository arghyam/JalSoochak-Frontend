import { Link, useLocation } from 'react-router-dom'
import { Box, Flex, Heading, Text, Button } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/shared/constants/routes'

export function SessionExpiredPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const isStaffArea = location.pathname === '/staff' || location.pathname.startsWith('/staff/')
  const loginRoute = isStaffArea ? ROUTES.STAFF_LOGIN : ROUTES.LOGIN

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
        <Heading as="h1" fontSize="2xl" fontWeight="bold" color="orange.600">
          {t('sessionExpired.title')}
        </Heading>

        <Text mt={3} fontSize="sm" color="gray.600">
          {t('sessionExpired.message')}
        </Text>

        <Button
          as={Link}
          to={loginRoute}
          state={{ from: location }}
          colorScheme="blue"
          mt={6}
          size="sm"
        >
          {t('button.goToLogin')}
        </Button>
      </Box>
    </Flex>
  )
}
