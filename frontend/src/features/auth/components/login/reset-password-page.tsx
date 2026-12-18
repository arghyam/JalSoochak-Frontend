import { useState, type FormEvent } from 'react'
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Image,
  Input,
  InputGroup,
  InputRightElement,
  Text,
  useMediaQuery,
} from '@chakra-ui/react'
import { AiOutlineEye, AiOutlineEyeInvisible } from 'react-icons/ai'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import jalsoochakLogo from '@/assets/media/logo.svg'
import { AuthSideImage } from '@/features/auth/components/signup/auth-side-image'
import { ResetPasswordError, type ResetPasswordErrorKind } from '@/features/auth/services/auth-api'
import { useResetPasswordMutation } from '@/features/auth/services/query/use-auth-queries'
import { ROUTES } from '@/shared/constants/routes'
import { isValidPassword } from '@/shared/utils/validation'

const RESET_PASSWORD_ERROR_KEYS: Record<ResetPasswordErrorKind, string> = {
  rejected: 'resetPassword.rejected',
  unknown: 'resetPassword.resetFailed',
}

function getResetPasswordErrorKey(error: unknown): string {
  return RESET_PASSWORD_ERROR_KEYS[error instanceof ResetPasswordError ? error.kind : 'unknown']
}

export function ResetPasswordPage() {
  const { t } = useTranslation(['auth', 'common'])
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [showBannerImage] = useMediaQuery('(min-width: 992px)')
  const token = searchParams.get('token') ?? ''

  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmError, setConfirmError] = useState('')
  const [apiErrorKey, setApiErrorKey] = useState<string | null>(null)

  const resetPasswordMutation = useResetPasswordMutation()

  const isPasswordMatch = newPassword === confirmPassword
  // Mirrors the backend policy: its 400 doesn't say whether the password or the link was refused.
  const isNewPasswordValid = isValidPassword(newPassword.trim())
  const showPasswordPolicyError = newPassword.length > 0 && !isNewPasswordValid
  const canSubmit = isNewPasswordValid && confirmPassword.trim().length > 0 && isPasswordMatch

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!isPasswordMatch) {
      setConfirmError(t('resetPassword.passwordMismatch'))
      return
    }
    setApiErrorKey(null)

    resetPasswordMutation.mutate(
      { token, newPassword: newPassword.trim() },
      {
        onSuccess: () => {
          void navigate(ROUTES.LOGIN, { state: { passwordReset: true } })
        },
        onError: (err) => {
          setApiErrorKey(getResetPasswordErrorKey(err))
        },
      }
    )
  }

  if (!token) {
    return (
      <Flex minH="100vh" w="full" direction={showBannerImage ? 'row' : 'column'}>
        <Flex
          w={showBannerImage ? '50%' : '100%'}
          align="center"
          justify="center"
          bg="white"
          px={{ base: 10, md: 8 }}
          py={{ base: 10, md: 8 }}
        >
          <Box w="360px" textAlign="center">
            <Image
              src={jalsoochakLogo}
              alt="JalSoochak logo"
              h="72px"
              w={{ base: '60px', md: '117.61px' }}
              mb={8}
              mx="auto"
            />
            <Text textStyle="h5" mb={3} color="error.500">
              {t('resetPassword.invalidLinkTitle')}
            </Text>
            <Text textStyle="bodyText5" color="neutral.600" mb={6}>
              {t('resetPassword.invalidLinkMessage')}
            </Text>
            <Button variant="primary" w="full" onClick={() => void navigate(ROUTES.LOGIN)}>
              {t('resetPassword.backToLogin')}
            </Button>
          </Box>
        </Flex>
        <AuthSideImage isVisible={showBannerImage} />
      </Flex>
    )
  }

  return (
    <Flex minH="100vh" w="full" direction={{ base: 'column', md: 'row' }} bg="white">
      <Flex
        w={showBannerImage ? '50%' : '100%'}
        minH="100vh"
        align="stretch"
        justify="flex-start"
        bg="white"
        px={{ base: 10, md: 8 }}
        py={{ base: 10, md: 8 }}
      >
        <Flex w="full" minH="full" direction="column">
          <Box w="full" maxW="420px">
            <Image
              src={jalsoochakLogo}
              alt="JalSoochak logo"
              h="72px"
              w={{ base: '60px', md: '117.61px' }}
              mb={{ base: 10, md: 12 }}
            />
          </Box>

          <Flex flex="1" align="center" justify="center">
            <Box w="360px">
              <Text textStyle="h5" mb={3}>
                {t('resetPassword.title')}
              </Text>

              <Box as="form" onSubmit={handleSubmit}>
                <Flex direction="column" gap="1.5rem">
                  <FormControl isRequired isInvalid={showPasswordPolicyError}>
                    <FormLabel textStyle="bodyText6" mb="4px">
                      {t('resetPassword.newPasswordLabel')}{' '}
                      <Text as="span" color="error.500">
                        *
                      </Text>
                    </FormLabel>
                    <InputGroup>
                      <Input
                        type={showNewPassword ? 'text' : 'password'}
                        placeholder={t('resetPassword.newPasswordPlaceholder')}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        h="36px"
                        px="12px"
                        py="8px"
                        borderRadius="4px"
                        borderColor="neutral.300"
                        _placeholder={{ color: 'neutral.300' }}
                        fontSize="sm"
                        focusBorderColor="primary.500"
                        pr="36px"
                      />
                      <InputRightElement h="36px">
                        <Button
                          variant="unstyled"
                          size="sm"
                          color="neutral.400"
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={
                            showNewPassword
                              ? t('resetPassword.hidePassword')
                              : t('resetPassword.showPassword')
                          }
                          _hover={{ bg: 'transparent' }}
                          _active={{ bg: 'transparent' }}
                        >
                          {showNewPassword ? (
                            <AiOutlineEye size="16px" />
                          ) : (
                            <AiOutlineEyeInvisible size="16px" />
                          )}
                        </Button>
                      </InputRightElement>
                    </InputGroup>
                    <FormErrorMessage>{t('common:validation.passwordComplexity')}</FormErrorMessage>
                  </FormControl>

                  <FormControl isRequired isInvalid={!!confirmError}>
                    <FormLabel textStyle="bodyText6" mb="4px">
                      {t('resetPassword.confirmPasswordLabel')}{' '}
                      <Text as="span" color="error.500">
                        *
                      </Text>
                    </FormLabel>
                    <InputGroup>
                      <Input
                        type={showConfirmPassword ? 'text' : 'password'}
                        placeholder={t('resetPassword.confirmPasswordPlaceholder')}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value)
                          if (confirmError) setConfirmError('')
                        }}
                        h="36px"
                        px="12px"
                        py="8px"
                        borderRadius="4px"
                        borderColor="neutral.300"
                        _placeholder={{ color: 'neutral.300' }}
                        fontSize="sm"
                        focusBorderColor="primary.500"
                        pr="36px"
                      />
                      <InputRightElement h="36px">
                        <Button
                          variant="unstyled"
                          size="sm"
                          color="neutral.400"
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          aria-label={
                            showConfirmPassword
                              ? t('resetPassword.hidePassword')
                              : t('resetPassword.showPassword')
                          }
                          _hover={{ bg: 'transparent' }}
                          _active={{ bg: 'transparent' }}
                        >
                          {showConfirmPassword ? (
                            <AiOutlineEye size="16px" />
                          ) : (
                            <AiOutlineEyeInvisible size="16px" />
                          )}
                        </Button>
                      </InputRightElement>
                    </InputGroup>
                    {confirmError && <FormErrorMessage>{confirmError}</FormErrorMessage>}
                  </FormControl>

                  {!isPasswordMatch && confirmPassword && !confirmError ? (
                    <Text mt="-8px" fontSize="sm" color="error.500">
                      {t('resetPassword.passwordMismatch')}
                    </Text>
                  ) : null}

                  {apiErrorKey && (
                    <Text role="alert" fontSize="sm" color="error.500">
                      {t(apiErrorKey)}
                    </Text>
                  )}

                  <Button
                    type="submit"
                    w="full"
                    fontSize="16px"
                    fontWeight="600"
                    isDisabled={!canSubmit || resetPasswordMutation.isPending}
                    isLoading={resetPasswordMutation.isPending}
                    loadingText={t('resetPassword.resettingText')}
                    _loading={{ bg: 'primary.500', color: 'white' }}
                  >
                    {t('resetPassword.submitButton')}
                  </Button>
                </Flex>
              </Box>
            </Box>
          </Flex>
        </Flex>
      </Flex>

      <AuthSideImage isVisible={showBannerImage} />
    </Flex>
  )
}
