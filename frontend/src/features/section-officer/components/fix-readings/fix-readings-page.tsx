import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  Stack,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  IconButton,
  NumberInput,
  NumberInputField,
  Button,
  Spinner,
  SimpleGrid,
  FormControl,
  FormLabel,
  FormErrorMessage,
  useOutsideClick,
} from '@chakra-ui/react'
import { SearchIcon, CloseIcon } from '@chakra-ui/icons'
import { useDebounce } from '@/shared/hooks/use-debounce'
import { useToast } from '@/shared/hooks/use-toast'
import { ConfirmationDialog, PageHeader, ToastContainer } from '@/shared/components/common'
import {
  useYesterdayFinalReadingsQuery,
  useUpdateFinalReadingMutation,
} from '../../services/query/use-fix-readings-queries'
import { UpdateFinalReadingError } from '../../services/api/fix-readings-api'
import type { YesterdayFinalReadingItem } from '../../types/fix-readings'
import { formatReadingDelta } from '../../utils/reading-delta'

type SelectedScheme = Pick<YesterdayFinalReadingItem, 'schemeId' | 'schemeName'>

interface ReadingChange {
  previous: number
  next: number
}

// Mirrors the backend's `@DecimalMin("0", inclusive = false)`. The upper limit is per tenant, so
// only the server enforces it.
function buildReadingSchema(t: TFunction<'section-officer'>) {
  return z.object({
    reading: z
      .string()
      .trim()
      .refine((value) => {
        const reading = Number(value)
        return Number.isFinite(reading) && reading > 0
      }, t('pages.fixReadings.invalidReading')),
  })
}

type ReadingFormValues = z.infer<ReturnType<typeof buildReadingSchema>>

/** Returns null when no toast should be shown (401 → session is ended and user is redirected). */
function getUpdateErrorMessage(error: unknown, t: TFunction<'section-officer'>): string | null {
  if (error instanceof UpdateFinalReadingError) {
    if (error.kind === 'unauthorized') return null
    if (error.kind === 'forbidden') return t('pages.fixReadings.forbiddenMessage')
    if (error.kind === 'rejected' && error.message.trim()) return error.message
  }
  return t('common.errorMessage', { defaultValue: 'Something went wrong. Please try again.' })
}

interface ReadingChangeSummaryProps extends ReadingChange {
  schemeName: string
}

function ReadingChangeSummary({ schemeName, previous, next }: ReadingChangeSummaryProps) {
  const { t } = useTranslation('section-officer')
  const rows = [
    { label: t('pages.fixReadings.yesterdayReading'), value: String(previous) },
    { label: t('pages.fixReadings.newReading'), value: String(next) },
    { label: t('pages.fixReadings.difference'), value: formatReadingDelta(previous, next) },
  ]

  return (
    <Stack spacing={4}>
      <Text>{t('pages.fixReadings.confirmMessage', { scheme: schemeName })}</Text>
      <Stack as="dl" spacing={2}>
        {rows.map(({ label, value }) => (
          <HStack key={label} justify="space-between">
            <Text as="dt">{label}</Text>
            <Text as="dd" fontWeight="semibold" color="neutral.950">
              {value}
            </Text>
          </HStack>
        ))}
      </Stack>
    </Stack>
  )
}

interface ReadingLookupNoticeProps {
  isError: boolean
  isMissing: boolean
  onRetry: () => void
}

function ReadingLookupNotice({ isError, isMissing, onRetry }: ReadingLookupNoticeProps) {
  const { t } = useTranslation('section-officer')
  if (isError) {
    return (
      <HStack role="alert" spacing={2} mt={1}>
        <Text fontSize="sm" color="error.500">
          {t('pages.fixReadings.readingLoadError')}
        </Text>
        <Button variant="link" size="sm" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </HStack>
    )
  }
  if (isMissing) {
    return (
      <Text role="alert" fontSize="sm" color="error.500" mt={1}>
        {t('pages.fixReadings.readingUnavailable')}
      </Text>
    )
  }
  return null
}

export function FixReadingsPage() {
  const { t } = useTranslation('section-officer')
  const toast = useToast()

  const [searchQuery, setSearchQuery] = useState('')
  const debouncedSearch = useDebounce(searchQuery, 400)
  const [selectedScheme, setSelectedScheme] = useState<SelectedScheme | null>(null)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  // Snapshot of what the user is asked to confirm, kept stable while the update is in flight.
  const [readingChange, setReadingChange] = useState<ReadingChange | null>(null)

  const readingSchema = useMemo(() => buildReadingSchema(t), [t])
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReadingFormValues>({
    resolver: zodResolver(readingSchema),
    defaultValues: { reading: '' },
  })

  const dropdownRef = useRef<HTMLDivElement>(null)
  useOutsideClick({
    ref: dropdownRef,
    handler: () => setIsDropdownOpen(false),
  })

  // Once a scheme is picked, the same lookup runs on its full name, so its reading is always the
  // server's current value rather than a copy taken from the search results.
  const {
    data,
    isLoading: isSearching,
    isFetching,
    isError,
    refetch,
  } = useYesterdayFinalReadingsQuery(selectedScheme?.schemeName ?? debouncedSearch)

  const { mutate: updateFinalReading, isPending } = useUpdateFinalReadingMutation()

  const selectedReading = selectedScheme
    ? data?.content.find((item) => item.schemeId === selectedScheme.schemeId)
    : undefined
  const isReadingMissing = !!selectedScheme && !!data && !isError && !selectedReading
  const canUpdate = !!selectedReading && !isFetching && !isError && !isPending

  const results = data?.content ?? []
  const hasResults = (data?.content?.length ?? 0) > 0
  const showDropdown = isDropdownOpen && !selectedScheme && debouncedSearch.length >= 1 && !isError
  const showSearchError =
    isDropdownOpen && !selectedScheme && debouncedSearch.length >= 1 && isError

  function handleInputChange(value: string) {
    setSearchQuery(value)
    if (value.length >= 1) {
      setIsDropdownOpen(true)
    } else {
      setIsDropdownOpen(false)
    }
  }

  function handleSelectScheme({ schemeId, schemeName }: YesterdayFinalReadingItem) {
    setSelectedScheme({ schemeId, schemeName })
    setSearchQuery(schemeName)
    setIsDropdownOpen(false)
    reset()
    // A different name changes the query key, which fetches. The same name keeps the key, and its
    // cached result may be as old as the search, so refetch explicitly.
    if (schemeName.trim() === debouncedSearch.trim()) void refetch()
  }

  function handleClearSearch() {
    setSelectedScheme(null)
    setSearchQuery('')
    setIsDropdownOpen(false)
    reset()
  }

  function handleValidReading({ reading }: ReadingFormValues) {
    if (!selectedReading || !canUpdate) return
    setReadingChange({ previous: selectedReading.yesterdayFinalReading, next: Number(reading) })
  }

  function handleConfirmUpdate() {
    if (!selectedScheme || !readingChange) return
    updateFinalReading(
      { schemeId: selectedScheme.schemeId, payload: { reading: readingChange.next } },
      {
        onSuccess: () => {
          toast.success(t('pages.fixReadings.successMessage'))
          reset()
        },
        onError: (error) => {
          const message = getUpdateErrorMessage(error, t)
          if (message) toast.error(message)
        },
        onSettled: () => setReadingChange(null),
      }
    )
  }

  return (
    <Box>
      <PageHeader>
        <Heading as="h1" size={{ base: 'h2', md: 'h1' }}>
          {t('pages.fixReadings.title')}
        </Heading>
      </PageHeader>

      {/* Search area */}
      <Flex
        as="section"
        aria-label={t('pages.fixReadings.searchPlaceholder')}
        justify="flex-start"
        align="center"
        mb={6}
        py={3}
        px={{ base: 3, md: 6 }}
        h={{ base: 'auto', md: 16 }}
        gap={{ base: 3, md: 4 }}
        flexDirection={{ base: 'column', md: 'row' }}
        borderWidth="0.5px"
        borderColor="neutral.200"
        borderRadius="12px"
        bg="white"
      >
        <Box position="relative" w={{ base: 'full', md: '260px' }} flexShrink={0} ref={dropdownRef}>
          <InputGroup>
            <InputLeftElement pointerEvents="none" h={8}>
              <SearchIcon color="neutral.300" aria-hidden="true" />
            </InputLeftElement>
            <Input
              h={8}
              value={searchQuery}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={t('pages.fixReadings.searchPlaceholder')}
              borderWidth="1px"
              borderRadius="4px"
              borderColor="neutral.300"
              _placeholder={{ color: 'neutral.300' }}
              _hover={{ borderColor: 'neutral.400' }}
              _focus={{ borderColor: 'primary.500', boxShadow: 'none' }}
              isReadOnly={!!selectedScheme}
              aria-label={t('pages.fixReadings.searchPlaceholder')}
              aria-expanded={showDropdown}
              aria-haspopup="listbox"
              autoComplete="off"
            />
            {selectedScheme ? (
              <InputRightElement h={8}>
                <IconButton
                  aria-label={t('pages.fixReadings.clearSearch')}
                  icon={<CloseIcon boxSize={2.5} />}
                  size="xs"
                  variant="ghost"
                  colorScheme="gray"
                  onClick={handleClearSearch}
                />
              </InputRightElement>
            ) : null}
          </InputGroup>

          {/* Async dropdown */}
          {showDropdown ? (
            <Box
              position="absolute"
              top="calc(100% + 4px)"
              left={0}
              w="full"
              bg="white"
              border="1px solid"
              borderColor="neutral.200"
              borderRadius="8px"
              boxShadow="md"
              zIndex={10}
              maxH="240px"
              overflowY="auto"
              role="listbox"
            >
              {isSearching ? (
                <Flex justify="center" align="center" p={4}>
                  <Spinner size="sm" color="primary.500" role="status" />
                </Flex>
              ) : hasResults ? (
                results.map((scheme) => (
                  <Box
                    key={scheme.schemeId}
                    px={4}
                    py={2.5}
                    fontSize="sm"
                    cursor="pointer"
                    role="option"
                    tabIndex={0}
                    aria-selected={false}
                    _hover={{ bg: 'primary.50', color: 'primary.700' }}
                    _focus={{
                      bg: 'primary.50',
                      color: 'primary.700',
                      outline: '2px solid',
                      outlineColor: 'primary.500',
                    }}
                    onClick={() => handleSelectScheme(scheme)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleSelectScheme(scheme)
                      }
                    }}
                  >
                    {scheme.schemeName}
                  </Box>
                ))
              ) : (
                <Text px={4} py={3} fontSize="sm" color="neutral.500">
                  {t('pages.fixReadings.noResults')}
                </Text>
              )}
            </Box>
          ) : null}

          {showSearchError ? (
            <Box
              position="absolute"
              top="calc(100% + 4px)"
              left={0}
              w="full"
              bg="white"
              border="1px solid"
              borderColor="red.200"
              borderRadius="8px"
              boxShadow="md"
              zIndex={10}
              px={4}
              py={3}
              role="alert"
            >
              <Text fontSize="sm" color="red.600">
                {t('pages.fixReadings.searchError', {
                  defaultValue: 'Failed to search schemes. Please try again.',
                })}
              </Text>
            </Box>
          ) : null}
        </Box>
      </Flex>

      {/* Selected scheme details */}
      {selectedScheme ? (
        <Box
          as="section"
          bg="white"
          borderWidth="0.5px"
          borderColor="neutral.100"
          borderRadius={{ base: 'lg', md: 'xl' }}
          w="full"
          minH={{ base: 'auto', lg: 'calc(100vh - 250px)' }}
          py={{ base: 4, md: 6 }}
          px={4}
        >
          <Flex
            as="form"
            noValidate
            onSubmit={handleSubmit(handleValidReading)}
            direction="column"
            w="full"
            h="full"
            justify="space-between"
            minH={{ base: 'auto', lg: 'calc(100vh - 300px)' }}
            gap={{ base: 6, lg: 0 }}
          >
            <Box>
              <Flex justify="space-between" align="center" mb={4}>
                <Heading
                  as="h2"
                  size="h3"
                  textStyle="h8"
                  fontWeight="400"
                  fontSize={{ base: 'md', md: 'xl' }}
                >
                  {selectedScheme.schemeName}
                </Heading>
              </Flex>

              <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                <Box w={{ base: 'full', xl: '486px' }}>
                  <Text
                    as="label"
                    fontSize={{ base: 'xs', md: 'sm' }}
                    fontWeight="medium"
                    color="neutral.950"
                    mb={1}
                    display="block"
                  >
                    {t('pages.fixReadings.yesterdayReading')}
                  </Text>
                  <InputGroup>
                    <Input
                      h="36px"
                      value={selectedReading?.yesterdayFinalReading ?? ''}
                      isReadOnly
                      borderColor="neutral.300"
                      _hover={{ borderColor: 'neutral.300' }}
                      bg="neutral.50"
                      fontSize="sm"
                      aria-label={t('pages.fixReadings.yesterdayReading')}
                    />
                    {isFetching ? (
                      <InputRightElement h="36px">
                        <Spinner size="sm" color="primary.500" />
                      </InputRightElement>
                    ) : null}
                  </InputGroup>
                  <ReadingLookupNotice
                    isError={isError}
                    isMissing={isReadingMissing}
                    onRetry={() => void refetch()}
                  />
                </Box>

                <FormControl w={{ base: 'full', xl: '486px' }} isInvalid={!!errors.reading}>
                  <FormLabel
                    fontSize={{ base: 'xs', md: 'sm' }}
                    fontWeight="medium"
                    color="neutral.950"
                    mb={1}
                  >
                    {t('pages.fixReadings.updateReading')}
                  </FormLabel>
                  <Controller
                    name="reading"
                    control={control}
                    render={({ field }) => (
                      <NumberInput
                        value={field.value}
                        onChange={(value) => field.onChange(value)}
                        onBlur={field.onBlur}
                        min={0}
                      >
                        <NumberInputField
                          ref={field.ref}
                          name={field.name}
                          h="36px"
                          borderColor="neutral.300"
                          _hover={{ borderColor: 'neutral.400' }}
                          _focus={{ borderColor: 'primary.500', boxShadow: 'none' }}
                          fontSize="sm"
                          placeholder="0"
                        />
                      </NumberInput>
                    )}
                  />
                  <FormErrorMessage>{errors.reading?.message}</FormErrorMessage>
                </FormControl>
              </SimpleGrid>
            </Box>

            <HStack
              spacing={3}
              justify={{ base: 'stretch', sm: 'flex-end' }}
              flexDirection={{ base: 'column-reverse', sm: 'row' }}
              mt={{ base: 4, lg: 0 }}
            >
              <Button
                type="submit"
                variant="primary"
                isLoading={isPending}
                isDisabled={!canUpdate}
                size="md"
                width={{ base: 'full', sm: '174px' }}
              >
                {t('pages.fixReadings.updateButton')}
              </Button>
            </HStack>
          </Flex>
        </Box>
      ) : (
        <Box
          as="section"
          bg="white"
          borderWidth="0.5px"
          borderColor="neutral.100"
          borderRadius={{ base: 'lg', md: 'xl' }}
          w="full"
          minH={{ base: 'auto', lg: 'calc(100vh - 250px)' }}
          py={{ base: 4, md: 6 }}
          px={4}
        >
          <Flex align="center" justify="center" minH={{ base: '200px', lg: 'calc(100vh - 300px)' }}>
            <Text color="neutral.600" textAlign="center">
              {t('pages.fixReadings.selectSchemePrompt')}
            </Text>
          </Flex>
        </Box>
      )}

      <ConfirmationDialog
        open={readingChange !== null}
        onClose={() => setReadingChange(null)}
        onConfirm={handleConfirmUpdate}
        title={t('pages.fixReadings.confirmTitle')}
        message={
          readingChange && selectedScheme ? (
            <ReadingChangeSummary schemeName={selectedScheme.schemeName} {...readingChange} />
          ) : null
        }
        confirmLabel={t('pages.fixReadings.updateButton')}
        isLoading={isPending}
      />

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </Box>
  )
}
